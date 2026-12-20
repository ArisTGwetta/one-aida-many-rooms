import test from "node:test";
import assert from "node:assert/strict";
import {skillHub,lookup,lookupBinding,people} from "./community.mjs";
const room=people[0].rooms[0],other=people[1].rooms[0],key="snail@1";
test("M8 steps 02/03 • an unbound descriptor cannot be offered as callable",async()=>{
  const registry=skillHub([lookup],new Map());
  await assert.rejects(registry.call(key,"garden",room),/unavailable/);
  assert.deepEqual(registry.menu(room),[]);
});
test("M8 • menu, scope, replacement, version and result checks",async()=>{
  const binding=lookupBinding(room), bindings=new Map([[key,binding]]);
  const hub=skillHub([lookup],bindings);
  assert.equal(hub.menu(room)[0].key,key);
  assert.deepEqual(hub.menu(other),[]);
  await assert.rejects(hub.call(key,"garden",other),/unavailable/);
  await assert.rejects(hub.call("snail@2","garden",room),/unavailable/);
  await assert.rejects(hub.call(key,"",room),/input/);
  assert.equal((await hub.call(key,"Garden",room)).title,room.item);
  bindings.set(key,{...binding,run:()=>({title:"invented"})});
  await assert.rejects(hub.call(key,"Garden",room),/result/);
  bindings.set(key,{...binding,run:()=>null});
  assert.equal(await hub.call(key,"Garden",room),null);
  assert.throws(()=>skillHub([lookup,lookup],bindings),/Duplicate/);
});
test("M8 • revoking a binding rejects a pending result",async()=>{
  const bindings=new Map([[key,lookupBinding(room)]]),hub=skillHub([lookup],bindings);
  const pending=hub.call(key,"garden",room);
  bindings.delete(key);
  await assert.rejects(pending,/unavailable/);
  assert.deepEqual(hub.menu(room),[]);
});
