// No dependency on JWT, payment credentials or email provider secrets.
function integer(source,key,fallback,min,max){
 const v=source[key]??String(fallback);
 if(typeof v!=="string"||! /^\d+$/.test(v)||!Number.isSafeInteger(Number(v))||Number(v)<min||Number(v)>max)throw new Error("Invalid "+key);
 return Number(v);
}
export function parseLifecycleConfig(source=process.env){
 const enabled=source.LIFECYCLE_WORKER_ENABLED??"true";
 if(!["true","false"].includes(enabled))throw new Error("Invalid LIFECYCLE_WORKER_ENABLED");
 return Object.freeze({enabled:enabled==="true",pollMs:integer(source,"LIFECYCLE_WORKER_POLL_MS",15000,1000,600000),
  batchSize:integer(source,"LIFECYCLE_JOB_BATCH_SIZE",100,1,200),
  maxBatches:integer(source,"LIFECYCLE_MAX_BATCHES_PER_POLL",4,1,10),
  snapshotMs:integer(source,"OPERATIONS_DASHBOARD_REFRESH_MS",900000,60000,3600000),
  statementTimeoutMs:integer(source,"LIFECYCLE_DB_TIMEOUT_MS",30000,5000,120000)});
}
