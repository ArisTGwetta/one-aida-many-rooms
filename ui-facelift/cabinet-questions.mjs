import { createCabinetStores, matchCabinetRecord, savedCabinetPin, unlockCabinetPin } from "./library-cabinets.mjs?v=note-questions-1";

const ignored = new Set("a an and are can could do does for had have how i in is it me my of on or put should the to was what when where which will with would you check search through consult ask read please postits locked open".split(" "));
const words = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const stem = word => /^[a-z]{2,}[^sui]s$/.test(word) ? word.slice(0, -1) : word;
function relevantTerms(question) {
  return [...new Set(words(question).filter(word => word.length >= 3 && !ignored.has(word)))];
}
function score(text, terms) {
  const tokens = new Set(words(text).map(stem));
  const compact = [...words(text)].join("");
  return terms.reduce((rank, term) => rank + (tokens.has(stem(term)) ? 2 : Number(term.length >= 5 && compact.includes(term))), 0);
}
export function explicitNoteRequest(message) {
  const request = /^(?:aida[,:]?\s+)?(?:(?:can|could|would) you\s+)?(?:please\s+)?(?:check|search|look (?:in|through)|consult|ask|read)\s+(?:(?:the|my)\s+)?(?:(locked|open)\s+)?post[\s-]*its?\b/i.exec(message.trim());
  return request ? (request[1]?.toLowerCase() === "locked" ? "notes" : "open-notes") : null;
}
export function findNoteMatches(records, kind, question, terms) {
  const keywords = relevantTerms(question);
  return records.filter(row => row.kind === kind)
    .map(row => ({ row, rank: score(row.title, keywords) * 3 + score(row.text, keywords) }))
    .filter(({ row, rank }) => terms ? matchCabinetRecord(row, kind, terms) : rank > 0)
    .sort((a, b) => b.rank - a.rank || a.row.title.localeCompare(b.row.title))
    .map(({ row }) => row);
}
export function chooseNoteExcerpt(row, question, terms) {
  const material = row.text.trim() || row.title;
  if (material.length <= 800) return material;
  const chunks = material.match(/[\s\S]{1,700}/gu) ?? [];
  const query = relevantTerms(terms || question);
  return chunks.reduce((best, chunk) => score(chunk, query) > score(best, query) ? chunk : best, chunks[0]).trim();
}

export function setupCabinetQuestions({ folderId, token, run, composer, answer }) {
  const store = createCabinetStores(folderId, token);
  const el = id => document.getElementById(id);
  const dialog = el("note-question");
  const launch = el("note-ask");
  const question = el("note-question-text");
  const source = el("note-question-source");
  const terms = el("note-question-terms");
  const pin = el("note-question-pin");
  const status = el("note-question-status");
  const results = el("note-question-results");
  const share = el("note-share");
  const more = el("note-search-more");
  const send = el("note-send");
  let activeToken;
  let verifiedPinToken;
  let search;
  let approved;
  let running = false;
  let ready = false;
  const needsPin = () => source.value === "notes" && verifiedPinToken !== token();
  const canUse = () => dialog.open && !running && ready && Boolean(token()) && activeToken === token();

  function refresh(isRunning = running, hasSession = ready) {
    running = isRunning;
    ready = hasSession;
    launch.disabled = running || !ready || !token();
    const pinNeeded = needsPin();
    el("note-question-lock").hidden = !pinNeeded;
    pin.required = pinNeeded;
    let configured = true;
    if (pinNeeded) {
      try { configured = Boolean(savedCabinetPin(localStorage)); }
      catch { configured = false; }
    }
    el("note-question-pin-help").textContent = configured ? "" : "Set your cabinet PIN in the Library first.";
    for (const field of [question, source, terms, pin, el("note-search"), more, send, el("note-question-close")])
      field.disabled = running;
    el("note-search").disabled ||= !configured || !ready || !token();
    more.hidden = !search?.next;
    share.hidden = !approved;
  }

  function clearApproval() {
    approved = undefined;
    share.hidden = true;
    el("note-share-title").textContent = el("note-share-text").textContent = "";
  }
  function clearSearch() {
    search = undefined;
    clearApproval();
    results.replaceChildren();
    status.textContent = "";
    refresh();
  }
  function open(kind = "open-notes", autoSearch = false) {
    if (launch.disabled || dialog.open) return;
    activeToken = token();
    verifiedPinToken = undefined;
    question.value = composer.value;
    terms.value = pin.value = "";
    source.value = kind;
    clearSearch();
    dialog.showModal();
    if (autoSearch && kind === "open-notes") el("note-search-form").requestSubmit();
    else (needsPin() ? pin : question).focus();
  }
  launch.addEventListener("click", () => open());
  dialog.addEventListener("cancel", event => { if (running) event.preventDefault(); });
  dialog.addEventListener("close", () => {
    activeToken = verifiedPinToken = undefined;
    question.value = terms.value = pin.value = "";
    clearSearch();
  });
  question.addEventListener("input", clearSearch);
  terms.addEventListener("input", clearSearch);
  source.addEventListener("change", () => {
    verifiedPinToken = undefined;
    pin.value = "";
    clearSearch();
  });

  function findBatch(state, enteredPin = "") {
    if (!canUse() || search !== state) return;
    clearApproval();
    run("Searching your Drive notes…", async () => {
      if (needsPin()) {
        if (!savedCabinetPin(localStorage)) throw Error("Set your cabinet PIN in the Library first.");
        await unlockCabinetPin(localStorage, enteredPin);
        if (activeToken !== token() || search !== state) return "";
        verifiedPinToken = activeToken;
        refresh();
      }
      const { records, next } = await store(state.kind).readPage(state.next);
      if (!dialog.open || search !== state || activeToken !== token()) return "";
      if (next && state.seen.has(next)) throw Error("Drive repeated a search page. Start the search again.");
      if (next) state.seen.add(next);
      state.next = next;
      results.replaceChildren();
      const found = findNoteMatches(records, state.kind, state.question, state.terms);
      for (const row of found) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Review excerpt · " + row.title;
        button.addEventListener("click", () => {
          if (!canUse() || search !== state) return;
          approved = { question: state.question, title: row.title, excerpt: chooseNoteExcerpt(row, state.question, state.terms) };
          el("note-share-title").textContent = row.title;
          el("note-share-text").textContent = approved.excerpt;
          share.hidden = false;
          send.focus();
        });
        results.append(button);
      }
      if (found.length) return "Pick a note to review the excerpt.";
      return next ? "No matches in this batch. Continue the search or try different terms." : "No matches in this cabinet. Try different terms.";
    }, status);
  }

  el("note-search-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!canUse() || !question.value.trim() || !["notes", "open-notes"].includes(source.value)) return;
    const enteredPin = pin.value;
    pin.value = "";
    clearSearch();
    search = { kind: source.value, question: question.value.trim(), terms: terms.value.trim(), next: null, seen: new Set() };
    findBatch(search, enteredPin);
  });
  more.addEventListener("click", () => { if (search?.next) findBatch(search); });
  send.addEventListener("click", () => {
    if (!canUse() || !approved) return;
    const payload = approved;
    clearApproval();
    run("Waiting for Aida’s answer…", async () => {
      await answer(payload);
      dialog.close();
      return "Answered from your approved excerpt.";
    }, status);
  });
  return { refresh, open };
}
