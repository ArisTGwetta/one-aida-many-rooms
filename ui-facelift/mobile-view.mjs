import { fillPixelLayers, readMotion, setupWakeScene } from "./motion.mjs?v=wake-login-2";
import { portraitFor } from "./emotion-portrait.mjs";
import { renderVisual } from "./visual-display.mjs";

const byId = id => document.getElementById(id);

const room = byId("mobile-room");
const settings = byId("mobile-settings");
const main = document.querySelector("main");
const transcript = byId("transcript");
const message = byId("message");
const menu = byId("mobile-menu");
const destinations = [
  [byId("mobile-settings-content"), [main]],
  [byId("mobile-history"), [transcript]],
  [byId("mobile-label"), [document.querySelector('label[for="message"]')]],
  [byId("mobile-entry"), [message, byId("send")]],
  [byId("mobile-compose-options"), [
    byId("memory-modes"), byId("support-label"),
    byId("chat-status"), byId("note-ask"), byId("chatt-open")]]
];
const positions = new Map();
let following = true;
let placedScrollTop;

function move(node, destination) {
  const anchor = document.createComment("classic position");
  node.before(anchor);
  positions.set(node, anchor);
  destination.append(node);
}

function openSettings(open, focus = true) {
  settings.hidden = !open;
  menu.setAttribute("aria-expanded", String(open));
  if (focus) {
    const target = open ? byId("close-mobile-settings") :
      entrance.hidden ? menu : byId("welcome-settings");
    target.focus();
  }
}

function switchView(mobile) {
  if (mobile === !room.hidden) return;
  if (mobile) {
    for (const [destination, elements] of destinations) {
      for (const element of elements) move(element, destination);
    }
    for (const id of ["message", "retention", "journal-support", "send"]) byId(id).setAttribute("form", "chat-form");
    room.hidden = false;
    document.body.classList.add("mobile-presentation");
    showEntrance();
    transcript.scrollTop = transcript.scrollHeight;
    placedScrollTop = transcript.scrollTop;
    following = true;
    if (settings.hidden) (entrance.hidden ? byId("close-mobile") : welcomeTitle).focus();
  } else {
    openSettings(false, false);
    for (const [element, anchor] of positions) anchor.replaceWith(element);
    positions.clear();
    for (const id of ["message", "retention", "journal-support", "send"]) byId(id).removeAttribute("form");
    room.hidden = true;
    byId("open-mobile").focus();
  }
  document.body.classList.toggle("mobile-presentation", mobile);
  fitViewport();
}

// A required setting may need attention before the shared form can submit.
byId("chat-form").addEventListener("invalid", event => {
  if (byId("provider-settings").contains(event.target)) byId("provider-settings").open = true;
  if (!room.hidden && main.contains(event.target)) openSettings(true, false);
}, true);

byId("open-mobile").addEventListener("click", () => switchView(true));
byId("close-mobile").addEventListener("click", () => switchView(false));
menu.addEventListener("click", () => openSettings(settings.hidden));
byId("close-mobile-settings").addEventListener("click", () => openSettings(false));
document.addEventListener('aida-mind-attention',()=>{if(!room.hidden)openSettings(true,false);byId('living-mind-controls').open=true;byId('mind-check').focus();byId('living-mind-controls').scrollIntoView({block:'start'});});
function leaveTheater() {
  const panel = byId("theater-room");
  if (panel.hidden) return;
  panel.dispatchEvent(new CustomEvent("theater-leave"));
  panel.hidden = true;
  byId("mobile-compose").hidden = false;
  byId("theater-open").setAttribute("aria-expanded", "false");
}
byId("theater-room").addEventListener("theater-enter", () => {
  openSettings(false, false);
  showPalace(false);
  byId("theater-room").hidden = false;
  byId("mobile-compose").hidden = true;
  room.classList.add("workspace-room");
  byId("theater-open").setAttribute("aria-expanded", "true");
  byId("theater-title").focus();
});
byId("theater-room").addEventListener("theater-exit", () => {
  showPalace(false);
  message.focus();
});
function showPalace(open) {
  leaveTheater();
  byId("glasses").hidden = true;
  byId("mobile-glasses").setAttribute("aria-expanded", "false");
  byId("mind-palace").hidden = !open;
  room.classList.toggle("workspace-room", open);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    (open ? byId("mind-palace") : byId("mobile-workspace")).animate([{ opacity: .55 }, { opacity: 1 }], { duration: 160 });
  }
  byId("mobile-palace").setAttribute("aria-expanded", String(open));
}

byId("mobile-palace").addEventListener("click", () => {
  openSettings(false, false);
  showPalace(byId("mind-palace").hidden);
  if (!byId("mind-palace").hidden) byId("mind-palace-title").focus();
});
byId("mobile-glasses").addEventListener("click", () => {
  openSettings(false, false);
  const panel = byId("glasses");
  const open = panel.hidden;
  const previous = byId("mind-palace").hidden ? "chat" : "library";
  showPalace(false);
  panel.hidden = !open;
  room.classList.toggle("workspace-room", open);
  byId("mobile-glasses").setAttribute("aria-expanded", String(open));
  if (open) {
    panel.dispatchEvent(new CustomEvent("glasses-open", { detail: previous }));
    byId("glasses-title").focus();
  }
});
byId("mobile-chat").addEventListener("click", () => {
  openSettings(false, false);
  showPalace(false);
  message.focus();
});
byId("mobile-theme").addEventListener("change", event => { document.body.dataset.mobileTheme = event.target.value; });
byId("mobile-text-size").addEventListener("change", event => { room.dataset.textSize = event.target.value; });
const surface = byId("aida-portrait");
renderVisual(surface, portraitFor());
const portraitPixels = byId("portrait-sparks");
fillPixelLayers(portraitPixels);
fillPixelLayers(byId("sleep-farewell-pixels"));
byId("sleep-farewell").addEventListener("aida-sleep-departure", () => {
  const current = surface.querySelector("img");
  const portrait = current?.naturalWidth ? { type: "image", src: current.src } : portraitFor();
  renderVisual(byId("sleep-farewell-portrait"), { ...portrait, alt: "" });
});

function fitPortraitPixels() {
  const image = surface.querySelector("img");
  const width = surface.clientWidth;
  const height = surface.clientHeight;
  portraitPixels.hidden = !image?.naturalWidth || !width || !height;
  if (portraitPixels.hidden) return;

  // Match the image's object-fit: contain rectangle, including letterboxing.
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const insetX = (width - image.naturalWidth * scale) / 2;
  const insetY = (height - image.naturalHeight * scale) / 2;
  portraitPixels.style.inset = Math.max(0, insetY) + "px " + Math.max(0, insetX) + "px";
}

new ResizeObserver(fitPortraitPixels).observe(surface);
new MutationObserver(fitPortraitPixels).observe(surface, { childList: true });
surface.addEventListener("load", fitPortraitPixels, true);
// A missing expression module must never block startup, authentication or other rooms.
let expressionDisplay;
import("./expression-display.mjs?v=faces-1").then(({ createDisplay }) => {
  expressionDisplay = createDisplay(surface);
}).catch(() => console.warn("Using the basic portrait selector."));
function showAffect(affect) {
  const item = portraitFor(affect);
  const fallback = () => renderVisual(surface, item ?? portraitFor());
  if (expressionDisplay && item && affect) {
    try { expressionDisplay.update(affect, fallback); }
    catch { fallback(); }
  } else {
    expressionDisplay?.reset();
    byId("affect-readout").title = "Valence · Arousal";
    fallback();
  }
  // Display the original model scales, before portrait selection rescales arousal.
  const valid = item && affect;
  byId("affect-valence").textContent = valid ? "V " + affect.valence.toFixed(2) : "V —";
  byId("affect-arousal").textContent = valid ? "A " + affect.arousal.toFixed(2) : "A —";
}
transcript.addEventListener("aida-affect", event => showAffect(event.detail));

transcript.addEventListener("scroll", () => {
  if (transcript.scrollTop === placedScrollTop) return;
  placedScrollTop = undefined;
  following = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 36;
});
new MutationObserver(records => {
  if (!transcript.childElementCount) {
    following = true;
    placedScrollTop = undefined;
    showAffect();
    return;
  }
  if (room.hidden) return;
  if (!following) return;
  const reply = records.flatMap(record => [...record.addedNodes]).reverse()
    .find(node => ["aida", "external"].includes(node.dataset?.speaker));
  if (reply) {
    transcript.scrollTop += reply.getBoundingClientRect().top - transcript.getBoundingClientRect().top;
    placedScrollTop = transcript.scrollTop;
  }
}).observe(transcript, { childList: true });

new MutationObserver(() => {
  if (!room.hidden && !byId("project-preview").hidden) openSettings(true);
}).observe(byId("project-preview"), { attributes: true, attributeFilter: ["hidden"] });

const viewport = window.visualViewport;
function fitViewport() {
  if (viewport?.scale === 1 && !room.hidden) {
    document.body.style.setProperty("--mobile-height", viewport.height + "px");
    document.body.style.setProperty("--mobile-top", viewport.offsetTop + "px");
  }
}
viewport?.addEventListener("resize", fitViewport);
viewport?.addEventListener("scroll", fitViewport);
fitViewport();

const entrance = byId("welcome-entrance");
const entranceStatus = byId("welcome-status");
const welcomeTitle = byId("welcome-title");
const welcomePortrait = byId("welcome-portrait");
const wakeScene = setupWakeScene(entrance, welcomePortrait);
let arrival;

function setEntranceVisible(visible) {
  entrance.hidden = !visible;
  for (const element of room.children) {
    if (element !== entrance) element.inert = visible;
  }
}

function showEntrance() {
  const ready = entrance.dataset.authorization === "ready";
  const pending = ["google", "pending"].includes(entrance.dataset.authorization);
  if (!ready && !pending) {
    wakeScene.reset();
    arrival = undefined;
    setEntranceVisible(!room.hidden);
    return;
  }
  if (entrance.hidden || room.hidden) return;
  if (arrival !== undefined) {
    wakeScene.release();
    return;
  }
  showPalace(false);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    if (ready) finishArrival();
    else entrance.dataset.wake = "black";
  }
  else {
    arrival = true;
    wakeScene.play(readMotion(), finishArrival);
  }
}

function finishArrival() {
  setEntranceVisible(false);
  arrival = undefined;
  wakeScene.reset();
  if (!room.hidden && settings.hidden) byId("mobile-chat").focus();
}

const pin = byId("welcome-code");
for (const value of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Clear", "0", "Delete"]) {
  const key = document.createElement("button");
  key.type = "button";
  key.textContent = value;
  key.addEventListener("click", () => {
    if (value === "Clear") pin.value = "";
    else if (value === "Delete") pin.value = pin.value.slice(0, -1);
    else pin.value += value;
  });
  byId("welcome-keys").append(key);
}
byId("welcome-settings").addEventListener("click", () => openSettings(true));
byId("welcome-drive").addEventListener("click", () => byId("connect").click());
entranceStatus.textContent = byId("status").textContent;
new MutationObserver(showEntrance).observe(entrance, { attributes: true, attributeFilter: ["data-authorization"] });
new MutationObserver(() => {
  if (!["ready", "google", "pending"].includes(entrance.dataset.authorization)) entranceStatus.textContent = byId("status").textContent;
}).observe(byId("status"), { childList: true, subtree: true });

switchView(true);
document.documentElement.classList.remove("starting");
