const {chromium}=require(process.env.AIDA_PLAYWRIGHT),assert=require('node:assert/strict');
const base='http://127.0.0.1:8799/';
(async()=>{
 const server=require('node:child_process').spawn(process.execPath,['companion/awake/server05.mjs'],{windowsHide:true});
 server.stderr.pipe(process.stderr);
 let browser;
 try{
 await new Promise((ok,fail)=>{server.stdout.once('data',ok);server.once('exit',()=>fail(Error('port busy')))});
 browser=await chromium.launch({channel:'chrome',headless:true});
 const p=await browser.newPage({viewport:{width:360,height:780},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(4000);
 const errors=[],api=[];let portraits=0;
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 await p.route('**/*',r=>{
 const req=r.request(),url=req.url();
 if(url===base+'reserve')return r.fulfill({json:{reserved:.025}});
 if(url===base+'portrait')portraits++;
 if(url.startsWith(base))return r.continue();
 if(url==='https://api.openai.com/v1/responses'){
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, content-type'};
 if(req.method()==='OPTIONS')return r.fulfill({headers});
 api.push(req.postDataJSON());
 const proposal={reply:'Hello from fixture',a:0,b:0,op:'none'};
 return r.fulfill({headers,json:{status:'completed',usage:{input_tokens:100,output_tokens:20},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(proposal)}]}]}});
 }
 errors.push('unexpected network');return r.abort();
 });
 const tap=id=>p.tap('#'+id),wait=(id,text)=>p.locator('#'+id).filter({hasText:text}).waitFor();
 const enter=async(pin='')=>{await p.fill('#digits',pin);await tap('unlock');await p.locator('#gate').waitFor({state:'hidden'})};
 const alpha=async()=>{await tap('openTools');await tap('alpha');await wait('place','Alpha')};
 const save=async v=>{await p.selectOption('#mode','goal');await p.fill('#text',v);await p.tap('#chat button');await wait('log',v)};
 const sleep=async()=>{await tap('openTools');await tap('wake');await wait('progress','close now')};
 await p.goto(base+'#setup');
 for(let i=0;i<2;i++){await p.fill('#digits','567812');await tap('unlock')}
 await p.locator('#setup').waitFor({state:'hidden'});
 assert.doesNotMatch(await p.innerText('body'),/felicity/i);
 await enter();await alpha();await save('Moon orchard');await sleep();assert.equal(portraits,0);
 await p.fill('#digits','567811');await tap('unlock');await wait('problem','Could not wake');
 await enter('567812');await wait('hello','Felicity');assert.equal(portraits,1);
 await alpha();assert.doesNotMatch(await p.textContent('#tools'),/Moon orchard/);
 await save('Copper ledger');await sleep();
 assert.doesNotMatch(await p.innerText('body'),/Felicity|Copper ledger/i);
 await enter();await alpha();await wait('log','Moon orchard');assert.doesNotMatch(await p.textContent('#tools'),/Copper ledger/);
 await sleep();await p.selectOption('#routeMode','file');
 await p.setInputFiles('#fragments',{name:'fake.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({routes:{'739':{prefix:'sk-',segments:{7:'first',3:'middle',9:'last'}}}}))});
 await enter('567812739');await wait('hello','Hello from fixture');
 assert.equal(api.length,1);assert.match(api[0].instructions,/You are Felicity/);
 assert.doesNotMatch(JSON.stringify(api),/Moon orchard|Copper ledger|567812739|firstmiddlelast/);
 await tap('lock');await p.waitForSelector('#digits');assert.equal(await p.inputValue('#digits'),'');
 const registered="https://aristgwetta.github.io";
 const app=await (await fetch(base)).text();
 const oauth=await browser.newPage({viewport:{width:360,height:780},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 oauth.setDefaultTimeout(4500);
 const config=JSON.parse(require("node:fs").readFileSync("oauth.config.json","utf8"));
 let reads=0,greetings=0;
 const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, content-type"};
 await oauth.route("**/*",r=>{
   const req=r.request(),url=new URL(req.url());
   if(req.method()==="OPTIONS")return r.fulfill({headers});
   if(url.origin===registered&&url.pathname==="/")return r.fulfill({contentType:"text/html",body:app});
   if(url.origin===registered&&url.pathname==="/reserve")return r.fulfill({json:{reserved:.025}});
   if(url.hostname==="accounts.google.com")return r.fulfill({contentType:"text/javascript",body:"window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'synthetic'})})}}}"});
   if(url.hostname==="www.googleapis.com"&&req.method()==="GET"){
     reads++;
     const id=config.drive.initialMemoryFolderId;
     const json=url.pathname.endsWith("/"+id)?{id,name:config.drive.initialMemoryFolderName,trashed:false,mimeType:"application/vnd.google-apps.folder"}:
       url.pathname.endsWith("/fixture")?{routes:{"739":{prefix:"sk-",segments:{7:"first",3:"middle",9:"last"}}}}:{files:[{id:"fixture"}]};
     return r.fulfill({headers,json});
   }
   if(url.hostname==="api.openai.com"){
     greetings++;
     const body=req.postDataJSON();
     assert.match(body.instructions,/You are Aida/);assert.doesNotMatch(JSON.stringify(body),/Felicity|firstmiddlelast|Copper ledger/);
     if(greetings>1)return r.fulfill({headers,status:401});
     return r.fulfill({headers,json:{status:"completed",usage:{input_tokens:1,output_tokens:1},output:[{type:"message",content:[{type:"output_text",text:JSON.stringify({op:"none",a:0,b:0,reply:"Google fixture greeting"})}]}]}});
   }
   errors.push("unexpected request");return r.abort();
 });
 await oauth.goto(registered+"/");await oauth.waitForFunction(()=>!!window.google);
 const sign=async()=>{await oauth.selectOption("#routeMode","google");await oauth.fill("#digits","07309");await oauth.tap("#unlock")};
 await sign();await oauth.locator("#hello").filter({hasText:"Google fixture greeting"}).waitFor();
 assert.equal(reads,3);await oauth.tap("#openTools");await oauth.tap("#wake");await oauth.waitForSelector("#login");
 await sign();await oauth.waitForSelector("#problem:not(:empty)");assert.equal(await oauth.inputValue("#digits"),"");assert.equal(greetings,2);
 assert.equal(await oauth.locator("main").isVisible(),false);
 console.log("PASS · intercepted Google sign-in, three reads, greeting, failed provider and clearing");
 assert.deepEqual(errors,[]);console.log('PASS · two identities, same room names, mock provider, Sleep and Lock');
 }finally{await browser?.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
