// Local development only. On Pages no file in this module is needed.
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {createStructuredTransport} from "../providers.mjs";
import {installed,startLocal} from "./sparks.mjs";
import {respond} from "./provider.mjs";
import {check} from "./mind.mjs";

const files=new Map(["index.html","app.mjs","store.mjs","mind.mjs","provider.mjs","style.css","view.mjs"].map(file=>["/companion/"+file,file]));
for(const name of ["happy1","inviting1","mischievous1","goodbye"])files.set("/portraits/"+name+".png","../portraits/"+name+".png");
const types={mjs:"text/javascript",css:"text/css",html:"text/html",png:"image/png"};
export function preview({port=8796,env=process.env,fetchRequest=fetch,local=null}={}){
  const host="127.0.0.1:"+port;
  const provider=local?"sparks":env.AIDA_LOCAL_MODEL?"ollama":env.AIDA_OPENAI_MODEL&&env.OPENAI_API_KEY?"openai":null;
  const model=local?"Sparks · Qwen 3B":env.AIDA_LOCAL_MODEL||env.AIDA_OPENAI_MODEL;
  const call=createStructuredTransport({keyFor:()=>env.OPENAI_API_KEY,fetchRequest});
  return createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Content-Security-Policy","default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'");
    const path=req.url;
    const end=(status,body,type="text/plain")=>{res.writeHead(status,{"Content-Type":type});res.end(body)};
    try{
      if(req.headers.host!==host)return end(403,"Use the local preview URL.");
      if(req.method==="GET"){
        if(path==="/") {res.writeHead(302,{Location:"/companion/"});return res.end()}
        if(path==="/api/model")return end(200,JSON.stringify({provider,model:provider?model:null}),"application/json");
        const name=files.get(path==="/companion/"?"/companion/index.html":path);
        if(!name)return end(404,"Missing");
        return end(200,await readFile(new URL(name,import.meta.url)),types[name.split(".").at(-1)]);
      }
      if(req.method!=="POST"||path!=="/api/answer"||req.headers.origin!=="http://"+host||req.headers["content-type"]!=="application/json")return end(403,"Refused");
      if(!provider)return end(503,"No model configured.");
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>400000)return end(413,"Request too large.");chunks.push(chunk)}
      const input=JSON.parse(Buffer.concat(chunks));
      check(["review","chat","excluded"].includes(input.task));
      const result=local?await local.answer(input):await respond(args=>call({...args,model,provider,endpoint:"http://127.0.0.1:11434"}),input);
      end(200,JSON.stringify(result),"application/json");
    }catch{end(502,"Model unavailable or incomplete. No automatic retry.")}
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const local=installed()&&!process.env.AIDA_LOCAL_MODEL&&!process.env.AIDA_OPENAI_MODEL?await startLocal():null;
  const app=preview({local});
  const stop=()=>{app.close();local?.close();process.exit()};
  process.once("SIGINT",stop);process.once("SIGTERM",stop);
  app.listen(8796,"127.0.0.1",()=>{
    const url="http://127.0.0.1:8796/companion/";
    console.log("Aida · "+url);
    if(process.argv.includes("--open")&&process.platform==="win32")
      spawn("explorer.exe",[url],{windowsHide:true,stdio:"ignore"}).unref();
  });
}
