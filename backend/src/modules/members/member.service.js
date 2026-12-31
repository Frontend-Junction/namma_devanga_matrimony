import { AppError } from "../../utils/apiResponse.js";
import { withTransaction } from "../../utils/transaction.js";
import { resolveMasters } from "../biodata/biodata.masters.js";
import { resolveCriteria } from "./member.validation.js";
import * as defaultRepo from "./member.repository.js";

const missing=()=>new AppError("Profile or photo not found.",404,"PROFILE_NOT_FOUND");
const invalidSession=()=>new AppError("A current approved member session is required.",401,"INVALID_SESSION");
function mapError(error){
  const errors={
    MB001:[401,"INVALID_SESSION","A current approved member session is required."],
    MB002:[409,"PROFILE_REVISION_CHANGED","Your profile changed. Reload it before editing."],
    MB003:[400,"INVALID_PHOTO_SET","Invalid retained photo or upload reference."],
    MB004:[400,"INVALID_MEMBER_INPUT","Invalid profile edit."],
    "23514":[400,"INVALID_MEMBER_INPUT","Profile or photo set failed validation."],
    "23503":[400,"INVALID_MEMBER_INPUT","A selected database option is no longer available."],
    "40001":[409,"RETRY_OPERATION","Concurrent update detected. Reload and retry."],
    "40P01":[409,"RETRY_OPERATION","Concurrent update detected. Reload and retry."],
  };
  if(Object.hasOwn(errors,error?.code)){
    const [status,code,message]=errors[error.code];return new AppError(message,status,code);
  }
  return error;
}

export function createMemberService({pool,environment,repo=defaultRepo,criteriaResolver=resolveCriteria,masterResolver=resolveMasters}){
  async function session(auth,work,{snapshot=true}={}){
    if(auth?.role!=="MEMBER"||!auth.userId||!auth.sessionId)throw new AppError("Member permission required.",403,"FORBIDDEN");
    const actor={userId:auth.userId,sessionId:auth.sessionId,environment};
    try{
      return await withTransaction(pool,async db=>{
        if(snapshot)await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
        const viewer=await repo.getViewer(db,actor);
        if(!viewer)throw invalidSession();
        return await work(db,viewer,actor);
      });
    }catch(error){throw mapError(error);}
  }
  const required=x=>{if(!x)throw missing();return x;};
  const saved=row=>({criteria:row?.criteria??{},updatedAt:row?.updated_at??null});
  return {
    getOwn:auth=>session(auth,async(db,viewer)=>required(await repo.ownProfile(db,viewer))),
    ownPhoto:(auth,id)=>session(auth,async(db,viewer)=>required(await repo.ownPhoto(db,viewer,id))),
    browse:(auth,page)=>session(auth,(db,viewer)=>repo.browse(db,viewer,environment,{},page)),
    detail:(auth,id)=>session(auth,async(db,viewer)=>required(await repo.browseDetail(db,viewer,environment,id))),
    photo:(auth,id,photoId)=>session(auth,async(db,viewer)=>required(await repo.browsePhoto(db,viewer,environment,id,photoId))),
    search:(auth,input)=>session(auth,async(db,viewer,actor)=>{
      const resolved=await criteriaResolver(db,input.criteria);
      const result=await repo.browse(db,viewer,environment,resolved,input);
      const preference=input.save?saved(await repo.saveSearch(db,actor,resolved.canonical)):null;
      return {...result,criteria:resolved.canonical,savedSearch:preference};
    }),
    getSaved:auth=>session(auth,async(db,viewer,actor)=>saved(await repo.getSavedSearch(db,actor))),
    save:(auth,criteria)=>session(auth,async(db,viewer,actor)=>{
      const resolved=await criteriaResolver(db,criteria);
      return saved(await repo.saveSearch(db,actor,resolved.canonical));
    }),
    clear:auth=>session(auth,async(db,viewer,actor)=>{await repo.clearSearch(db,actor); return saved(null);}),
    edit:(auth,input,uploads)=>session(auth,async(db,viewer,actor)=>{
      if(String(viewer.revision)!==input.revision)throw new AppError("Your profile changed. Reload it before editing.",409,"PROFILE_REVISION_CHANGED");
      // The privileged DB function independently rechecks session/ownership,
      // optimistic revision and photo constraints under locks.
      const resolved=await masterResolver(db,input);
      return repo.submitEdit(db,actor,input,resolved,uploads);
    },{snapshot:false}),
  };
}
