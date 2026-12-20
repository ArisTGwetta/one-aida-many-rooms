import test from "node:test";
import assert from "node:assert/strict";
import {worktable} from "./worktable.mjs";
const hit = {title:"Town square",location:"San Gabriel / Art",privateNotes:"hidden"};
test("M9 • Snail preview shows only approved fields as plain text",()=>{
  const node = {}, display = worktable(node).open(()=>true);
  assert.equal(display(hit),true);
  assert.equal(node.textContent,"Town square\nSan Gabriel / Art");
  assert.throws(()=>display({title:"Missing location"}));
  display({...hit,title:"<img>"});
  assert.equal(node.textContent,"<img>\nSan Gabriel / Art");
});
test("M9 • switching away and back revokes old results even in the same room",()=>{
  const node = {}, table = worktable(node), first = table.open(()=>true);
  first(hit);
  const next = table.open(()=>true);
  assert.equal(node.hidden,true);
  assert.equal(node.textContent,"");
  next({...hit,title:"Second"});
  assert.equal(first(hit),false);
  assert.equal(node.textContent,"Second\nSan Gabriel / Art");
  table.clear();
  assert.equal(next(hit),false);
  assert.equal(node.textContent,"");
});
test("M9 • revoked permission clears preview on next request",()=>{
  let allowed=true;
  const node={}, display=worktable(node).open(()=>allowed);
  display(hit);
  allowed=false;
  assert.equal(display(hit),false);
  assert.equal(node.hidden,true);
  assert.equal(node.textContent,"");
});
