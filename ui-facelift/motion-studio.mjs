import { defaultMotion, fillPixelLayers, motionStages, playSleepScene, readMotion, reduceMotion,
  saveMotion, setupWakeScene, validateMotion } from "./motion.mjs?v=wake-defaults-2";
import { portraitFor } from "./emotion-portrait.mjs";
import { renderVisual } from "./visual-display.mjs";

const el = id => document.getElementById(id);
const status = el("studio-status");
const form = el("studio-timings");
const json = el("studio-config");
const inputs = {};
for (const [key, name] of Object.entries(motionStages)) {
  const row = document.createElement("div");
  const label = document.createElement("label");
  label.textContent = name;
  label.htmlFor = key;
  const input = document.createElement("input");
  input.id = key;
  input.type = "number";
  input.min = "0";
  input.max = "10000";
  input.required = true;
  inputs[key] = input;
  row.append(label, input);
  el(key.startsWith("wake") ? "studio-wake" : "studio-sleep").append(row);
}

function setEditor(config) {
  for (const [key, input] of Object.entries(inputs)) input.value = config[key];
  json.value = JSON.stringify(config, null, 2);
}
const settings = () => validateMotion(Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.valueAsNumber])));
setEditor(readMotion());

function action(id, callback) {
  el(id).addEventListener("click", async () => {
    try { status.textContent = await callback(); }
    catch (error) { status.textContent = error.message; }
  });
}
form.addEventListener("submit", event => {
  event.preventDefault();
  try {
    const config = settings();
    saveMotion(config);
    setEditor(config);
    status.textContent = "Saved for Aida in this browser.";
  } catch (error) { status.textContent = error.message; }
});
action("studio-defaults", () => { setEditor(defaultMotion); return "Defaults loaded. Save to apply them to Aida."; });
action("studio-export", async () => {
  json.value = JSON.stringify(settings(), null, 2);
  try { await navigator.clipboard.writeText(json.value); return "Timing JSON copied."; }
  catch { json.focus(); json.select(); return "Timing JSON selected for copying."; }
});
action("studio-import", () => {
  setEditor(validateMotion(JSON.parse(json.value)));
  return "Pasted timings loaded. Save to apply them to Aida.";
});

const preview = el("studio-preview");
const entrance = el("welcome-entrance");
const wake = setupWakeScene(entrance, el("welcome-portrait"));
preview.addEventListener("close", () => { wake.reset(); entrance.hidden = true; });
action("studio-preview-wake", () => {
  const config = settings();
  if (reduceMotion()) return "Wake animation is skipped while reduced motion is enabled.";
  entrance.hidden = false;
  preview.showModal();
  wake.play(config, () => { if (preview.open) preview.close(); });
  return "Wake preview started.";
});

const sleep = el("sleep-farewell");
fillPixelLayers(el("sleep-farewell-pixels"));
renderVisual(el("sleep-farewell-portrait"), portraitFor());
action("studio-preview-sleep", async () => {
  const config = settings();
  sleep.dataset.phase = "departing";
  sleep.showModal();
  await playSleepScene(sleep, config);
  if (sleep.open) sleep.dataset.phase = "ready";
  return "Sleep preview finished.";
});
