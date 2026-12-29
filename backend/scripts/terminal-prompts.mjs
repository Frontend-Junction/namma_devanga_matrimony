import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { stdin,stdout } from "node:process";

// Works in interactive VS Code/Windows terminals. Never accept secret CLI args.
export function prompts(){
  if(!stdin.isTTY||!stdout.isTTY)throw new Error("Run in an interactive terminal.");
  let muted=false;
  const output=new Writable({write(chunk,encoding,callback){
    if(!muted){stdout.write(chunk,encoding,callback);}else callback();
  }});
  output.isTTY=true;output.columns=stdout.columns;
  const rl=createInterface({input:stdin,output,terminal:true,historySize:0});
  const ask=question=>rl.question(question);
  async function secret(question){
    stdout.write(question);muted=true;
    try{return await rl.question("");}
    finally{muted=false;stdout.write("\n");}
  }
  return {ask,secret,close:()=>rl.close()};
}
