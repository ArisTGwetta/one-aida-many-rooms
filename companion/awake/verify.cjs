const {chromium}=require(process.env.AIDA_PLAYWRIGHT),assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
  const p=await browser.newPage({viewport:{width:360,height:780},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(3500);
  const problems=[];
  p.on("pageerror",e=>{problems.push(e.message);console.error(e.message)});
  p.on("request",r=>{if(/^https?:/.test(r.url()))problems.push(r.url())});
  await p.goto(pathToFileURL(process.argv[2]).href);
  const tap=id=>p.tap("#"+id);
  const wait=(id,text)=>p.locator("#"+id).filter({hasText:text}).waitFor();
  const save=async(kind,value)=>{
    await p.selectOption("#mode",kind);await p.fill("#text",value);await p.tap("#chat button");await wait("log",value);
  };
  await wait("place","Home");
  assert(await p.evaluate(()=>document.querySelector("img").naturalWidth>1));
  await tap("alpha");await wait("place","Alpha");
  await save("goal","Moon garden");await save("next","Plant bulbs");
  await p.tap("#calc button");await wait("table","65");
  await save("line","Test line");await wait("table","65");
  await tap("home");await wait("place","Home");
  assert(!((await p.textContent("#body")).includes("bulbs")));
  await save("line","Coffee");await p.reload();await wait("away","Last exchange");
  await tap("alpha");await wait("info","Plant bulbs");await wait("log","65");
  await p.selectOption("#op","subtract");await p.tap("#calc button");await wait("table","9");
  await p.fill("#a","9007199254740992");await p.tap("#calc button");await wait("table","No verified");
  for(const d of await p.locator("summary").all())await d.tap();
  await wait("catalog","AI Laboratory");
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tap("wake");await wait("status","closed");await tap("wake");await wait("info","Moon garden");
  assert.deepEqual(problems,[]);console.log("PASS · 360px touch, offline, rooms, archive, reload, calculator, Sleep/Wake");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
