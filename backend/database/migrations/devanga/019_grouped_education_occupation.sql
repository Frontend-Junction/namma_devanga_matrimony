BEGIN;
DO $$ BEGIN IF current_database() <> 'namma_matrimony' THEN RAISE EXCEPTION 'Connect to namma_matrimony first.'; END IF; END $$;
SET LOCAL ROLE namma_shared_owner;
ALTER TABLE shared.qualifications ADD COLUMN IF NOT EXISTS category varchar(100),
 ADD COLUMN IF NOT EXISTS legacy_level_id integer REFERENCES shared.qualifications(id);
UPDATE shared.qualifications SET category=CASE WHEN code='OTHER' THEN 'Other qualification' ELSE 'General qualification levels' END,
 sort_order=CASE WHEN code='OTHER' THEN 9999 ELSE 8000+id END WHERE legacy_level_id IS NULL AND category IS NULL;
WITH seed(code,name,category,level,sort_order,requires_other) AS (VALUES
 ('DEG_PH_D','Ph.D.','Doctorates & fellowships','DOCTORATE',10,false),
 ('DEG_D_SC','D.Sc.','Doctorates & fellowships','DOCTORATE',11,false),
 ('DEG_D_LITT','D.Litt.','Doctorates & fellowships','DOCTORATE',12,false),
 ('DEG_DM','DM','Doctorates & fellowships','SUPER_SPECIALITY',13,false),
 ('DEG_POSTDOCTORAL_FELLOW','Postdoctoral fellow','Doctorates & fellowships','POSTDOCTORAL',14,false),
 ('DEG_FELLOW_OF_NATIONAL_BOARD_FNB','Fellow of National Board (FNB)','Doctorates & fellowships','SUPER_SPECIALITY',15,false),
 ('DEG_DRNB','DrNB','Doctorates & fellowships','SUPER_SPECIALITY',16,false),
 ('DEG_OTHER_DOCTORATE_FELLOWSHIP','Other doctorate / fellowship','Doctorates & fellowships','DOCTORATE',17,true),
 ('DEG_IAS','IAS','Civil services / professional service','PROFESSIONAL_QUALIFICATION',110,false),
 ('DEG_IPS','IPS','Civil services / professional service','PROFESSIONAL_QUALIFICATION',111,false),
 ('DEG_IRS','IRS','Civil services / professional service','PROFESSIONAL_QUALIFICATION',112,false),
 ('DEG_IES','IES','Civil services / professional service','PROFESSIONAL_QUALIFICATION',113,false),
 ('DEG_IFS','IFS','Civil services / professional service','PROFESSIONAL_QUALIFICATION',114,false),
 ('DEG_OTHER_SERVICE_QUALIFICATION','Other service qualification','Civil services / professional service','PROFESSIONAL_QUALIFICATION',115,true),
 ('DEG_CA','CA','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',210,false),
 ('DEG_CMA_ICWA','CMA / ICWA','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',211,false),
 ('DEG_CS','CS','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',212,false),
 ('DEG_CFA_CHARTERED_FINANCIAL_ANALYST','CFA (Chartered Financial Analyst)','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',213,false),
 ('DEG_ACCA','ACCA','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',214,false),
 ('DEG_CPA','CPA','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',215,false),
 ('DEG_FRM','FRM','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',216,false),
 ('DEG_CFP','CFP','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',217,false),
 ('DEG_CIMA','CIMA','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',218,false),
 ('DEG_AMIE','AMIE','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',219,false),
 ('DEG_OTHER_FINANCE_QUALIFICATION','Other finance qualification','Finance & professional qualifications','PROFESSIONAL_QUALIFICATION',220,true),
 ('DEG_M_PHIL','M.Phil.','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',310,false),
 ('DEG_M_COM','M.Com.','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',311,false),
 ('DEG_M_SC','M.Sc.','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',312,false),
 ('DEG_M_A','M.A.','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',313,false),
 ('DEG_M_ED','M.Ed.','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',314,false),
 ('DEG_MLIS','MLIS','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',315,false),
 ('DEG_MSW','MSW','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',316,false),
 ('DEG_MFA','MFA','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',317,false),
 ('DEG_M_DES','M.Des.','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',318,false),
 ('DEG_M_SC_AGRICULTURE','M.Sc. Agriculture','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',319,false),
 ('DEG_OTHER_MASTER_S_ARTS_SCIENCE_COMMERCE','Other master’s – Arts / Science / Commerce','Masters – Arts, Science, Commerce & Design','MASTERS_DEGREE',320,true),
 ('DEG_M_S_ENGINEERING','M.S. (Engineering)','Masters – Engineering & Computers','MASTERS_DEGREE',410,false),
 ('DEG_M_ARCH','M.Arch.','Masters – Engineering & Computers','MASTERS_DEGREE',411,false),
 ('DEG_MCA','MCA','Masters – Engineering & Computers','MASTERS_DEGREE',412,false),
 ('DEG_PGDCA','PGDCA','Masters – Engineering & Computers','POSTGRADUATE_DIPLOMA',413,false),
 ('DEG_M_E','M.E.','Masters – Engineering & Computers','MASTERS_DEGREE',414,false),
 ('DEG_M_TECH','M.Tech.','Masters – Engineering & Computers','MASTERS_DEGREE',415,false),
 ('DEG_M_SC_IT_COMPUTER_SCIENCE','M.Sc. IT / Computer Science','Masters – Engineering & Computers','MASTERS_DEGREE',416,false),
 ('DEG_M_PLAN','M.Plan.','Masters – Engineering & Computers','MASTERS_DEGREE',417,false),
 ('DEG_OTHER_MASTER_S_ENGINEERING_COMPUTERS','Other master’s – Engineering / Computers','Masters – Engineering & Computers','MASTERS_DEGREE',418,true),
 ('DEG_M_L','M.L.','Masters – Legal','MASTERS_DEGREE',510,false),
 ('DEG_LL_M','LL.M.','Masters – Legal','MASTERS_DEGREE',511,false),
 ('DEG_OTHER_MASTER_S_LEGAL','Other master’s – Legal','Masters – Legal','MASTERS_DEGREE',512,true),
 ('DEG_MHM_HOTEL_MANAGEMENT','MHM (Hotel Management)','Masters – Management','MASTERS_DEGREE',610,false),
 ('DEG_MBA','MBA','Masters – Management','MASTERS_DEGREE',611,false),
 ('DEG_PGDM','PGDM','Masters – Management','POSTGRADUATE_DIPLOMA',612,false),
 ('DEG_MHRM_HUMAN_RESOURCE_MANAGEMENT','MHRM (Human Resource Management)','Masters – Management','MASTERS_DEGREE',613,false),
 ('DEG_MFM_FINANCIAL_MANAGEMENT','MFM (Financial Management)','Masters – Management','MASTERS_DEGREE',614,false),
 ('DEG_MHA_MHM_HOSPITAL_ADMINISTRATION','MHA / MHM (Hospital Administration)','Masters – Management','MASTERS_DEGREE',615,false),
 ('DEG_OTHER_MASTER_S_MANAGEMENT','Other master’s – Management','Masters – Management','MASTERS_DEGREE',616,true),
 ('DEG_MD_MS_MEDICAL','MD / MS (Medical)','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',710,false),
 ('DEG_MDS','MDS','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',711,false),
 ('DEG_MVSC','MVSc','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',712,false),
 ('DEG_MCH','MCh','Masters – Medicine, Dental & Surgery','SUPER_SPECIALITY',713,false),
 ('DEG_DNB','DNB','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',714,false),
 ('DEG_MPT','MPT','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',715,false),
 ('DEG_M_PHARM','M.Pharm.','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',716,false),
 ('DEG_M_SC_NURSING','M.Sc. Nursing','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',717,false),
 ('DEG_MPH','MPH','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',718,false),
 ('DEG_OTHER_MASTER_S_MEDICINE','Other master’s – Medicine','Masters – Medicine, Dental & Surgery','MASTERS_DEGREE',719,true),
 ('DEG_B_PHIL','B.Phil.','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',810,false),
 ('DEG_B_COM','B.Com.','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',811,false),
 ('DEG_B_SC','B.Sc.','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',812,false),
 ('DEG_B_A','B.A.','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',813,false),
 ('DEG_B_ED','B.Ed.','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',814,false),
 ('DEG_AVIATION_DEGREE','Aviation degree','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',815,false),
 ('DEG_BFA','BFA','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',816,false),
 ('DEG_BLIS','BLIS','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',817,false),
 ('DEG_BSW','BSW','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',818,false),
 ('DEG_BMM','BMM','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',819,false),
 ('DEG_BFT','BFT','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',820,false),
 ('DEG_B_DES','B.Des.','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',821,false),
 ('DEG_B_SC_AGRICULTURE','B.Sc. Agriculture','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',822,false),
 ('DEG_OTHER_BACHELOR_S_ARTS_SCIENCE_COMMERCE','Other bachelor’s – Arts / Science / Commerce','Bachelors – Arts, Science, Commerce & Design','BACHELORS_DEGREE',823,true),
 ('DEG_BCA','BCA','Bachelors – Engineering & Computers','BACHELORS_DEGREE',910,false),
 ('DEG_AERONAUTICAL_ENGINEERING','Aeronautical Engineering','Bachelors – Engineering & Computers','BACHELORS_DEGREE',911,false),
 ('DEG_B_ARCH','B.Arch.','Bachelors – Engineering & Computers','BACHELORS_DEGREE',912,false),
 ('DEG_B_PLAN','B.Plan.','Bachelors – Engineering & Computers','BACHELORS_DEGREE',913,false),
 ('DEG_B_E','B.E.','Bachelors – Engineering & Computers','BACHELORS_DEGREE',914,false),
 ('DEG_B_TECH','B.Tech.','Bachelors – Engineering & Computers','BACHELORS_DEGREE',915,false),
 ('DEG_B_SC_IT_COMPUTER_SCIENCE','B.Sc. IT / Computer Science','Bachelors – Engineering & Computers','BACHELORS_DEGREE',916,false),
 ('DEG_B_S_ENGINEERING','B.S. (Engineering)','Bachelors – Engineering & Computers','BACHELORS_DEGREE',917,false),
 ('DEG_OTHER_BACHELOR_S_ENGINEERING_COMPUTERS','Other bachelor’s – Engineering / Computers','Bachelors – Engineering & Computers','BACHELORS_DEGREE',918,true),
 ('DEG_BGL','BGL','Bachelors – Legal','BACHELORS_DEGREE',1010,false),
 ('DEG_B_L','B.L.','Bachelors – Legal','BACHELORS_DEGREE',1011,false),
 ('DEG_LL_B','LL.B.','Bachelors – Legal','BACHELORS_DEGREE',1012,false),
 ('DEG_OTHER_BACHELOR_S_LEGAL','Other bachelor’s – Legal','Bachelors – Legal','BACHELORS_DEGREE',1013,true),
 ('DEG_BHM_HOTEL_MANAGEMENT','BHM (Hotel Management)','Bachelors – Management','BACHELORS_DEGREE',1110,false),
 ('DEG_BBA','BBA','Bachelors – Management','BACHELORS_DEGREE',1111,false),
 ('DEG_BFM_FINANCIAL_MANAGEMENT','BFM (Financial Management)','Bachelors – Management','BACHELORS_DEGREE',1112,false),
 ('DEG_BHA_BHM_HOSPITAL_ADMINISTRATION','BHA / BHM (Hospital Administration)','Bachelors – Management','BACHELORS_DEGREE',1113,false),
 ('DEG_OTHER_BACHELOR_S_MANAGEMENT','Other bachelor’s – Management','Bachelors – Management','BACHELORS_DEGREE',1114,true),
 ('DEG_MBBS','MBBS','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1210,false),
 ('DEG_BDS','BDS','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1211,false),
 ('DEG_BVSC','BVSc','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1212,false),
 ('DEG_BHMS','BHMS','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1213,false),
 ('DEG_BAMS','BAMS','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1214,false),
 ('DEG_BSMS','BSMS','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1215,false),
 ('DEG_BUMS','BUMS','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1216,false),
 ('DEG_BPT','BPT','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1217,false),
 ('DEG_B_PHARM','B.Pharm.','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1218,false),
 ('DEG_B_SC_NURSING','B.Sc. Nursing','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1219,false),
 ('DEG_BNYS','BNYS','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1220,false),
 ('DEG_PHARM_D','Pharm.D.','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1221,false),
 ('DEG_OTHER_BACHELOR_S_MEDICINE','Other bachelor’s – Medicine','Bachelors – Medicine, Dental & Healthcare','BACHELORS_DEGREE',1222,true),
 ('DEG_ITI_TRADE_SCHOOL','ITI / Trade school','Diploma, vocational & technical training','ITI_DIPLOMA',1310,false),
 ('DEG_DIPLOMA','Diploma','Diploma, vocational & technical training','ITI_DIPLOMA',1311,false),
 ('DEG_POLYTECHNIC','Polytechnic','Diploma, vocational & technical training','ITI_DIPLOMA',1312,false),
 ('DEG_D_PHARM','D.Pharm.','Diploma, vocational & technical training','ITI_DIPLOMA',1313,false),
 ('DEG_GNM_ANM','GNM / ANM','Diploma, vocational & technical training','ITI_DIPLOMA',1314,false),
 ('DEG_OTHER_DIPLOMA','Other diploma','Diploma, vocational & technical training','ITI_DIPLOMA',1315,true),
 ('DEG_SSLC_CLASS_10','SSLC / Class 10','Secondary & higher secondary','SCHOOL_EDUCATION',1410,false),
 ('DEG_BELOW_CLASS_10','Below Class 10','Secondary & higher secondary','SCHOOL_EDUCATION',1411,false),
 ('DEG_PUC_CLASS_12','PUC / Class 12','Secondary & higher secondary','PUC_HIGHER_SECONDARY',1412,false))
INSERT INTO shared.qualifications(code,name,category,legacy_level_id,sort_order,requires_other)
SELECT s.code,s.name,s.category,l.id,s.sort_order,s.requires_other FROM seed s JOIN shared.qualifications l ON l.code=s.level
ON CONFLICT(code) DO NOTHING;

-- Preserve original course IDs, and explicitly associate compatible degree choices.
CREATE TABLE IF NOT EXISTS shared.qualification_course_links (
 qualification_id integer NOT NULL REFERENCES shared.qualifications(id),
 course_id integer NOT NULL REFERENCES shared.courses(id),
 PRIMARY KEY(qualification_id,course_id)
);
WITH seed(degree_code,level_code,prefix) AS (VALUES
 ('DEG_PH_D','DOCTORATE','PH_D'),
 ('DEG_D_SC','DOCTORATE','D_SC'),
 ('DEG_D_LITT','DOCTORATE','D_LITT'),
 ('DEG_DM','SUPER_SPECIALITY','DM'),
 ('DEG_POSTDOCTORAL_FELLOW','POSTDOCTORAL','POSTDOCTORAL_RESEARCH_FELLOWSHIP'),
 ('DEG_POSTDOCTORAL_FELLOW','POSTDOCTORAL','PDF_IN'),
 ('DEG_FELLOW_OF_NATIONAL_BOARD_FNB','SUPER_SPECIALITY','FNB'),
 ('DEG_DRNB','SUPER_SPECIALITY','DRNB'),
 ('DEG_IAS','PROFESSIONAL_QUALIFICATION','IAS'),
 ('DEG_IPS','PROFESSIONAL_QUALIFICATION','IPS'),
 ('DEG_IRS','PROFESSIONAL_QUALIFICATION','IRS'),
 ('DEG_IES','PROFESSIONAL_QUALIFICATION','IES'),
 ('DEG_IFS','PROFESSIONAL_QUALIFICATION','IFS'),
 ('DEG_CA','PROFESSIONAL_QUALIFICATION','CA'),
 ('DEG_CMA_ICWA','PROFESSIONAL_QUALIFICATION','CMA'),
 ('DEG_CMA_ICWA','PROFESSIONAL_QUALIFICATION','ICWA'),
 ('DEG_CS','PROFESSIONAL_QUALIFICATION','CS'),
 ('DEG_CFA_CHARTERED_FINANCIAL_ANALYST','PROFESSIONAL_QUALIFICATION','CFA'),
 ('DEG_ACCA','PROFESSIONAL_QUALIFICATION','ACCA'),
 ('DEG_CPA','PROFESSIONAL_QUALIFICATION','CPA'),
 ('DEG_FRM','PROFESSIONAL_QUALIFICATION','FRM'),
 ('DEG_CFP','PROFESSIONAL_QUALIFICATION','CFP'),
 ('DEG_CIMA','PROFESSIONAL_QUALIFICATION','CIMA'),
 ('DEG_AMIE','PROFESSIONAL_QUALIFICATION','AMIE'),
 ('DEG_M_PHIL','MASTERS_DEGREE','M_PHIL'),
 ('DEG_M_COM','MASTERS_DEGREE','M_COM'),
 ('DEG_M_SC','MASTERS_DEGREE','M_SC'),
 ('DEG_M_A','MASTERS_DEGREE','MA'),
 ('DEG_M_ED','MASTERS_DEGREE','M_ED'),
 ('DEG_MLIS','MASTERS_DEGREE','MLIS'),
 ('DEG_MLIS','MASTERS_DEGREE','M_LIB'),
 ('DEG_MSW','MASTERS_DEGREE','MSW'),
 ('DEG_MFA','MASTERS_DEGREE','MFA'),
 ('DEG_M_DES','MASTERS_DEGREE','M_DES'),
 ('DEG_M_SC_AGRICULTURE','MASTERS_DEGREE','M_SC_AGRICULTURE'),
 ('DEG_M_S_ENGINEERING','MASTERS_DEGREE','M_S_ENGINEERING'),
 ('DEG_M_S_ENGINEERING','MASTERS_DEGREE','MS_ENGINEERING'),
 ('DEG_M_ARCH','MASTERS_DEGREE','M_ARCH'),
 ('DEG_MCA','MASTERS_DEGREE','MCA'),
 ('DEG_PGDCA','POSTGRADUATE_DIPLOMA','PGDCA'),
 ('DEG_M_E','MASTERS_DEGREE','M_E_M_TECH'),
 ('DEG_M_E','MASTERS_DEGREE','M_E'),
 ('DEG_M_TECH','MASTERS_DEGREE','M_E_M_TECH'),
 ('DEG_M_TECH','MASTERS_DEGREE','M_TECH'),
 ('DEG_M_SC_IT_COMPUTER_SCIENCE','MASTERS_DEGREE','M_SC_COMPUTER_SCIENCE'),
 ('DEG_M_SC_IT_COMPUTER_SCIENCE','MASTERS_DEGREE','M_SC_INFORMATION_TECHNOLOGY'),
 ('DEG_M_SC_IT_COMPUTER_SCIENCE','MASTERS_DEGREE','M_SC_IT'),
 ('DEG_M_PLAN','MASTERS_DEGREE','M_PLAN'),
 ('DEG_M_L','MASTERS_DEGREE','M_L'),
 ('DEG_LL_M','MASTERS_DEGREE','LLM'),
 ('DEG_LL_M','MASTERS_DEGREE','LL_M'),
 ('DEG_MHM_HOTEL_MANAGEMENT','MASTERS_DEGREE','MHM'),
 ('DEG_MBA','MASTERS_DEGREE','MBA'),
 ('DEG_PGDM','POSTGRADUATE_DIPLOMA','PGDM'),
 ('DEG_MHRM_HUMAN_RESOURCE_MANAGEMENT','MASTERS_DEGREE','MHRM'),
 ('DEG_MFM_FINANCIAL_MANAGEMENT','MASTERS_DEGREE','MFM'),
 ('DEG_MHA_MHM_HOSPITAL_ADMINISTRATION','MASTERS_DEGREE','MHA'),
 ('DEG_MD_MS_MEDICAL','MASTERS_DEGREE','MD'),
 ('DEG_MD_MS_MEDICAL','MASTERS_DEGREE','MS'),
 ('DEG_MDS','MASTERS_DEGREE','MDS'),
 ('DEG_MVSC','MASTERS_DEGREE','MVSC'),
 ('DEG_MVSC','MASTERS_DEGREE','M_V_SC'),
 ('DEG_MCH','SUPER_SPECIALITY','M_CH'),
 ('DEG_DNB','MASTERS_DEGREE','DNB'),
 ('DEG_MPT','MASTERS_DEGREE','MPT'),
 ('DEG_M_PHARM','MASTERS_DEGREE','M_PHARM'),
 ('DEG_M_SC_NURSING','MASTERS_DEGREE','M_SC_NURSING'),
 ('DEG_MPH','MASTERS_DEGREE','MPH'),
 ('DEG_B_PHIL','BACHELORS_DEGREE','B_PHIL'),
 ('DEG_B_COM','BACHELORS_DEGREE','B_COM'),
 ('DEG_B_SC','BACHELORS_DEGREE','B_SC'),
 ('DEG_B_A','BACHELORS_DEGREE','BA'),
 ('DEG_B_ED','BACHELORS_DEGREE','B_ED'),
 ('DEG_AVIATION_DEGREE','BACHELORS_DEGREE','B_SC_AVIATION'),
 ('DEG_AVIATION_DEGREE','BACHELORS_DEGREE','BBA_AVIATION'),
 ('DEG_BFA','BACHELORS_DEGREE','BFA'),
 ('DEG_BLIS','BACHELORS_DEGREE','BLIS'),
 ('DEG_BLIS','BACHELORS_DEGREE','B_LIB'),
 ('DEG_BSW','BACHELORS_DEGREE','BSW'),
 ('DEG_BMM','BACHELORS_DEGREE','BMM'),
 ('DEG_BFT','BACHELORS_DEGREE','BFT'),
 ('DEG_B_DES','BACHELORS_DEGREE','B_DES'),
 ('DEG_B_SC_AGRICULTURE','BACHELORS_DEGREE','B_SC_AGRICULTURE'),
 ('DEG_BCA','BACHELORS_DEGREE','BCA'),
 ('DEG_AERONAUTICAL_ENGINEERING','BACHELORS_DEGREE','B_E_B_TECH_AERONAUTICAL'),
 ('DEG_B_ARCH','BACHELORS_DEGREE','B_ARCH'),
 ('DEG_B_PLAN','BACHELORS_DEGREE','B_PLAN'),
 ('DEG_B_E','BACHELORS_DEGREE','B_E_B_TECH'),
 ('DEG_B_TECH','BACHELORS_DEGREE','B_E_B_TECH'),
 ('DEG_B_SC_IT_COMPUTER_SCIENCE','BACHELORS_DEGREE','B_SC_COMPUTER_SCIENCE'),
 ('DEG_B_SC_IT_COMPUTER_SCIENCE','BACHELORS_DEGREE','B_SC_INFORMATION_TECHNOLOGY'),
 ('DEG_B_S_ENGINEERING','BACHELORS_DEGREE','B_S_ENGINEERING'),
 ('DEG_BGL','BACHELORS_DEGREE','BGL'),
 ('DEG_B_L','BACHELORS_DEGREE','B_L'),
 ('DEG_LL_B','BACHELORS_DEGREE','LLB'),
 ('DEG_LL_B','BACHELORS_DEGREE','LL_B'),
 ('DEG_BHM_HOTEL_MANAGEMENT','BACHELORS_DEGREE','BHM'),
 ('DEG_BBA','BACHELORS_DEGREE','BBA'),
 ('DEG_BFM_FINANCIAL_MANAGEMENT','BACHELORS_DEGREE','BFM'),
 ('DEG_BHA_BHM_HOSPITAL_ADMINISTRATION','BACHELORS_DEGREE','BHA'),
 ('DEG_MBBS','BACHELORS_DEGREE','MBBS'),
 ('DEG_BDS','BACHELORS_DEGREE','BDS'),
 ('DEG_BVSC','BACHELORS_DEGREE','BVSC'),
 ('DEG_BVSC','BACHELORS_DEGREE','B_V_SC'),
 ('DEG_BHMS','BACHELORS_DEGREE','BHMS'),
 ('DEG_BAMS','BACHELORS_DEGREE','BAMS'),
 ('DEG_BSMS','BACHELORS_DEGREE','BSMS'),
 ('DEG_BUMS','BACHELORS_DEGREE','BUMS'),
 ('DEG_BPT','BACHELORS_DEGREE','BPT'),
 ('DEG_B_PHARM','BACHELORS_DEGREE','B_PHARM'),
 ('DEG_B_SC_NURSING','BACHELORS_DEGREE','B_SC_NURSING'),
 ('DEG_BNYS','BACHELORS_DEGREE','BNYS'),
 ('DEG_PHARM_D','BACHELORS_DEGREE','PHARM_D'),
 ('DEG_ITI_TRADE_SCHOOL','ITI_DIPLOMA','ITI'),
 ('DEG_DIPLOMA','ITI_DIPLOMA','DIPLOMA'),
 ('DEG_POLYTECHNIC','ITI_DIPLOMA','DIPLOMA'),
 ('DEG_POLYTECHNIC','ITI_DIPLOMA','POLYTECHNIC'),
 ('DEG_D_PHARM','ITI_DIPLOMA','DIPLOMA_IN_PHARMACY'),
 ('DEG_GNM_ANM','ITI_DIPLOMA','GNM'),
 ('DEG_GNM_ANM','ITI_DIPLOMA','ANM'),
 ('DEG_GNM_ANM','ITI_DIPLOMA','DIPLOMA_IN_NURSING'),
 ('DEG_SSLC_CLASS_10','SCHOOL_EDUCATION','CLASS_10'),
 ('DEG_BELOW_CLASS_10','SCHOOL_EDUCATION','BELOW_CLASS_10'),
 ('DEG_BELOW_CLASS_10','SCHOOL_EDUCATION','PRIMARY_SCHOOL'),
 ('DEG_BELOW_CLASS_10','SCHOOL_EDUCATION','MIDDLE_SCHOOL'),
 ('DEG_BELOW_CLASS_10','SCHOOL_EDUCATION','CLASS_8'),
 ('DEG_BELOW_CLASS_10','SCHOOL_EDUCATION','CLASS_9'),
 ('DEG_PUC_CLASS_12','PUC_HIGHER_SECONDARY','*'))
INSERT INTO shared.qualification_course_links(qualification_id,course_id)
SELECT q.id,c.id FROM seed s JOIN shared.qualifications q ON q.code=s.degree_code
 JOIN shared.qualifications l ON l.code=s.level_code
 JOIN shared.courses c ON c.qualification_id=l.id
 WHERE NOT c.requires_other AND (s.prefix='*' OR c.code=s.prefix OR left(c.code,length(s.prefix)+1)=s.prefix||'_')
 -- Nursing/agriculture/IT have separate degree entries; a broad B.Sc./M.Sc. can still describe them.
ON CONFLICT DO NOTHING;
-- A degree with no branch can be selected without inventing a specialization.
INSERT INTO shared.courses(qualification_id,code,name,sort_order,requires_other)
SELECT id,'GENERAL','General / Not applicable – '||name,9000,false FROM shared.qualifications WHERE legacy_level_id IS NOT NULL
ON CONFLICT DO NOTHING;
INSERT INTO shared.courses(qualification_id,code,name,sort_order,requires_other)
SELECT id,'OTHER','Other – '||name,9999,true FROM shared.qualifications WHERE legacy_level_id IS NOT NULL
ON CONFLICT DO NOTHING;
-- Both API and validators use the same relationship. Old course parent stays unchanged.
CREATE OR REPLACE VIEW shared.qualification_course_options AS
 SELECT qualification_id, id AS course_id FROM shared.courses
 UNION SELECT qualification_id,course_id FROM shared.qualification_course_links;
GRANT SELECT ON shared.qualification_course_links,shared.qualification_course_options TO namma_devanga_app,namma_devanga_owner;

WITH seed(code,category,sort_order) AS (VALUES
 ('CLERK','Administration',15),
 ('HORTICULTURIST','Agriculture',111),
 ('ARCHITECT','Architecture & Design',310),
 ('INTERIOR_DESIGNER','Architecture & Design',311),
 ('CHARTERED_ACCOUNTANT','Banking & Finance',410),
 ('COMPANY_SECRETARY','Banking & Finance',411),
 ('AUDITOR','Banking & Finance',414),
 ('FASHION_DESIGNER','Beauty & Fashion',510),
 ('HAIR_STYLIST','Beauty & Fashion',512),
 ('CONSULTANT','Corporate Professionals',811),
 ('CONTENT_WRITER','Corporate Professionals',820),
 ('RESEARCH_SCHOLAR','Education & Training',1015),
 ('CIVIL_ENGINEER','Engineering',1110),
 ('PRODUCT_MANAGER','IT & Software',1312),
 ('PROJECT_MANAGER','IT & Software',1313),
 ('PROGRAM_MANAGER','IT & Software',1314),
 ('ANIMATOR','IT & Software',1315),
 ('UI_UX_DESIGNER','IT & Software',1317),
 ('DATA_ANALYST','IT & Software',1320),
 ('DATA_SCIENTIST','IT & Software',1321),
 ('NETWORK_ENGINEER','IT & Software',1322),
 ('PHARMACIST','Healthcare',1613),
 ('PHYSIOTHERAPIST','Healthcare',1614),
 ('MEDICAL_REPRESENTATIVE','Healthcare',1620),
 ('JOURNALIST','Media & Entertainment',1710),
 ('ARTIST','Media & Entertainment',1717),
 ('DOCTOR','Doctor',2110),
 ('DENTIST','Doctor',2111),
 ('SURGEON','Doctor',2112),
 ('VETERINARY_DOCTOR','Doctor',2113),
 ('TECHNICIAN','Other professions',2210),
 ('STUDENT','Other professions',2212),
 ('LIBRARIAN','Other professions',2213),
 ('RETIRED','Other professions',2215),
 ('DRIVER','Other professions',2232),
 ('MUSICIAN','Other professions',2235),
 ('SURVEYOR','Other professions',2237),
 ('TAILOR','Other professions',2238))
UPDATE shared.occupations o SET category=s.category,sort_order=s.sort_order FROM seed s WHERE o.code=s.code;
INSERT INTO shared.occupations(code,name,category,aliases,sort_order,requires_other) VALUES
 ('ROLE_MANAGER','Manager','Administration','',10,false),
 ('ROLE_SUPERVISOR','Supervisor','Administration','',11,false),
 ('ROLE_OFFICER','Officer','Administration','',12,false),
 ('ROLE_ADMINISTRATIVE_PROFESSIONAL','Administrative Professional','Administration','',13,false),
 ('ROLE_EXECUTIVE','Executive','Administration','',14,false),
 ('ROLE_HUMAN_RESOURCES_PROFESSIONAL','Human Resources Professional','Administration','',16,false),
 ('ROLE_SECRETARY_FRONT_OFFICE','Secretary / Front Office','Administration','',17,false),
 ('ROLE_AGRICULTURE_FARMING_PROFESSIONAL','Agriculture & Farming Professional','Agriculture','',110,false),
 ('ROLE_PILOT','Pilot','Aviation','',210,false),
 ('ROLE_AIR_HOSTESS_FLIGHT_ATTENDANT','Air Hostess / Flight Attendant','Aviation','',211,false),
 ('ROLE_AIRLINE_PROFESSIONAL','Airline Professional','Aviation','',212,false),
 ('ROLE_ACCOUNTS_FINANCE_PROFESSIONAL','Accounts / Finance Professional','Banking & Finance','',412,false),
 ('ROLE_BANKING_SERVICE_PROFESSIONAL','Banking Service Professional','Banking & Finance','',413,false),
 ('ROLE_FINANCIAL_ACCOUNTANT','Financial Accountant','Banking & Finance','',415,false),
 ('ROLE_FINANCIAL_ANALYST_PLANNING','Financial Analyst / Planning','Banking & Finance','',416,false),
 ('ROLE_INVESTMENT_PROFESSIONAL','Investment Professional','Banking & Finance','',417,false),
 ('ROLE_BEAUTICIAN','Beautician','Beauty & Fashion','',511,false),
 ('ROLE_JEWELLERY_DESIGNER','Jewellery Designer','Beauty & Fashion','',513,false),
 ('ROLE_DESIGNER_OTHERS','Designer (others)','Beauty & Fashion','',514,false),
 ('ROLE_MAKEUP_ARTIST','Makeup Artist','Beauty & Fashion','',515,false),
 ('ROLE_BPO_KPO_ITES_PROFESSIONAL','BPO / KPO / ITES Professional','BPO & Customer Service','',610,false),
 ('ROLE_CUSTOMER_SERVICE_PROFESSIONAL','Customer Service Professional','BPO & Customer Service','',611,false),
 ('ROLE_CIVIL_SERVICES_IAS_IES_IFS_IPS_IRS','Civil Services (IAS / IES / IFS / IPS / IRS)','Civil Services','',710,false),
 ('ROLE_ANALYST','Analyst','Corporate Professionals','',810,false),
 ('ROLE_CORPORATE_COMMUNICATION','Corporate Communication','Corporate Professionals','',812,false),
 ('ROLE_CORPORATE_PLANNING','Corporate Planning','Corporate Professionals','',813,false),
 ('ROLE_MARKETING_PROFESSIONAL','Marketing Professional','Corporate Professionals','',814,false),
 ('ROLE_OPERATIONS_MANAGEMENT','Operations Management','Corporate Professionals','',815,false),
 ('ROLE_SALES_PROFESSIONAL','Sales Professional','Corporate Professionals','',816,false),
 ('ROLE_SENIOR_MANAGER_MANAGER','Senior Manager / Manager','Corporate Professionals','',817,false),
 ('ROLE_SUBJECT_MATTER_EXPERT','Subject Matter Expert','Corporate Professionals','',818,false),
 ('ROLE_BUSINESS_DEVELOPMENT_PROFESSIONAL','Business Development Professional','Corporate Professionals','',819,false),
 ('ROLE_ARMY','Army','Defence','',910,false),
 ('ROLE_NAVY','Navy','Defence','',911,false),
 ('ROLE_DEFENCE_SERVICES_OTHERS','Defence Services (Others)','Defence','',912,false),
 ('ROLE_AIR_FORCE','Air Force','Defence','',913,false),
 ('ROLE_PARAMILITARY','Paramilitary','Defence','',914,false),
 ('ROLE_PROFESSOR_LECTURER','Professor / Lecturer','Education & Training','',1010,false),
 ('ROLE_TEACHING_ACADEMICIAN','Teaching / Academician','Education & Training','',1011,false),
 ('ROLE_EDUCATION_PROFESSIONAL','Education Professional','Education & Training','',1012,false),
 ('ROLE_TRAINING_PROFESSIONAL','Training Professional','Education & Training','',1013,false),
 ('ROLE_RESEARCH_ASSISTANT','Research Assistant','Education & Training','',1014,false),
 ('ROLE_ELECTRONICS_TELECOM_ENGINEER','Electronics / Telecom Engineer','Engineering','',1111,false),
 ('ROLE_MECHANICAL_PRODUCTION_ENGINEER','Mechanical / Production Engineer','Engineering','',1112,false),
 ('ROLE_QUALITY_ASSURANCE_ENGINEER_NON_IT','Quality Assurance Engineer - Non IT','Engineering','',1113,false),
 ('ROLE_ENGINEER_NON_IT','Engineer - Non IT','Engineering','',1114,false),
 ('ROLE_ENGINEERING_DESIGNER','Engineering Designer','Engineering','',1115,false),
 ('ROLE_PRODUCT_MANAGER_NON_IT','Product Manager - Non IT','Engineering','',1116,false),
 ('ROLE_PROJECT_MANAGER_NON_IT','Project Manager - Non IT','Engineering','',1117,false),
 ('ROLE_HOTEL_HOSPITALITY_PROFESSIONAL','Hotel / Hospitality Professional','Hospitality','',1210,false),
 ('ROLE_RESTAURANT_CATERING_PROFESSIONAL','Restaurant / Catering Professional','Hospitality','',1211,false),
 ('ROLE_CHEF_COOK','Chef / Cook','Hospitality','',1212,false),
 ('ROLE_SOFTWARE_PROFESSIONAL','Software Professional','IT & Software','',1310,false),
 ('ROLE_HARDWARE_PROFESSIONAL','Hardware Professional','IT & Software','',1311,false),
 ('ROLE_CYBER_NETWORK_SECURITY','Cyber / Network Security','IT & Software','',1316,false),
 ('ROLE_WEB_GRAPHIC_DESIGNER','Web / Graphic Designer','IT & Software','',1318,false),
 ('ROLE_SOFTWARE_CONSULTANT','Software Consultant','IT & Software','',1319,false),
 ('ROLE_QUALITY_ASSURANCE_ENGINEER','Quality Assurance Engineer','IT & Software','',1323,false),
 ('ROLE_LAWYER_LEGAL_PROFESSIONAL','Lawyer & Legal Professional','Legal','',1410,false),
 ('ROLE_LEGAL_ASSISTANT','Legal Assistant','Legal','',1411,false),
 ('ROLE_LAW_ENFORCEMENT_OFFICER','Law Enforcement Officer','Police / Law Enforcement','',1510,false),
 ('ROLE_POLICE','Police','Police / Law Enforcement','',1511,false),
 ('ROLE_HEALTHCARE_PROFESSIONAL','Healthcare Professional','Healthcare','',1610,false),
 ('ROLE_PARAMEDICAL_PROFESSIONAL','Paramedical Professional','Healthcare','',1611,false),
 ('ROLE_NURSE','Nurse','Healthcare','',1612,false),
 ('ROLE_PSYCHOLOGIST','Psychologist','Healthcare','',1615,false),
 ('ROLE_THERAPIST','Therapist','Healthcare','',1616,false),
 ('ROLE_MEDICAL_TRANSCRIPTIONIST','Medical Transcriptionist','Healthcare','',1617,false),
 ('ROLE_DIETICIAN_NUTRITIONIST','Dietician / Nutritionist','Healthcare','',1618,false),
 ('ROLE_LAB_TECHNICIAN','Lab Technician','Healthcare','',1619,false),
 ('ROLE_MEDIA_PROFESSIONAL','Media Professional','Media & Entertainment','',1711,false),
 ('ROLE_ENTERTAINMENT_PROFESSIONAL','Entertainment Professional','Media & Entertainment','',1712,false),
 ('ROLE_EVENT_MANAGEMENT_PROFESSIONAL','Event Management Professional','Media & Entertainment','',1713,false),
 ('ROLE_ADVERTISING_PR_PROFESSIONAL','Advertising / PR Professional','Media & Entertainment','',1714,false),
 ('ROLE_MEDIA_DESIGNER','Media Designer','Media & Entertainment','',1715,false),
 ('ROLE_ACTOR_MODEL','Actor / Model','Media & Entertainment','',1716,false),
 ('ROLE_MARINER_MERCHANT_NAVY','Mariner / Merchant Navy','Merchant Navy','',1810,false),
 ('ROLE_SAILOR','Sailor','Merchant Navy','',1811,false),
 ('ROLE_SCIENTIST_RESEARCHER','Scientist / Researcher','Science & Research','',1910,false),
 ('ROLE_CXO_PRESIDENT_DIRECTOR_CHAIRMAN','CXO / President, Director, Chairman','Senior Management','',2010,false),
 ('ROLE_VP_AVP_GM_DGM_AGM','VP / AVP / GM / DGM / AGM','Senior Management','',2011,false),
 ('ROLE_ARTS_CRAFTSMAN','Arts & Craftsman','Other professions','',2211,false),
 ('ROLE_BUSINESS_OWNER_ENTREPRENEUR','Business Owner / Entrepreneur','Other professions','',2214,false),
 ('ROLE_TRANSPORTATION_LOGISTICS_PROFESSIONAL','Transportation / Logistics Professional','Other professions','',2216,false),
 ('ROLE_AGENT_BROKER_TRADER','Agent / Broker / Trader','Other professions','',2217,false),
 ('ROLE_CONTRACTOR','Contractor','Other professions','',2218,false),
 ('ROLE_FITNESS_PROFESSIONAL','Fitness Professional','Other professions','',2219,false),
 ('ROLE_SECURITY_PROFESSIONAL','Security Professional','Other professions','',2220,false),
 ('ROLE_SOCIAL_WORKER_VOLUNTEER_NGO','Social Worker / Volunteer / NGO','Other professions','',2221,false),
 ('ROLE_SPORTSPERSON','Sportsperson','Other professions','',2222,false),
 ('ROLE_TRAVEL_PROFESSIONAL','Travel Professional','Other professions','',2223,false),
 ('ROLE_SINGER','Singer','Other professions','',2224,false),
 ('ROLE_WRITER','Writer','Other professions','',2225,false),
 ('ROLE_POLITICIAN','Politician','Other professions','',2226,false),
 ('ROLE_ASSOCIATE','Associate','Other professions','',2227,false),
 ('ROLE_BUILDER','Builder','Other professions','',2228,false),
 ('ROLE_CHEMIST','Chemist','Other professions','',2229,false),
 ('ROLE_CNC_OPERATOR','CNC Operator','Other professions','',2230,false),
 ('ROLE_DISTRIBUTOR','Distributor','Other professions','',2231,false),
 ('ROLE_FREELANCER','Freelancer','Other professions','',2233,false),
 ('ROLE_MECHANIC','Mechanic','Other professions','',2234,false),
 ('ROLE_PHOTO_VIDEOGRAPHER','Photo / Videographer','Other professions','',2236,false),
 ('ROLE_NOT_WORKING','Not working','Other professions','',2239,false)
ON CONFLICT DO NOTHING;
-- Explicit synonyms for common broad occupations, without making an entire category equivalent.
WITH seed(code,aliases) AS (VALUES
 ('ROLE_SOFTWARE_PROFESSIONAL','Software Engineer,Software Developer,Application Developer,Programmer,Frontend Developer,Backend Developer,Full Stack Developer,Software Architect,Embedded Software Engineer,Mobile App Developer,Android Developer,iOS Developer'),
 ('ROLE_TEACHING_ACADEMICIAN','Teacher,Primary Teacher,High School Teacher,Lecturer,Assistant Professor,Associate Professor,Professor,Physical Education Teacher'),
 ('ROLE_PROFESSOR_LECTURER','Professor,Lecturer,Assistant Professor,Associate Professor'),
 ('ROLE_BANKING_SERVICE_PROFESSIONAL','Banker,Bank Manager,Bank Officer,Bank Clerk'),
 ('ROLE_ACCOUNTS_FINANCE_PROFESSIONAL','Accountant,Accounts Executive,Financial Accountant,Finance Manager,Financial Analyst'),
 ('ROLE_MECHANICAL_PRODUCTION_ENGINEER','Mechanical Engineer,Production Engineer'),
 ('ROLE_CIVIL_SERVICES_IAS_IES_IFS_IPS_IRS','IAS Officer,IPS Officer,IRS Officer,IFS Officer,IES Officer'),
 ('ROLE_CYBER_NETWORK_SECURITY','Cyber Security Analyst,Information Security Analyst,Network Security Engineer')
)
UPDATE shared.occupations o SET aliases=s.aliases FROM seed s WHERE o.code=s.code AND o.aliases='';
-- Align the existing detailed titles with the newly grouped families too.
UPDATE shared.occupations SET category=CASE category
 WHEN 'IT / Technology' THEN 'IT & Software'
 WHEN 'Engineering / Manufacturing' THEN 'Engineering'
 WHEN 'Banking / Finance / Law' THEN 'Banking & Finance'
 WHEN 'Education / Research' THEN 'Education & Training'
 WHEN 'Government / Defence' THEN 'Government & Public Services'
 WHEN 'Management / Office' THEN 'Corporate Professionals'
 WHEN 'Media / Hospitality / Services' THEN 'Media, hospitality & services'
 WHEN 'Medicine / Healthcare' THEN 'Healthcare'
 WHEN 'Other status' THEN 'Other professions'
 WHEN 'Textile / Agriculture / Trades' THEN 'Textiles, agriculture & trades'
 ELSE category END
 WHERE category IN ('IT / Technology','Engineering / Manufacturing','Banking / Finance / Law','Education / Research','Government / Defence','Management / Office','Media / Hospitality / Services','Medicine / Healthcare','Other status','Textile / Agriculture / Trades');
-- Same "Other" ID as batch 22. Put it last.
UPDATE shared.occupations SET sort_order=9999,category='Other professions' WHERE requires_other;
RESET ROLE;
SET LOCAL ROLE namma_devanga_owner;
ALTER TABLE namma_devanga_matrimony.member_education
 ADD COLUMN IF NOT EXISTS education_detail varchar(180),
 ADD COLUMN IF NOT EXISTS occupation_detail varchar(150);
GRANT INSERT(education_detail,occupation_detail) ON namma_devanga_matrimony.member_education TO namma_devanga_app;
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

  INSERT INTO namma_devanga_matrimony.member_partner_preferences (profile_id,partner_age_min_id,partner_age_max_id,partner_height_min_id,partner_height_max_id,partner_qualification_id,partner_qualification_other,partner_education,partner_location,partner_sub_community,partner_expectations,partner_caste_id,partner_caste_other,partner_marital_status_id,partner_marital_status_other,partner_mother_tongue_id,partner_mother_tongue_other,partner_employment_status_id,partner_employment_status_other,partner_employment_sector_id,partner_employment_sector_other,partner_annual_income_id,partner_annual_income_other,partner_native_state_id,partner_native_state_other,partner_native_district_id,partner_native_district_other,partner_occupation,partner_eating_habits_id,partner_smoking_habits_id,partner_drinking_habits_id,partner_physical_status_id,partner_nakshatra_id,partner_nakshatra_other,partner_kuja_dosham_id,partner_citizenship_id,partner_citizenship_other,partner_qualification_ids,partner_qualifications_other,partner_course_ids,partner_courses_other,partner_occupation_ids,partner_occupations_other)
    SELECT v_profile.profile_id,x.partner_age_min_id,x.partner_age_max_id,x.partner_height_min_id,x.partner_height_max_id,x.partner_qualification_id,x.partner_qualification_other,x.partner_education,x.partner_location,x.partner_sub_community,x.partner_expectations,x.partner_caste_id,x.partner_caste_other,x.partner_marital_status_id,x.partner_marital_status_other,x.partner_mother_tongue_id,x.partner_mother_tongue_other,x.partner_employment_status_id,x.partner_employment_status_other,x.partner_employment_sector_id,x.partner_employment_sector_other,x.partner_annual_income_id,x.partner_annual_income_other,x.partner_native_state_id,x.partner_native_state_other,x.partner_native_district_id,x.partner_native_district_other,x.partner_occupation,x.partner_eating_habits_id,x.partner_smoking_habits_id,x.partner_drinking_habits_id,x.partner_physical_status_id,x.partner_nakshatra_id,x.partner_nakshatra_other,x.partner_kuja_dosham_id,x.partner_citizenship_id,x.partner_citizenship_other,x.partner_qualification_ids,x.partner_qualifications_other,x.partner_course_ids,x.partner_courses_other,x.partner_occupation_ids,x.partner_occupations_other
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
COMMIT;
