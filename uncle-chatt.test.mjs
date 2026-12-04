import assert from "node:assert/strict";
import test from "node:test";
import { createSkillRegistry } from "./skill-registry.mjs";
import { createStructuredTransport } from "./providers.mjs";
import { consultUncleChatt, setupUncleChatt, uncleChattBinding } from "./uncle-chatt.mjs";
import { createAwakeSteward } from "./awake-context.mjs";

test("Uncle Chatt is a manual draft capability with opt-in context and no model or write", async () => {
  let allowed = false;
  const registry = createSkillRegistry([uncleChattBinding(() => allowed)]);
  const request = { id: "ask_uncle_chatt", version: 1, input: { question: "How can we verify this?" } };
  const recent = [{ role: "user", text: "A private fixture." }, { role: "aida", text: "We tried a dry run." }];
  await assert.rejects(registry.dispatch(request, {}, "manual"), /unauthorized/);
  allowed = true;
  await assert.rejects(registry.dispatch(request, { recent }, "read"), /unavailable/);
  const without = await registry.dispatch(request, {}, "manual");
  assert.ok(!without.brief.includes("private fixture"));
  const withContext = await registry.dispatch(request, { recent }, "manual");
  assert.equal(withContext.status, "draft");
  assert.match(withContext.brief, /Francisco: A private fixture/);
  assert.match(withContext.brief, /What Aida tried\nLatest reply: We tried a dry run/);
  assert.match(withContext.brief, /Uncertainties[\s\S]+Help requested/);

  const empty = { long: [], short: [], recent: [], facts: [], insights: [] };
  const steward = createAwakeSteward({ async load() {
    return { global: empty, projects: [], capabilities: [], references: [] };
  } }, { skills: registry });
  const user = { text: "Could Uncle Chatt help?", source: "turn:fixture:user" };
  const context = await steward.assemble([], user);
  const receipt = await steward.apply({ context, user, memory: { recent: [] } }, {
    action: { kind: "request_capability", target: request.id, arguments: [{ name: "question", value: request.input.question }],
      sources: [user.source], uncertainty: null },
    changes: [], candidates: [], contradictions: [], rebuild: null
  });
  assert.deepEqual(receipt.outcome, { status: "proposed", route: "ask_uncle_chatt" });
  assert.deepEqual(receipt.applied, []);
});

test("Uncle Chatt sends exactly the approved brief through standalone OpenAI transport", async () => {
  const brief = "  Approved question\nExplicitly included excerpt.  ";
  const transport = createStructuredTransport({
    keyFor: () => "fixture-key",
    async fetchRequest(url, request) {
      assert.equal(url, "https://api.openai.com/v1/responses");
      const body = JSON.parse(request.body);
      assert.deepEqual(JSON.parse(body.input), { brief });
      assert.equal(body.store, false);
      assert.ok(!Object.hasOwn(body, "previous_response_id"));
      assert.ok(!Object.hasOwn(body, "tools"));
      assert.match(body.instructions, /independent assistant/);
      assert.doesNotMatch(JSON.stringify(body), /Aida|continuity|identity/);
      return Response.json({ status: "completed", output: [{ type: "message", content: [
        { type: "output_text", text: JSON.stringify({ answer: "An independent answer." }) }
      ] }] });
    }
  });
  const receipt = await consultUncleChatt(brief, transport);
  assert.equal(receipt.brief, brief);
  assert.equal(receipt.answer, "An independent answer.");
  await assert.rejects(consultUncleChatt(" ", transport), /Prepare a brief/);
  await assert.rejects(consultUncleChatt(brief, async () => ({ raw: '{"answer":"","extra":true}' })), /invalid answer/);
});

test("the dialog sends only after approval and keeps edited text after a failed call", async () => {
  const controls = new Map();
  class Control extends EventTarget {
    value = "";
    showModal() { this.open = true; }
    close() { this.open = false; this.dispatchEvent(new Event("close")); }
    focus() {}
  }
  const originalDocument = globalThis.document;
  globalThis.document = {
    getElementById(id) {
      if (!controls.has(id)) controls.set(id, new Control());
      return controls.get(id);
    }
  };
  const control = id => document.getElementById(id);
  const fire = (id, event) => control(id).dispatchEvent(new Event(event, { cancelable: true }));
  const registry = createSkillRegistry([uncleChattBinding(() => true)]);
  const attempts = [];
  const published = [];
  const directDrafts = [];
  let work;
  try {
    let activeScope = "atlas";
    let recent = [{ role: "user", text: "Private history." }];
    const controlsApi = setupUncleChatt({
      registry, contextSource: { load: async () => ({ capabilities: [] }) },
      scope: () => activeScope,
      recent: () => recent,
      canConsult: () => true,
      chatStatus: () => control("chat-status"),
      onDirectDraft: entry => directDrafts.push(entry),
      run(label, action, target) {
        work = action().then(text => { target.textContent = text; }, error => { target.textContent = error.message; });
      },
      async consult(brief) {
        attempts.push(brief);
        if (attempts.length === 1) throw Object.assign(new Error("Timed out"), { code: "transport_uncertain" });
        published.push("A scoped answer.");
      }
    });
    controlsApi.offer("Private proposal from Atlas.");
    activeScope = null;
    controlsApi.refresh(false, true);
    fire("chatt-open", "click");
    assert.equal(control("chatt-question").value, "");
    control("chatt-dialog").close();

    control("message").value = "Let’s ask Uncle Chatt.";
    fire("chatt-open", "click");
    await work;
    assert.match(control("chatt-brief").value, /Let’s ask Uncle Chatt/);
    assert.deepEqual(directDrafts, [{ text: "Let’s ask Uncle Chatt.", composerText: "Let’s ask Uncle Chatt." }]);
    control("chatt-question").value = "A revised question.";
    fire("chatt-form", "submit");
    await work;
    assert.equal(directDrafts.length, 1);
    assert.deepEqual(attempts, []);
    control("chatt-dialog").close();
    control("message").value = "";

    recent = [
      { role: "user", text: "An older exchange outside the brief." },
      { role: "aida", text: "An older answer." },
      { role: "user", text: "How should we verify the map?" },
      { role: "aida", text: "Could Uncle Chatt suggest a way to verify the legend?" }
    ];
    fire("chatt-open", "click");
    await work;
    assert.match(control("chatt-brief").value, /verify the map/);
    assert.match(control("chatt-brief").value, /verify the legend/);
    assert.doesNotMatch(control("chatt-brief").value, /older exchange/);
    assert.deepEqual(attempts, []);
    control("chatt-dialog").close();

    controlsApi.offer("Aida’s proposed question.");
    control("message").value = "An unrelated unsent message.";
    fire("chatt-open", "click");
    await work;
    assert.match(control("chatt-brief").value, /Aida’s proposed question/);
    assert.doesNotMatch(control("chatt-brief").value, /unrelated unsent message/);
    assert.equal(control("chatt-send").disabled, false);
    assert.deepEqual(attempts, []);
    assert.doesNotMatch(control("chatt-brief").value, /Private history|verify the map/);
    assert.equal(control("chatt-copy").disabled, false);
    control("chatt-brief").value = "Edited and approved brief.";
    fire("chatt-brief", "input");
    fire("chatt-send", "click");
    assert.equal(control("chatt-dialog").open, false);
    fire("chatt-send", "click");
    await work;
    assert.deepEqual(attempts, ["Edited and approved brief."]);
    assert.equal(control("chatt-brief").value, attempts[0]);
    assert.match(control("chatt-status").textContent, /another billable request/);
    assert.equal(control("chatt-dialog").open, true);
    assert.equal(control("chatt-send").disabled, false);
    fire("chatt-send", "click");
    await work;
    assert.deepEqual(attempts, [attempts[0], attempts[0]]);
    assert.deepEqual(published, ["A scoped answer."]);
    assert.equal(directDrafts.length, 1);
    assert.equal(control("chatt-dialog").open, false);
    assert.match(control("chat-status").textContent, /replied in the conversation/);
    assert.equal(control("chatt-send").disabled, true);
  } finally {
    globalThis.document = originalDocument;
  }
});
