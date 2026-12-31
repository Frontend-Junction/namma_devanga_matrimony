// No SMTP, SMS, gateway calls or real member data. --db reads only templates
// from the configured development database; default/--sample works offline.
import { mkdtemp,writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EVENT_CODES,sampleTemplate,loadTemplate,renderEmail,escapeHtml } from "../src/modules/notifications/emailTemplates.js";
import { previewData } from "../src/modules/notifications/emailPreviewData.js";
let pool,closeDatabase;
try{
 const args=process.argv.slice(2);
 if(args.length>1||args.some(a=>!["--db","--sample"].includes(a)))throw Error("Usage: node scripts/preview-email-templates.mjs [--sample|--db]");
 const useDb=args[0]==="--db";
 let origin="http://localhost:5173",brand="Namma Devanga Matrimony";
 if(useDb){
  const {env}=await import("../src/config/environment.js");
  if(env.NODE_ENV==="production"||env.EMAIL_MODE!=="console")throw Error("Database preview requires non-production NODE_ENV and EMAIL_MODE=console.");
  ({default:pool,closeDatabase}=await import("../src/config/database.js"));
  origin=env.FRONTEND_URL;brand=env.EMAIL_FROM_NAME;
 }
 const dir=await mkdtemp(join(tmpdir(),"namma-devanga-email-previews-"));
 const links=[];
 for(const code of EVENT_CODES){
  const template=useDb?await loadTemplate(pool,code):sampleTemplate(code);
  const message=renderEmail(template,previewData[code],{origin,brand});
  const htmlName=code+".html",textName=code+".txt";
  await writeFile(join(dir,htmlName),message.html,{encoding:"utf8",mode:0o600});
  await writeFile(join(dir,textName),"Subject: "+message.subject+"\n\n"+message.text,{encoding:"utf8",mode:0o600});
  links.push('<li style="padding:9px 0"><a href="'+htmlName+'">'+escapeHtml(code.replaceAll("_"," "))+'</a> &nbsp; <a href="'+textName+'">Plain text</a>'+ (useDb?' &nbsp; (DB v'+escapeHtml(template.version)+')':"")+"</li>");
 }
 const index='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Email template previews</title><body style="font:16px Arial;max-width:760px;margin:30px auto;padding:20px;background:#f7f4ee;color:#601b35"><h1>Namma Devanga Matrimony — Email previews</h1><p>Fictional preview data only. No email was sent. Source: '+(useDb?"development database":"bundled templates")+'. Links are illustrative; frontend routes may not exist yet.</p><ol>'+links.join("")+'</ol></body></html>';
 await writeFile(join(dir,"index.html"),index,{encoding:"utf8",mode:0o600});
 console.log("Rendered "+links.length+" HTML + plain-text previews. No provider calls or charges.");
 console.log("Open in browser: "+join(dir,"index.html"));
}catch(error){console.error("Preview failed:",error?.code??error.message);process.exitCode=1;}
finally{if(closeDatabase)await closeDatabase();}
