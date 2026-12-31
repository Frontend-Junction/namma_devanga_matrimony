import pg from "pg";
import {env} from "./environment.js";
// Called only by separate worker process. In production inject the password
// into the worker service, not the public HTTP process.
export function createPaymentWorkerPool(source=process.env){
 const user=source.PAYMENT_WORKER_DB_USER??"namma_devanga_payment_worker";
 const password=source.PAYMENT_WORKER_DB_PASSWORD;
 if(user!=="namma_devanga_payment_worker"||user===env.DB_USER||typeof password!=="string"||
 !password.trim()||password===env.DB_PASSWORD)throw new Error("Configure the separate restricted payment worker DB role.");
 const pool=new pg.Pool({host:env.DB_HOST,port:env.DB_PORT,database:env.DB_NAME,user,password,
 ssl:env.DB_SSL?{rejectUnauthorized:true}:false,max:2,connectionTimeoutMillis:5000,
 idleTimeoutMillis:30000,application_name:"namma_devanga_payment_worker"});
 pool.on("error",()=>console.error("Payment DB pool error."));
 return pool;
}
