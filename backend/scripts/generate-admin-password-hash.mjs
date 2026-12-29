// Offline helper only. Never inserts a user, opens a database, or logs plaintext.
import { hashPassword } from "../src/utils/password.js";
import { prompts } from "./terminal-prompts.mjs";

const p=prompts();
try {
  const password=await p.secret("New admin password (minimum 10 characters, hidden): ");
  const confirm=await p.secret("Confirm admin password (hidden): ");
  if(password!==confirm)throw new Error("Passwords do not match.");
  if([...password].length<10||Buffer.byteLength(password,"utf8")>128||!password.trim()||password.includes("\0")){
    throw new Error("Password must contain at least 10 characters and at most 128 UTF-8 bytes.");
  }
  const hash=await hashPassword(password);
  console.log("\nCopy this password hash into the private pgAdmin SQL template. Do not share it:\n"+hash+"\n");
} catch(error){
  console.error("Hash generation failed:",error.message);
  process.exitCode=1;
} finally { p.close(); }
