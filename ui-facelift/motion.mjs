import { portraitFor } from "./emotion-portrait.mjs";
import { renderVisual } from "./visual-display.mjs";

export const motionStages = {
  wakeBlack: "Wake · opening black",
  wakeDissolve: "Wake · portrait dissolves in",
  wakeClosedHold: "Wake · hold eyes closed",
  wakeBlink: "Wake · black cut between portraits",
  wakeOpen: "Wake · eyes open",
  wakeLastBlack: "Wake · black cut before chat",
  sleepBlack: "Sleep · opening black",
  sleepPortrait: "Sleep · hold portrait",
  sleepFade: "Sleep · fade portrait",
  sleepSparks: "Sleep · hold sparks on black",
  sleepFadeSparks: "Sleep · fade sparks"
};
export const defaultMotion = Object.freeze({
  wakeBlack: 1500, wakeDissolve: 2000, wakeClosedHold: 2500, wakeBlink: 25, wakeOpen: 2000, wakeLastBlack: 100,
  sleepBlack: 240, sleepPortrait: 710, sleepFade: 1630, sleepSparks: 410, sleepFadeSparks: 410
});
const motionKey = "aida.motion.v1";
export function validateMotion(value) {
  if (!value || Object.keys(value).length !== Object.keys(defaultMotion).length ||
      Object.keys(defaultMotion).some(key => !Number.isInteger(value[key]) || value[key] < 0 || value[key] > 10000))
    throw Error("Enter all stage timings as milliseconds from 0 to 10000.");
  return Object.fromEntries(Object.keys(defaultMotion).map(key => [key, value[key]]));
}
export function readMotion() {
  try { return validateMotion(JSON.parse(localStorage.getItem(motionKey))); }
  catch { return { ...defaultMotion }; }
}
export function saveMotion(value) {
  localStorage.setItem(motionKey, JSON.stringify(validateMotion(value)));
}
export function reduceMotion() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }

export function fillPixelLayers(container) {
  for (const [speed, count, shortest, longest] of [
    ["slow", 120, 45, 110],
    ["fast", 396, 12, 36]
  ]) {
    const layer = document.createElement("div");
    layer.className = "pixel-layer pixel-layer-" + speed;
    for (let index = 0; index < count; index++) {
      const pixel = document.createElement("span");
      const duration = shortest + Math.random() * (longest - shortest);
      pixel.style.left = Math.random() * 100 + "%";
      pixel.style.top = Math.random() * 100 + "%";
      pixel.style.setProperty("--pixel-duration", duration + "s");
      pixel.style.setProperty("--pixel-phase", -Math.random() * duration + "s");
      pixel.style.setProperty("--pixel-enter", Math.random() * 520 + "ms");
      layer.append(pixel);
    }
    container.append(layer);
  }
}

export function setupWakeScene(entrance, welcomePortrait) {
  const byId = id => document.getElementById(id);
  fillPixelLayers(byId("arrival-sparks"));
  const openPortrait = portraitFor();
  renderVisual(byId("arrival-open"), openPortrait);
  renderVisual(byId("arrival-closed"), {
    ...openPortrait,
    src: new URL("./portraits/neutral-eyes-closed.png", import.meta.url).href,
    alt: "Aida with her eyes closed"
  });

  const dissolve = byId("arrival-dissolve");
  const arrivalPixels = byId("arrival-sparks");

  function updateArrivalPixels() {
    const stage = entrance.dataset.wake;
    const frame = stage === "eyes-closed" ? byId("arrival-closed") : byId("arrival-open");
    const image = frame.querySelector("img");
    arrivalPixels.hidden = welcomePortrait.hidden || (stage !== "black" && !image?.naturalWidth);
  }
  welcomePortrait.addEventListener("load", updateArrivalPixels, true);

  function dissolvePortrait(duration) {
    const context = dissolve.getContext("2d");
    if (!context) return;

    const cellSize = Math.max(3, Math.min(innerWidth, innerHeight) / 150);
    const columns = Math.max(1, Math.ceil(innerWidth / cellSize));
    const rows = Math.max(1, Math.ceil(innerHeight / cellSize));
    dissolve.width = columns;
    dissolve.height = rows;

    const frame = context.createImageData(columns, rows);
    const thresholds = new Uint8Array(columns * rows);
    for (let index = 0; index < thresholds.length; index++) {
      const x = (index % columns) / columns - .5;
      const y = Math.floor(index / columns) / rows - .42;
      thresholds[index] = Math.random() * 175 + Math.hypot(x, y) * 55;
    }

    const start = performance.now();
    const activeTurn = turn;
    function draw(now) {
      if (turn !== activeTurn || entrance.dataset.wake !== "eyes-closed") return;
      const progress = Math.min(255, Math.max(0, (now - start) / duration * 255));
      for (let index = 0; index < thresholds.length; index++) {
        const remaining = thresholds[index] - progress;
        const offset = index * 4;
        // The edge lights briefly before each square clears to the portrait.
        frame.data[offset] = remaining < 0 ? 40 : 0;
        frame.data[offset + 1] = remaining < 0 ? 163 : 0;
        frame.data[offset + 2] = remaining < 0 ? 210 : 0;
        frame.data[offset + 3] = remaining >= 0 ? 255 : Math.max(0, 140 + remaining * 8);
      }
      context.putImageData(frame, 0, 0);
      if (progress < 255) requestAnimationFrame(draw);
    }

    draw(start);
  }

  let timer;
  let resume;
  function onVisibility() {
    if (!document.hidden) release();
  }
  function release() {
    const next = resume;
    resume = undefined;
    next?.();
  }
  let turn = 0;
  function reset() {
    document.removeEventListener("visibilitychange", onVisibility);
    ++turn;
    resume = undefined;
    clearTimeout(timer);
    delete entrance.dataset.wake;
    welcomePortrait.hidden = true;
    updateArrivalPixels();
  }

  function play(timing, finish) {
    reset();
    const startedWithGoogle = entrance.dataset.authorization === "google";
    const signingIn = startedWithGoogle || entrance.dataset.authorization === "pending";
    const closedTime = signingIn ? Math.max(1, timing.wakeDissolve) : timing.wakeDissolve + timing.wakeClosedHold;
    const stages = [
      ["black", timing.wakeBlack],
      ["eyes-closed", closedTime],
      ["blink", timing.wakeBlink],
      ["eyes-open", timing.wakeOpen],
      ["flash", timing.wakeLastBlack]
    ].filter(([stage, duration]) => duration > 0 || (stage === "black" && startedWithGoogle));
    let index = 0;
    // OAuth may cover or suspend the page. Start the visible spark beat on return.
    function afterGoogle() {
      if (entrance.dataset.authorization === "google" || document.hidden) {
        resume = afterGoogle;
        document.addEventListener("visibilitychange", onVisibility);
        return;
      }
      document.removeEventListener("visibilitychange", onVisibility);
      timer = setTimeout(advance, Math.min(700, timing.wakeBlack));
    }
    function advance() {
      // Stop before the blink, even if custom timings omit some phases.
      if (entrance.dataset.authorization === "pending" &&
          !["black", "eyes-closed"].includes(stages[index]?.[0])) {
        entrance.dataset.wake ||= "black";
        resume = advance;
        return;
      }
      const step = stages[index++];
      if (!step) { reset(); finish(); return; }
      const [stage, duration] = step;
      entrance.dataset.wake = stage;
      welcomePortrait.hidden = !["black", "eyes-closed", "eyes-open"].includes(stage);
      updateArrivalPixels();
      if (stage === "eyes-closed" && timing.wakeDissolve) dissolvePortrait(timing.wakeDissolve);
      else if (stage === "eyes-closed") dissolve.getContext("2d")?.clearRect(0, 0, dissolve.width, dissolve.height);
      if (stage === "black" && startedWithGoogle) afterGoogle();
      else timer = setTimeout(advance, duration);
    }
    advance();
  }
  return { play, reset, release };
}

export async function playSleepScene(dialog, timing) {
  if (reduceMotion()) return;
  const { sleepBlack, sleepPortrait, sleepFade, sleepSparks, sleepFadeSparks } = timing;
  const portraitEnd = sleepBlack + sleepPortrait + sleepFade;
  const sparkEnd = portraitEnd + sleepSparks;
  const duration = sparkEnd + sleepFadeSparks;
  if (!duration) return;
  const scene = dialog.querySelector("#sleep-farewell-scene");
  const portrait = dialog.querySelector("#sleep-farewell-portrait");
  const cutoff = sleepBlack / duration;
  const offset = time => time / duration;
  const animations = [
    scene.animate([
      { opacity: 0, offset: 0, easing: "steps(1,end)" },
      { opacity: 1, offset: cutoff },
      { opacity: 1, offset: offset(sparkEnd) },
      { opacity: 0, offset: 1 }
    ], { duration, fill: "both" }),
    portrait.animate([
      { opacity: 0, offset: 0, easing: "steps(1,end)" },
      { opacity: 1, offset: cutoff },
      { opacity: 1, offset: offset(sleepBlack + sleepPortrait), easing: "ease-in-out" },
      { opacity: 0, offset: offset(portraitEnd) },
      { opacity: 0, offset: 1 }
    ], { duration, fill: "both" })
  ];
  const state = new MutationObserver(() => {
    if (dialog.dataset.phase !== "departing" || !dialog.open) animations.forEach(animation => animation.cancel());
  });
  state.observe(dialog, { attributes: true, attributeFilter: ["data-phase", "open"] });
  try { await Promise.allSettled(animations.map(animation => animation.finished)); }
  finally {
    state.disconnect();
    // Leave the completed frame in place until the caller hides the scene.
    requestAnimationFrame(() => animations.forEach(animation => animation.cancel()));
  }
}
