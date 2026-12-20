import test from "node:test";
import assert from "node:assert/strict";
import {preview} from "./server.mjs";
import {localAnswer} from "./sparks.mjs";
import {Mind,empty} from "./mind.mjs";

test("Loopback preview refuses foreign page requests and file access",async t=>{
  let calls=0;
  const s=preview({port:18796,local:{answer:async input=>{calls++;return {reply:input.message}}}});
  await new Promise(r=>s.listen(18796,"127.0.0.1",r));t.after(()=>s.close());
  const base="http://127.0.0.1:18796";
  for(const path of ["/companion/server.mjs","/oauth.config.json","/companion/../browser-credentials.mjs","/companion/contracts.ts"])
    assert.equal((await fetch(base+path)).status,404);
  assert.equal((await fetch(base+"/companion/")).status,200);
  const post=origin=>fetch(base+"/api/answer",{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify({task:"chat",message:"Hello"})});
  assert.equal((await post("https://foreign.invalid")).status,403);
  assert.equal(calls,0);assert.equal((await (await post(base)).json()).reply,"Hello");assert.equal(calls,1);
});

test("Local model transport binds review evidence labels and retains original exchange on bad label",async()=>{
  for(const label of ["E1","E99"]){
    const room=new Mind({read:async()=>empty("Everyday")},async input=>localAnswer(input,async request=>{
      assert.equal(request.cache_prompt,false);
      assert.ok(!JSON.stringify(request).includes(input.id));
      if(!request.response_format)return "Hello!";
      return {short:"Met at the lighthouse.",long:null,reason:"An introduction.",sources:[label]};
    }),"Everyday","Temporary");
    await room.open();await room.send("Hello");
    assert.equal(room.state.through,Number(label==="E1"));assert.equal(room.state.log.length,1);
  }
});
