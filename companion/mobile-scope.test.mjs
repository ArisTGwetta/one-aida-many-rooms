import test from "node:test";
import assert from "node:assert/strict";
import {Mind,empty} from "./mind.mjs";
import {authorizeWrite} from "./store.mjs";
import {rehearsalStore,rehearsalSleepStore} from "./mobile-scope.mjs";
import {createSleepCycle} from "../sleep.mjs";

test("M1/M10 • identical rooms, two identities, two Sleep cycles and reversed Wake",async()=>{
  const db=new Map();
  function open(key){
    if(!db.has(key))db.set(key,new Map());
    const data=db.get(key);
    return {read:async r=>structuredClone(data.get(r)??empty(r)),async write(next,prior){
      if(authorizeWrite(await this.read(next.room),next,prior))data.set(next.room,structuredClone(next));
      return this.read(next.room);
    }};
  }
  const people=["aida","felicity"],tokens=["Copper-4339","Violet-6721"];
  assert.throws(()=>rehearsalStore("unknown",open));
  const person=i=>rehearsalStore(people[i],open);
  const clean=(data,i)=>assert.ok(!JSON.stringify(data).includes(tokens[1-i]));
  const model=i=>async input=>{
    clean(input,i);
    return {reply:"Recorded.",review:{sources:[input.id],reason:"Synthetic",short:input.message,long:input.message}};
  };
  for(const i of [0,1]){
    for(const room of ["Everyday","Studio"]){
      const a=await new Mind(person(i),model(i),room).open();
      await a.send("My emblem is "+tokens[i]);await a.finish();
    }
    const t=await new Mind(person(i),model(i),"Everyday","Temporary").open();
    await t.send("Discard-8899");await t.finish("neither");
  }
  const partitions=new Map(), seen=new Set();
  const queue=(i,r="Everyday")=>rehearsalSleepStore(people[i],r,partitions);
  for(const i of [1,0,0,1]){
    const storage=person(i);
    const state=await storage.read("Everyday");
    const entries=state.log.map(t=>({fileId:t.id,event:{eventId:t.id,conversationId:"shared-name",
      disposition:"retained",synthetic:true,turns:[{turnId:t.id,startedAt:t.at,
      user:{source:t.id+"-u",role:"user",text:t.user},aida:{source:t.id+"-a",role:"aida",text:t.aida}}]}}));
    const cycle=createSleepCycle({journal:{sleepEvidence:async()=>({entries})},
      store:queue(i),
      provider:async input=>{
        clean(input,i);
        const e=input.evidence[0];
        return {raw:JSON.stringify({proposals:[{category:"DIARY",text:e.text,reason:"Test",confidence:"high",sources:[e.source]}]})};
      }});
    const {run,reused}=await cycle();
    assert.equal(reused,seen.has(i));seen.add(i);
    const id=run.proposals[0].id;
    assert.equal(await queue(1-i).findRun(run.id),undefined);
    assert.equal(await queue(1-i).findProposal(id),undefined);
    assert.equal(await queue(i,"Studio").findProposal(id),undefined);
    assert.equal((await queue(i).findProposal(id)).text,run.proposals[0].text);
    clean(run,i);
    assert.ok(run.proposals[0].text.includes(tokens[i]));
    assert.ok(!JSON.stringify(run).includes("Discard-8899"));
    const awake=await new Mind(storage,model(i),"Studio").open();
    clean([awake.global,awake.state],i);
    assert.ok(awake.global.short.includes(tokens[i])&&awake.state.long.includes(tokens[i]));
    await awake.send("Tell me about "+tokens[i]);await awake.finish();
  }
});
