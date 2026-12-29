-- Batch 6: atomic biodata/profile registration. Run once as PostgreSQL administrator,
-- connected to namma_matrimony, after Batch 5 migrations 002 and 003.
BEGIN;
DO $$ BEGIN
 IF current_database() <> 'namma_matrimony' THEN
  RAISE EXCEPTION 'Connect to namma_matrimony first.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

CREATE TABLE namma_devanga_matrimony.member_profiles (
  profile_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL UNIQUE REFERENCES namma_devanga_matrimony.users(user_id) ON DELETE CASCADE,
  matrimony_id text GENERATED ALWAYS AS ('NDM' || lpad(profile_id::text, greatest(8, length(profile_id::text)), '0')) STORED UNIQUE,
  approval_status varchar(10) NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING','APPROVED','REJECTED')),
  reviewed_by bigint REFERENCES namma_devanga_matrimony.users(user_id),
  reviewed_at timestamptz,
  review_reason varchar(500),
  consent_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  consent_version varchar(30) NOT NULL DEFAULT 'registration-v1',
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  profile_for_id integer NOT NULL REFERENCES shared.profile_created_by(id),
  profile_for_other varchar(150),
  full_name varchar(100) NOT NULL,
  date_of_birth date NOT NULL,
  time_of_birth time,
  place_of_birth varchar(150) NOT NULL,
  gender_id integer NOT NULL REFERENCES shared.genders(id),
  caste_id integer NOT NULL REFERENCES namma_devanga_matrimony.castes(id),
  caste_other varchar(150),
  sub_community varchar(150) NOT NULL,
  marital_status_id integer NOT NULL REFERENCES shared.marital_statuses(id),
  marital_status_other varchar(150),
  height_id integer NOT NULL REFERENCES shared.height_options(id),
  height_other varchar(150),
  weight numeric(6,2) CHECK (weight > 0 AND weight <= 9999),
  weight_unit_id integer REFERENCES shared.weight_units(id),
  weight_unit_other varchar(150),
  physical_status_id integer NOT NULL REFERENCES shared.physical_statuses(id),
  mother_tongue_id integer NOT NULL REFERENCES shared.languages(id),
  mother_tongue_other varchar(150),
  gotra varchar(120),
  nakshatra_id integer REFERENCES shared.nakshatras(id),
  nakshatra_other varchar(150),
  rashi_id integer REFERENCES shared.rashis(id),
  rashi_other varchar(150),
  kuja_dosham_id integer REFERENCES shared.kuja_dosham_options(id),
  bedagu varchar(120),
  kuladevaru varchar(150),
  eating_habits_id integer REFERENCES shared.eating_habits(id),
  smoking_habits_id integer REFERENCES shared.smoking_habits(id),
  drinking_habits_id integer REFERENCES shared.drinking_habits(id),
  native_state_id integer NOT NULL REFERENCES shared.states(id),
  native_state_other varchar(150),
  native_district_id integer NOT NULL REFERENCES shared.districts(id),
  native_district_other varchar(150),
  current_city varchar(150) NOT NULL,
  about_me varchar(1500) NOT NULL,
  CHECK ((approval_status = 'PENDING' AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_reason IS NULL) OR (approval_status IN ('APPROVED','REJECTED') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)),
  CHECK (approval_status <> 'REJECTED' OR nullif(btrim(review_reason), '') IS NOT NULL),
  CHECK ((weight IS NULL) = (weight_unit_id IS NULL))
);

GRANT SELECT ON namma_devanga_matrimony.member_profiles TO namma_devanga_app;
GRANT INSERT (user_id, profile_for_id, profile_for_other, full_name, date_of_birth, time_of_birth, place_of_birth, gender_id, caste_id, caste_other, sub_community, marital_status_id, marital_status_other, height_id, height_other, weight, weight_unit_id, weight_unit_other, physical_status_id, mother_tongue_id, mother_tongue_other, gotra, nakshatra_id, nakshatra_other, rashi_id, rashi_other, kuja_dosham_id, bedagu, kuladevaru, eating_habits_id, smoking_habits_id, drinking_habits_id, native_state_id, native_state_other, native_district_id, native_district_other, current_city, about_me) ON namma_devanga_matrimony.member_profiles TO namma_devanga_app;

CREATE TABLE namma_devanga_matrimony.member_education (
  profile_id bigint PRIMARY KEY REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
  education_id integer NOT NULL REFERENCES shared.qualifications(id),
  education_other varchar(150),
  course_id integer REFERENCES shared.courses(id),
  course_other varchar(150),
  institution varchar(180),
  employment_status_id integer NOT NULL REFERENCES shared.employment_statuses(id),
  employment_status_other varchar(150),
  employment_sector_id integer REFERENCES shared.employment_sectors(id),
  employment_sector_other varchar(150),
  occupation varchar(150),
  employer varchar(150),
  work_location varchar(150),
  annual_income_id integer REFERENCES shared.income_ranges(id),
  annual_income_other varchar(150),
  citizenship varchar(100)
);

GRANT SELECT ON namma_devanga_matrimony.member_education TO namma_devanga_app;
GRANT INSERT (profile_id, education_id, education_other, course_id, course_other, institution, employment_status_id, employment_status_other, employment_sector_id, employment_sector_other, occupation, employer, work_location, annual_income_id, annual_income_other, citizenship) ON namma_devanga_matrimony.member_education TO namma_devanga_app;

CREATE TABLE namma_devanga_matrimony.member_family (
  profile_id bigint PRIMARY KEY REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
  father_name varchar(100),
  father_occupation varchar(120),
  mother_name varchar(100),
  mother_occupation varchar(120),
  family_type_id integer REFERENCES shared.family_types(id),
  family_type_other varchar(150),
  family_location varchar(150),
  native_village varchar(150),
  siblings varchar(150),
  brothers_count_id integer REFERENCES shared.sibling_counts(id),
  brothers_count_other varchar(150),
  sisters_count_id integer REFERENCES shared.sibling_counts(id),
  sisters_count_other varchar(150),
  married_brothers_count_id integer REFERENCES shared.married_sibling_counts(id),
  married_sisters_count_id integer REFERENCES shared.married_sibling_counts(id),
  family_about varchar(1000)
);

GRANT SELECT ON namma_devanga_matrimony.member_family TO namma_devanga_app;
GRANT INSERT (profile_id, father_name, father_occupation, mother_name, mother_occupation, family_type_id, family_type_other, family_location, native_village, siblings, brothers_count_id, brothers_count_other, sisters_count_id, sisters_count_other, married_brothers_count_id, married_sisters_count_id, family_about) ON namma_devanga_matrimony.member_family TO namma_devanga_app;

CREATE TABLE namma_devanga_matrimony.member_partner_preferences (
  profile_id bigint PRIMARY KEY REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
  partner_age_min_id integer REFERENCES shared.age_options(id),
  partner_age_max_id integer REFERENCES shared.age_options(id),
  partner_height_min_id integer REFERENCES shared.height_options(id),
  partner_height_max_id integer REFERENCES shared.height_options(id),
  partner_qualification_id integer REFERENCES shared.qualifications(id),
  partner_qualification_other varchar(150),
  partner_education varchar(150),
  partner_location varchar(150),
  partner_sub_community varchar(150),
  partner_expectations varchar(1000),
  partner_caste_id integer REFERENCES namma_devanga_matrimony.castes(id),
  partner_caste_other varchar(150),
  partner_marital_status_id integer REFERENCES shared.marital_statuses(id),
  partner_marital_status_other varchar(150),
  partner_mother_tongue_id integer REFERENCES shared.languages(id),
  partner_mother_tongue_other varchar(150),
  partner_employment_status_id integer REFERENCES shared.employment_statuses(id),
  partner_employment_status_other varchar(150),
  partner_employment_sector_id integer REFERENCES shared.employment_sectors(id),
  partner_employment_sector_other varchar(150),
  partner_annual_income_id integer REFERENCES shared.income_ranges(id),
  partner_annual_income_other varchar(150),
  partner_native_state_id integer REFERENCES shared.states(id),
  partner_native_state_other varchar(150),
  partner_native_district_id integer REFERENCES shared.districts(id),
  partner_native_district_other varchar(150),
  partner_occupation varchar(120),
  partner_eating_habits_id integer REFERENCES shared.eating_habits(id),
  partner_smoking_habits_id integer REFERENCES shared.smoking_habits(id),
  partner_drinking_habits_id integer REFERENCES shared.drinking_habits(id)
);

GRANT SELECT ON namma_devanga_matrimony.member_partner_preferences TO namma_devanga_app;
GRANT INSERT (profile_id, partner_age_min_id, partner_age_max_id, partner_height_min_id, partner_height_max_id, partner_qualification_id, partner_qualification_other, partner_education, partner_location, partner_sub_community, partner_expectations, partner_caste_id, partner_caste_other, partner_marital_status_id, partner_marital_status_other, partner_mother_tongue_id, partner_mother_tongue_other, partner_employment_status_id, partner_employment_status_other, partner_employment_sector_id, partner_employment_sector_other, partner_annual_income_id, partner_annual_income_other, partner_native_state_id, partner_native_state_other, partner_native_district_id, partner_native_district_other, partner_occupation, partner_eating_habits_id, partner_smoking_habits_id, partner_drinking_habits_id) ON namma_devanga_matrimony.member_partner_preferences TO namma_devanga_app;


CREATE TABLE namma_devanga_matrimony.member_profile_languages (
  profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
  language_id integer NOT NULL REFERENCES shared.languages(id),
  language_other varchar(150),
  PRIMARY KEY (profile_id, language_id)
);
CREATE TABLE namma_devanga_matrimony.member_profile_photos (
  photo_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 3),
  is_primary boolean NOT NULL,
  mime_type varchar(20) NOT NULL CHECK (mime_type IN ('image/jpeg','image/png')),
  image_data bytea NOT NULL CHECK (octet_length(image_data) BETWEEN 1 AND 5242880),
  width integer NOT NULL CHECK (width BETWEEN 1 AND 2400),
  height integer NOT NULL CHECK (height BETWEEN 1 AND 2400),
  size_bytes integer GENERATED ALWAYS AS (octet_length(image_data)) STORED,
  created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(profile_id, position)
);
CREATE UNIQUE INDEX member_one_primary_photo_idx
 ON namma_devanga_matrimony.member_profile_photos(profile_id) WHERE is_primary;

-- Deferred checks allow the profile and its photos to be inserted in one transaction.
-- Future photo-edit API must lock the profile row and edit photos atomically.
CREATE FUNCTION namma_devanga_matrimony.check_member_photo_set() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE pid bigint; n bigint; primary_count bigint;
BEGIN
  FOR pid IN SELECT DISTINCT x FROM unnest(ARRAY[
    CASE WHEN TG_OP <> 'INSERT' THEN OLD.profile_id ELSE NULL END,
    CASE WHEN TG_OP <> 'DELETE' THEN NEW.profile_id ELSE NULL END
  ]::bigint[]) AS entry(x) WHERE x IS NOT NULL LOOP
    IF EXISTS (SELECT 1 FROM namma_devanga_matrimony.member_profiles WHERE profile_id=pid) THEN
      SELECT count(*), count(*) FILTER (WHERE is_primary) INTO n, primary_count
      FROM namma_devanga_matrimony.member_profile_photos WHERE profile_id=pid;
      IF n NOT BETWEEN 1 AND 3 OR primary_count <> 1 THEN
        RAISE EXCEPTION 'Profile must have one to three photos and exactly one primary photo' USING ERRCODE='23514';
      END IF;
    END IF;
  END LOOP;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER member_profile_photo_required
 AFTER INSERT ON namma_devanga_matrimony.member_profiles DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.check_member_photo_set();
CREATE CONSTRAINT TRIGGER member_photo_set_valid
 AFTER INSERT OR UPDATE OR DELETE ON namma_devanga_matrimony.member_profile_photos DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION namma_devanga_matrimony.check_member_photo_set();

CREATE INDEX member_approval_created_idx ON namma_devanga_matrimony.member_profiles(approval_status, created_at);
CREATE INDEX member_approved_search_idx ON namma_devanga_matrimony.member_profiles(gender_id, caste_id, date_of_birth)
 WHERE approval_status='APPROVED';
GRANT SELECT, INSERT ON namma_devanga_matrimony.member_profile_languages TO namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.member_profile_photos TO namma_devanga_app;
GRANT INSERT (profile_id, position, is_primary, mime_type, image_data, width, height)
 ON namma_devanga_matrimony.member_profile_photos TO namma_devanga_app;
GRANT USAGE ON SEQUENCE namma_devanga_matrimony.member_profiles_profile_id_seq,
 namma_devanga_matrimony.member_profile_photos_photo_id_seq TO namma_devanga_app;
COMMIT;
