import {createServer} from "node:http";
import {randomUUID} from "node:crypto";
import {join,dirname} from "node:path";
import {homedir} from "node:os";
import {readFileSync,appendFileSync,mkdirSync,existsSync} from "node:fs";
import {build} from "./build.mjs";
const origin="http://127.0.0.1:8799",key=randomUUID();
const source=join(homedir(),"OneDrive/Desktop/Character Factory/PaperDolls/FelicityRias Anime Papercraft Character Sheet.png");
const ledger=join(homedir(),"AppData/Local/Aida/awake-mvp-budget.log");
const page=build(key,true);
function used(){
  const log=existsSync(ledger)?readFileSync(ledger,"utf8"):"";
  if(!/^(?:25000\n)*$/.test(log))throw Error();
  return log.length/6*25000;
}
createServer((req,res)=>{
  res.setHeader("Cache-Control","no-store");res.setHeader("X-Frame-Options","DENY");
  res.setHeader("Referrer-Policy","no-referrer");
  function end(status,type="",body=""){res.writeHead(status,{"Content-Type":type||"text/plain"});res.end(body)}
  if(req.headers.host!=="127.0.0.1:8799")return end(403);
  try{
    if(req.method==="GET"&&req.url==="/")return end(200,"text/html; charset=utf-8",page);
    if(req.method==="GET"&&req.url==="/portrait"&&req.headers["sec-fetch-site"]==="same-origin")
      return end(200,"image/png",readFileSync(source));
    if(req.method==="POST"&&req.url==="/reserve"&&req.headers.origin===origin&&req.headers["x-awake"]===key){
      const next=used()+25000;
      if(next>2000000)return end(409);
      mkdirSync(dirname(ledger),{recursive:true});
      appendFileSync(ledger,"25000\n","utf8");
      return end(200,"application/json",JSON.stringify({reserved:next/1e6}));
    }
    end(404);
  }catch{end(503)}
}).listen(8799,"127.0.0.1",()=>console.log(origin));
