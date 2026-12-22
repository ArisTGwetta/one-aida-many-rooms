import {execFileSync} from "node:child_process";
import {startLocal,localAnswer} from "../sparks.mjs";
import {empty} from "../mind.mjs";
import {authorizeWrite} from "../store.mjs";
import {AwakeMind} from "./evolution.mjs";
import assert from "node:assert/strict";
const guidance=" Always write SHORT first when the plan or facts change. SHORT includes the current corrected quantities, attributes and next step. LONG is the enduring project objective only. Do not put tasks or inventory in LONG. If the purpose is unchanged return null for LONG. Never change LONG without changing SHORT.";
const room="Moon garden";
const db=new Map();
const store={read:async key=>JSON.parse(db.get(key)??JSON.stringify(empty(key))),write:async(next,prior)=>{
  if(authorizeWrite(await store.read(next.room),next,prior))db.set(next.room,JSON.stringify(next));
  return store.read(next.room);
}};
const useLab=process.argv.includes("--phi");
const model=useLab?{close(){},answer:input=>localAnswer(input,async body=>{
  const payload={model:"phi4:14b",stream:false,messages:body.messages,
    format:body.response_format.json_schema.schema,options:{temperature:0,num_ctx:4096},keep_alive:0};
  const out=JSON.parse(execFileSync("wsl.exe",["--exec","curl","--noproxy","*","-fsS","--max-time","180",
    "-H","Content-Type: application/json","--data-binary","@-","http://127.0.0.1:11434/api/chat"],
    {input:JSON.stringify(payload),encoding:"utf8",windowsHide:true}));
  return JSON.parse(out.message.content);
},guidance)}:await startLocal({reviewGuidance:guidance});
try{
  for(const group of [
    ["Our lasting project goal is growing roses on the moon.","The greenhouse is blue. We have 12 seeds.","Next step: test soil in tray 7."],
    ["Correction: 21 seeds, not 12.","Keep the blue greenhouse. We finished the soil test.","Next step: install the glass bell."]
  ]){
    const session=await new AwakeMind(store,async input=>{
      if(input.task==="chat")return {reply:"Noted."};
      const {everyday,...local}=input;
      const result=await model.answer(local);
      console.log(result.review);
      return result;
    },room).open();
    for(const message of group)await session.send(message);
    await session.finish();
  }
  const state=await store.read(room);
  assert.equal(state.through,6);
  assert.equal(state.reviews.length,2);
  assert.deepEqual(state.reviews[0].evolution.after,state.reviews[1].evolution.before);
  assert.equal(db.size,1);
  assert.match(state.log[1].user,/12 seeds/);
  assert.match(state.reviews[0].evolution.after.short,/12/);
  const checks=[!/(?:12|tray 7)/i.test(state.short),/rose/i.test(state.long),/moon|lunar/i.test(state.long),/blue/i.test(state.short),/21/.test(state.short),/glass bell/i.test(state.short),!/(12|21|tray|bell)/i.test(state.long)];
  console.log("Retired stale step and count, goal, location, color, count, next step, selective LONG",checks);
  if(checks.includes(false))process.exitCode=1;
}finally{model.close()}
