-- Complete final Batch 10. Run once after Batch 9.
-- Can also archive the original pre-contact Batch 10 when no subscriptions exist.
-- Run as DBA, in namma_matrimony. One transaction, no payment activation.
BEGIN;
DO $$ BEGIN
 IF current_database()<>'namma_matrimony' THEN RAISE EXCEPTION 'Connect to namma_matrimony first.'; END IF;
 IF to_regclass('namma_devanga_matrimony.member_interests') IS NULL OR
    to_regprocedure('namma_devanga_matrimony.lock_social_actor(bigint,uuid,text)') IS NULL OR
    to_regprocedure('namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text)') IS NULL THEN
   RAISE EXCEPTION 'Complete Batch 9 first.';
 END IF;
 IF to_regclass('namma_devanga_matrimony.member_contact_unlocks') IS NOT NULL THEN
   RAISE EXCEPTION 'Revised Batch 10 already installed; use configuration SQL for edits.';
 END IF;
END $$;
SET LOCAL ROLE namma_devanga_owner;

-- Preserve old data if the earlier 010 was installed. No subscriptions could
-- be created via its API. If DBA-created terms exist, stop for manual migration.
DO $$ BEGIN
 IF to_regclass('namma_devanga_matrimony.membership_plans') IS NOT NULL THEN
   IF to_regclass('namma_devanga_matrimony.member_subscriptions') IS NULL OR
      to_regclass('namma_devanga_matrimony.member_profile_daily_views') IS NULL OR
      NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='namma_devanga_matrimony'
       AND table_name='membership_plans' AND column_name='daily_profile_view_limit') THEN
     RAISE EXCEPTION 'Unexpected earlier membership schema; inspect before upgrading.';
   END IF;
   IF EXISTS(SELECT 1 FROM namma_devanga_matrimony.member_subscriptions) THEN
     RAISE EXCEPTION 'Earlier subscription rows exist; migrate purchased terms manually before replacing plan model.';
   END IF;
   -- Archive all prior catalog and view records rather than delete them.
   DROP FUNCTION IF EXISTS namma_devanga_matrimony.authorize_member_profile_view(bigint,uuid,text,text);
   DROP FUNCTION IF EXISTS namma_devanga_matrimony.check_member_interest_entitlement(bigint,timestamptz);
   DROP FUNCTION IF EXISTS namma_devanga_matrimony.effective_member_membership(bigint,timestamptz);
   ALTER TABLE namma_devanga_matrimony.member_subscriptions RENAME TO legacy_member_subscriptions_010;
   ALTER TABLE namma_devanga_matrimony.membership_plans RENAME TO legacy_membership_plans_010;
   ALTER TABLE namma_devanga_matrimony.member_profile_daily_views RENAME TO legacy_member_profile_daily_views_010;
   REVOKE ALL ON namma_devanga_matrimony.legacy_member_subscriptions_010,
      namma_devanga_matrimony.legacy_membership_plans_010,
      namma_devanga_matrimony.legacy_member_profile_daily_views_010 FROM PUBLIC,namma_devanga_app;
 ELSIF to_regclass('namma_devanga_matrimony.member_subscriptions') IS NOT NULL OR
       to_regclass('namma_devanga_matrimony.member_profile_daily_views') IS NOT NULL THEN
   RAISE EXCEPTION 'Incomplete previous Batch 10; inspect before upgrading.';
 END IF;
END $$;

-- Original subscriptions PK/unique index names remain on the archived tables.
-- Explicit NEW constraint/index names avoid collisions.
CREATE TABLE namma_devanga_matrimony.membership_plans (
 plan_id bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME namma_devanga_matrimony.contact_plan_id_seq)
   CONSTRAINT contact_plan_pk PRIMARY KEY,
 plan_code varchar(40) NOT NULL CONSTRAINT contact_plan_code_unique UNIQUE CHECK(plan_code ~ '^[A-Z][A-Z0-9_]{0,39}$'),
 display_name varchar(100) NOT NULL CHECK(btrim(display_name)<>''),
 description jsonb NOT NULL DEFAULT '{"intro":"","highlights":[]}'::jsonb CHECK(jsonb_typeof(description)='object' AND octet_length(description::text)<=12000),
 kind varchar(4) NOT NULL CHECK(kind IN ('FREE','PAID')),
 -- NULL is explicitly not priced; never interpreted as free or purchasable.
 price_paise bigint CHECK(price_paise BETWEEN 0 AND 1000000000),
 currency char(3) NOT NULL DEFAULT 'INR' CHECK(currency='INR'),
 validity_type varchar(16) NOT NULL CHECK(validity_type IN ('FREE','MONTHS','UNTIL_MARRIED')),
 duration_months integer CHECK(duration_months BETWEEN 1 AND 120),
 contact_limit integer NOT NULL CHECK(contact_limit BETWEEN 0 AND 100000),
 relationship_manager boolean NOT NULL DEFAULT false,
 badge_text varchar(60),
 is_published boolean NOT NULL DEFAULT false,
 sort_order integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((kind='FREE' AND plan_code='FREE' AND price_paise IS NOT NULL AND price_paise=0
    AND validity_type='FREE' AND duration_months IS NULL AND contact_limit=0 AND NOT relationship_manager AND NOT is_published)
 OR (kind='PAID' AND plan_code<>'FREE' AND (price_paise IS NULL OR price_paise>0)
    AND ((validity_type='MONTHS' AND duration_months IS NOT NULL) OR
         (validity_type='UNTIL_MARRIED' AND duration_months IS NULL))))
);
-- Prices are integer INR paise. 100 paise = INR 1.
-- One payable price per plan; no discount, offer date or external comparison.
INSERT INTO namma_devanga_matrimony.membership_plans
(plan_code,display_name,description,kind,price_paise,validity_type,duration_months,contact_limit,relationship_manager,badge_text,is_published,sort_order)
VALUES
('FREE','Free membership','{"intro":"Discover compatible Devanga profiles at your own pace.","highlights":[]}',
 'FREE',0,'FREE',NULL,0,false,NULL,false,0),
('THREE_MONTHS','Sangama Gold','{"intro":"Begin your journey towards a meaningful relationship. Discover compatible profiles within our Devanga community.","highlights":["Start your journey at your own pace"]}',
 'PAID',89900,'MONTHS',3,50,false,NULL,true,10),
('SIX_MONTHS','Bandhana Plus','{"intro":"Give meaningful connections more time to grow. Connect with families who share your traditions and values.","highlights":["More time to make a thoughtful choice"]}',
 'PAID',149900,'MONTHS',6,100,false,'More time to connect',true,20),
('ONE_YEAR','Anubandha Premium','{"intro":"Find your ideal life partner with more opportunities, personalised guidance and dedicated support.","highlights":["A thoughtful journey towards togetherness"]}',
 'PAID',199900,'MONTHS',12,200,true,'Personal guidance',true,30),
('UNTIL_MARRIED','Jeevana Sangathi','{"intro":"Your journey, your pace. Continue your search for a lifelong companion without a fixed calendar expiry, until marriage or membership closure.","highlights":["Take time to find your lifelong companion"]}',
 'PAID',299900,'UNTIL_MARRIED',NULL,350,true,'No fixed expiry',true,40);

CREATE TABLE namma_devanga_matrimony.member_subscriptions (
 subscription_id bigint GENERATED ALWAYS AS IDENTITY (SEQUENCE NAME namma_devanga_matrimony.contact_subscription_id_seq)
   CONSTRAINT contact_subscription_pk PRIMARY KEY,
 profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE RESTRICT,
 plan_id bigint NOT NULL REFERENCES namma_devanga_matrimony.membership_plans(plan_id) ON DELETE RESTRICT,
 plan_code_snapshot varchar(40) NOT NULL CHECK(plan_code_snapshot<>'FREE'),
 plan_name_snapshot varchar(100) NOT NULL CHECK(btrim(plan_name_snapshot)<>''),
 price_paise_snapshot bigint NOT NULL CHECK(price_paise_snapshot BETWEEN 1 AND 1000000000),
 currency char(3) NOT NULL DEFAULT 'INR' CHECK(currency='INR'),
 validity_type_snapshot varchar(16) NOT NULL CHECK(validity_type_snapshot IN ('MONTHS','UNTIL_MARRIED')),
 duration_months_snapshot integer CHECK(duration_months_snapshot BETWEEN 1 AND 120),
 contact_limit_snapshot integer NOT NULL CHECK(contact_limit_snapshot BETWEEN 0 AND 100000),
 relationship_manager_snapshot boolean NOT NULL,
 description_snapshot jsonb NOT NULL CHECK(jsonb_typeof(description_snapshot)='object'),
 activation_reference varchar(150) NOT NULL CONSTRAINT contact_subscription_activation_unique UNIQUE CHECK(btrim(activation_reference)<>''),
 source varchar(20) NOT NULL DEFAULT 'VERIFIED_PAYMENT' CHECK(source='VERIFIED_PAYMENT'),
 status varchar(10) NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','EXPIRED','CANCELLED')),
 starts_at timestamptz NOT NULL,
 ends_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 cancelled_at timestamptz,
 CHECK((validity_type_snapshot='MONTHS' AND duration_months_snapshot IS NOT NULL AND ends_at IS NOT NULL
   AND ends_at>starts_at AND ends_at=((starts_at AT TIME ZONE 'Asia/Kolkata')+make_interval(months=>duration_months_snapshot)) AT TIME ZONE 'Asia/Kolkata')
 OR (validity_type_snapshot='UNTIL_MARRIED' AND duration_months_snapshot IS NULL AND ends_at IS NULL AND status<>'EXPIRED')),
 CHECK((status='CANCELLED')=(cancelled_at IS NOT NULL)),
 CONSTRAINT contact_subscription_owner_unique UNIQUE(subscription_id,profile_id)
);
CREATE UNIQUE INDEX contact_subscription_active_idx ON namma_devanga_matrimony.member_subscriptions(profile_id) WHERE status='ACTIVE';
CREATE INDEX contact_subscription_history_idx ON namma_devanga_matrimony.member_subscriptions(profile_id,created_at DESC,subscription_id DESC);
CREATE INDEX contact_subscription_expiry_idx ON namma_devanga_matrimony.member_subscriptions(ends_at,subscription_id) WHERE status='ACTIVE' AND ends_at IS NOT NULL;

-- A contact credit is a DISTINCT target within one paid subscription.
-- No daily profile view ledger is created, nor do normal profile reads write.
CREATE TABLE namma_devanga_matrimony.member_contact_unlocks (
 subscription_id bigint NOT NULL,
 viewer_profile_id bigint NOT NULL,
 target_profile_id bigint NOT NULL REFERENCES namma_devanga_matrimony.member_profiles(profile_id) ON DELETE RESTRICT,
 unlocked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(subscription_id,target_profile_id),
 FOREIGN KEY(subscription_id,viewer_profile_id) REFERENCES namma_devanga_matrimony.member_subscriptions(subscription_id,profile_id) ON DELETE RESTRICT,
 CHECK(viewer_profile_id<>target_profile_id)
);
CREATE INDEX contact_unlock_target_idx ON namma_devanga_matrimony.member_contact_unlocks(target_profile_id);
-- Contact sharing is explicitly opt-in; public biodata consent alone is not
-- treated as consent to disclose private phone/email to another member.
ALTER TABLE namma_devanga_matrimony.member_profiles ADD COLUMN contact_sharing_enabled boolean NOT NULL DEFAULT false,
 ADD COLUMN contact_sharing_updated_at timestamptz;
REVOKE ALL ON namma_devanga_matrimony.membership_plans,namma_devanga_matrimony.member_subscriptions,
 namma_devanga_matrimony.member_contact_unlocks FROM PUBLIC,namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.membership_plans,namma_devanga_matrimony.member_subscriptions,
 namma_devanga_matrimony.member_contact_unlocks TO namma_devanga_app;

CREATE FUNCTION namma_devanga_matrimony.effective_member_membership(p_profile_id bigint,p_at timestamptz)
 RETURNS TABLE(plan_id bigint,plan_code text,display_name text,kind text,price_paise bigint,currency text,
 validity_type text,duration_months integer,contact_limit integer,relationship_manager boolean,description jsonb,
 subscription_id bigint,starts_at timestamptz,ends_at timestamptz)
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $$
 WITH active_term AS (
 SELECT s.plan_id,s.plan_code_snapshot::text AS plan_code,s.plan_name_snapshot::text AS display_name,
 'PAID'::text AS kind,s.price_paise_snapshot AS price_paise,s.currency::text AS currency,
 s.validity_type_snapshot::text AS validity_type,s.duration_months_snapshot AS duration_months,
 s.contact_limit_snapshot AS contact_limit,s.relationship_manager_snapshot AS relationship_manager,
 s.description_snapshot AS description,s.subscription_id,s.starts_at,s.ends_at
 FROM namma_devanga_matrimony.member_subscriptions s
 WHERE s.profile_id=p_profile_id AND s.status='ACTIVE' AND s.starts_at<=p_at
   AND (s.ends_at IS NULL OR p_at<s.ends_at)
 )
 SELECT a.* FROM active_term a
 UNION ALL
 SELECT p.plan_id,p.plan_code::text,p.display_name::text,p.kind::text,p.price_paise,p.currency::text,
 p.validity_type::text,p.duration_months,p.contact_limit,p.relationship_manager,p.description,
 NULL::bigint,NULL::timestamptz,NULL::timestamptz
 FROM namma_devanga_matrimony.membership_plans p WHERE p.plan_code='FREE'
 AND NOT EXISTS(SELECT 1 FROM active_term);
$$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.effective_member_membership(bigint,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.effective_member_membership(bigint,timestamptz) TO namma_devanga_app;

CREATE FUNCTION namma_devanga_matrimony.set_member_contact_sharing(p_user_id bigint,p_session_id uuid,p_environment text,p_enabled boolean)
 RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
 DECLARE v_actor bigint;
 BEGIN
 IF p_enabled IS NULL THEN RAISE EXCEPTION 'Invalid contact sharing input' USING ERRCODE='NS006'; END IF;
 v_actor:=namma_devanga_matrimony.lock_social_actor(p_user_id,p_session_id,p_environment);
 UPDATE namma_devanga_matrimony.member_profiles SET contact_sharing_enabled=p_enabled,contact_sharing_updated_at=clock_timestamp()
 WHERE profile_id=v_actor;
 RETURN p_enabled;
 END $$;
REVOKE ALL ON FUNCTION namma_devanga_matrimony.set_member_contact_sharing(bigint,uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.set_member_contact_sharing(bigint,uuid,text,boolean) TO namma_devanga_app;

CREATE FUNCTION namma_devanga_matrimony.unlock_member_contact(p_user_id bigint,p_session_id uuid,p_environment text,p_matrimony_id text)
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
REVOKE ALL ON FUNCTION namma_devanga_matrimony.unlock_member_contact(bigint,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.unlock_member_contact(bigint,uuid,text,text) TO namma_devanga_app;

-- Restore exactly the Batch 9 send-interest behavior: no membership limit.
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
REVOKE ALL ON FUNCTION namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION namma_devanga_matrimony.send_member_interest(bigint,uuid,text,text) TO namma_devanga_app;


-- Shared authoritative payable price projection. The future trusted
-- checkout must read the server-side paise amount, not an amount from React.
-- INR is a computed numeric display value, never separately stored.
CREATE VIEW namma_devanga_matrimony.membership_plan_prices AS
 SELECT p.plan_id,p.plan_code,p.display_name,p.description,p.kind,p.currency,
  p.validity_type,p.duration_months,p.contact_limit,p.relationship_manager,
  p.badge_text,p.is_published,p.sort_order,p.price_paise,
  round(p.price_paise::numeric/100,2) AS payable_inr
 FROM namma_devanga_matrimony.membership_plans p;
REVOKE ALL ON namma_devanga_matrimony.membership_plan_prices FROM PUBLIC,namma_devanga_app;
GRANT SELECT ON namma_devanga_matrimony.membership_plan_prices TO namma_devanga_app;

COMMIT;
