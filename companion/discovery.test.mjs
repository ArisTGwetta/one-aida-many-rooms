import test from "node:test";
import assert from "node:assert/strict";
import {createSkillRegistry, skillDescriptor} from "../skill-registry.mjs";

// Characterize the earlier API before choosing a pilot adapter. No real skill or data.
test("M8 steps 02/03 • an unbound descriptor cannot be offered as callable", {
  todo: process.env.AIDA_STRICT_TARGETS === "1" ? false : "Pilot discovery needs a trusted live binding"
}, async () => {
  const registry = createSkillRegistry([]);
  const record = skillDescriptor("example_lookup", 1, "read", "Synthetic lookup", []);
  await assert.rejects(registry.dispatch(record, {}, "read"), /unavailable/);
  const callable = registry.available([record], {}).filter(d => d.availability === "available");
  assert.deepEqual(callable.map(d => d.id), []);
});
