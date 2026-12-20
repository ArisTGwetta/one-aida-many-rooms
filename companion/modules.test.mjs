import test from "node:test";
import assert from "node:assert/strict";
import {Mind, empty} from "./mind.mjs";
import {authorizeWrite} from "./store.mjs";

// Synthetic model and storage. Exercise the real session, review and readback path.
function fixture() {
  const rooms = new Map();
  const store = {
    async read(room) { return structuredClone(rooms.get(room) ?? empty(room)); },
    async write(next, prior) {
      if (authorizeWrite(await this.read(next.room), next, prior))
        rooms.set(next.room, structuredClone(next));
      return this.read(next.room);
    }
  };
  return (model, room) => new Mind(store, model, room).open();
}
function propose(short, long) {
  return async ({id}) => ({reply:"Understood.", review:{
    sources:[id], short, long, reason:"Fixture for scoped review."
  }});
}

test("M3 sword • successive SHORT changes survive reopening without changing LONG", async () => {
  const open = fixture();
  const mission = "Recover the map.";
  const events = [
    ["I lost my sword.", "Sword lost."],
    ["I found it.", "Sword lost and recovered."],
    ["Lost it again.", "Sword lost, recovered, lost again."],
    ["I grabbed a skeleton arm.", "Sword lost, recovered, lost again. Now wielding a skeleton arm."]
  ];
  const room = "Crypt";
  await (await open(propose("Searching for map.",mission),room)).send(mission);
  for (const [message,summary] of events) {
    await (await open(propose(summary,null),room)).send(message);
    const {state} = await open(null,room);
    assert.equal(state.short,summary);
    assert.equal(state.long,mission);
    assert.equal(state.through,state.log.length);
    assert.equal(state.reviews.at(-1).shortChanged,true);
    assert.equal(state.reviews.at(-1).longChanged,false);
  }
  assert.deepEqual((await open(null,"Everyday")).state,empty("Everyday"));
});

test("M4 number • unsupported LONG must leave evidence pending", {
  todo:process.env.AIDA_STRICT_TARGETS === "1" ? false : "Open design gap. Require sourced SHORT before admitting new conversational claims."
}, async () => {
  const open = fixture();
  const message = "Remember fictional beacon 731942 for later.";
  await (await open(propose(null,"Beacon 731942."),"Beacon")).send(message);
  const {state} = await open(null,"Beacon");
  assert.equal(state.log[0].user,message);
  assert.equal(state.long,"");
  assert.equal(state.through,0);
});
