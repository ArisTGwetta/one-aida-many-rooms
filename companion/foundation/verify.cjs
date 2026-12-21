const {chromium}=require(process.env.AIDA_PLAYWRIGHT),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
 const p=await browser.newPage({viewport:{width:360,height:780},hasTouch:true,isMobile:true});
 const url="https://aristgwetta.github.io/one-aida-many-rooms/candidate/mobile/";
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(5000);
 if(!process.argv[3])await p.route("**/*",route=>{
   const u=route.request().url();
   if(u.includes("/candidate/portraits/"))return route.fulfill({contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=","base64")});
   if(!u.startsWith(url))return route.abort();
   const file=path.basename(new URL(u).pathname.endsWith("/")?"index.html":new URL(u).pathname);
   return route.fulfill({path:path.join(process.argv[2],file),contentType:file.endsWith(".mjs")?"text/javascript":file.endsWith("css")?"text/css":"text/html"});
 });
 const r=await p.goto(url+(process.argv[3]||""));
 assert.equal(r.status(),200);
 assert.equal((await r.text()).trim(),fs.readFileSync(path.join(process.argv[2],"index.html"),"utf8").trim());
 const tap=id=>p.tap("#"+id);
 const wait=(id,s)=>p.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s]);
 await wait("status","Ready");
 if(process.argv[3])await p.waitForFunction(()=>document.querySelector("#face").naturalWidth>1);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.fill("#text","amber 473199");await tap("save");await wait("status","Saved");
 await tap("sleep");await wait("status","Asleep");
 await p.selectOption("#person","felicity");await wait("status","Ready");
 await tap("ask");await wait("reply","No current");
 await p.fill("#text","blue 672854");await tap("save");await wait("status","Saved");
 await p.reload();await wait("status","Ready");await tap("ask");await wait("reply","amber");
 await tap("away summary");await wait("welcome","Last exchange here");
 await p.selectOption("#room","Studio");await wait("place","Studio");assert.equal(await p.textContent("#welcome"),"");await tap("ask");await wait("reply","No current");
 await p.selectOption("#person","felicity");await tap("ask");await wait("reply","blue");
 await p.tap("#tools summary");await tap("use");await wait("result","Duets");
 await p.selectOption("#skill","ask_uncle_chatt@1");await tap("use");await p.waitForSelector("#draft");
 assert.doesNotMatch(await p.inputValue("#draft"),/473199|672854/);
 await p.selectOption("#skill","glasses@1");await tap("use");
 await p.waitForFunction(()=>document.querySelector("#photo").naturalWidth===420);
 for(let i=2;i<=5;i++){
   await p.fill("#text","Note "+i);await tap("save");await wait("status",i+" exchanges");
 }
 await p.tap("#inspect summary");
 assert.equal(await p.textContent("#views h3"),"Recent notes · 4 of 5");
 assert.equal(await p.getAttribute("#views ol","start"),"2");
 assert.deepEqual(await p.locator("#views li").allTextContents(),["Note 2","Note 3","Note 4","Note 5"]);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.goto(url+"route-check.html");
 await p.setInputFiles("#file",{name:"sample.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({routes:{"201":{provider:"openai",prefix:"sk-",segments:["aaaa","bbbb","cccc"]}}}))});
 await p.fill("#pin","201");await tap("test");await wait("status","discarded");
 assert.equal(await p.inputValue("#pin"),"");assert.equal(await p.inputValue("#file"),"");
 assert.deepEqual(errors,[]);console.log("PASS 360px, reload, identity switch, project, three tools, isolated synthetic PIN");
 }finally{await browser.close()}
})();
