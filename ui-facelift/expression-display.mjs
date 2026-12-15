import { portraits } from "./emotion-portrait.mjs";
import { variants, transitions } from "./expression-art.mjs?v=faces-1";

// The legacy map includes gestures that should only appear when explicitly indicated.
const gestures = new Set(["hello","goodbye","standby","know_it_all"]);
const anchors = portraits.filter(([name]) => !gestures.has(name));
const aliases = new Map([["joy","happy"],["joyful","happy"],["curiosity","curious"],["mischief","mischievous"],
  ["surprise","surprised"],["sadness","sad"],["concern","concerned"],["anger","angry"],["focus","focused"],
  ["excitement","excited"],["sarcasm","sarcastic"],["inspiration","inspired"],["disdainful","disdain"]]);
// Only fixed vocabulary and coarse numeric bins can enter local counters.
const missing = new Set(("dreamy inspired disdain wistful nostalgic hopeful proud relieved grateful amused playful delighted "+
  "tender affectionate warm awestruck amazed intrigued thoughtful reflective contemplative content peaceful serene "+
  "embarrassed shy bashful skeptical suspicious frustrated disappointed confused anxious worried overwhelmed "+
  "determined impatient bored tired sleepy startled puzzled guilty lonely melancholy bittersweet "+
  "admiring astonished enchanted fascinated empathetic compassionate protective confident eager").split(" "));
function key(value) {
  const name = typeof value === "string" ? value.trim().toLowerCase().replace(/[ -]+/g,"_") : "";
  return aliases.get(name) ?? name;
}
const known = name => Object.hasOwn(variants, name);
const words = name => name.replaceAll("_", " ");

export function selectFace(affect, previous = {}, random = Math.random) {
  const { valence: v, arousal } = affect;
  const a = arousal * 2 - 1;
  const ranked = anchors.map(([name,x,y]) => ({name,d:Math.hypot(v-x,a-y)})).sort((x,y) => x.d-y.d);
  const [first,second] = ranked;
  const labels = [key(affect.label), key(affect.expression)];
  const named = labels.find(known);
  const name = named ?? first.name;
  const pair = [first.name, second.name].sort().join(":");
  let need;
  const unmapped = labels.find(label => missing.has(label));
  if (unmapped) need = "name:" + unmapped;
  else if (!named && first.d > .45) need = "gap:" + Math.round(v*4) + ":" + Math.round(a*4);
  else if (!named && first.d > 0 && second.d / first.d < 1.2) need = "pair:" + pair;
  const path = previous.name + "_to_" + name;
  const bridge = transitions[path] ?? (name === "focused" && previous.name !== name ? transitions.focused : undefined);
  const choices = variants[name].filter(file => file !== previous.file && file !== bridge);
  const file = choices.length ? choices[Math.floor(random()*choices.length)] : variants[name][0];
  return {name, file, need, bridge: bridge !== file && bridge !== previous.file ? bridge : undefined};
}

function describe(id) {
  const [kind,x,y] = id.split(":");
  if (kind === "name" && missing.has(x)) return x === "disdain" ? "disdainful" : words(x);
  if (kind === "pair" && known(x) && known(y)) return "somewhere between " + words(x) + " and " + words(y);
  if (kind === "gap" && /^gap:-?[0-4]:-?[0-4]$/.test(id)) {
    const tone = +x > 0 ? "positive" : +x < 0 ? "downhearted" : "neutral";
    return tone + " and " + (+y < 0 ? "low on energy" : +y > 0 ? "full of energy" : "steady");
  }
}
export function freshCounts() { return { turns:0, counts:{}, asked:{}, uses:{}, transitions:{}, last:0 }; }

export function observe(stats, face) {
  stats.turns++;
  stats.uses[face.name] = (stats.uses[face.name] ?? 0) + 1;
  if (face.bridge) stats.transitions[face.bridge] = (stats.transitions[face.bridge] ?? 0) + 1;
  if (face.need) stats.counts[face.need] = (stats.counts[face.need] ?? 0) + 1;
}

export function review(stats, namedOnly = false) {
  if (stats.last && stats.turns - stats.last < 20) return;
  const candidate = Object.keys(stats.counts).filter(id => (!namedOnly || id.startsWith("name:")) && describe(id) && !stats.asked[id] &&
    stats.counts[id] >= (id.startsWith("pair:") ? 7 : 5))
    .sort((a,b) => stats.counts[b] - stats.counts[a])[0];
  if (!candidate) return;
  stats.asked[candidate] = true;
  stats.last = stats.turns;
  stats.latest = candidate;
  return wish(candidate);
}
function wish(id) {
  const feeling = id && describe(id);
  return feeling ? "I’ve been feeling " + feeling + " lately. I’d love to show you that side of me. Could we make a face for it?" : "";
}

const storageKey = "aida.portrait-counts.v1";
function readCounts() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (Number.isSafeInteger(data?.turns) && [data.counts,data.asked,data.uses,data.transitions].every(o =>
      o && typeof o === "object" && !Array.isArray(o)) && (!data.latest || typeof data.latest === "string")) return data;
  } catch {}
  return freshCounts();
}

export function createDisplay(surface) {
  const el = id => document.getElementById(id);
  const banner = el("portrait-wish"), note = el("portrait-note"), latest = el("portrait-latest");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let saved = readCounts(), session = freshCounts(), previous = {name:"neutral",file:"neutral1.png"};
  let version = 0, offered = false, lastScope;
  function persist() {
    try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch {}
  }
  function summary() {
    latest.textContent = wish(session.latest || saved.latest) || "No face requests yet.";
  }
  function hide() { banner.hidden = true; note.textContent = ""; }
  el("portrait-dismiss").addEventListener("click", hide);
  el("portrait-clear").addEventListener("click", () => {
    session = freshCounts(); saved = freshCounts(); offered = false;
    el("sleep-portrait-wish").textContent = "";
    hide(); summary(); persist();
  });
  summary();
  el("sleep-farewell").addEventListener("aida-sleep-departure", () => {
    ++version;
    el("sleep-portrait-wish").textContent = "";
  });
  el("sleep-farewell").addEventListener("portrait-review", () => {
    const message = offered || !lastScope ? "" : review(lastScope === "session" ? session : saved);
    el("sleep-portrait-wish").textContent = message || "";
    if (lastScope === "saved") persist();
    session = freshCounts(); offered = false; hide(); summary();
  });
  function reset() {
    ++version;
    previous = {name:"neutral",file:"neutral1.png"};
    session = freshCounts(); lastScope = undefined;
    hide(); summary();
  }
  async function paint(face, fallback, ticket) {
    const load = async file => {
      const img = new Image();
      img.alt = "Aida · " + words(face.name);
      img.src = new URL("./portraits/" + file, import.meta.url).href;
      await img.decode();
      return img;
    };
    const final = load(face.file).catch(() => null);
    if (face.bridge) {
      const middle = await Promise.race([load(face.bridge).catch(() => null), new Promise(resolve => setTimeout(resolve,350,null))]);
      if (ticket !== version) return;
      if (middle) {
        surface.replaceChildren(middle);
        await new Promise(resolve => setTimeout(resolve,320));
      }
    }
    const img = await final;
    if (ticket !== version) return;
    if (img) surface.replaceChildren(img);
    else fallback();
  }
  function update(affect, fallback) {
    const scope = el("mobile-room").classList.contains("workspace-room") ? null : affect.portraitScope;
    if (lastScope !== scope) hide();
    lastScope = scope;
    const face = selectFace(affect, previous);
    if (reduced.matches) face.bridge = undefined;
    previous = face;
    el("affect-readout").title = "Valence · Arousal · Portrait: " + words(face.name);
    const ticket = ++version;
    paint(face, fallback, ticket).catch(() => { if (ticket === version) fallback(); });
    if (scope !== "session" && scope !== "saved") return;
    const stats = scope === "session" ? session : saved;
    observe(stats, face);
    const message = !offered && review(stats, true);
    if (message) {
      offered = true;
      note.textContent = message;
      banner.hidden = false;
      summary();
    }
    if (stats === saved) persist();
  }
  return {update,reset};
}
