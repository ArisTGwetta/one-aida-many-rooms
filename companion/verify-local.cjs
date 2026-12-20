// Manual test only. Uses fresh synthetic storage, local model, Chrome and Playwright.
const {chromium}=require(process.env.AIDA_PLAYWRIGHT || 'playwright');
const assert=require('node:assert/strict');
(async()=>{
const root=require('node:url').pathToFileURL(__dirname+require('node:path').sep).href;
const {preview}=await import(root+'server.mjs');
const {startLocal}=await import(root+'sparks.mjs');
const local=await startLocal();console.log("Sparks model ready");
const server=preview({port:8798,env:{},local});
await new Promise(r=>server.listen(8798,'127.0.0.1',r));
let browser;
try{
browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:390,height:844}});
page.setDefaultTimeout(125000);
page.on('pageerror',e=>console.log("Browser",e.message));
await page.goto('http://127.0.0.1:8798/companion/');
await page.waitForSelector("h1");
assert.match(await page.locator('#connection').innerText(),/Sparks/);

const click=async sel=>{await page.locator(sel).click();await page.waitForFunction(()=>!document.querySelector('#settings').disabled)};
const send=async text=>{
await page.fill("#message",text);await click('#send');
const status=await page.locator('#status').innerText();
const reply=await page.locator('article').last().innerText({timeout:3000}).catch(()=>"");
console.log(status,reply.slice(0,420));assert.match(status,/Saved|Session only/);
return reply;
};
await send("Hey Aida! We are inventing a floating library. Suggest one mischievous name and say why in two sentences.");

await send("The beacon number for our library is 731942. Please keep it for me.");
for (const q of ["Give a cat a mischievous nickname. One name only.","What's seven plus five? Just the digits.","Name one green vegetable.","What color is a clear midday sky? One word."]) await send(q);
await page.reload();await page.waitForSelector('article');
const reply=await send("What is the beacon number for our library?");
assert.match(reply,/731942/);
await click('#history');assert.match(await page.locator('#contents details').nth(1).textContent(),/Earlier matches shown to the model[\s\S]*731942/);await click('#close');
if(await page.locator('#review').isVisible())await click('#review');await click('#sleep');await click('text=Wake Aida');
await click('[data-pick=Temporary]');
assert.match(await send("Repeat this submarine serial number to me exactly, just for this chat. 194863"),/194863/);
await click('[data-pick=Permanent]');await click('text=Discard this conversation');
await page.reload();await page.waitForSelector("article");
assert.doesNotMatch(await page.locator('#thread').innerText(),/194863/);await click('#history');assert.doesNotMatch(await page.locator('#contents').textContent(),/194863/);
console.log("local model, reload and private discard passed");
}finally{await browser?.close();server.close();local.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
