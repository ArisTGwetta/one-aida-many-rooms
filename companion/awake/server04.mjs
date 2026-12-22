import {createServer} from "node:http";
import {execFile} from "node:child_process";

import {randomUUID} from "node:crypto";
import {answer04} from "./answer04.mjs";
import {build} from "./build.mjs";
const host="127.0.0.1",port=8798,origin="http://"+host+":"+port,key=randomUUID();
const html=build(key);
let busy=false;
function phi(request){
  return new Promise((resolve,reject)=>{
    const child=execFile("wsl.exe",["--exec","curl","--noproxy","*","-fsS","--max-time","180",
      "-H","Content-Type: application/json","--data-binary","@-","http://127.0.0.1:11434/api/chat"],
      {windowsHide:true,timeout:185000},(error,stdout)=>{
        try{
          if(error)throw error;
          const r=JSON.parse(stdout);
          if(!r.done||r.done_reason==="length")throw Error();
          resolve(JSON.parse(r.message.content));
        }catch{reject(Error("Phi unavailable or incomplete"))}
      });
    child.stdin.on("error",reject);
    child.stdin.end(JSON.stringify(request));
  });
}
createServer(async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Frame-Options","DENY");
  res.setHeader("X-Content-Type-Options","nosniff");
  const fail=n=>{res.writeHead(n);res.end()};
  if(req.headers.host!==host+":"+port)return fail(403);
  if(req.method==="GET"&&req.url==="/"){
    res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});return res.end(html);
  }
  if(req.method!=="POST"||req.headers.origin!==origin||req.headers["x-awake"]!==key||
     !["/chat","/review"].includes(req.url)||req.headers["content-type"]!=="application/json")return fail(403);
  if(busy)return fail(409);
  busy=true;
  try{
    let raw="";req.setEncoding("utf8");
    for await(const chunk of req){raw+=chunk;if(raw.length>40000)return fail(413)}
    const answer=await answer04(req.url.slice(1),JSON.parse(raw),phi);
    res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify(answer));
  }catch{fail(502)}finally{busy=false}
}).listen(port,host,()=>console.log("Awake 04 · Synthetic only · "+origin));
