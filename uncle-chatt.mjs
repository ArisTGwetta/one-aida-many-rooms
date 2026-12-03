import { openAIModel } from "./providers.mjs";
import { skillDescriptor } from "./skill-registry.mjs";

const take = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";
export function uncleChattBinding(authorized) {
  return {
    descriptor: {
      ...skillDescriptor("ask_uncle_chatt", 1, "manual", "Prepare a private draft for Francisco to review and copy to ChatGPT.",
        [{ name: "question", description: "The help Francisco is seeking.", required: true }]),
      authorization: "review-only"
    },
    validate: input => Object.keys(input ?? {}).length === 1 && Boolean(take(input.question, 1200)) && input.question.length <= 1200,
    authorize: authorized,
    run({ question }, { recent = [] }) {
      const context = recent.slice(-4).map(item => (item.role === "user" ? "Francisco" : "Aida") +
        ": " + take(item.text, 400)).join("\n");
      const reply = [...recent].reverse().find(item => item.role === "aida");
      return { status: "draft", brief: [
        "Question\n" + take(question, 1200),
        "Relevant context\n" + (context || "[Add the context you want to share.]"),
        "What Aida tried\n" + (reply ? "Latest reply: " + take(reply.text, 400) : "[Add any steps already tried.]"),
        "Uncertainties\n[Add what is still unclear or unverified.]",
        "Help requested\nPlease answer the question and flag assumptions or missing information."
      ].join("\n\n") };
    },
    validateResult: result => result?.status === "draft" && typeof result.brief === "string" && result.brief.length <= 5000
  };
}

const consultationContract = {
  instructions: "Answer the approved brief as an independent assistant. Be concise and identify assumptions or uncertainty.",
  schema: { type: "object", properties: { answer: { type: "string" } },
    required: ["answer"], additionalProperties: false },
  maxTokens: 900
};

export async function consultUncleChatt(brief, transport) {
  if (typeof brief !== "string" || !brief.trim() || brief.length > 5000) {
    throw new Error("Prepare a brief of up to 5,000 characters.");
  }
  const result = await transport({ provider: "openai", model: openAIModel,
    input: { brief }, contract: consultationContract });
  let value;
  try { value = JSON.parse(result.raw); }
  catch { throw new Error("Uncle Chatt returned an unreadable answer."); }
  if (!value || Object.keys(value).length !== 1 || typeof value.answer !== "string" ||
      !value.answer.trim() || value.answer.length > 6000) {
    throw new Error("Uncle Chatt returned an invalid answer.");
  }
  return { brief, answer: value.answer.trim(), provider: result.provider, model: result.model, usage: result.usage };
}

export function setupUncleChatt({ registry, contextSource, run, recent, consult, canConsult, scope }) {
  const id = name => document.getElementById(name);
  const dialog = id("chatt-dialog");
  const button = id("chatt-open");
  const question = id("chatt-question");
  const draft = id("chatt-brief");
  const status = id("chatt-status");
  const send = id("chatt-send");
  const answer = id("chatt-answer");
  let offer;
  let fallbackExchange;
  const defaultLabel = "Ask Uncle Chatt";
  function currentOffer() {
    return offer?.scope === scope() ? offer : undefined;
  }
  let sending = false;
  let prepared = false;
  let sent = false;

  function refreshSend() {
    const available = canConsult();
    send.disabled = sending || sent || !prepared || !draft.value.trim() || !available;
    id("chatt-api-note").hidden = available;
  }
  const capability = registry.descriptors().find(skill => skill.id === "ask_uncle_chatt");
  function clear() {
    fallbackExchange = undefined;
    question.value = draft.value = "";
    id("chatt-include-recent").checked = false;
    status.textContent = "";
    draft.disabled = id("chatt-copy").disabled = true;
    answer.hidden = true;
    answer.textContent = "";
    prepared = sent = false;
    id("chatt-discard").textContent = "Discard";
    refreshSend();
  }
  button.addEventListener("click", () => {
    clear();
    question.value = take(currentOffer()?.question || id("message").value, 1200);
    dialog.showModal();
    if (question.value) {
      prepare();
      return;
    }
    // A conversational suggestion can arrive without a structured offer.
    const latest = recent().slice(-2);
    if (latest[0]?.role === "user" && latest[1]?.role === "aida") {
      question.value = "Help with the question or next step in this exchange.";
      id("chatt-include-recent").checked = true;
      fallbackExchange = latest;
      prepare();
    } else {
      question.focus();
    }
  });
  function prepare() {
    if (sending) return;
    const input = { question: question.value.trim() };
    prepared = sent = false;
    answer.hidden = true;
    answer.textContent = "";
    refreshSend();
    const context = { recent: id("chatt-include-recent").checked ? fallbackExchange ?? recent() : [] };
    draft.value = "";
    draft.disabled = id("chatt-copy").disabled = true;
    run("Preparing a local draft…", async () => {
      const base = await contextSource.load();
      if (!registry.catalog(base.capabilities).some(skill =>
        skill.id === capability.id && skill.version === capability.version && skill.availability === "available")) {
        throw new Error("Ask Uncle Chatt is unavailable.");
      }
      const result = await registry.dispatch({ id: capability.id, version: capability.version, input }, context, "manual");
      if (!dialog.open) return "";
      draft.value = result.brief;
      draft.disabled = id("chatt-copy").disabled = false;
      prepared = true;
      refreshSend();
      return "Review and edit the brief before sending or copying it.";
    }, status);
  }
  id("chatt-form").addEventListener("submit", event => {
    event.preventDefault();
    prepare();
  });
  draft.addEventListener("input", () => {
    sent = false;
    refreshSend();
  });
  dialog.addEventListener("cancel", event => { if (sending) event.preventDefault(); });
  send.addEventListener("click", () => {
    if (send.disabled) return;
    const approvedBrief = draft.value;
    run("Sending the approved brief to Uncle Chatt…", async () => {
      sending = true;
      draft.readOnly = id("chatt-discard").disabled = true;
      refreshSend();
      try {
        const result = await consult(approvedBrief);
        if (!dialog.open) return "";
        answer.textContent = result.answer;
        answer.hidden = false;
        id("chatt-discard").textContent = "Done";
        sent = true;
        return "Answer received. You can discuss it with Aida in this conversation.";
      } catch (error) {
        if (error.code === "transport_uncertain") {
          throw new Error("The API outcome is uncertain. Your brief is still here. Sending again may make another billable request.");
        }
        if (error.status === 401) throw new Error("OpenAI rejected the API credential. Unlock it again before retrying.");
        throw error;
      } finally {
        sending = false;
        draft.readOnly = id("chatt-discard").disabled = false;
        refreshSend();
      }
    }, status);
  });
  id("chatt-copy").addEventListener("click", async () => {
    if (!draft.value.trim()) return;
    try {
      await navigator.clipboard.writeText(draft.value);
      status.textContent = "Copied. Paste it into ChatGPT when you’re ready.";
    } catch {
      draft.focus();
      draft.select();
      status.textContent = "Clipboard unavailable. Copy the selected text manually.";
    }
  });
  id("chatt-discard").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", clear);
  return {
    offer(text) {
      offer = { question: text, scope: scope() };
      button.textContent = "Review Aida’s brief for Uncle Chatt";
    },
    reset() {
      offer = undefined;
      button.textContent = defaultLabel;
      if (dialog.open) dialog.close();
    },
    refresh(busy, authorized) {
      if (!currentOffer()) {
        offer = undefined;
        button.textContent = defaultLabel;
      }
      button.disabled = busy || !authorized;
      id("chatt-prepare").disabled = busy || !authorized;
      refreshSend();
    }
  };
}
