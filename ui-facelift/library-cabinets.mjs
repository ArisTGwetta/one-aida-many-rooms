import { createOwnedRecords, newRecordId } from "./owned-records.mjs";

const types = { dates: "Important dates", notes: "Post-its & notes" };
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export function validCabinetRecord(row) {
  return Object.keys(row).sort().join() === "date,id,kind,text,title" && Object.hasOwn(types, row.kind) &&
    typeof row.title === "string" && Boolean(row.title.trim()) && row.title.length <= 120 &&
    typeof row.text === "string" && row.text.length <= 4000 &&
    (row.kind === "dates" ? validDate(row.date) : row.date === null);
}

export function setupLibraryCabinets({ folderId, token, run }) {
  const store = createOwnedRecords(folderId, token, "aida-library-cards-v1", validCabinetRecord);
  const el = id => document.getElementById(id);
  const picker = el("palace-source");
  const panel = el("cabinet-panel");
  const fieldset = el("cabinet-controls");
  const form = el("cabinet-editor");
  const search = el("cabinet-search");
  const title = el("cabinet-title");
  const date = el("cabinet-date");
  const text = el("cabinet-text");
  const status = el("cabinet-status");
  let records = [];
  let editing;
  let draftId;
  let running = false;
  const active = () => Object.hasOwn(types, picker.value);
  function clearEditor() {
    editing = draftId = undefined;
    form.reset();
    form.hidden = true;
  }
  function showEditor(row) {
    editing = row;
    draftId = row?.id ?? newRecordId();
    title.value = row?.title ?? "";
    date.value = row?.date ?? "";
    text.value = row?.text ?? "";
    form.hidden = false;
    title.focus();
  }
  function paint() {
    const list = el("cabinet-items");
    list.replaceChildren();
    const term = search.value.trim().toLowerCase();
    const rows = records.filter(row => row.kind === picker.value &&
      [row.title, row.date ?? "", row.text].some(value => value.toLowerCase().includes(term)));
    rows.sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || a.title.localeCompare(b.title));
    if (!rows.length) list.textContent = "No matching items.";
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
      list.append(card);
    }
  }
  function refresh(isRunning = running) {
    running = isRunning;
    panel.hidden = !active();
    el("palace-search").hidden = el("palace-legacy-results").hidden = active();
    if (active()) el("palace-proposal").hidden = true;
    el("palace-status").hidden = active();
    fieldset.disabled = running || !token();
    el("cabinet-date-label").hidden = picker.value !== "dates";
    date.required = picker.value === "dates";
  }
  function load() {
    if (!active() || running || !token()) return;
    run("Reading your Library cabinet…", async () => {
      records = await store.list();
      paint();
      return types[picker.value] + " loaded.";
    }, status);
  }
  picker.addEventListener("change", () => {
    clearEditor();
    search.value = "";
    refresh();
    if (active()) { paint(); load(); }
  });
  search.addEventListener("input", paint);
  el("cabinet-add").addEventListener("click", () => showEditor());
  el("cabinet-reload").addEventListener("click", load);
  el("cabinet-cancel").addEventListener("click", clearEditor);
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (running || !token() || !active() || !draftId) return;
    const record = { id: draftId, kind: picker.value, title: title.value.trim(), date: picker.value === "dates" ? date.value : null, text: text.value };
    run("Saving and verifying in Drive…", async () => {
      const saved = await store.save(record, editing);
      records = [...records.filter(row => row.id !== saved.id), saved];
      clearEditor();
      paint();
      return "Saved and verified in Drive.";
    }, status);
  });
  return {
    refresh,
    clear() { records = []; clearEditor(); search.value = ""; status.textContent = ""; refresh(); paint(); }
  };
}
