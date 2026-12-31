import {withTransaction} from "../../utils/transaction.js";
import * as repoDefault from "./payment.repository.js";
import {assertCanCreate} from "./payment.validation.js";
export function createPaymentService({pool,config,repo=repoDefault}){
 return {
  options:async auth=>{
   await repo.viewer(pool,auth,config.environment);
   try{assertCanCreate(config,auth.userId);}catch{return {purchaseAvailable:false,upi:false,cards:false,environment:config.mode};}
   return repo.settings(pool,config);
  },
  create:async(auth,input)=>{
   assertCanCreate(config,auth.userId);
   return withTransaction(pool,async db=>{
    const v=await repo.viewer(db,auth,config.environment);
    const id=await repo.reserve(db,auth,v,config,input);
    return repo.myOrder(db,v,config,id);
   });
  },
  get:async(auth,id)=>repo.myOrder(pool,await repo.viewer(pool,auth,config.environment),config,id),
  history:async(auth,size,cursor)=>repo.history(pool,await repo.viewer(pool,auth,config.environment),config,size,cursor)
 };
}
