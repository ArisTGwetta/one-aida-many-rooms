const {chromium}=require(process.env.AIDA_PLAYWRIGHT),assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
 const p=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true});
 p.setDefaultTimeout(3500);
 const errors=[];p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
 await p.goto(require("url").pathToFileURL(require("path").resolve(process.argv[2])).href);
 const tap=id=>p.tap("#"+id);
 const wait=(id,s)=>p.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s]);
 await wait("title","Aida");
 await p.fill("#digits","782913");await tap("tell");await wait("reply","digits");
 await tap("search");await wait("result","Garden.pdf");
 await tap("glasses");await p.waitForFunction(()=>document.querySelector("img").naturalWidth===480);
 await tap("brief");assert.match(await p.inputValue("#draft"),/scale/);
 assert.doesNotMatch(await p.inputValue("#draft"),/782913/);
 await tap("sleep");await wait("title","Asleep");
 await p.selectOption("#who","felicity");await wait("title","Felicity");
 assert.equal(await p.inputValue("#draft"),"");
 await tap("ask");await wait("reply","can’t find");
 await tap("search");await wait("result","Duets.pdf");
 await p.fill("#digits","520431");await tap("tell");await wait("reply","digits");
 await tap("sleep");await wait("title","Asleep");
 await p.reload();await wait("title","Aida");await tap("ask");await wait("reply","782913");
 await p.selectOption("#who","felicity");await wait("title","Felicity");await tap("ask");await wait("reply","520431");
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(errors,[]);console.log("Passed 360px touch rehearsal including sleep, reload and both identities");
 }finally{await browser.close()}
})();
