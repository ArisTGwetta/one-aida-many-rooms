const {chromium}=require(process.env.AIDA_PLAYWRIGHT),assert=require("node:assert/strict");
(async()=>{
const b=await chromium.launch({channel:"chrome",headless:true});
try{
const p=await b.newPage({viewport:{width:390,height:844}});
p.on("pageerror",console.error);
await p.goto(require("url").pathToFileURL(require("path").resolve(process.argv[2])).href);
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await p.click("#go");await p.click("#people button:last-child");await p.waitForTimeout(2200);
assert.equal(await p.textContent("#card"),"");
await p.uncheck("#enabled");assert(await p.isHidden("#lookup"));
await p.click("#people button:first-child");await p.selectOption("#room","game");
await p.click("#go");await p.waitForSelector("#card",{timeout:4000});
await p.selectOption("#style","Initial");assert.match(await p.textContent("#card"),/Plaza/);
await p.selectOption("#room","story");assert.match(await p.textContent("#trail"),/0 completed/);
await p.selectOption("#room","game");assert.match(await p.textContent("#trail"),/1 completed/);
await p.click("#people button:last-child");assert(await p.isHidden("#lookup"));
console.log("Passed mobile width, stale reply, scoped disable, face, project recovery");
}finally{await b.close()}
})()
