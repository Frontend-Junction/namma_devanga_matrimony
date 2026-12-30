SELECT current_database() AS database_name,
 to_regclass('namma_devanga_matrimony.contact_enquiries') IS NOT NULL AS migration_014,
 NOT has_table_privilege('namma_devanga_app','namma_devanga_matrimony.contact_enquiries','SELECT') AS private_table,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.submit_contact_enquiry(text,text,text,text,text)','EXECUTE') AS submit_allowed,
 has_function_privilege('namma_devanga_app','namma_devanga_matrimony.list_contact_enquiries(bigint,uuid,text,boolean,text,bigint,integer)','EXECUTE') AS guarded_list_allowed;
