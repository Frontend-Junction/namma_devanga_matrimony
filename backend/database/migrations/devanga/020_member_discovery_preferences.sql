BEGIN;
DO $$ BEGIN
 IF current_database() <> 'namma_matrimony' THEN RAISE EXCEPTION 'Connect to namma_matrimony first.'; END IF;
 IF to_regclass('shared.occupations') IS NULL OR to_regclass('shared.qualification_course_links') IS NULL THEN
  RAISE EXCEPTION 'Apply and verify migrations 018 and 019 before migration 020.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;
ALTER TABLE namma_devanga_matrimony.member_partner_preferences
 ADD COLUMN IF NOT EXISTS partner_rashi_id integer REFERENCES shared.rashis(id),
 ADD COLUMN IF NOT EXISTS partner_rashi_other varchar(150);
GRANT INSERT(partner_rashi_id,partner_rashi_other) ON namma_devanga_matrimony.member_partner_preferences TO namma_devanga_app;

-- One authoritative rule. Other members are matched to their own gender code.
-- The scalar subquery in list queries computes the target gender once.
CREATE OR REPLACE FUNCTION namma_devanga_matrimony.member_discovery_gender(p_profile_id bigint)
RETURNS integer LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT wanted.id FROM namma_devanga_matrimony.member_profiles own
 JOIN shared.genders g ON g.id=own.gender_id
 JOIN shared.genders wanted ON wanted.code=CASE g.code
    WHEN 'MALE_GROOM' THEN 'FEMALE_BRIDE'
    WHEN 'FEMALE_BRIDE' THEN 'MALE_GROOM'
    ELSE g.code END
 WHERE own.profile_id=p_profile_id AND wanted.is_active;
$$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.member_discovery_gender(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.member_discovery_gender(bigint) TO namma_devanga_app;
CREATE OR REPLACE FUNCTION namma_devanga_matrimony.submit_member_profile_edit(
  p_user_id bigint,p_session_id uuid,p_environment text,p_expected_revision bigint,
  p_fields jsonb,p_languages jsonb,p_photo_order jsonb,p_primary_index integer,p_uploads jsonb
) RETURNS TABLE(matrimony_id text,revision bigint,approval_status text,updated_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  v_profile namma_devanga_matrimony.member_profiles%ROWTYPE;
  v_photo namma_devanga_matrimony.member_profile_photos%ROWTYPE;
  v_photos namma_devanga_matrimony.member_profile_photos[] := ARRAY[]::namma_devanga_matrimony.member_profile_photos[];
  v_item jsonb; v_upload jsonb; v_index integer; v_position integer:=0;
  v_seen_ids bigint[]:=ARRAY[]::bigint[];
  v_used_uploads integer[]:=ARRAY[]::integer[];
  v_now timestamptz;
BEGIN
  IF p_environment IS NULL OR p_environment NOT IN ('development','test','production') OR
     p_expected_revision IS NULL OR p_expected_revision<1 OR
     jsonb_typeof(p_fields) IS DISTINCT FROM 'object' OR
     jsonb_typeof(p_languages) IS DISTINCT FROM 'array' OR
     jsonb_typeof(p_photo_order) IS DISTINCT FROM 'array' OR
     jsonb_typeof(p_uploads) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid edit input' USING ERRCODE='MB004';
  END IF;
  IF jsonb_array_length(p_languages)>30 OR jsonb_array_length(p_photo_order) NOT BETWEEN 1 AND 3 OR
     jsonb_array_length(p_uploads)>3 OR p_primary_index IS NULL OR
     p_primary_index NOT BETWEEN 0 AND jsonb_array_length(p_photo_order)-1 THEN
    RAISE EXCEPTION 'Invalid edit photo/language counts' USING ERRCODE='MB004';
  END IF;
  -- Serialize with other edits, approval, login and session revocation. The
  -- profile is derived from the session's owner, never an arbitrary target ID.
  SELECT p.* INTO v_profile FROM namma_devanga_matrimony.member_profiles p
    JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id
    JOIN namma_devanga_matrimony.auth_sessions s ON s.user_id=u.user_id
    WHERE u.user_id=p_user_id AND s.session_id=p_session_id
      AND s.environment=p_environment AND s.role_at_login='MEMBER'
      AND s.mfa_verified_at IS NULL AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()
      AND u.role='MEMBER' AND u.account_status='ACTIVE' AND p.approval_status='APPROVED'
      AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL
      AND (p_environment<>'production' OR (u.email_verification_mode='SMTP' AND u.mobile_verification_mode='SMS'))
    FOR UPDATE OF u,p,s;
  IF NOT FOUND THEN RAISE EXCEPTION 'Approved member session required' USING ERRCODE='MB001'; END IF;
  IF v_profile.revision<>p_expected_revision THEN RAISE EXCEPTION 'Profile revision changed' USING ERRCODE='MB002'; END IF;

  -- Take a bounded snapshot of retained photos before changing any photo row.
  -- Every retained ID must belong to this profile. New uploads are processed by
  -- Batch 6 Sharp validation and sent internally as Base64 (stored as BYTEA).
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_photo_order) LOOP
    IF jsonb_typeof(v_item) IS DISTINCT FROM 'object' THEN
      RAISE EXCEPTION 'Invalid photo reference' USING ERRCODE='MB003';
    END IF;
    IF v_item ? 'photoId' AND NOT (v_item ? 'uploadIndex') THEN
      IF (v_item->>'photoId') IS NULL OR (v_item->>'photoId') !~ '^[1-9][0-9]{0,18}$' THEN
        RAISE EXCEPTION 'Invalid photo reference' USING ERRCODE='MB003';
      END IF;
      SELECT ph.* INTO v_photo FROM namma_devanga_matrimony.member_profile_photos ph
        WHERE ph.profile_id=v_profile.profile_id AND ph.photo_id::text=(v_item->>'photoId');
      IF NOT FOUND OR v_photo.photo_id=ANY(v_seen_ids) THEN
        RAISE EXCEPTION 'Invalid photo reference' USING ERRCODE='MB003';
      END IF;
      v_seen_ids:=array_append(v_seen_ids,v_photo.photo_id);
    ELSIF v_item ? 'uploadIndex' AND NOT (v_item ? 'photoId') THEN
      IF (v_item->>'uploadIndex') IS NULL OR (v_item->>'uploadIndex') !~ '^[0-2]$' THEN
        RAISE EXCEPTION 'Invalid upload reference' USING ERRCODE='MB003';
      END IF;
      v_index:=(v_item->>'uploadIndex')::integer;
      IF v_index>=jsonb_array_length(p_uploads) OR v_index=ANY(v_used_uploads) THEN
        RAISE EXCEPTION 'Invalid upload reference' USING ERRCODE='MB003';
      END IF;
      v_used_uploads:=array_append(v_used_uploads,v_index);
      v_upload:=p_uploads->v_index;
      v_photo:=NULL::namma_devanga_matrimony.member_profile_photos;
      v_photo.mime_type:=v_upload->>'mimeType';
      v_photo.image_data:=decode(v_upload->>'data','base64');
      v_photo.width:=(v_upload->>'width')::integer;
      v_photo.height:=(v_upload->>'height')::integer;
      v_photo.created_at:=clock_timestamp();
    ELSE
      RAISE EXCEPTION 'Invalid photo reference' USING ERRCODE='MB003';
    END IF;
    v_position:=v_position+1;
    v_photo.position:=v_position;
    v_photo.is_primary:=(v_position-1=p_primary_index);
    v_photos:=array_append(v_photos,v_photo);
  END LOOP;
  IF cardinality(v_used_uploads)<>jsonb_array_length(p_uploads) THEN
    RAISE EXCEPTION 'Unused uploads' USING ERRCODE='MB003';
  END IF;

  v_now:=clock_timestamp();
  -- Static column list; incoming JSON cannot assign IDs, contacts, password,
  -- verification state, review metadata, role or any other protected fields.
  UPDATE namma_devanga_matrimony.member_profiles AS p SET
      profile_for_id=x.profile_for_id,
      profile_for_other=x.profile_for_other,
      full_name=x.full_name,
      date_of_birth=x.date_of_birth,
      time_of_birth=x.time_of_birth,
      place_of_birth=x.place_of_birth,
      gender_id=x.gender_id,
      caste_id=x.caste_id,
      caste_other=x.caste_other,
      sub_community=x.sub_community,
      marital_status_id=x.marital_status_id,
      marital_status_other=x.marital_status_other,
      height_id=x.height_id,
      height_other=x.height_other,
      weight=x.weight,
      weight_unit_id=x.weight_unit_id,
      weight_unit_other=x.weight_unit_other,
      physical_status_id=x.physical_status_id,
      mother_tongue_id=x.mother_tongue_id,
      mother_tongue_other=x.mother_tongue_other,
      gotra=x.gotra,
      nakshatra_id=x.nakshatra_id,
      nakshatra_other=x.nakshatra_other,
      rashi_id=x.rashi_id,
      rashi_other=x.rashi_other,
      kuja_dosham_id=x.kuja_dosham_id,
      bedagu=x.bedagu,
      kuladevaru=x.kuladevaru,
      eating_habits_id=x.eating_habits_id,
      smoking_habits_id=x.smoking_habits_id,
      drinking_habits_id=x.drinking_habits_id,
      native_state_id=x.native_state_id,
      native_state_other=x.native_state_other,
      native_district_id=x.native_district_id,
      native_district_other=x.native_district_other,
      current_city=x.current_city,
      about_me=x.about_me,
      alternate_contact_number=x.alternate_contact_number,
      approval_status='PENDING',reviewed_by=NULL,reviewed_at=NULL,review_reason=NULL,
      revision=p.revision+1,updated_at=v_now
    FROM jsonb_populate_record(NULL::namma_devanga_matrimony.member_profiles,p_fields->'member_profiles') AS x
    WHERE p.profile_id=v_profile.profile_id;

  INSERT INTO namma_devanga_matrimony.member_education (profile_id,education_id,education_other,course_id,course_other,institution,employment_status_id,employment_status_other,employment_sector_id,employment_sector_other,occupation,employer,work_location,annual_income_id,annual_income_other,citizenship,citizenship_id,citizenship_other,occupation_id,occupation_other,education_detail,occupation_detail)
    SELECT v_profile.profile_id,x.education_id,x.education_other,x.course_id,x.course_other,x.institution,x.employment_status_id,x.employment_status_other,x.employment_sector_id,x.employment_sector_other,x.occupation,x.employer,x.work_location,x.annual_income_id,x.annual_income_other,x.citizenship,x.citizenship_id,x.citizenship_other,x.occupation_id,x.occupation_other,x.education_detail,x.occupation_detail
      FROM jsonb_populate_record(NULL::namma_devanga_matrimony.member_education, p_fields->'member_education') AS x
    WHERE true
    ON CONFLICT (profile_id) DO UPDATE SET
      education_id=EXCLUDED.education_id,
      education_other=EXCLUDED.education_other,
      course_id=EXCLUDED.course_id,
      course_other=EXCLUDED.course_other,
      institution=EXCLUDED.institution,
      employment_status_id=EXCLUDED.employment_status_id,
      employment_status_other=EXCLUDED.employment_status_other,
      employment_sector_id=EXCLUDED.employment_sector_id,
      employment_sector_other=EXCLUDED.employment_sector_other,
      occupation=EXCLUDED.occupation,
      occupation_id=EXCLUDED.occupation_id,
      occupation_other=EXCLUDED.occupation_other,
      education_detail=EXCLUDED.education_detail,
      occupation_detail=EXCLUDED.occupation_detail,
      employer=EXCLUDED.employer,
      work_location=EXCLUDED.work_location,
      annual_income_id=EXCLUDED.annual_income_id,
      annual_income_other=EXCLUDED.annual_income_other,
      citizenship=EXCLUDED.citizenship,
      citizenship_id=EXCLUDED.citizenship_id,
      citizenship_other=EXCLUDED.citizenship_other;

  INSERT INTO namma_devanga_matrimony.member_family (profile_id,father_name,father_occupation,mother_name,mother_occupation,family_type_id,family_type_other,family_location,native_village,siblings,brothers_count_id,brothers_count_other,sisters_count_id,sisters_count_other,married_brothers_count_id,married_sisters_count_id,family_about,father_bedagu,mother_bedagu)
    SELECT v_profile.profile_id,x.father_name,x.father_occupation,x.mother_name,x.mother_occupation,x.family_type_id,x.family_type_other,x.family_location,x.native_village,x.siblings,x.brothers_count_id,x.brothers_count_other,x.sisters_count_id,x.sisters_count_other,x.married_brothers_count_id,x.married_sisters_count_id,x.family_about,x.father_bedagu,x.mother_bedagu
      FROM jsonb_populate_record(NULL::namma_devanga_matrimony.member_family, p_fields->'member_family') AS x
    WHERE true
    ON CONFLICT (profile_id) DO UPDATE SET
      father_name=EXCLUDED.father_name,
      father_occupation=EXCLUDED.father_occupation,
      mother_name=EXCLUDED.mother_name,
      mother_occupation=EXCLUDED.mother_occupation,
      family_type_id=EXCLUDED.family_type_id,
      family_type_other=EXCLUDED.family_type_other,
      family_location=EXCLUDED.family_location,
      native_village=EXCLUDED.native_village,
      siblings=EXCLUDED.siblings,
      brothers_count_id=EXCLUDED.brothers_count_id,
      brothers_count_other=EXCLUDED.brothers_count_other,
      sisters_count_id=EXCLUDED.sisters_count_id,
      sisters_count_other=EXCLUDED.sisters_count_other,
      married_brothers_count_id=EXCLUDED.married_brothers_count_id,
      married_sisters_count_id=EXCLUDED.married_sisters_count_id,
      family_about=EXCLUDED.family_about,
      father_bedagu=EXCLUDED.father_bedagu,
      mother_bedagu=EXCLUDED.mother_bedagu;

  INSERT INTO namma_devanga_matrimony.member_partner_preferences (profile_id,partner_age_min_id,partner_age_max_id,partner_height_min_id,partner_height_max_id,partner_qualification_id,partner_qualification_other,partner_education,partner_location,partner_sub_community,partner_expectations,partner_caste_id,partner_caste_other,partner_marital_status_id,partner_marital_status_other,partner_mother_tongue_id,partner_mother_tongue_other,partner_employment_status_id,partner_employment_status_other,partner_employment_sector_id,partner_employment_sector_other,partner_annual_income_id,partner_annual_income_other,partner_native_state_id,partner_native_state_other,partner_native_district_id,partner_native_district_other,partner_occupation,partner_eating_habits_id,partner_smoking_habits_id,partner_drinking_habits_id,partner_physical_status_id,partner_rashi_id,partner_rashi_other,partner_nakshatra_id,partner_nakshatra_other,partner_kuja_dosham_id,partner_citizenship_id,partner_citizenship_other,partner_qualification_ids,partner_qualifications_other,partner_course_ids,partner_courses_other,partner_occupation_ids,partner_occupations_other)
    SELECT v_profile.profile_id,x.partner_age_min_id,x.partner_age_max_id,x.partner_height_min_id,x.partner_height_max_id,x.partner_qualification_id,x.partner_qualification_other,x.partner_education,x.partner_location,x.partner_sub_community,x.partner_expectations,x.partner_caste_id,x.partner_caste_other,x.partner_marital_status_id,x.partner_marital_status_other,x.partner_mother_tongue_id,x.partner_mother_tongue_other,x.partner_employment_status_id,x.partner_employment_status_other,x.partner_employment_sector_id,x.partner_employment_sector_other,x.partner_annual_income_id,x.partner_annual_income_other,x.partner_native_state_id,x.partner_native_state_other,x.partner_native_district_id,x.partner_native_district_other,x.partner_occupation,x.partner_eating_habits_id,x.partner_smoking_habits_id,x.partner_drinking_habits_id,x.partner_physical_status_id,x.partner_rashi_id,x.partner_rashi_other,x.partner_nakshatra_id,x.partner_nakshatra_other,x.partner_kuja_dosham_id,x.partner_citizenship_id,x.partner_citizenship_other,x.partner_qualification_ids,x.partner_qualifications_other,x.partner_course_ids,x.partner_courses_other,x.partner_occupation_ids,x.partner_occupations_other
      FROM jsonb_populate_record(NULL::namma_devanga_matrimony.member_partner_preferences, p_fields->'member_partner_preferences') AS x
    WHERE true
    ON CONFLICT (profile_id) DO UPDATE SET
      partner_age_min_id=EXCLUDED.partner_age_min_id,
      partner_age_max_id=EXCLUDED.partner_age_max_id,
      partner_height_min_id=EXCLUDED.partner_height_min_id,
      partner_height_max_id=EXCLUDED.partner_height_max_id,
      partner_qualification_id=EXCLUDED.partner_qualification_id,
      partner_qualification_other=EXCLUDED.partner_qualification_other,
      partner_education=EXCLUDED.partner_education,
      partner_location=EXCLUDED.partner_location,
      partner_sub_community=EXCLUDED.partner_sub_community,
      partner_expectations=EXCLUDED.partner_expectations,
      partner_caste_id=EXCLUDED.partner_caste_id,
      partner_caste_other=EXCLUDED.partner_caste_other,
      partner_marital_status_id=EXCLUDED.partner_marital_status_id,
      partner_marital_status_other=EXCLUDED.partner_marital_status_other,
      partner_mother_tongue_id=EXCLUDED.partner_mother_tongue_id,
      partner_mother_tongue_other=EXCLUDED.partner_mother_tongue_other,
      partner_employment_status_id=EXCLUDED.partner_employment_status_id,
      partner_employment_status_other=EXCLUDED.partner_employment_status_other,
      partner_employment_sector_id=EXCLUDED.partner_employment_sector_id,
      partner_employment_sector_other=EXCLUDED.partner_employment_sector_other,
      partner_annual_income_id=EXCLUDED.partner_annual_income_id,
      partner_annual_income_other=EXCLUDED.partner_annual_income_other,
      partner_native_state_id=EXCLUDED.partner_native_state_id,
      partner_native_state_other=EXCLUDED.partner_native_state_other,
      partner_native_district_id=EXCLUDED.partner_native_district_id,
      partner_native_district_other=EXCLUDED.partner_native_district_other,
      partner_occupation=EXCLUDED.partner_occupation,
      partner_eating_habits_id=EXCLUDED.partner_eating_habits_id,
      partner_smoking_habits_id=EXCLUDED.partner_smoking_habits_id,
      partner_drinking_habits_id=EXCLUDED.partner_drinking_habits_id,
      partner_physical_status_id=EXCLUDED.partner_physical_status_id,
      partner_rashi_id=EXCLUDED.partner_rashi_id,
      partner_rashi_other=EXCLUDED.partner_rashi_other,
      partner_nakshatra_id=EXCLUDED.partner_nakshatra_id,
      partner_nakshatra_other=EXCLUDED.partner_nakshatra_other,
      partner_kuja_dosham_id=EXCLUDED.partner_kuja_dosham_id,
      partner_citizenship_id=EXCLUDED.partner_citizenship_id,
      partner_citizenship_other=EXCLUDED.partner_citizenship_other,
      partner_qualification_ids=EXCLUDED.partner_qualification_ids,
      partner_qualifications_other=EXCLUDED.partner_qualifications_other,
      partner_course_ids=EXCLUDED.partner_course_ids,
      partner_courses_other=EXCLUDED.partner_courses_other,
      partner_occupation_ids=EXCLUDED.partner_occupation_ids,
      partner_occupations_other=EXCLUDED.partner_occupations_other;

  DELETE FROM namma_devanga_matrimony.member_profile_languages l WHERE l.profile_id=v_profile.profile_id;
  INSERT INTO namma_devanga_matrimony.member_profile_languages(profile_id,language_id,language_other)
    SELECT v_profile.profile_id,x.language_id,x.language_other
    FROM jsonb_to_recordset(p_languages) AS x(language_id integer,language_other text);

  -- Replace the complete photo set atomically. Explicitly preserve IDs and
  -- original timestamps for retained photos; new photos get identity IDs.
  -- Existing deferred Batch 6 photo-count/primary checks still apply at commit.
  DELETE FROM namma_devanga_matrimony.member_profile_photos ph WHERE ph.profile_id=v_profile.profile_id;
  FOREACH v_photo IN ARRAY v_photos LOOP
    IF v_photo.photo_id IS NULL THEN
      INSERT INTO namma_devanga_matrimony.member_profile_photos(profile_id,position,is_primary,mime_type,image_data,width,height)
      VALUES(v_profile.profile_id,v_photo.position,v_photo.is_primary,v_photo.mime_type,v_photo.image_data,v_photo.width,v_photo.height);
    ELSE
      INSERT INTO namma_devanga_matrimony.member_profile_photos(photo_id,profile_id,position,is_primary,mime_type,image_data,width,height,created_at)
        OVERRIDING SYSTEM VALUE
      VALUES(v_photo.photo_id,v_profile.profile_id,v_photo.position,v_photo.is_primary,v_photo.mime_type,v_photo.image_data,v_photo.width,v_photo.height,v_photo.created_at);
    END IF;
  END LOOP;

  INSERT INTO namma_devanga_matrimony.member_profile_edit_history(profile_id,edited_by_user_id,previous_revision,new_revision,previous_approval_status,new_approval_status,submitted_at)
    VALUES(v_profile.profile_id,p_user_id,v_profile.revision,v_profile.revision+1,'APPROVED','PENDING',v_now);
  UPDATE namma_devanga_matrimony.auth_sessions s SET revoked_at=v_now WHERE s.user_id=p_user_id AND s.revoked_at IS NULL;
  RETURN QUERY SELECT p.matrimony_id,p.revision,p.approval_status::text,p.updated_at
    FROM namma_devanga_matrimony.member_profiles p WHERE p.profile_id=v_profile.profile_id;
END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.submit_member_profile_edit(bigint,uuid,text,bigint,jsonb,jsonb,jsonb,integer,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.submit_member_profile_edit(bigint,uuid,text,bigint,jsonb,jsonb,jsonb,integer,jsonb) TO namma_devanga_app;

CREATE OR REPLACE FUNCTION namma_devanga_matrimony.set_member_favorite(
 p_user_id bigint,p_session_id uuid,p_environment text,p_matrimony_id text,p_add boolean
) RETURNS TABLE(is_favorite boolean,changed boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_actor bigint; v_target bigint; v_count bigint;
BEGIN
 IF p_add IS NULL OR p_matrimony_id IS NULL OR p_matrimony_id !~ '^NDM[0-9]{8,19}$' THEN
   RAISE EXCEPTION 'Invalid favorite input' USING ERRCODE='NS006';
 END IF;
 v_actor:=namma_devanga_matrimony.lock_social_actor(p_user_id,p_session_id,p_environment);
 SELECT p.profile_id INTO v_target FROM namma_devanga_matrimony.member_profiles p WHERE p.matrimony_id=p_matrimony_id;
 IF v_target=v_actor THEN RAISE EXCEPTION 'No self favorites' USING ERRCODE='NS003'; END IF;
 IF p_add THEN
   PERFORM namma_devanga_matrimony.lock_social_candidate(v_target,p_environment);
   IF NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_profiles p WHERE p.profile_id=v_target
    AND p.gender_id=namma_devanga_matrimony.member_discovery_gender(v_actor)) THEN
    RAISE EXCEPTION 'Member unavailable' USING ERRCODE='NS002'; END IF;
 
   INSERT INTO namma_devanga_matrimony.member_favorites(owner_profile_id,favorite_profile_id)
      VALUES(v_actor,v_target) ON CONFLICT DO NOTHING;
   GET DIAGNOSTICS v_count=ROW_COUNT;
   RETURN QUERY SELECT true,v_count>0;
 ELSE
   -- Remove a prior favorite even if the candidate is now hidden. For a
   -- nonexistent ID, return the same no-op response without leaking existence.
   DELETE FROM namma_devanga_matrimony.member_favorites f WHERE f.owner_profile_id=v_actor AND f.favorite_profile_id=v_target;
   GET DIAGNOSTICS v_count=ROW_COUNT;
   RETURN QUERY SELECT false,v_count>0;
 END IF;
END $$;
CREATE OR REPLACE FUNCTION namma_devanga_matrimony.send_member_interest(
 p_user_id bigint,p_session_id uuid,p_environment text,p_matrimony_id text
) RETURNS TABLE(interest_id bigint,status text,created_at timestamptz,updated_at timestamptz,changed boolean,notification_recipient text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_actor bigint; v_target bigint; v_email text; v_row namma_devanga_matrimony.member_interests%ROWTYPE;
BEGIN
 IF p_matrimony_id IS NULL OR p_matrimony_id !~ '^NDM[0-9]{8,19}$' THEN
   RAISE EXCEPTION 'Invalid interest input' USING ERRCODE='NS006';
 END IF;
 v_actor:=namma_devanga_matrimony.lock_social_actor(p_user_id,p_session_id,p_environment);
 SELECT p.profile_id INTO v_target FROM namma_devanga_matrimony.member_profiles p WHERE p.matrimony_id=p_matrimony_id;
 IF v_target=v_actor THEN RAISE EXCEPTION 'No self interest' USING ERRCODE='NS003'; END IF;
 v_email:=namma_devanga_matrimony.lock_social_candidate(v_target,p_environment);
 IF NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_profiles p WHERE p.profile_id=v_target
    AND p.gender_id=namma_devanga_matrimony.member_discovery_gender(v_actor)) THEN
    RAISE EXCEPTION 'Member unavailable' USING ERRCODE='NS002'; END IF;
 

 SELECT i.* INTO v_row FROM namma_devanga_matrimony.member_interests i
 WHERE LEAST(i.sender_profile_id,i.recipient_profile_id)=LEAST(v_actor,v_target)
   AND GREATEST(i.sender_profile_id,i.recipient_profile_id)=GREATEST(v_actor,v_target)
 FOR UPDATE;
 IF FOUND THEN
   IF v_row.sender_profile_id=v_actor AND v_row.status='PENDING' THEN
     RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,false,NULL::text;
     RETURN;
   END IF;
   RAISE EXCEPTION 'Existing interest between members' USING ERRCODE='NS004';
 END IF;

 INSERT INTO namma_devanga_matrimony.member_interests AS i(sender_profile_id,recipient_profile_id)
   VALUES(v_actor,v_target) RETURNING i.* INTO v_row;
 RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,true,v_email;
END $$;
CREATE OR REPLACE FUNCTION namma_devanga_matrimony.respond_member_interest(
 p_user_id bigint,p_session_id uuid,p_environment text,p_interest_id bigint,p_action text
) RETURNS TABLE(interest_id bigint,status text,created_at timestamptz,updated_at timestamptz,changed boolean,notification_recipient text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE v_actor bigint; v_email text; v_next text; v_now timestamptz;
 v_row namma_devanga_matrimony.member_interests%ROWTYPE;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('ACCEPT','REJECT','WITHDRAW') OR p_interest_id IS NULL OR p_interest_id<1 THEN
   RAISE EXCEPTION 'Invalid interest action' USING ERRCODE='NS006';
 END IF;
 v_actor:=namma_devanga_matrimony.lock_social_actor(p_user_id,p_session_id,p_environment);
 SELECT i.* INTO v_row FROM namma_devanga_matrimony.member_interests i
 WHERE i.interest_id=p_interest_id AND (i.sender_profile_id=v_actor OR i.recipient_profile_id=v_actor) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Interest not found' USING ERRCODE='NS005'; END IF;
 IF (p_action='WITHDRAW' AND v_row.sender_profile_id<>v_actor) OR
    (p_action IN ('ACCEPT','REJECT') AND v_row.recipient_profile_id<>v_actor) THEN
   RAISE EXCEPTION 'Interest action not permitted' USING ERRCODE='NS007';
 END IF;
 v_next:=CASE p_action WHEN 'ACCEPT' THEN 'ACCEPTED' WHEN 'REJECT' THEN 'REJECTED' ELSE 'WITHDRAWN' END;
 -- Idempotent own retry of the same terminal action; no duplicate email.
 IF v_row.status=v_next THEN
   RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,false,NULL::text;
   RETURN;
 END IF;
 IF v_row.status<>'PENDING' THEN RAISE EXCEPTION 'Interest already resolved' USING ERRCODE='NS004'; END IF;
 -- Accept only another currently visible member. Reject and withdraw remain
 -- possible even if the other member is pending review or unavailable.
 IF p_action='ACCEPT' THEN
   v_email:=namma_devanga_matrimony.lock_social_candidate(v_row.sender_profile_id,p_environment);
   IF NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_profiles p WHERE p.profile_id=v_row.sender_profile_id
    AND p.gender_id=namma_devanga_matrimony.member_discovery_gender(v_actor)) THEN
    RAISE EXCEPTION 'Member unavailable' USING ERRCODE='NS002'; END IF;
 
 END IF;
 v_now:=clock_timestamp();
 UPDATE namma_devanga_matrimony.member_interests AS i SET status=v_next,updated_at=v_now,
   responded_at=CASE WHEN v_next IN ('ACCEPTED','REJECTED') THEN v_now ELSE NULL END,
   withdrawn_at=CASE WHEN v_next='WITHDRAWN' THEN v_now ELSE NULL END
 WHERE i.interest_id=v_row.interest_id RETURNING i.* INTO v_row;
 RETURN QUERY SELECT v_row.interest_id,v_row.status::text,v_row.created_at,v_row.updated_at,true,v_email;
END $$;
CREATE OR REPLACE FUNCTION namma_devanga_matrimony.unlock_member_contact(p_user_id bigint,p_session_id uuid,p_environment text,p_matrimony_id text)
 RETURNS TABLE(subscription_id bigint,phone text,email text,contact_limit integer,contacts_used bigint,newly_unlocked boolean)
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
 DECLARE v_actor bigint; v_target bigint; v_sub bigint; v_limit integer; v_count bigint;
 v_phone text; v_email text; v_now timestamptz; v_new boolean:=false;
 BEGIN
 IF p_matrimony_id IS NULL OR p_matrimony_id !~ '^NDM[0-9]{8,19}$' THEN
   RAISE EXCEPTION 'Invalid target' USING ERRCODE='NS006'; END IF;
 -- Serialize unlocks on viewer and paid term; concurrent clicks cannot overspend.
 v_actor:=namma_devanga_matrimony.lock_social_actor(p_user_id,p_session_id,p_environment);
 SELECT s.subscription_id,s.contact_limit_snapshot INTO v_sub,v_limit
 FROM namma_devanga_matrimony.member_subscriptions s
 WHERE s.profile_id=v_actor AND s.status='ACTIVE' AND s.starts_at<=clock_timestamp()
 AND (s.ends_at IS NULL OR clock_timestamp()<s.ends_at) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Active paid membership required' USING ERRCODE='NM004'; END IF;
 SELECT p.profile_id,u.mobile::text,u.email::text INTO v_target,v_phone,v_email
 FROM namma_devanga_matrimony.member_profiles p JOIN namma_devanga_matrimony.users u ON u.user_id=p.user_id
 WHERE p.matrimony_id=p_matrimony_id AND p.profile_id<>v_actor
 AND p.approval_status='APPROVED' AND p.contact_sharing_enabled
 AND p.gender_id=namma_devanga_matrimony.member_discovery_gender(v_actor)
 AND u.role='MEMBER' AND u.account_status='ACTIVE'
 AND u.email_verified_at IS NOT NULL AND u.mobile_verified_at IS NOT NULL AND u.mobile IS NOT NULL
 AND (p_environment<>'production' OR (u.email_verification_mode='SMTP' AND u.mobile_verification_mode='SMS'))
 AND p.date_of_birth<=((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-interval '18 years')::date
 AND p.date_of_birth>((clock_timestamp() AT TIME ZONE 'Asia/Kolkata')::date-interval '121 years')::date
 FOR SHARE OF p,u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Contact unavailable' USING ERRCODE='NM006'; END IF;
 -- Recheck expiry after locks/waits, including repeat unlocks.
 v_now:=clock_timestamp();
 IF NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_subscriptions s WHERE s.subscription_id=v_sub
   AND s.status='ACTIVE' AND s.starts_at<=v_now AND (s.ends_at IS NULL OR v_now<s.ends_at)) THEN
   RAISE EXCEPTION 'Active paid membership required' USING ERRCODE='NM004'; END IF;
 SELECT count(*) INTO v_count FROM namma_devanga_matrimony.member_contact_unlocks v WHERE v.subscription_id=v_sub;
 IF NOT EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_contact_unlocks v WHERE v.subscription_id=v_sub AND v.target_profile_id=v_target) THEN
   IF v_count>=v_limit THEN RAISE EXCEPTION 'Contact quota reached' USING ERRCODE='NM005'; END IF;
   INSERT INTO namma_devanga_matrimony.member_contact_unlocks(subscription_id,viewer_profile_id,target_profile_id)
   VALUES(v_sub,v_actor,v_target);
   v_count:=v_count+1; v_new:=true;
 END IF;
 RETURN QUERY SELECT v_sub,v_phone,v_email,v_limit,v_count,v_new;
 END $$;

COMMIT;
