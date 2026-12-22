import {test} from "node:test";
import assert from "node:assert/strict";
import {empty} from "../mind.mjs";
import {authorizeWrite} from "../store.mjs";
import {AwakeMind,evolve} from "./evolution.mjs";
import {rehearsalModel,project} from "./core.mjs";

function lab(){
  const db=new Map();
  let action,interrupt=false;
  const store={read:async r=>structuredClone(db.get(r)??empty(r)),write:async(s,p)=>{
    if(authorizeWrite(await store.read(s.room),s,p))db.set(s.room,structuredClone(s));
    if(interrupt){interrupt=false;throw Error("Lost acknowledgement")}
    return store.read(s.room);
  }};
  const cmd=()=>action;
  const open=(r,model=evolve(rehearsalModel(null,null,cmd),cmd))=>new AwakeMind(store,model,r).open();
  const send=async(m,kind,text)=>{action={kind};await m.send(text)};
  return {open,send,interrupt:()=>{interrupt=true}};
}
test("Awake · pending originals survive restart, reviews are room-local and idempotent",async()=>{
  const {open,send,interrupt}=lab();
  const h=await open();await send(h,"goal","Coffee");
  const a=await open(project);await send(a,"goal","Moon roses");await send(a,"next","Check soil");
  for(const x of ["12 seeds","Correction: 21 seeds","Blue greenhouse"])await send(a,"line",x);
  const b=await open(project);
  assert.equal(b.state.through,2);assert.equal(b.state.log.length,5);
  interrupt();await assert.rejects(b.settle(),/Lost/);await b.retry();
  const {evolution:v,sources}=b.state.reviews.at(-1);
  assert.equal(v.before.short,"Check soil");assert.match(v.after.short,/21 seeds/);
  assert.equal(v.after.long,"Moon roses");
  assert.deepEqual(sources,b.state.log.slice(2).map(t=>t.id));
  assert.equal(b.state.reviews.length,3);
  await send(b,"milestone","First bloom");await b.finish();
  const back=await open(project);
  assert.match(back.state.long,/Moon roses.*First bloom/s);
  assert.equal(back.state.reviews.at(-1).evolution.before.short,v.after.short);
  assert.doesNotMatch(JSON.stringify(back.state),/Coffee/);
  assert.deepEqual((await open()).state,h.state);
});
test("Awake · invalid LONG-only review leaves both views and the pending cursor intact",async()=>{
  const {open,send}=lab();const a=await open(project);await send(a,"line","Original");
  const b=await open(project,x=>({review:{sources:x.pending.map(t=>t.id),short:null,long:"Unsupported",reason:"fixture"}}));
  await assert.rejects(b.settle(),/new SHORT/);assert.deepEqual((await open(project)).state,a.state);
});
