import {test} from "node:test";
import assert from "node:assert/strict";
import {connected,attached,handoff} from "./connected.mjs";
import {answer04} from "./answer04.mjs";
import {AwakeMind} from "./evolution.mjs";
import {calculator,project,packet} from "./core.mjs";
import {empty,everyday} from "../mind.mjs";
import {authorizeWrite} from "../store.mjs";
import {build} from "./build.mjs";

test("04 · explicit directional handoff without parent or sibling histories",()=>{
  const h=handoff(project,everyday,"  Visit later  ");
  assert.equal(h.note,"Visit later");
  assert.deepEqual(attached({room:project,state:{handoffs:[h]}}),{});
  assert.deepEqual(attached({room:everyday,state:{handoffs:[h]}}),{handoff:h});
  assert.throws(()=>handoff(project,"Felicity","private"));
  assert.throws(()=>handoff(project,everyday," "));
});

test("04 · scoped review, no excluded calls and one receipt across lost acknowledgement",async()=>{
  const rows=new Map(),scope={open:true},hub=calculator(scope);
  const parent=empty(everyday);parent.long="indigo";rows.set(everyday,parent);
  let lost=true,calls=0;
  const store={read:async r=>structuredClone(rows.get(r)??empty(r)),write:async(s,p)=>{
    if(authorizeWrite(await store.read(s.room),s,p))rows.set(s.room,structuredClone(s));
    if(lost){lost=false;throw Error("Lost acknowledgement")}
    return store.read(s.room);
  }};
  const action={kind:"line"};
  const model=connected({scope,hub,command:()=>action,preview:()=>packet(m,hub.menu(scope),"Hi",null),
    trace:()=>{},fallback:()=>({reply:"Excluded"}),
    invoke:(kind,data)=>answer04(kind,data,async request=>{
      calls++;
      if(kind==="chat"){
        assert.match(JSON.stringify(request),/indigo/);
        return {op:"add",a:21,b:37,reply:"Claimed 700"};
      }
      assert.doesNotMatch(JSON.stringify(request),/indigo/);
      return {short:null,long:null,sources:["E1"],reason:"Hypothesis"};
    })});
  const m=await new AwakeMind(store,model,project).open();
  m.receiptForTurn=()=>action.receipt;
  await m.send("off the record");assert.equal(calls,0);
  await assert.rejects(m.send("What if?"),/Lost/);await m.retry();
  assert.equal(calls,1);assert.equal(m.state.calculations.length,1);
  assert.equal(m.state.calculations[0].turn,m.state.log[0].id);
  assert.match(m.state.log[0].aida,/58/);assert.doesNotMatch(m.state.log[0].aida,/700/);
  await m.finish();assert.equal(calls,2);assert.equal(rows.get(project).through,1);
  assert.deepEqual(rows.get(everyday),parent);
});

test("04 · offline artifact never enables the local transport",()=>{
  const offline=build(),online=build("test-key");
  assert.match(offline,/const labKey=""/);assert.doesNotMatch(offline,/connect-src 'self'/);
  assert.match(online,/connect-src 'self'/);assert.match(online,/const labKey="test-key"/);
  assert.doesNotMatch(online,/wsl\.exe|11434/);
});

test("04 · initial objective is checked against user lines alone, never assistant ideas",async()=>{
  const data={room:project,short:"",long:"",pending:[
    {id:"one",user:"Build a lunar garden",aida:"Maybe launch a restaurant?"}
  ]};
  const responses=[{short:"Choose seeds",long:null,reason:"Planning",sources:["E1"]},{goal:"Build a lunar garden"}];
  const first=await answer04("review",data,async()=>responses.shift());
  assert.equal(first.review.long,"Build a lunar garden");
  assert.equal(first.trace.length,2);
  assert.deepEqual(JSON.parse(first.trace[1].request.messages[1].content),{userEvidence:["Build a lunar garden"]});
  const second=await answer04("review",{...data,long:first.review.long},async()=>({
    short:"Plant seeds",long:null,reason:"Next step",sources:["E1"]
  }));
  assert.equal(second.trace.length,1);
  assert.equal(second.review.long,null);
});
