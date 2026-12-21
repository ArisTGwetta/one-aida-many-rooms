import test from "node:test";
import assert from "node:assert/strict";
import {assemble} from "./assemble.mjs";
import {connect,scopes} from "./cloud.mjs";
import {Mind} from "../mind.mjs";

test("PIN • synthetic segment order, wrong provider and malformed route",()=>{
 const r={provider:"openai",prefix:"sk-",segments:["aaaa","bbbb","cccc"]};
 const data={routes:{"201":r}};
 assert.equal(assemble(data,"201"),"sk-ccccaaaabbbb");
 assert.throws(()=>assemble(data,"012"));
 assert.throws(()=>assemble(data,"20"));
 r.provider="other";assert.throws(()=>assemble(data,"201"));
});
const account="test@example.invalid";
const response={access_token:"test",scope:scopes.join(" ")};
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test("OAuth rejects wrong address before any Drive request",async()=>{
 let calls=0;
 await assert.rejects(connect(response,account,storage(),async()=>{calls++;return Response.json({sub:"u",email_verified:true,email:"other@example.invalid"})}),/mismatch/);
 assert.equal(calls,1);
});
test("two independent clients, scoped cloud records, correction, stale writer, private folder check",async()=>{
 const files=new Map();let serial=0;
 const fake=async(url,options)=>{
   assert.notEqual(options.method,"PATCH");const u=new URL(url),key=u.pathname.split("/").at(-1);
   if(key==="userinfo")return Response.json({sub:"fake",email_verified:true,email:account});
   if(key==="generateIds")return Response.json({ids:["id"+ ++serial]});
   if(options.method==="POST"){
     const data=options.body.split("\r\n").filter(line=>line.startsWith("{")).map(line=>JSON.parse(line));
     const [meta,room]=data;files.set(meta.id,{...meta,shared:false,ownedByMe:true,record:room,v:1});
     return Response.json({id:meta.id});
   }
   if(key==="files"){
     const q=u.searchParams.get("q");
     return Response.json({files:[...files.values()].filter(f=>f.parents?q.includes("'"+f.parents[0]+"'")&&q.includes(f.appProperties.room):q.includes(f.appProperties.labOwner))});
   }
   const f=files.get(key);
   if(options.method==="PATCH"){
     assert.equal(options.headers["If-Match"],'"'+f.v+'"');
     f.record=JSON.parse(options.body);f.v++;
   }
   return Response.json(JSON.parse(JSON.stringify(f.record),(k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).reverse()):v));
 };
 const phone=await connect(response,account,storage(),fake),desktop=await connect(response,account,storage(),fake);
 assert.equal(await phone("aida"),null);
 const model=async i=>({reply:"ok",review:{short:i.message,long:null,reason:"test",sources:[i.id]}});
 const a=await new Mind(await phone("aida",true),model).open();
 await a.send("amber");await a.finish();
 const b=await new Mind(await desktop("aida"),model).open();
 const stale=await new Mind(await phone("aida"),model).open();
 assert.equal(b.state.short,"amber");
 await b.send("blue");await b.finish();
 assert.equal(files.get("id2").record.short,"amber");
 assert.equal(files.get("id3").appProperties.previous,"id2");
 await assert.rejects(stale.send("red"),/changed/);
 assert.equal((await (await phone("aida")).read("Everyday")).short,"blue");
 assert.equal((await (await phone("felicity",true)).read("Everyday")).short,"");
 const fork=structuredClone(files.get("id3"));fork.id="fork";files.set("fork",fork);
 await assert.rejects((await phone("aida")).read("Everyday"),/Conflicting/);
 files.get("id1").shared=true;
 await assert.rejects(phone("aida"),/private/);
});

import {pendingMessage} from "./pending.mjs";
test("Pending save reports the safe reason without disclosing raw errors",()=>{
 assert.match(pendingMessage(Error("No strong revision tag. Overwrite refused.")),/Overwrite blocked/);
 assert.match(pendingMessage(Error("Drive write unconfirmed. Retry the save.")),/Readback/);
 assert.doesNotMatch(pendingMessage(Error("private marker")),/private marker/);
});
import {sameRecord} from "../mind.mjs";
test("compare nested fields independently of key order, preserving values and array order",()=>{
 assert.ok(sameRecord({a:1,b:[{c:2,d:3}]},{b:[{d:3,c:2}],a:1}));
 assert.ok(!sameRecord([1,2],[2,1]));
 assert.ok(!sameRecord({a:1},{a:"1"}));
 const e=Object.assign(Error("private"),{saveStage:"reserve ID"});
 assert.match(pendingMessage(e),/reserve ID/);
 assert.doesNotMatch(pendingMessage(e),/private/);
});
