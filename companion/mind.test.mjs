import test from "node:test";
import assert from "node:assert/strict";
import {Mind,empty,context,find,validate} from "./mind.mjs";
import {driveStore,authorizeWrite} from "./store.mjs";
import {rehearsal,respond} from "./provider.mjs";
import {portrait} from "./view.mjs";
const open=(store,model=rehearsal,room="Everyday",mode="Permanent")=>new Mind(store,model,room,mode).open();
function memory(){
  const data=new Map();
  return {data,read:async key=>structuredClone(data.get(key)??empty(key)),
    async write(next,prior){if(authorizeWrite(await this.read(next.room),next,prior))data.set(next.room,structuredClone(next));return this.read(next.room)}};
}
const views=(short,long)=>async input=>{
  const reply=await rehearsal(input);
  return {...reply,review:{...reply.review,short,long,reason:"Synthetic evidence."}};
};
test("Number • no-change, abrupt closure, rollover, new client, correction and source history",async()=>{
  const store=memory();const a=await open(store);
  const old=await a.send("Hunny, please keep the beacon number 731942");
  for(let n=0;n<9;n++)await a.send("Different topic "+n);
  const b=await open(store);
  assert.equal(b.state.log.length,10);
  assert.equal(b.state.log[0].id,old.id);
  assert.equal(b.state.short,"");
  const response=await b.send("What was the beacon number?");
  assert.match(response.aida,/731942/);
  assert.ok(response.references.includes(old.id));
  await b.send("Correction, the beacon number is 112233");
  for(let n=0;n<7;n++)await b.send("Other "+n);
  const c=await open(store);
  const found=find(c.state,"beacon number");
  assert.equal(found[0].user,"Correction, the beacon number is 112233");
  assert.equal(c.state.log[0].user,old.user);
  assert.match((await c.send("What was the beacon number?")).aida,/112233/);
});
test("Gandalf • incomplete LONG blocks advancement, evidence recovers across batches",async()=>{
  const store=memory();let b=await open(store,views("Returned",undefined));
  await b.send("Gandalf returned.");
  assert.equal(b.state.through,0);assert.equal(b.state.short,"");
  for(let i=0;i<12;i++)await b.send("Follow Frodo "+i);
  await assert.rejects(b.finish(),/pending/);
  let calls=0;
  b=await open(store,async input=>{
    if(calls++===0){
      assert.equal(input.pending[0].user,"Gandalf returned.");
      return views("Following Frodo","Gandalf lives. Continue to Mordor.")(input);
    }
    assert.match(input.long,/Gandalf/);
    return views("Following Frodo "+calls,null)(input);
  });
  while(await b.review()){}
  assert.equal(calls,4);assert.equal(b.state.through,13);
  assert.equal(b.state.reviews.flatMap(r=>r.sources).length,13);
  await b.finish();
  assert.match((await open(store)).state.long,/Gandalf/);
});
test("Privacy • private review, off record, guest and discard leave no new store entries",async()=>{
  const store=memory(),a=await open(store,views("Private baseline","Global goal"));
  await a.send("prior");
  const before=structuredClone(store.data);
  const temp=await open(store,views("Temporary plan","Temporary long"),"Everyday","Temporary");
  assert.equal(temp.state.short,"Private baseline");
  await temp.send("secret 849302");assert.equal(temp.state.short,"Temporary plan");
  assert.equal(temp.state.log.length,1);
  await temp.finish("neither");
  const guest=await open(store,rehearsal,"Everyday","Guest");
  assert.equal(guest.state.short,"");assert.equal(guest.state.log.length,0);
  await guest.send("guest only");await assert.rejects(guest.finish("both"));
  await guest.finish("neither");
  await a.send("Off the record, not for tomorrow");
  await a.send("skip",{exclude:true});
  assert.deepEqual(before,store.data);assert.equal(a.state.log.length,1);
});
for(const choice of ["both","understanding","exchanges","neither"])test("Transfer • "+choice,async()=>{
  const store=memory(),a=await open(store,views("New situation","Enduring plan"),"Everyday","Temporary");
  await a.send("private marker");
  await assert.rejects(a.finish("cancel"));assert.equal(store.data.size,0);
  await a.finish(choice);
  const {state}=await open(store);
  assert.equal(JSON.stringify(state).includes("private marker"),["both","exchanges"].includes(choice));
  assert.equal(state.long==="Enduring plan",["both","understanding"].includes(choice));
});
test("Guest • a project name and the owner's identity stay outside guest requests",async()=>{
  const guest=await open({read:()=>assert.fail("Guest read storage")},async input=>{
    assert.equal(input.room,"Everyday");
    assert.ok(!input.everyday);
    return respond(async request=>{
      assert.doesNotMatch(JSON.stringify(request),/Francisco|Secret project/);
      return {raw:JSON.stringify(await rehearsal(input))};
    },input);
  },"Secret project","Guest");
  await guest.send("Hello");
  assert.equal(guest.state.room,"Everyday");
});
test("Review • long pending evidence is complete and still searchable after recent turns",async()=>{
  const original="x".repeat(3900)+" beacon 731942";
  const store=memory(),a=await open(store,async()=>({reply:"z".repeat(5000)+" extra evidence"}));
  await a.send(original);
  for(let i=0;i<5;i++)await a.send("Other "+i);
  assert.equal(context(a.state,"beacon").matches[0].id,a.state.log[0].id);
  const b=await open(store,async input=>{
    assert.equal(input.pending.length,1);
    assert.equal(input.pending[0].user,original);
    assert.match(input.pending[0].aida,/extra evidence$/);
    return rehearsal(input);
  });
  await b.review();
  assert.equal(b.state.through,1);
});
test("Rias • projects survive inactivity and never export history automatically",async()=>{
  const store=memory(),home=await open(store,views("Vacation","Be kind"));
  await home.send("Global premise");
  const game=await open(store,views("Character died","Rias quest"),"Rias");
  assert.equal(game.global.long,"Be kind");await game.send("Francisco's character died");
  for(let n=0;n<20;n++)await home.send("Another day");
  const project=await open(store,rehearsal,"Doll Factory");
  assert.ok(!JSON.stringify(context(project.state,"character",project.global)).includes("died"));
  assert.ok(!JSON.stringify(home.state).includes("died"));
  assert.equal((await open(store,rehearsal,"Rias")).state.short,"Character died");
});
test("Recovery • lost acknowledgement, no duplicate delivery or second model call",async()=>{
  const store=memory();let calls=0;
  const a=await open(store,async x=>{calls++;return rehearsal(x)});
  const write=store.write.bind(store);
  store.write=async(...args)=>{await write(...args);throw Error("lost")};
  await assert.rejects(a.send("beacon 731942"),/lost/);
  await assert.rejects(a.send("oops"),/retry/);store.write=write;
  await a.retry();
  assert.equal(calls,1);assert.equal(a.state.log.length,1);
});
test("Recovery • stale and concurrent sends cannot overwrite a winning writer",async()=>{
  const store=memory(),a=await open(store),b=await open(store);
  const first=a.send("first");
  await assert.rejects(a.send("duplicate"));await first;
  await assert.rejects(b.send("stale"),/changed/);
  assert.equal((await open(store)).state.log[0].user,"first");
});
test("Failed memory proposal cannot invent a source or overwrite old views",async()=>{
  const store=memory();
  const a=await open(store,async()=>({reply:"OK",review:{sources:["unknown"],short:"False",long:"False",reason:"bad"}}));
  await a.send("Hello");
  assert.equal(a.state.short,"");assert.equal(a.state.log.length,1);assert.equal(a.state.through,0);
  await assert.rejects(a.review());assert.equal(a.state.through,0);
  assert.throws(()=>validate({...a.state,log:[...a.state.log,...a.state.log]},"Everyday"));
});
test("Face replacement • presentation receives no history and writes no memory",async()=>{
  const store=memory(),a=await open(store);await a.send("Hello");
  const snapshot=structuredClone(store.data),img={removeAttribute(k){delete this[k]}};
  portrait(img)("welcome",true);assert.ok(img.src.endsWith(".png"));
  portrait(img)("reply",false);assert.equal(img.src,undefined);assert.deepEqual(snapshot,store.data);
});
test("Drive adapter • conditional writes, fresh readback, recovery and ambiguous list rejection",async()=>{
  let file,record,tag=0,ambiguous=false;
  const drive={
    list:async()=>({files:file?[file]:[],incompleteSearch:ambiguous}),
    generateId:async()=>"verified",
    async uploadJson(id,name,appProperties,s){file={id,appProperties};record=structuredClone(s);tag++},
    async readVersioned(){return {record:structuredClone(record),etag:tag}},
    async replaceVersioned(id,s,etag){assert.equal(etag,tag);record=structuredClone(s);tag++}
  };
  const store=driveStore(drive,"folder"),a=await open(store);
  await a.send("Beacon number 731942");await a.send("And again");
  const b=await open(driveStore(drive,"folder"));assert.equal(b.state.log.length,2);
  ambiguous=true;await assert.rejects(open(store),/Ambiguous/);assert.equal(tag,2);
});
