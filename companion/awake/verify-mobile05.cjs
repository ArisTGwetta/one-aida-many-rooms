const {chromium}=require(process.env.AIDA_PLAYWRIGHT),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const url="https://aristgwetta.github.io/one-aida-many-rooms/candidate/mobile/";
const cfg=JSON.parse(fs.readFileSync("oauth.config.json"));
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
 const page=await browser.newPage({viewport:{width:360,height:780},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 page.setDefaultTimeout(5000);
 const errors=[];let reads=0,calls=0;
 page.on("pageerror",e=>{console.error(e.message);errors.push(e.message)});
 await page.route("**/*",r=>{
  const req=r.request(),u=new URL(req.url()),headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,content-type"};
  if(req.method()==="OPTIONS")return r.fulfill({headers});
  if(req.url().startsWith(url)){
    if(process.argv[3])return r.continue();
    const file=u.pathname.endsWith("/")?"index.html":path.basename(u.pathname);
    return r.fulfill({path:path.join(process.argv[2],file),contentType:file.endsWith(".mjs")?"text/javascript":file.endsWith(".css")?"text/css":"text/html"});
  }
  if(u.hostname==="accounts.google.com")return r.fulfill({contentType:"text/javascript",body:"window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'synthetic'})})}}}"});
  if(u.hostname==="www.googleapis.com"&&req.method()==="GET"){
    reads++;const id=cfg.drive.initialMemoryFolderId;
    const json=u.pathname.endsWith("/"+id)?{id,name:cfg.drive.initialMemoryFolderName,trashed:false,mimeType:"application/vnd.google-apps.folder"}:
      u.pathname.endsWith("/fixture")?{routes:{"739":{prefix:"sk-",segments:{7:"first",3:"middle",9:"last"}}}}:{files:[{id:"fixture"}]};
    return r.fulfill({headers,json});
  }
  if(u.hostname==="api.openai.com"){
    calls++;const data=req.postDataJSON();
    assert(!JSON.stringify(data).includes("firstmiddlelast"));
    return r.fulfill({headers,json:{status:"completed",usage:{input_tokens:10,output_tokens:2},output:[{type:"message",content:[{type:"output_text",text:JSON.stringify({op:"none",a:0,b:0,reply:"Synthetic greeting"})}]}]}});
  }
  if(u.pathname.includes("/portraits/"))return r.abort();
  errors.push(u.hostname);return r.abort();
 });
 const tap=id=>page.tap("#"+id);
 const wait=(id,t)=>page.locator("#"+id).filter({hasText:t}).waitFor();
 const response=await page.goto(url+"?v="+(process.argv[3]||"05")+"#setup");
 assert((await response.text()).trim()===fs.readFileSync(path.join(process.argv[2],"index.html"),"utf8").trim());
 await page.fill("#nick","Trial profile");
 for(let i=0;i<2;i++){await page.fill("#digits","487231");await tap("unlock")}
 await page.locator("#setup").waitFor({state:"hidden"});
 assert(!/DevTests|Felicity|Trial profile/i.test(await page.innerText("body")));
 await tap("unlock");await wait("hello","Aida");await page.fill("#text","amber test");await page.tap("#chat button");await wait("log","amber test");
 await tap("openTools");await tap("wake");await wait("progress","close now");
 await page.fill("#digits","487231");await tap("unlock");await wait("hello","Trial profile");
 assert(!(await page.textContent("#log")).includes("amber test"));
 await tap("openTools");await tap("wake");await wait("progress","close now");
 await page.selectOption("#routeMode","google");await page.fill("#digits","739");await tap("unlock");await wait("hello","Synthetic greeting");
 assert.equal(reads,3);assert.equal(calls,1);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.goto(url+"?v=03e");await wait("status","Ready");
 assert.deepEqual(errors,[]);console.log("PASS: exact mobile bytes, 360px, discreet keypad, separate histories, mock Google and OpenAI, 03E compatibility");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
