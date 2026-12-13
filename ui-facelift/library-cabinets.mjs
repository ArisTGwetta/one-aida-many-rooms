import { createOwnedRecords, newRecordId } from "./owned-records.mjs?v=cabinet-lock-1";

const types = { dates: "Important dates", notes: "Locked post-its & notes", "open-notes": "Open post-its & notes" };
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export function validCabinetRecord(row) {
  return Object.keys(row).sort().join() === "date,id,kind,text,title" && Object.hasOwn(types, row.kind) &&
    typeof row.title === "string" && Boolean(row.title.trim()) && row.title.length <= 120 &&
    typeof row.text === "string" && row.text.length <= 4000 &&
    (row.kind === "dates" ? validDate(row.date) : row.date === null);
}

const pinKey = "aida.cabinet-pin.v1";
const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
const bytes = value => Uint8Array.from(value.match(/../g), pair => parseInt(pair, 16));
export function savedCabinetPin(storage) {
  const text = storage.getItem(pinKey);
  if (text === null) return null;
  const record = JSON.parse(text);
  if (!record || !/^[a-f0-9]{32}$/.test(record.salt) || !/^[a-f0-9]{64}$/.test(record.digest))
    throw Error("The cabinet PIN stored in this browser is unreadable.");
  return record;
}

async function pinDigest(pin, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const digest = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 150000, hash: "SHA-256" }, key, 256);
  return hex(new Uint8Array(digest));
}

export async function unlockCabinetPin(storage, pin, confirmation = "") {
  if (!/^\d{4,8}$/.test(pin)) throw Error("Enter a 4–8 digit cabinet PIN.");
  const existing = savedCabinetPin(storage);
  if (existing) {
    if (await pinDigest(pin, bytes(existing.salt)) !== existing.digest) throw Error("That cabinet PIN didn't match.");
    return;
  }
  if (pin !== confirmation) throw Error("The two PIN entries must match.");
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const digest = await pinDigest(pin, salt);
  if (savedCabinetPin(storage)) throw Error("Another tab set the PIN. Enter that PIN to unlock.");
  storage.setItem(pinKey, JSON.stringify({ salt: hex(salt), digest }));
}

export function matchCabinetRecord(row, kind, query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const content = [row.title, row.date ?? "", row.text].join(" ").toLowerCase();
  return terms.length > 0 && row.kind === kind && terms.every(term => content.includes(term));
}

export function createCabinetStores(folderId, token) {
  const locked = createOwnedRecords(folderId, token, "aida-library-cards-v1", row => validCabinetRecord(row) && row.kind !== "open-notes");
  const open = createOwnedRecords(folderId, token, "aida-open-notes-v1", row => validCabinetRecord(row) && row.kind === "open-notes");
  return kind => kind === "open-notes" ? open : locked;
}

export function setupLibraryCabinets({ folderId, token, run }) {
  const storeFor = createCabinetStores(folderId, token);
  const el = id => document.getElementById(id);
  const picker = el("palace-source");
  const panel = el("cabinet-panel");
  const fieldset = el("cabinet-controls");
  const form = el("cabinet-editor");
  const unlock = el("cabinet-unlock");
  const pin = el("cabinet-pin");
  const repeat = el("cabinet-pin-repeat");
  const search = el("cabinet-search");
  const results = el("cabinet-items");
  const more = el("cabinet-more");
  const title = el("cabinet-title");
  const date = el("cabinet-date");
  const text = el("cabinet-text");
  const status = el("cabinet-status");
  let matches = [];
  let searchState;
  let unlockedToken;
  let view = 0;
  let editing;
  let draftId;
  let running = false;
  const active = () => Object.hasOwn(types, picker.value);
  const isUnlocked = () => Boolean(unlockedToken && unlockedToken === token());
  const needsPin = () => picker.value !== "open-notes";
  const canUse = () => !running && active() && Boolean(token()) && (!needsPin() || isUnlocked());

  function clearEditor() {
    editing = draftId = undefined;
    form.reset();
    form.hidden = true;
  }
  function clearSearch() {
    searchState = undefined;
    matches = [];
    results.replaceChildren();
    more.hidden = true;
  }
  function resetView(lock) {
    view++;
    if (lock) unlockedToken = undefined;
    unlock.reset();
    clearEditor();
    clearSearch();
    search.value = "";
    status.textContent = "";
  }
  function showEditor(row) {
    if (!canUse()) return;
    editing = row;
    draftId = row?.id ?? newRecordId();
    title.value = row?.title ?? "";
    date.value = row?.date ?? "";
    text.value = row?.text ?? "";
    form.hidden = false;
    title.focus();
  }
  function paint() {
    results.replaceChildren();
    more.hidden = !searchState?.next;
    const rows = [...matches].sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || a.title.localeCompare(b.title));
    for (const row of rows) {
      const card = document.createElement("article");
      const heading = document.createElement("h3");
      heading.textContent = row.title;
      card.append(heading);
      if (row.date) {
        const time = document.createElement("time");
        time.dateTime = time.textContent = row.date;
        card.append(time);
      }
      const body = document.createElement("p");
      body.textContent = row.text;
      const edit = document.createElement("button");
      edit.type = "button";
      edit.textContent = "Edit";
      edit.setAttribute("aria-label", "Edit " + row.title);
      edit.addEventListener("click", () => showEditor(row));
      card.append(body, edit);
      results.append(card);
    }
  }
  function refresh(isRunning = running) {
    running = isRunning;
    if (unlockedToken && !isUnlocked()) resetView(true);
    const enabled = active();
    panel.hidden = !enabled;
    el("palace-search").hidden = el("palace-legacy-results").hidden = enabled;
    if (enabled) el("palace-proposal").hidden = true;
    el("palace-status").hidden = enabled;
    const locked = needsPin() && !isUnlocked();
    fieldset.hidden = locked;
    fieldset.disabled = running || locked || !token();
    el("cabinet-lock").hidden = !needsPin();
    unlock.hidden = !locked;
    el("cabinet-date-label").hidden = picker.value !== "dates";
    date.required = picker.value === "dates";
    if (!enabled || !locked) return;
    let settingUp = false;
    let storageAvailable = true;
    try { settingUp = !savedCabinetPin(localStorage); }
    catch { storageAvailable = false; }
    el("cabinet-pin-repeat-label").hidden = !settingUp;
    repeat.required = settingUp;
    el("cabinet-pin-help").textContent = !storageAvailable ? "Cabinet PIN settings are unavailable in this browser." :
      settingUp ? "Set a 4–8 digit PIN for this browser." : "Enter your PIN to search dates and notes.";
    const button = el("cabinet-unlock-button");
    button.textContent = settingUp ? "Set PIN and unlock" : "Unlock cabinets";
    button.disabled = running || !token() || !storageAvailable;
  }
  unlock.addEventListener("submit", event => {
    event.preventDefault();
    if (!active() || !needsPin() || running || isUnlocked() || !token()) return;
    const code = pin.value;
    const confirmation = repeat.value;
    const currentView = view;
    const currentToken = token();
    unlock.reset();
    run("Checking cabinet PIN…", async () => {
      await unlockCabinetPin(localStorage, code, confirmation);
      if (view === currentView && token() === currentToken) {
        unlockedToken = currentToken;
        refresh();
      }
      return "Enter a search term to find saved items.";
    }, status);
  });

  function searchBatch(state) {
    if (!canUse() || state.view !== view) return;
    run("Searching a batch of saved items…", async () => {
      const { records, next } = await storeFor(state.kind).readPage(state.next);
      if (state !== searchState || state.view !== view) return "";
      if (next && state.visited.has(next)) throw Error("Drive repeated a search page. Start the search again.");
      if (next) state.visited.add(next);
      state.next = next;
      matches = records.filter(row => matchCabinetRecord(row, state.kind, state.query));
      paint();
      const count = matches.length ? matches.length + " match(es) in this batch." : "No matches in this batch.";
      return next ? count + " Choose Search next batch to continue." : count + " End of search.";
    }, status);
  }

  picker.addEventListener("change", () => {
    resetView(!active() || !needsPin());
    refresh();
  });
  search.addEventListener("input", () => {
    clearSearch();
    status.textContent = "";
  });
  el("cabinet-search-form").addEventListener("submit", event => {
    event.preventDefault();
    const query = search.value.trim();
    if (!canUse() || !query) return;
    clearSearch();
    searchState = { query, kind: picker.value, next: null, visited: new Set(), view };
    searchBatch(searchState);
  });
  more.addEventListener("click", () => { if (searchState?.next) searchBatch(searchState); });
  el("cabinet-add").addEventListener("click", () => showEditor());
  el("cabinet-cancel").addEventListener("click", clearEditor);
  function lock() { resetView(true); refresh(); }
  el("cabinet-lock").addEventListener("click", lock);
  const visibility = new MutationObserver(changes => {
    const closed = changes.some(change => ["mind-palace", "mobile-room"].includes(change.target.id) && change.oldValue === null);
    if (closed || !el("mobile-settings").hidden || el("sleep-farewell").open) lock();
  });
  for (const id of ["mind-palace", "mobile-room", "mobile-settings"]) visibility.observe(el(id), { attributes: true, attributeFilter: ["hidden"], attributeOldValue: true });
  visibility.observe(el("sleep-farewell"), { attributes: true, attributeFilter: ["open"] });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!canUse() || !draftId) return;
    const record = { id: draftId, kind: picker.value, title: title.value.trim(), date: picker.value === "dates" ? date.value : null, text: text.value };
    const prior = editing;
    const currentView = view;
    run("Saving and verifying in Drive…", async () => {
      const saved = await storeFor(record.kind).save(record, prior);
      if (view !== currentView) return "";
      if (matches.some(row => row.id === saved.id)) {
        matches = matches.filter(row => row.id !== saved.id);
        if (searchState && matchCabinetRecord(saved, searchState.kind, searchState.query)) matches.push(saved);
      }
      clearEditor();
      paint();
      return "Saved and verified in Drive.";
    }, status);
  });
  return { refresh, clear: lock };
}
