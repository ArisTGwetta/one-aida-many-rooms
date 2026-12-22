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
  await tap("openTools");await tap("alpha");await wait("place","Alpha");
  await save("goal","Moon garden");await save("next","Plant bulbs");
  await tap("openDesk");await p.tap("#calc button");await wait("table","65");await tap("back");
  await save("line","Test line");await tap("openDesk");await wait("table","65");await tap("back");
  await tap("openTools");await tap("home");await wait("place","Home");
  assert(!((await p.textContent("#body")).includes("bulbs")));
  await save("goal","Coffee");await p.reload();await wait("away","Last exchange");
  await tap("openTools");await tap("alpha");await wait("log","65");
  for(let i=0;i<5;i++)await save("line","Turn "+i);
  await p.waitForFunction(()=>{const l=document.querySelector("#log");return l.scrollTop>0&&l.scrollHeight-l.clientHeight-l.scrollTop<2});
  await tap("openTools");await wait("info","Plant bulbs");
  await wait("parent","home.long · Coffee");await wait("batch","2 pending");
  await p.locator("#memory summary").tap();await wait("history","Turn 2");
  await tap("review");await wait("batch","0 pending");await wait("history","Turn 4");
  await p.locator("summary").filter({hasText:"Inside the next turn"}).tap();await wait("sources","Inherited from Home");
  const preview=JSON.parse(await p.textContent("#inspect"));
  assert.equal(preview.home.long,"Coffee");assert.equal(preview.long,"Moon garden");assert.equal(preview.recent.length,4);
  assert(!JSON.stringify(preview.recent).includes("Coffee"));
  await tap("done");await tap("openDesk");
  await p.selectOption("#op","subtract");await p.tap("#calc button");await wait("table","9");
  await p.fill("#a","9007199254740992");await p.tap("#calc button");await wait("notice","No success");await tap("openDesk");await wait("table","No verified");await tap("back");await tap("openTools");
  for(const d of await p.locator("details").all())if(await d.getAttribute("open")===null)await d.locator("summary").tap();
  await wait("catalog","AI Laboratory");
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await tap("wake");await wait("rest","closed");await tap("resume");await wait("log","Turn 4");await tap("openTools");await wait("info","Moon garden");
  await tap("done");await save("milestone","First bloom");await p.reload();await wait("place","Home");
  await tap("openTools");assert(!(await p.textContent("#tools")).includes("First bloom"));
  await tap("alpha");await wait("place","Alpha");await tap("openTools");await wait("current","First bloom");
  assert.deepEqual(problems,[]);console.log("PASS · 360px touch, offline, rooms, archive, reload, calculator, Sleep/Wake");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
