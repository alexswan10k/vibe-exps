"use strict";
/* Paws and Whiskers — cat playground for a non-reading 5-year-old.
   Plain static HTML/CSS/JS, no build step, no external assets.
   Sound: WebAudio synth created only after the first pointer tap.
   Speech: speechSynthesis clues when available; fully playable silently. */

const $ = (s, r) => (r || document).querySelector(s);
if (typeof Element !== "undefined" && Element.prototype && !Element.prototype.remove) {
  Element.prototype.remove = function () { if (this.parentNode) this.parentNode.removeChild(this); };
}
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const prefersReduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function wait(ms) { return new Promise(r => setTimeout(r, prefersReduced ? Math.min(120, ms * 0.15) : ms)); }
const NUMWORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen"];

/* ---------------- guarded storage ---------------- */
const store = {
  get(k) { try { return window.localStorage ? window.localStorage.getItem(k) : null; } catch (e) { return null; } },
  set(k, v) { try { if (window.localStorage) window.localStorage.setItem(k, v); } catch (e) {} },
  remove(k) { try { if (window.localStorage) window.localStorage.removeItem(k); } catch (e) {} }
};
function loadProgress() {
  try {
    const raw = store.get("kids-cats-progress-v1");
    if (!raw) return {};
    const p = JSON.parse(raw);
    return (p && typeof p === "object") ? p : {};
  } catch (e) { return {}; }
}
const saved = loadProgress();

/* ---------------- state (exposed for verification) ---------------- */
const state = {
  screen: "home",
  audioCreated: false,
  muted: false,
  speechOn: true,
  lastSpeech: "",
  hearts: Number(saved.hearts) || 0,
  care: { need: null, busy: false, phase: "choose", completed: 0, foodTurns: 0, queueIdx: 0, scoopsNeeded: 0, scoopsDone: 0, routineStep: -1, wrongs: 0, started: false },
  feelings: { mode: "pick", mood: null, busy: false, roundIdx: 0, done: Number(saved.feelDone) || 0, started: false, wrongs: 0 },
  count: { modeIdx: 0, busy: false, done: Number(saved.countDone) || 0, target: 0, kind: "cat", tapped: {}, addA: 0, addB: 0, patternAnswer: null, started: false, wrongs: 0, numeralRounds: 0 }
};
window.__KC = { state: state, version: 1 };
function saveProgress() {
  store.set("kids-cats-progress-v1", JSON.stringify({ hearts: state.hearts, feelDone: state.feelings.done, countDone: state.count.done }));
}

/* ---------------- audio (WebAudio synth, after first tap only) ---------------- */
let actx = null, masterGain = null, noiseBuffer = null;
function initAudio() {
  if (actx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    masterGain = actx.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(actx.destination);
    noiseBuffer = actx.createBuffer(1, Math.floor(actx.sampleRate * 1), actx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    state.audioCreated = true;
  } catch (e) { /* audio is optional */ }
}
function unlockAudioOnGesture() {
  initAudio();
  if (actx && actx.state === "suspended") { try { actx.resume(); } catch (e) {} }
}
if (document.addEventListener) {
  // No options object: Safari 10 coerces {passive:true} to capture=true.
  document.addEventListener("pointerdown", unlockAudioOnGesture);
  // Safari <13 has no Pointer Events: touchstart drives the same unlock.
  document.addEventListener("touchstart", unlockAudioOnGesture);
}

function tone(freqA, freqB, dur, type, vol, when) {
  if (!actx || state.muted) return;
  try {
    const t0 = actx.currentTime + (when || 0);
    const osc = actx.createOscillator(), g = actx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(Math.max(20, freqA), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.22, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(masterGain);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  } catch (e) {}
}
function noiseBurst(dur, freq, vol, when) {
  if (!actx || state.muted || !noiseBuffer) return;
  try {
    const t0 = actx.currentTime + (when || 0);
    const src = actx.createBufferSource(); src.buffer = noiseBuffer;
    const f = actx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq || 800;
    const g = actx.createGain();
    g.gain.setValueAtTime(vol || 0.18, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(masterGain);
    src.start(t0); src.stop(t0 + dur + 0.05);
  } catch (e) {}
}
const COUNT_SEMIS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26];
function countTone(n) { const s = COUNT_SEMIS[clamp(n - 1, 0, COUNT_SEMIS.length - 1)]; const f = 392 * Math.pow(2, s / 12); tone(f, f, 0.22, "triangle", 0.26); tone(f * 2, f * 2, 0.12, "sine", 0.08); }
const sfx = {
  pop() { tone(520, 880, 0.12, "sine", 0.2); },
  correct() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, "triangle", 0.22, i * 0.09)); },
  gentle() { tone(392, 330, 0.18, "triangle", 0.14); tone(330, 294, 0.22, "triangle", 0.14, 0.16); },
  celebrate() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.26, "triangle", 0.22, i * 0.11)); },
  munch() { for (let i = 0; i < 5; i++) { noiseBurst(0.09, 500, 0.25, i * 0.22); tone(180, 90, 0.1, "sine", 0.12, i * 0.22); } },
  lap() { for (let i = 0; i < 4; i++) { noiseBurst(0.14, 1600, 0.16, i * 0.28); tone(700, 420, 0.14, "sine", 0.08, i * 0.28); } },
  purr() { for (let i = 0; i < 3; i++) { tone(82, 62, 0.55, "sawtooth", 0.1, i * 0.55); tone(120, 95, 0.5, "triangle", 0.08, i * 0.55); } },
  playWhoosh() { tone(300, 950, 0.3, "sine", 0.16); noiseBurst(0.3, 1200, 0.1, 0.15); tone(900, 500, 0.25, "sine", 0.14, 0.4); },
  snore() { tone(190, 130, 0.5, "sine", 0.12); tone(170, 120, 0.5, "sine", 0.1, 0.7); },
  chirp() { [1250, 1550, 1350].forEach((f, i) => tone(f, f * 1.3, 0.12, "sine", 0.12, i * 0.18)); },
  scoop() { tone(400, 760, 0.16, "triangle", 0.2); noiseBurst(0.1, 900, 0.1, 0.05); }
};

/* ---------------- speech clues ---------------- */

  /* Strip emoji/symbols from anything before it reaches speechSynthesis:
     display glyphs (Aa pairs, pictures, bullets) must never be scraped
     into an utterance. Digits and plain prose pass through unchanged. */
function cleanSpeechText(t) {
  if (!t) return '';
  var s = String(t).replace(/[\u2018\u2019]/g, "'");
  s = s.replace(/[\uD800-\uDFFF]/g, ' ');
  s = s.replace(/[\u2600-\u27BF\uFE00-\uFE0F\u200D\u00B7\u2022\u2190-\u21FF\u2300-\u23FF\u2B00-\u2BFF]/g, ' ');
  s = s.replace(/&(?=\s|$)/g, ' and ');
  s = s.replace(/[\/+<>=\\|_~`^*#]/g, ' ');
  s = s.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').trim();
  return /[A-Za-z0-9]/.test(s) ? s : '';
}
function speak(text) {
  text = cleanSpeechText(text);
  if (!text) return;
  state.lastSpeech = text;
  if (!state.speechOn || state.muted) return;
  initAudio();
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.94; u.pitch = 1.12; u.lang = "en-US";
    const voices = window.speechSynthesis.getVoices();
    const v = voices.find(vv => /^en/i.test(vv.lang) && /female|zira|samantha|google us/i.test(vv.name)) || voices.find(vv => /^en/i.test(vv.lang));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
function stopSpeech() { try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch (e) {} }

/* ---------------- tap-to-hear narration ----------------
   Tapping any child-facing display text speaks its CURRENT text.
   Prompt pictures/cards speak the associated question text element. */
function narrateText(raw) {
  const t = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim();
  if (t) speak(t);
  return t;
}
function currentPromptText(screen) {
  const map = { home: "#homeBubble .bubble-text", care: "#careHintText", feelings: "#feelHintText", count: "#countHintText" };
  const el = $(map[screen] || "");
  return el ? el.textContent : state.lastSpeech;
}
function heartsSpeech() {
  return state.hearts > 0 ? state.hearts + (state.hearts === 1 ? " heart" : " hearts") + " earned!" : "No hearts yet. Keep playing to earn hearts!";
}
function starsSpeech(done) {
  return done > 0 ? done + (done === 1 ? " star" : " stars") + " earned!" : "No stars yet. Keep playing to earn stars!";
}
function narrateFor(el) {
  const mode = el.getAttribute("data-narrate") || "self";
  if (mode === "care") return narrateText($("#careHintText") && $("#careHintText").textContent);
  if (mode === "feel") return narrateText($("#feelHintText") && $("#feelHintText").textContent);
  if (mode === "count") return narrateText($("#countHintText") && $("#countHintText").textContent);
  if (mode === "hearts") return narrateText(heartsSpeech());
  if (mode === "stars-feel") return narrateText(starsSpeech(state.feelings.done));
  if (mode === "stars-count") return narrateText(starsSpeech(state.count.done));
  return narrateText(el.textContent);
}
function closestUp(el, sel) {
  /* Safari 10: SVG elements may lack matches()/webkitMatchesSelector or
     throw when called. Never throw: fall back to tag/attribute checks. */
  while (el && el.nodeType === 1) {
    let hit = false;
    try {
      const m = el.matches || el.webkitMatchesSelector;
      if (m) hit = !!m.call(el, sel);
    } catch (e) { hit = false; }
    if (!hit && sel === "button") {
      hit = ((el.tagName || el.localName || "") + "").toLowerCase() === "button";
    }
    if (!hit && sel === "[data-narrate]") {
      try { hit = !!(el.hasAttribute && el.hasAttribute("data-narrate")); } catch (e) { hit = false; }
    }
    if (hit) return el;
    el = el.parentNode;
  }
  return null;
}
document.addEventListener("click", e => {
  if (closestUp(e.target, "button")) return; // interactive controls keep their primary action
  const el = closestUp(e.target, "[data-narrate]");
  if (!el) return;
  if (el.id === "feelBigCat" && state.feelings.busy) return;
  if (el.id === "feelBigCat") { sfx.pop(); wiggle(el); }
  narrateFor(el);
});
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const el = document.activeElement;
  if (!el || !el.hasAttribute || !el.hasAttribute("data-narrate")) return;
  if (closestUp(el, "button")) return;
  e.preventDefault();
  if (el.id === "feelBigCat") wiggle(el);
  narrateFor(el);
});

/* ---------------- shared visual helpers ---------------- */
function setHint(picsEl, textEl, pics, text) {
  const p = typeof picsEl === "string" ? document.getElementById(picsEl) : picsEl;
  const t = typeof textEl === "string" ? document.getElementById(textEl) : textEl;
  if (p && pics != null) p.textContent = pics;
  if (t && text != null) t.textContent = text;
}
function wiggle(el) {
  if (!el || prefersReduced) return;
  el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle");
  setTimeout(() => el.classList.remove("wiggle"), 950);
}
function pulseHint(el, on) { if (el) el.classList.toggle("hint-pulse", !!on); }
function clearPulses(root) { $$(".hint-pulse", root || document).forEach(b => b.classList.remove("hint-pulse")); }
function burstStars(container, count) {
  if (!container || prefersReduced) return;
  const layer = document.createElement("div");
  layer.className = "burst-layer";
  const cs = window.getComputedStyle(container);
  if (cs.position === "static") container.style.position = "relative";
  container.appendChild(layer);
  const glyphs = ["⭐", "✨", "🌟", "♥"];
  for (let i = 0; i < (count || 20); i++) {
    const s = document.createElement("span");
    s.className = "burst-star";
    s.textContent = glyphs[i % glyphs.length];
    s.style.left = (8 + Math.random() * 84) + "%";
    s.style.top = "-40px";
    layer.appendChild(s);
    const dx = (Math.random() - 0.5) * 160, dy = 260 + Math.random() * 220;
    try {
      if (!s.animate) throw new Error("WAAPI unavailable");
      const anim = s.animate([
        { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
        { transform: "translate(" + dx + "px," + dy + "px) rotate(" + ((Math.random() - 0.5) * 420) + "deg)", opacity: 0.9 }
      ], { duration: 1100 + Math.random() * 700, delay: Math.random() * 250, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" });
      if (anim && anim.finished && anim.finished.catch) anim.finished.catch(() => {}).then(() => s.remove());
      else setTimeout(() => s.remove(), 1200);
    } catch (e) { setTimeout(() => s.remove(), 1200); }
  }
  setTimeout(() => layer.remove(), 2400);
}
/* idle hint: pulse the right target after a few quiet seconds (no timers/fail states for the child) */
let idleTimer = null;
function armIdleHint(fn) {
  clearIdleHint();
  idleTimer = setTimeout(() => { idleTimer = null; if (fn) fn(); }, 6000);
}
function clearIdleHint() { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; } }

/* ================================================================
   CAT ARTWORK — simple inline SVG cats generated in code.
   Varying fur / spots / ears / tail / mood so it renders the same
   on older Safari (no external images, no fancy emoji reliance).
   ================================================================ */
const CAT_PALETTES = [
  { fur: "#f4a259", spot: "#d97b2f", belly: "#ffe0bd", pattern: "stripes" },
  { fur: "#a8b2c1", spot: "#7d8aa0", belly: "#eef1f5", pattern: "spots" },
  { fur: "#f6d7a7", spot: "#d9a960", belly: "#fff3dd", pattern: "plain" },
  { fur: "#8d6e63", spot: "#6d4c41", belly: "#efebe9", pattern: "spots" },
  { fur: "#eceff1", spot: "#90a4ae", belly: "#ffffff", pattern: "spots" },
  { fur: "#bcaaa4", spot: "#8d6e63", belly: "#f5f0eb", pattern: "stripes" }
];
function heartsPath(x, y, s, fill) {
  return "<path d=\"M" + x + " " + (y + 6 * s) + " C " + (x - 12 * s) + " " + (y - 4 * s) + ", " + (x - 5 * s) + " " + (y - 12 * s) + ", " + x + " " + (y - 5 * s) + " C " + (x + 5 * s) + " " + (y - 12 * s) + ", " + (x + 12 * s) + " " + (y - 4 * s) + ", " + x + " " + (y + 6 * s) + " Z\" fill=\"" + fill + "\"/>";
}
function catSVG(opts) {
  opts = opts || {};
  const pal = opts.palette || CAT_PALETTES[0];
  const fur = pal.fur, spot = pal.spot, belly = pal.belly;
  const mood = opts.mood || "normal";
  const baby = !!opts.baby;
  const ink = "#22304a";
  const worried = mood === "worried";
  const sleepy = mood === "sleepy";
  const play = mood === "play";
  const happy = mood === "happy";

  let tail = "";
  if (worried) {
    tail = "<ellipse cx=\"258\" cy=\"158\" rx=\"34\" ry=\"72\" fill=\"" + fur + "\" transform=\"rotate(18 258 158)\"/>" +
      "<path d=\"M240 105 l14 16 M262 92 l6 20 M282 104 l-4 20\" stroke=\"" + spot + "\" stroke-width=\"7\" stroke-linecap=\"round\"/>";
  } else if (play) {
    tail = "<path d=\"M228 212 C 282 232, 296 214, 282 196 C 272 183, 292 178, 298 192\" fill=\"none\" stroke=\"" + fur + "\" stroke-width=\"24\" stroke-linecap=\"round\"/>" +
      "<path d=\"M282 196 C 272 183, 292 178, 298 192\" fill=\"none\" stroke=\"" + spot + "\" stroke-width=\"24\" stroke-linecap=\"round\" opacity=\"0.55\"/>";
  } else if (sleepy) {
    tail = "<path d=\"M230 222 C 190 252, 104 254, 76 226\" fill=\"none\" stroke=\"" + fur + "\" stroke-width=\"20\" stroke-linecap=\"round\"/>";
  } else {
    tail = "<path d=\"M230 208 C 284 184, 292 112, 254 70\" fill=\"none\" stroke=\"" + fur + "\" stroke-width=\"24\" stroke-linecap=\"round\"/>" +
      "<circle cx=\"254\" cy=\"70\" r=\"13\" fill=\"" + spot + "\"/>";
  }

  /* body */
  let body = "";
  if (worried) {
    body = "<path d=\"M72 240 C 70 142, 112 104, 160 104 C 208 104, 250 142, 248 240 Z\" fill=\"" + fur + "\"/>";
  } else {
    body = "<ellipse cx=\"160\" cy=\"200\" rx=\"92\" ry=\"62\" fill=\"" + fur + "\"/>";
  }
  body += "<ellipse cx=\"160\" cy=\"218\" rx=\"48\" ry=\"34\" fill=\"" + belly + "\" opacity=\"0.9\"/>";
  if (pal.pattern === "spots") {
    body += "<ellipse cx=\"116\" cy=\"186\" rx=\"16\" ry=\"11\" fill=\"" + spot + "\" opacity=\"0.85\" transform=\"rotate(-18 116 186)\"/>" +
      "<ellipse cx=\"204\" cy=\"210\" rx=\"13\" ry=\"9\" fill=\"" + spot + "\" opacity=\"0.8\" transform=\"rotate(14 204 210)\"/>" +
      "<ellipse cx=\"188\" cy=\"176\" rx=\"9\" ry=\"7\" fill=\"" + spot + "\" opacity=\"0.75\"/>";
  } else if (pal.pattern === "stripes") {
    body += "<path d=\"M104 178 q16 10 32 2 M196 190 q16 8 30 -2 M120 222 q14 8 28 2\" fill=\"none\" stroke=\"" + spot + "\" stroke-width=\"7\" stroke-linecap=\"round\" opacity=\"0.85\"/>";
  }

  /* legs / paws */
  let legs = "";
  if (play) {
    legs = "<ellipse cx=\"96\" cy=\"250\" rx=\"30\" ry=\"15\" fill=\"" + fur + "\"/><ellipse cx=\"214\" cy=\"246\" rx=\"34\" ry=\"15\" fill=\"" + fur + "\"/>" +
      "<path d=\"M202 238 l10 12 M216 236 l8 13 M228 238 l6 12\" stroke=\"" + ink + "\" stroke-width=\"3\" opacity=\"0.4\"/>";
  } else {
    legs = "<ellipse cx=\"108\" cy=\"252\" rx=\"27\" ry=\"14\" fill=\"" + fur + "\"/><ellipse cx=\"214\" cy=\"252\" rx=\"27\" ry=\"14\" fill=\"" + fur + "\"/>" +
      "<path d=\"M100 246 l0 8 M108 244 l0 9 M206 246 l0 8 M214 244 l0 9\" stroke=\"" + ink + "\" stroke-width=\"3\" opacity=\"0.35\"/>";
  }

  /* ears */
  let ears = "";
  if (worried) {
    ears = "<path d=\"M104 74 L58 52 L84 104 Z\" fill=\"" + fur + "\"/><path d=\"M216 74 L262 52 L236 104 Z\" fill=\"" + fur + "\"/>" +
      "<path d=\"M92 80 L70 64 L86 94 Z\" fill=\"#ffb3c6\"/><path d=\"M228 80 L250 64 L234 94 Z\" fill=\"#ffb3c6\"/>";
  } else if (sleepy) {
    ears = "<path d=\"M108 68 L92 22 L146 48 Z\" fill=\"" + fur + "\"/><path d=\"M212 68 L228 22 L174 48 Z\" fill=\"" + fur + "\"/>" +
      "<path d=\"M104 34 q-8 16 2 26\" fill=\"none\" stroke=\"" + spot + "\" stroke-width=\"7\" stroke-linecap=\"round\"/>" +
      "<path d=\"M216 34 q8 16 -2 26\" fill=\"none\" stroke=\"" + spot + "\" stroke-width=\"7\" stroke-linecap=\"round\"/>" +
      "<path d=\"M112 60 L102 32 L136 50 Z\" fill=\"#ffb3c6\"/><path d=\"M208 60 L218 32 L184 50 Z\" fill=\"#ffb3c6\"/>";
  } else if (baby) {
    ears = "<path d=\"M104 74 L86 10 L148 44 Z\" fill=\"" + fur + "\"/><path d=\"M216 74 L234 10 L172 44 Z\" fill=\"" + fur + "\"/>" +
      "<path d=\"M110 62 L100 26 L136 48 Z\" fill=\"#ffb3c6\"/><path d=\"M210 62 L220 26 L184 48 Z\" fill=\"#ffb3c6\"/>";
  } else {
    ears = "<path d=\"M108 70 L94 16 L146 46 Z\" fill=\"" + fur + "\"/><path d=\"M212 70 L226 16 L174 46 Z\" fill=\"" + fur + "\"/>" +
      "<path d=\"M112 60 L103 28 L137 49 Z\" fill=\"#ffb3c6\"/><path d=\"M208 60 L217 28 L183 49 Z\" fill=\"#ffb3c6\"/>";
  }

  /* head markings */
  let marks = "";
  if (pal.pattern === "stripes") {
    marks = "<path d=\"M136 58 v14 M160 52 v16 M184 58 v14\" stroke=\"" + spot + "\" stroke-width=\"7\" stroke-linecap=\"round\" opacity=\"0.85\"/>";
  } else if (pal.pattern === "spots") {
    marks = "<ellipse cx=\"124\" cy=\"70\" rx=\"12\" ry=\"8\" fill=\"" + spot + "\" opacity=\"0.8\" transform=\"rotate(-16 124 70)\"/>";
  }

  /* eyes / brows */
  let eyes = "";
  const eyeY = 108;
  if (happy) {
    eyes = "<path d=\"M110 " + eyeY + " q18 -16 36 0\" fill=\"none\" stroke=\"" + ink + "\" stroke-width=\"6\" stroke-linecap=\"round\"/>" +
      "<path d=\"M174 " + eyeY + " q18 -16 36 0\" fill=\"none\" stroke=\"" + ink + "\" stroke-width=\"6\" stroke-linecap=\"round\"/>";
  } else if (sleepy) {
    eyes = "<path d=\"M110 " + (eyeY - 4) + " q18 12 36 2\" fill=\"none\" stroke=\"" + ink + "\" stroke-width=\"6\" stroke-linecap=\"round\"/>" +
      "<path d=\"M174 " + (eyeY - 4) + " q18 12 36 2\" fill=\"none\" stroke=\"" + ink + "\" stroke-width=\"6\" stroke-linecap=\"round\"/>" +
      "<path d=\"M118 " + (eyeY + 4) + " l-6 7 M202 " + (eyeY + 4) + " l6 7\" stroke=\"" + ink + "\" stroke-width=\"4\" stroke-linecap=\"round\"/>";
  } else if (mood === "hungry") {
    eyes = "<circle cx=\"128\" cy=\"" + eyeY + "\" r=\"11\" fill=\"#ffffff\" stroke=\"" + ink + "\" stroke-width=\"3\"/><circle cx=\"192\" cy=\"" + eyeY + "\" r=\"11\" fill=\"#ffffff\" stroke=\"" + ink + "\" stroke-width=\"3\"/>" +
      "<circle cx=\"133\" cy=\"" + (eyeY + 3) + "\" r=\"6\" fill=\"" + ink + "\"/><circle cx=\"197\" cy=\"" + (eyeY + 3) + "\" r=\"6\" fill=\"" + ink + "\"/>" +
      "<path d=\"M112 " + (eyeY - 16) + " q16 -8 32 -2 M176 " + (eyeY - 16) + " q16 -6 32 2\" fill=\"none\" stroke=\"" + ink + "\" stroke-width=\"4\" stroke-linecap=\"round\"/>";
  } else if (play) {
    eyes = "<circle cx=\"128\" cy=\"" + eyeY + "\" r=\"14\" fill=\"#ffffff\" stroke=\"" + ink + "\" stroke-width=\"3\"/><circle cx=\"192\" cy=\"" + eyeY + "\" r=\"14\" fill=\"#ffffff\" stroke=\"" + ink + "\" stroke-width=\"3\"/>" +
      "<circle cx=\"134\" cy=\"" + (eyeY + 3) + "\" r=\"7\" fill=\"" + ink + "\"/><circle cx=\"198\" cy=\"" + (eyeY + 3) + "\" r=\"7\" fill=\"" + ink + "\"/>" +
      "<circle cx=\"136\" cy=\"" + (eyeY + 1) + "\" r=\"2.5\" fill=\"#ffffff\"/><circle cx=\"200\" cy=\"" + (eyeY + 1) + "\" r=\"2.5\" fill=\"#ffffff\"/>";
  } else if (worried) {
    eyes = "<circle cx=\"128\" cy=\"" + eyeY + "\" r=\"12\" fill=\"#ffffff\" stroke=\"" + ink + "\" stroke-width=\"3\"/><circle cx=\"192\" cy=\"" + eyeY + "\" r=\"12\" fill=\"#ffffff\" stroke=\"" + ink + "\" stroke-width=\"3\"/>" +
      "<circle cx=\"128\" cy=\"" + (eyeY - 2) + "\" r=\"4.5\" fill=\"" + ink + "\"/><circle cx=\"192\" cy=\"" + (eyeY - 2) + "\" r=\"4.5\" fill=\"" + ink + "\"/>" +
      "<path d=\"M110 " + (eyeY - 20) + " l34 10 M210 " + (eyeY - 20) + " l-34 10\" stroke=\"" + ink + "\" stroke-width=\"5\" stroke-linecap=\"round\"/>";
  } else {
    eyes = "<ellipse cx=\"128\" cy=\"" + eyeY + "\" rx=\"14\" ry=\"11\" fill=\"#2fbf71\" stroke=\"" + ink + "\" stroke-width=\"3\"/>" +
      "<ellipse cx=\"192\" cy=\"" + eyeY + "\" rx=\"14\" ry=\"11\" fill=\"#2fbf71\" stroke=\"" + ink + "\" stroke-width=\"3\"/>" +
      "<ellipse cx=\"128\" cy=\"" + eyeY + "\" rx=\"3.5\" ry=\"8\" fill=\"" + ink + "\"/><ellipse cx=\"192\" cy=\"" + eyeY + "\" rx=\"3.5\" ry=\"8\" fill=\"" + ink + "\"/>";
  }

  /* nose + mouth + whiskers + cheeks */
  let mouth = "";
  if (mood === "hungry") {
    mouth = "<ellipse cx=\"160\" cy=\"142\" rx=\"11\" ry=\"14\" fill=\"#7a2e2e\"/><ellipse cx=\"160\" cy=\"148\" rx=\"6\" ry=\"5\" fill=\"#ff8fab\"/>";
  } else if (worried) {
    mouth = "<path d=\"M138 142 q11 -9 22 0 q11 9 22 0\" fill=\"none\" stroke=\"" + ink + "\" stroke-width=\"5\" stroke-linecap=\"round\"/>";
  } else if (happy || play) {
    mouth = "<path d=\"M140 130 q20 20 40 0 q-5 16 -20 16 q-15 0 -20 -16 Z\" fill=\"#7a2e2e\"/><ellipse cx=\"160\" cy=\"141\" rx=\"8\" ry=\"5\" fill=\"#ff8fab\"/>";
  } else if (sleepy) {
    mouth = "<path d=\"M148 138 q12 8 24 0\" fill=\"none\" stroke=\"" + ink + "\" stroke-width=\"5\" stroke-linecap=\"round\"/>";
  } else {
    mouth = "<path d=\"M160 134 v6 M160 140 q-8 10 -18 5 M160 140 q8 10 18 5\" fill=\"none\" stroke=\"" + ink + "\" stroke-width=\"4.5\" stroke-linecap=\"round\"/>";
  }
  const cheeks = (happy || play) ? "<ellipse cx=\"108\" cy=\"132\" rx=\"13\" ry=\"8\" fill=\"#ff8fab\" opacity=\"0.55\"/><ellipse cx=\"212\" cy=\"132\" rx=\"13\" ry=\"8\" fill=\"#ff8fab\" opacity=\"0.55\"/>" : "";
  const whiskers = "<path d=\"M96 128 L52 120 M98 142 L56 146 M224 128 L268 120 M222 142 L264 146\" stroke=\"" + ink + "\" stroke-width=\"3.5\" stroke-linecap=\"round\" opacity=\"0.5\"/>";

  /* props by mood */
  let prop = "";
  if (sleepy) {
    prop = "<text x=\"224\" y=\"66\" font-size=\"24\" font-weight=\"900\" fill=\"#4361ee\" font-family=\"inherit\">Z</text>" +
      "<text x=\"246\" y=\"44\" font-size=\"32\" font-weight=\"900\" fill=\"#4361ee\" font-family=\"inherit\">Z</text>" +
      "<text x=\"272\" y=\"24\" font-size=\"38\" font-weight=\"900\" fill=\"#4361ee\" font-family=\"inherit\">Z</text>";
  } else if (mood === "hungry") {
    prop = "<g><path d=\"M224 238 h72 l-10 26 h-52 z\" fill=\"#118ab2\"/><ellipse cx=\"260\" cy=\"238\" rx=\"36\" ry=\"8\" fill=\"#0b6e8f\"/>" +
      "<path d=\"M244 230 q16 -12 30 0 q-14 6 -30 0 Z\" fill=\"#f4a259\"/><path d=\"M272 224 l14 -8 l-2 14 Z\" fill=\"#f4a259\"/></g>";
  } else if (play) {
    prop = "<g><circle cx=\"58\" cy=\"238\" r=\"24\" fill=\"#ef476f\"/><path d=\"M38 228 q20 16 40 0 M44 252 q16 -16 32 0 M34 240 h48\" fill=\"none\" stroke=\"#c9184a\" stroke-width=\"4\"/>" +
      "<path d=\"M80 248 q26 10 34 24\" fill=\"none\" stroke=\"#ef476f\" stroke-width=\"4\" stroke-linecap=\"round\"/></g>";
  } else if (happy) {
    prop = heartsPath(48, 70, 1.4, "#ef476f") + heartsPath(276, 96, 1.1, "#ff8fab");
  } else if (worried) {
    prop = "<path d=\"M52 62 q-12 20 0 30 q12 -10 0 -30 Z\" fill=\"#4cc9f0\" stroke=\"#118ab2\" stroke-width=\"3\"/>";
  }

  /* accessory */
  let acc = "";
  if (opts.accessory === "bow") {
    acc = "<g transform=\"translate(210 34)\"><path d=\"M0 0 L-26 -12 L-26 12 Z\" fill=\"#ef476f\"/><path d=\"M0 0 L26 -12 L26 12 Z\" fill=\"#ef476f\"/><circle cx=\"0\" cy=\"0\" r=\"7\" fill=\"#c9184a\"/></g>";
  } else if (opts.accessory === "star") {
    acc = "<text x=\"196\" y=\"44\" font-size=\"34\" fill=\"#ffb703\" stroke=\"#e07a2f\" stroke-width=\"1.5\" font-family=\"inherit\">★</text>";
  } else if (opts.accessory === "collar") {
    acc = "<path d=\"M112 158 q48 22 96 0 l-4 16 q-44 18 -88 0 Z\" fill=\"#ef476f\"/><circle cx=\"160\" cy=\"182\" r=\"10\" fill=\"#ffd166\" stroke=\"#e07a2f\" stroke-width=\"3\"/>";
  }

  const headR = baby ? 70 : 64;
  const headCy = baby ? 118 : 112;
  return "<svg viewBox=\"0 0 320 280\" focusable=\"false\" aria-hidden=\"true\">" +
    tail + body + legs +
    ears +
    "<circle cx=\"160\" cy=\"" + headCy + "\" r=\"" + headR + "\" fill=\"" + fur + "\"/>" +
    marks + acc + eyes +
    "<polygon points=\"152,124 168,124 160,135\" fill=\"#ff8fab\" stroke=\"#c9184a\" stroke-width=\"2\"/>" +
    mouth + cheeks + whiskers + prop +
    "</svg>";
}
function pawSVG(colour) {
  const c = colour || "#ef476f";
  return "<svg viewBox=\"0 0 100 92\" focusable=\"false\" aria-hidden=\"true\">" +
    "<ellipse cx=\"18\" cy=\"34\" rx=\"11\" ry=\"14\" fill=\"" + c + "\" transform=\"rotate(-18 18 34)\"/>" +
    "<ellipse cx=\"38\" cy=\"20\" rx=\"11\" ry=\"15\" fill=\"" + c + "\" transform=\"rotate(-6 38 20)\"/>" +
    "<ellipse cx=\"62\" cy=\"20\" rx=\"11\" ry=\"15\" fill=\"" + c + "\" transform=\"rotate(6 62 20)\"/>" +
    "<ellipse cx=\"82\" cy=\"34\" rx=\"11\" ry=\"14\" fill=\"" + c + "\" transform=\"rotate(18 82 34)\"/>" +
    "<ellipse cx=\"50\" cy=\"64\" rx=\"26\" ry=\"21\" fill=\"" + c + "\"/></svg>";
}

/* care-item + response icons (simple inline SVG, no emoji reliance) */
function careIcon(id) {
  if (id === "food") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><path d=\"M28 58 h64 l-9 26 H37 Z\" fill=\"#118ab2\"/><ellipse cx=\"60\" cy=\"58\" rx=\"32\" ry=\"8\" fill=\"#0b6e8f\"/><ellipse cx=\"52\" cy=\"38\" rx=\"22\" ry=\"13\" fill=\"#f4a259\" transform=\"rotate(-14 52 38)\"/><path d=\"M70 30 l16 -10 l-2 18 Z\" fill=\"#f4a259\"/><circle cx=\"44\" cy=\"36\" r=\"3\" fill=\"#22304a\"/></svg>";
  if (id === "drink") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><path d=\"M22 52 h76 l-11 32 H33 Z\" fill=\"#4cc9f0\"/><ellipse cx=\"60\" cy=\"52\" rx=\"38\" ry=\"9\" fill=\"#4361ee\" opacity=\"0.75\"/><path d=\"M40 14 q-8 14 0 21 q8 -7 0 -21 Z\" fill=\"#4cc9f0\" stroke=\"#118ab2\" stroke-width=\"3\"/><path d=\"M64 8 q-8 14 0 21 q8 -7 0 -21 Z\" fill=\"#4cc9f0\" stroke=\"#118ab2\" stroke-width=\"3\"/><path d=\"M86 16 q-7 12 0 18 q7 -6 0 -18 Z\" fill=\"#4cc9f0\" stroke=\"#118ab2\" stroke-width=\"3\"/></svg>";
  if (id === "groom") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><g transform=\"rotate(24 60 50)\"><rect x=\"34\" y=\"34\" width=\"52\" height=\"30\" rx=\"14\" fill=\"#ff8fab\" stroke=\"#c9184a\" stroke-width=\"3\"/><path d=\"M42 64 v10 M56 64 v12 M70 64 v12 M82 62 v9\" stroke=\"#5b6b8c\" stroke-width=\"5\" stroke-linecap=\"round\"/><rect x=\"76\" y=\"18\" width=\"14\" height=\"24\" rx=\"7\" fill=\"#c98a4b\"/></g><path d=\"M24 22 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z\" fill=\"#ffb703\"/><path d=\"M96 70 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 Z\" fill=\"#ffb703\"/></svg>";
  if (id === "play") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><circle cx=\"52\" cy=\"48\" r=\"30\" fill=\"#ef476f\"/><path d=\"M26 36 q26 20 52 0 M32 62 q20 -20 40 0 M24 50 h56 M40 26 q10 22 0 44\" fill=\"none\" stroke=\"#c9184a\" stroke-width=\"4\"/><path d=\"M80 62 q24 8 22 26\" fill=\"none\" stroke=\"#ef476f\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>";
  if (id === "sleep") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><rect x=\"14\" y=\"58\" width=\"92\" height=\"16\" rx=\"6\" fill=\"#8a5a33\"/><ellipse cx=\"34\" cy=\"54\" rx=\"18\" ry=\"10\" fill=\"#ffffff\" stroke=\"#ffd166\" stroke-width=\"3\"/><path d=\"M50 54 h48 q10 0 10 10 v4 H50 Z\" fill=\"#4361ee\"/><path d=\"M18 74 v10 M102 74 v10\" stroke=\"#8a5a33\" stroke-width=\"6\" stroke-linecap=\"round\"/><text x=\"84\" y=\"34\" font-size=\"26\" font-weight=\"900\" fill=\"#4361ee\" font-family=\"inherit\">Z</text><text x=\"98\" y=\"20\" font-size=\"18\" font-weight=\"900\" fill=\"#4361ee\" font-family=\"inherit\">Z</text></svg>";
  if (id === "outside") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><rect x=\"32\" y=\"12\" width=\"56\" height=\"78\" rx=\"8\" fill=\"#8a5a33\"/><rect x=\"42\" y=\"22\" width=\"36\" height=\"58\" rx=\"6\" fill=\"#c98a4b\"/><circle cx=\"70\" cy=\"54\" r=\"5\" fill=\"#ffd166\"/><circle cx=\"94\" cy=\"24\" r=\"10\" fill=\"#ffd166\" stroke=\"#ffb703\" stroke-width=\"3\"/><path d=\"M14 88 q46 -14 92 0\" fill=\"none\" stroke=\"#06d6a0\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>";
  if (id === "sun") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><circle cx=\"60\" cy=\"50\" r=\"24\" fill=\"#ffd166\" stroke=\"#ffb703\" stroke-width=\"4\"/><path d=\"M60 10 v12 M60 78 v12 M20 50 h12 M88 50 h12 M32 22 l8 8 M80 70 l8 8 M88 22 l-8 8 M40 70 l-8 8\" stroke=\"#ffb703\" stroke-width=\"6\" stroke-linecap=\"round\"/><circle cx=\"52\" cy=\"46\" r=\"3\" fill=\"#22304a\"/><circle cx=\"68\" cy=\"46\" r=\"3\" fill=\"#22304a\"/><path d=\"M52 58 q8 7 16 0\" fill=\"none\" stroke=\"#22304a\" stroke-width=\"3\" stroke-linecap=\"round\"/></svg>";
  if (id === "scoop") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><ellipse cx=\"42\" cy=\"34\" rx=\"24\" ry=\"15\" fill=\"#f4a259\" stroke=\"#d97b2f\" stroke-width=\"3\" transform=\"rotate(-18 42 34)\"/><path d=\"M34 24 q10 -14 22 -6 q-10 10 -22 6 Z\" fill=\"#ffe0bd\"/><path d=\"M58 44 L96 78\" stroke=\"#8a5a33\" stroke-width=\"9\" stroke-linecap=\"round\"/><path d=\"M30 82 h60\" stroke=\"#118ab2\" stroke-width=\"7\" stroke-linecap=\"round\"/></svg>";
  return careIcon("play");
}
function respIcon(id) {
  const ink = "#22304a";
  if (id === "space") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><circle cx=\"44\" cy=\"30\" r=\"13\" fill=\"#ffd166\" stroke=\"#e07a2f\" stroke-width=\"3\"/><path d=\"M44 43 v22 M44 52 l22 8 M44 58 l-16 14 M32 74 h34 M24 82 h52\" fill=\"none\" stroke=\"#118ab2\" stroke-width=\"7\" stroke-linecap=\"round\"/><path d=\"M76 44 h34 M76 58 h28\" stroke=\"#06d6a0\" stroke-width=\"6\" stroke-linecap=\"round\"/><text x=\"72\" y=\"34\" font-size=\"22\" font-weight=\"900\" fill=\"#06d6a0\" font-family=\"inherit\">♥</text></svg>";
  if (id === "food") return careIcon("food");
  if (id === "tiptoe") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><ellipse cx=\"36\" cy=\"64\" rx=\"13\" ry=\"20\" fill=\"#4361ee\" transform=\"rotate(-14 36 64)\"/><circle cx=\"24\" cy=\"40\" r=\"6\" fill=\"#4361ee\"/><circle cx=\"36\" cy=\"36\" r=\"6\" fill=\"#4361ee\"/><circle cx=\"48\" cy=\"40\" r=\"6\" fill=\"#4361ee\"/><ellipse cx=\"78\" cy=\"48\" rx=\"13\" ry=\"20\" fill=\"#4361ee\" transform=\"rotate(-14 78 48)\"/><circle cx=\"66\" cy=\"24\" r=\"6\" fill=\"#4361ee\"/><circle cx=\"78\" cy=\"20\" r=\"6\" fill=\"#4361ee\"/><circle cx=\"90\" cy=\"24\" r=\"6\" fill=\"#4361ee\"/><path d=\"M14 88 q46 -10 92 0\" fill=\"none\" stroke=\"#9aa7c2\" stroke-width=\"4\" stroke-dasharray=\"2 10\" stroke-linecap=\"round\"/></svg>";
  if (id === "stroke") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><path d=\"M38 84 V42 q0 -10 9 -9 q-1 -12 8 -12 q8 0 8 11 q2 -10 10 -9 q8 1 7 12 q9 -2 9 8 q0 4 -3 6 v20 q0 12 -12 14 l-18 2 q-14 2 -18 -10 Z\" fill=\"#f6c89f\" stroke=\"#b07a4a\" stroke-width=\"3\"/><path d=\"M60 8 C 52 -2, 38 4, 44 14 C 48 20, 60 26, 60 26 C 60 26, 72 20, 76 14 C 82 4, 68 -2, 60 8 Z\" fill=\"#ef476f\"/></svg>";
  if (id === "yarn") return careIcon("play");
  if (id === "grab") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><path d=\"M60 8 v52\" stroke=\"#a8b2c1\" stroke-width=\"20\" stroke-linecap=\"round\"/><path d=\"M60 8 v52\" stroke=\"#7d8aa0\" stroke-width=\"20\" stroke-linecap=\"round\" stroke-dasharray=\"6 12\" opacity=\"0.6\"/><path d=\"M28 44 q18 -14 30 6 q6 10 -4 16 q-14 8 -26 -4 Z\" fill=\"#f6c89f\" stroke=\"#b07a4a\" stroke-width=\"3\"/><path d=\"M92 44 q-18 -14 -30 6 q-6 10 4 16 q14 8 26 -4 Z\" fill=\"#f6c89f\" stroke=\"#b07a4a\" stroke-width=\"3\"/><path d=\"M22 24 l8 8 M98 24 l-8 8\" stroke=\"#ef476f\" stroke-width=\"6\" stroke-linecap=\"round\"/></svg>";
  if (id === "run") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><circle cx=\"72\" cy=\"24\" r=\"12\" fill=\"#ffd166\" stroke=\"#e07a2f\" stroke-width=\"3\"/><path d=\"M68 36 L52 58 M54 46 L36 40 M54 50 L74 60 M52 58 L30 72 M52 58 L66 80 L58 92\" fill=\"none\" stroke=\"#118ab2\" stroke-width=\"8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M18 30 h22 M12 50 h24 M18 70 h20\" stroke=\"#9aa7c2\" stroke-width=\"6\" stroke-linecap=\"round\"/></svg>";
  if (id === "splash") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><path d=\"M16 78 q30 -26 44 -10 q14 -16 44 -2\" fill=\"none\" stroke=\"#118ab2\" stroke-width=\"7\" stroke-linecap=\"round\"/><path d=\"M34 22 q-10 18 0 26 q10 -8 0 -26 Z M62 12 q-10 18 0 26 q10 -8 0 -26 Z M88 24 q-9 16 0 24 q9 -8 0 -24 Z\" fill=\"#4cc9f0\" stroke=\"#118ab2\" stroke-width=\"3\"/></svg>";
  if (id === "tailpull") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><path d=\"M8 62 q50 -26 96 -6\" fill=\"none\" stroke=\"#a8b2c1\" stroke-width=\"18\" stroke-linecap=\"round\"/><path d=\"M8 62 q50 -26 96 -6\" fill=\"none\" stroke=\"#7d8aa0\" stroke-width=\"18\" stroke-linecap=\"round\" stroke-dasharray=\"7 13\" opacity=\"0.55\"/><rect x=\"66\" y=\"30\" width=\"30\" height=\"24\" rx=\"10\" fill=\"#f6c89f\" stroke=\"#b07a4a\" stroke-width=\"3\"/><path d=\"M20 30 l10 10 M36 24 l8 12\" stroke=\"#ef476f\" stroke-width=\"6\" stroke-linecap=\"round\"/></svg>";
  if (id === "loud") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><path d=\"M22 42 h18 l26 -18 v52 l-26 -18 H22 Z\" fill=\"#ef476f\"/><path d=\"M78 38 q14 12 0 24 M90 30 q20 20 0 40\" fill=\"none\" stroke=\"#c9184a\" stroke-width=\"6\" stroke-linecap=\"round\"/><path d=\"M24 84 h60\" stroke=\"" + ink + "\" stroke-width=\"5\" stroke-dasharray=\"3 9\" stroke-linecap=\"round\"/></svg>";
  if (id === "shake") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><path d=\"M16 66 h88 M24 66 v-14 h72 v14 M24 66 v12 M96 66 v12\" fill=\"none\" stroke=\"#8a5a33\" stroke-width=\"7\" stroke-linecap=\"round\"/><path d=\"M30 26 l12 10 l-12 10 M90 26 l-12 10 l12 10\" fill=\"none\" stroke=\"#ef476f\" stroke-width=\"6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><ellipse cx=\"42\" cy=\"48\" rx=\"16\" ry=\"9\" fill=\"#ffffff\" stroke=\"#ffd166\" stroke-width=\"3\"/></svg>";
  if (id === "snatch") return "<svg viewBox=\"0 0 120 100\" focusable=\"false\"><circle cx=\"38\" cy=\"42\" r=\"22\" fill=\"#ef476f\"/><path d=\"M20 34 q18 14 36 0 M24 54 q14 -14 28 0\" fill=\"none\" stroke=\"#c9184a\" stroke-width=\"4\"/><path d=\"M62 62 q28 -4 36 -24\" fill=\"none\" stroke=\"#ef476f\" stroke-width=\"5\" stroke-linecap=\"round\"/><path d=\"M84 26 l16 12 l-18 4\" fill=\"none\" stroke=\"#22304a\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>";
  return careIcon("food");
}

/* ---------------- navigation ---------------- */
const TITLES = {
  home: ["🐱", "Paws and Whiskers"],
  care: ["🐾", "Care for Cat"],
  feelings: ["😻", "Cat Feelings"],
  count: ["🔢", "Count with Cats"]
};
function showScreen(name) {
  const C = state.care, F = state.feelings, N = state.count;
  if (state.screen === "care" && C.busy) return;
  state.screen = name;
  clearIdleHint();
  clearPulses(document);
  $$(".screen").forEach(s => s.classList.toggle("active", s.id === "screen-" + name));
  const t = TITLES[name] || TITLES.home;
  $("#stationTitleIcon").textContent = t[0];
  $("#stationTitleText").textContent = t[1];
  stopSpeech();
  closeParent();
  if (name === "home") { setHint($("#homeBubble .bubble-pics"), $("#homeBubble .bubble-text"), "👆 🐱 🔢", "Tap a picture to play!"); speak("Tap a picture to play!"); }
  if (name === "care") { if (!C.started) careStart(); else careResume(); }
  if (name === "feelings") { if (!F.started) feelStartRound(true); else if (!F.busy) speak($("#feelHintText").textContent); }
  if (name === "count") { if (!N.started) countStartRound(true); else if (!N.busy) speak($("#countHintText").textContent); }
}

/* ---------------- top bar + grown-ups (press-and-hold) ---------------- */
$("#homeBtn").addEventListener("click", () => { sfx.pop(); showScreen("home"); });
$("#speakBtn").addEventListener("click", () => {
  sfx.pop();
  narrateText(currentPromptText(state.screen));
});
$$(".station-card").forEach(card => {
  card.addEventListener("click", () => { sfx.pop(); showScreen(card.dataset.goto); });
});
$$(".prompt-bubble").forEach(b => {
  b.addEventListener("click", () => {
    sfx.pop();
    if (b.id === "careHint") wiggle($("#careThought"));
    const t = b.querySelector(".bubble-text");
    narrateText(t ? t.textContent : b.textContent);
  });
});
$("#careThought").addEventListener("click", () => { sfx.pop(); wiggle($("#careThought")); narrateText($("#careHintText").textContent); });

let parentTimer = null, parentLongFired = false;
const parentBtn = $("#parentBtn");
function openParent() { $("#parentPanel").hidden = false; syncParentButtons(); }
function closeParent() { const p = $("#parentPanel"); if (p) p.hidden = true; }
function startParentHold() {
  parentLongFired = false;
  clearTimeout(parentTimer);
  parentTimer = setTimeout(() => { parentLongFired = true; openParent(); tone(660, 990, 0.15, "triangle", 0.2); }, 1100);
}
parentBtn.addEventListener("pointerdown", startParentHold);
parentBtn.addEventListener("touchstart", startParentHold);
["pointerup", "pointerleave", "pointercancel", "touchend", "touchcancel"].forEach(ev => parentBtn.addEventListener(ev, () => clearTimeout(parentTimer)));
parentBtn.addEventListener("contextmenu", e => e.preventDefault());
parentBtn.addEventListener("click", () => {
  if (parentLongFired) { parentLongFired = false; return; }
  wiggle(parentBtn);
  speak("Grown-ups: hold the family button for sound controls.");
});
function syncParentButtons() {
  const soundBtn = $("#soundToggle"), speechBtn = $("#speechToggle");
  soundBtn.setAttribute("aria-pressed", String(!state.muted));
  soundBtn.querySelector(".parent-btn-icon").textContent = state.muted ? "🔇" : "🔊";
  soundBtn.querySelectorAll("span")[1].textContent = state.muted ? "Sound off" : "Sound on";
  speechBtn.setAttribute("aria-pressed", String(state.speechOn));
  speechBtn.querySelectorAll("span")[1].textContent = state.speechOn ? "Talking on" : "Talking off";
}
$("#soundToggle").addEventListener("click", () => {
  state.muted = !state.muted;
  if (state.muted) stopSpeech();
  syncParentButtons();
  if (!state.muted) { initAudio(); sfx.pop(); }
});
$("#speechToggle").addEventListener("click", () => {
  state.speechOn = !state.speechOn;
  if (!state.speechOn) stopSpeech();
  syncParentButtons();
  if (state.speechOn) { initAudio(); sfx.pop(); if (state.lastSpeech) speak(state.lastSpeech); }
});
$("#resetBtn").addEventListener("click", () => {
  state.hearts = 0; state.feelings.done = 0; state.count.done = 0;
  state.care.completed = 0; state.care.queueIdx = 0; state.care.foodTurns = 0;
  state.feelings.roundIdx = 0; state.count.modeIdx = 0;
  saveProgress();
  updateHearts(); updateStars("#feelStars", 0); updateStars("#countStars", 0);
  syncParentButtons(); sfx.pop();
  closeParent();
});
$("#parentClose").addEventListener("click", () => { sfx.pop(); closeParent(); });

function updateHearts() {
  const el = $("#careHearts");
  el.innerHTML = "<span>♥" + (state.hearts > 0 ? " ×" + state.hearts : "") + "</span>";
}
function updateStars(sel, done) {
  const n = ((done % 3) + 3) % 3;
  const shown = (done > 0 && n === 0) ? 3 : n;
  $$(sel + " span").forEach((sp, i) => {
    const on = i < shown;
    sp.textContent = on ? "⭐" : "☆";
    sp.classList.toggle("on", on);
  });
}

/* ================================================================
   STATION 1 — CARE FOR CAT
   Thought bubble shows the need by picture. Tap the matching care
   card. Occasional counted scoops + morning routine rounds.
   ================================================================ */
const NEED_ORDER = ["food", "drink", "play", "groom", "outside", "sleep"];
function nextNeedId() {
  var C = state.care;
  if (!C.needDeck && window.ProcGen && window.ProcGen.makeDeck) {
    C.needDeck = window.ProcGen.makeDeck(NEED_ORDER.slice());
  }
  if (C.needDeck) return C.needDeck.next();
  C.queueIdx++;
  return NEED_ORDER[C.queueIdx % NEED_ORDER.length];
}
const NEEDS = {
  food:    { label: "Food",    pics: "🐟 🍽️", mood: "hungry", cls: "act-eat",     fx: "hearts",   text: "Cat is hungry! Tap the fish food!",     say: "The cat is hungry. Tap the fish food!",     wrongSay: "Look at the thought bubble. The cat wants food!" },
  drink:   { label: "Water",   pics: "💧 🥣", mood: "normal", cls: "act-drink",   fx: "hearts",   text: "Cat is thirsty! Tap the water drops!",  say: "The cat is thirsty. Tap the water drops!", wrongSay: "Look at the thought bubble. The cat wants a drink!" },
  groom:   { label: "Groom",   pics: "✨ 🪥", mood: "happy",  cls: "act-groom",   fx: "sparkles", text: "Cat needs grooming! Tap the brush!",    say: "The cat needs grooming. Tap the brush!",   wrongSay: "Look at the thought bubble. The cat wants brushing!" },
  play:    { label: "Play",    pics: "🧶 ✨", mood: "play",   cls: "act-play",    fx: "hearts",   text: "Cat wants to play! Tap the yarn ball!", say: "The cat wants to play. Tap the yarn ball!", wrongSay: "Look at the thought bubble. The cat wants to play!" },
  sleep:   { label: "Sleep",   pics: "🛏️ 💤", mood: "sleepy", cls: "act-sleep",   fx: "zzz",      text: "Cat is sleepy! Tap the cosy bed!",      say: "The cat is sleepy. Tap the cosy bed!",     wrongSay: "Look at the thought bubble. The cat wants sleep!" },
  outside: { label: "Outside", pics: "🚪 ☀️", mood: "happy",  cls: "act-outside", fx: "hearts",   text: "Cat wants outside! Tap the door!",      say: "The cat wants to go outside. Tap the door!", wrongSay: "Look at the thought bubble. The cat wants outside!" }
};
const CARE_ORANGE = CAT_PALETTES[0];
function careSetCat(mood, cls) {
  const el = $("#careCat");
  el.className = "care-cat" + (cls ? " " + cls : "");
  el.innerHTML = catSVG({ mood: mood || "normal", palette: CARE_ORANGE, accessory: "collar" });
}
function careFx(kind, count) {
  if (prefersReduced) return;
  const fx = $("#careFx");
  const glyph = kind === "zzz" ? "Z" : (kind === "sparkles" ? "✨" : "♥");
  const cls = kind === "zzz" ? "float-z" : (kind === "sparkles" ? "float-sparkle" : "float-heart");
  for (let i = 0; i < (count || 6); i++) {
    const s = document.createElement("span");
    s.className = cls;
    s.textContent = glyph;
    s.style.left = (36 + Math.random() * 30) + "%";
    s.style.bottom = (26 + Math.random() * 18) + "%";
    s.style.animationDelay = (i * 0.16) + "s";
    fx.appendChild(s);
    setTimeout(() => s.remove(), 2600 + i * 160);
  }
}
function renderCareCards() {
  const wrap = $("#careCards");
  wrap.innerHTML = "";
  NEED_ORDER.forEach(id => {
    const n = NEEDS[id];
    const b = document.createElement("button");
    b.type = "button";
    b.className = "care-card";
    b.dataset.need = id;
    b.setAttribute("aria-label", n.label);
    b.innerHTML = "<span class=\"care-icon\" aria-hidden=\"true\">" + careIcon(id) + "</span><span class=\"choice-label\">" + n.label + "</span>";
    b.addEventListener("click", () => careHandleCard(id, b));
    wrap.appendChild(b);
  });
}
function carePresentNeed() {
  const C = state.care;
  const n = NEEDS[C.need];
  $("#careThoughtIcon").innerHTML = careIcon(C.need);
  setHint("careHintPics", "careHintText", n.pics, n.text);
  careSetCat(n.mood, "");
  $("#careCards").hidden = false;
  $("#scoopBar").hidden = true;
  $$(".care-card").forEach(b => pulseHint(b, false));
  pulseHint($("#careThought"), false);
  speak(n.say);
  armIdleHint(() => { const b = $(".care-card[data-need=\"" + C.need + "\"]"); pulseHint(b, true); });
}
function bowlLevel(frac) {
  const f = $("#bowlFood");
  if (f) { f.setAttribute("opacity", String(0.25 + 0.75 * clamp(frac, 0, 1))); f.setAttribute("fill", frac >= 1 ? "#e07a2f" : "#f4a259"); }
}
function careStart() {
  const C = state.care;
  C.started = true;
  renderCareCards();
  careSetCat("normal", "");
  C.need = nextNeedId();
  C.phase = "choose"; C.wrongs = 0;
  internalsCarePresent();
}
function internalsCarePresent() { carePresentNeed(); }
function careResume() {
  const C = state.care;
  if (C.phase === "routine") { carePresentRoutineStep(false); return; }
  if (C.phase === "scoop") { speak($("#careHintText").textContent); pulseHint($("#scoopBtn"), true); return; }
  speak(NEEDS[C.need].say);
  armIdleHint(() => { const b = $(".care-card[data-need=\"" + C.need + "\"]"); pulseHint(b, true); });
}
function careAnimateAction(needId) {
  const n = NEEDS[needId];
  careSetCat(n.mood === "normal" ? "happy" : n.mood, n.cls);
  if (needId === "food") sfx.munch();
  else if (needId === "drink") sfx.lap();
  else if (needId === "groom") sfx.purr();
  else if (needId === "play") sfx.playWhoosh();
  else if (needId === "sleep") sfx.snore();
  else if (needId === "outside") sfx.chirp();
  careFx(n.fx, needId === "sleep" ? 4 : 7);
  return wait(prefersReduced ? 160 : 1700).then(() => {
    careSetCat("happy", "");
    careFx("hearts", 4);
  });
}
function careCompleteNeed(needId) {
  const C = state.care;
  C.busy = true;
  clearPulses($("#screen-care"));
  return careAnimateAction(needId).then(() => {
    state.hearts++; C.completed++;
    updateHearts(); saveProgress();
    sfx.correct();
    const praise = (window.ProcGen && window.ProcGen.carePraise)
      ? window.ProcGen.carePraise(needId)
      : ({ food: "Yum yum! Full tummy!", drink: "Glug glug! Nice drink!",
           groom: "Purr! So soft and shiny!", play: "Whee! Great playing!",
           sleep: "Cosy nap time. Shh.", outside: "Stretch! Fresh air!" }[needId] || "Lovely!");
    speak(praise + " Look what the cat wants next!");
    return wait(prefersReduced ? 60 : 700);
  }).then(() => {
    C.busy = false;
    careNextRound();
  });
}
function careNextRound() {
  const C = state.care;
  if (C.completed > 0 && C.completed % 4 === 0 && C.phase !== "routine") { careStartRoutine(); return; }
  C.queueIdx++;
  C.need = nextNeedId();
  C.phase = "choose"; C.wrongs = 0;
  bowlLevel(C.need === "food" ? 0 : bowlLevelKeep());
  carePresentNeed();
}
function bowlLevelKeep() { const f = $("#bowlFood"); return f ? (Number(f.getAttribute("opacity")) - 0.25) / 0.75 : 0; }
function careHandleCard(needId, btn) {
  const C = state.care;
  if (C.busy || C.phase !== "choose") return;
  clearIdleHint();
  if (needId !== C.need) {
    C.wrongs++;
    sfx.gentle();
    wiggle(btn);
    wiggle($("#careThought"));
    speak(NEEDS[C.need].wrongSay);
    const good = $(".care-card[data-need=\"" + C.need + "\"]");
    if (C.wrongs >= 1) pulseHint(good, true);
    armIdleHint(() => pulseHint(good, true));
    return;
  }
  clearPulses($("#screen-care"));
  /* feeding rounds on later turns include counted scoops */
  if (needId === "food") {
    C.foodTurns++;
    if (C.foodTurns >= 2) {
      C.scoopsNeeded = C.foodTurns % 2 === 0 ? 2 : 3;
      C.scoopsDone = 0;
      C.phase = "scoop";
      $("#careCards").hidden = true;
      $("#scoopBar").hidden = false;
      $("#scoopBtn .scoop-icon").innerHTML = careIcon("scoop");
      renderScoopDots();
      careSetCat("hungry", "");
      setHint("careHintPics", "careHintText", "🐟 🥄", "Give the cat " + C.scoopsNeeded + " scoops! Tap the scoop!");
      speak("Give the cat " + NUMWORDS[C.scoopsNeeded] + " scoops! Tap the scoop!");
      pulseHint($("#scoopBtn"), true);
      bowlLevel(0);
      return;
    }
  }
  careCompleteNeed(needId);
}
function renderScoopDots() {
  const C = state.care;
  [$("#scoopDots"), $("#scoopDots2")].forEach(el => {
    el.innerHTML = "";
    for (let i = 0; i < C.scoopsNeeded; i++) {
      const d = document.createElement("span");
      d.className = "scoop-dot" + (i < C.scoopsDone ? " on" : "");
      el.appendChild(d);
    }
  });
}
$("#scoopBtn").addEventListener("click", () => {
  const C = state.care;
  if (C.busy || C.phase !== "scoop") return;
  C.busy = true;
  clearIdleHint();
  C.scoopsDone++;
  sfx.scoop();
  countTone(C.scoopsDone);
  renderScoopDots();
  bowlLevel(C.scoopsDone / C.scoopsNeeded);
  speak(NUMWORDS[C.scoopsDone] + "!");
  wiggle($("#scoopBtn"));
  wait(prefersReduced ? 60 : 450).then(() => {
    C.busy = false;
    if (C.scoopsDone >= C.scoopsNeeded) {
      pulseHint($("#scoopBtn"), false);
      $("#scoopBar").hidden = true;
      C.phase = "choose";
      speak("Full bowl! Here you go!");
      careCompleteNeed("food");
    } else {
      pulseHint($("#scoopBtn"), true);
      armIdleHint(() => pulseHint($("#scoopBtn"), true));
    }
  });
});

/* morning routine: wake -> breakfast -> play -> nap, tapped in order */
const ROUTINE = [
  { id: "wake",      icon: "sun",     pics: "☀️ 🌅",   mood: "sleepy", cls: "",           fx: "sparkles", text: "Good morning! Tap the sun!",       say: "Good morning! Tap the sun to wake up!",       doneSay: "Good morning, cat!",    act: null },
  { id: "breakfast", icon: "food",    pics: "🐟 🍽️", mood: "hungry", cls: "act-eat",    fx: "hearts",   text: "Time for breakfast! Tap the food!", say: "Time for breakfast! Tap the fish food!",      doneSay: "Yum! Breakfast done!",  act: "food" },
  { id: "play",      icon: "play",    pics: "🧶 ✨",  mood: "play",   cls: "act-play",   fx: "hearts",   text: "Time to play! Tap the yarn!",     say: "Time to play! Tap the yarn ball!",            doneSay: "Whee! Playtime!",      act: "play" },
  { id: "nap",       icon: "sleep",   pics: "🛏️ 💤", mood: "sleepy", cls: "act-sleep",  fx: "zzz",      text: "Time for a nap! Tap the bed!",    say: "Time for a nap. Tap the cosy bed!",           doneSay: "Cosy nap. Shh.",     act: "sleep" }
];
function renderRoutineCards() {
  const wrap = $("#careCards");
  wrap.innerHTML = "";
  shuffle(ROUTINE.slice()).forEach(step => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "care-card";
    b.dataset.step = step.id;
    b.setAttribute("aria-label", step.text);
    b.innerHTML = "<span class=\"care-icon\" aria-hidden=\"true\">" + careIcon(step.icon) + "</span><span class=\"choice-label\">Tap!</span>";
    b.addEventListener("click", () => careHandleRoutine(step.id, b));
    wrap.appendChild(b);
  });
  wrap.hidden = false;
}
function careStartRoutine() {
  const C = state.care;
  C.phase = "routine";
  C.routineStep = 0;
  C.wrongs = 0;
  $("#scoopBar").hidden = true;
  renderRoutineCards();
  carePresentRoutineStep(true);
}
function carePresentRoutineStep(announce) {
  const C = state.care;
  const step = ROUTINE[clamp(C.routineStep, 0, ROUTINE.length - 1)];
  $("#careThoughtIcon").innerHTML = careIcon(step.icon);
  const strip = ROUTINE.map(s => s.pics.split(" ")[0]).join(" ");
  setHint("careHintPics", "careHintText", strip, step.text);
  careSetCat(step.mood, "");
  $$(".care-card").forEach(b => pulseHint(b, false));
  if (announce) speak("Morning routine! " + step.say);
  else speak(step.say);
  armIdleHint(() => { const b = $(".care-card[data-step=\"" + step.id + "\"]"); pulseHint(b, true); });
}
function careHandleRoutine(stepId, btn) {
  const C = state.care;
  if (C.busy || C.phase !== "routine") return;
  const step = ROUTINE[C.routineStep];
  if (stepId !== step.id) {
    C.wrongs++;
    sfx.gentle();
    wiggle(btn);
    wiggle($("#careThought"));
    speak("First comes: " + step.say);
    if (C.wrongs >= 1) pulseHint($(".care-card[data-step=\"" + step.id + "\"]"), true);
    armIdleHint(() => pulseHint($(".care-card[data-step=\"" + step.id + "\"]"), true));
    return;
  }
  clearIdleHint();
  clearPulses($("#screen-care"));
  C.busy = true;
  sfx.correct();
  let actDone;
  if (step.act) {
    const n = NEEDS[step.act];
    careSetCat(step.mood, step.cls);
    if (step.act === "food") sfx.munch();
    else if (step.act === "play") sfx.playWhoosh();
    else if (step.act === "sleep") sfx.snore();
    careFx(step.fx, 5);
    actDone = wait(prefersReduced ? 120 : 1100);
  } else {
    careSetCat("happy", "");
    careFx("sparkles", 5);
    sfx.chirp();
    actDone = wait(prefersReduced ? 80 : 700);
  }
  return actDone.then(() => {
    speak(step.doneSay);
    state.hearts++;
    updateHearts(); saveProgress();
    C.routineStep++;
    return wait(prefersReduced ? 40 : 450);
  }).then(() => {
    if (C.routineStep >= ROUTINE.length) {
      C.completed++;
      C.routineStep = -1;
      C.phase = "choose";
      C.queueIdx++;
      C.need = nextNeedId();
      renderCareCards();
      speak("Morning all done! Look what the cat wants next!");
      return wait(prefersReduced ? 60 : 600).then(() => {
        C.busy = false;
        carePresentNeed();
      });
    }
    C.busy = false;
    carePresentRoutineStep(true);
  });
}

/* ================================================================
   STATION 2 — CAT FEELINGS
   (a) "Which cat feels sleepy?" tap the matching cat picture.
   (b) A cat in a state: tap the kind response picture.
   ================================================================ */
const FEELS = [
  { id: "happy",   mood: "happy",   words: "happy and purring",   pics: "😻 ♥", prompt: "Which cat feels happy and purring?",  hint: "Happy cats hold their tail up high and close their eyes.", praise: "Yes! This cat feels happy and purring!" },
  { id: "sleepy",  mood: "sleepy",  words: "sleepy and cosy",     pics: "💤 🌙", prompt: "Which cat feels sleepy and cosy?",    hint: "Sleepy cats have droopy eyes and want a rest.", praise: "Yes! This cat feels sleepy. Time for a cosy nap!" },
  { id: "hungry",  mood: "hungry",  words: "hungry",              pics: "🐟 👀", prompt: "Which cat feels hungry?",             hint: "Hungry cats look at the bowl and meow.", praise: "Yes! This cat feels hungry. Meow!" },
  { id: "play",    mood: "play",    words: "excited to play",     pics: "🧶 ✨", prompt: "Which cat feels excited to play?",    hint: "Playful cats crouch down and wiggle their tail.", praise: "Yes! This cat feels excited to play!" },
  { id: "worried", mood: "worried", words: "worried and scared",  pics: "😿 💦", prompt: "Which cat feels worried and scared?", hint: "Scared cats flatten their ears and puff up their tail.", praise: "Yes. Scared cats need space and quiet." }
];
const SCENARIOS = [
  { mood: "worried", pics: "😿 💦", text: "This cat feels scared. What is kind?", say: "This cat feels scared. What is kind to do?", catSay: "This cat feels scared. Its ears are flat and its tail is puffed up.",
    responses: [{ id: "space", label: "Sit quietly", correct: true }, { id: "grab", label: "Pick up tight", correct: false }, { id: "run", label: "Chase it", correct: false }],
    praise: "Yes! Give scared cats space. Sit quietly nearby.", hintSay: "Scared cats need space. Sit quietly nearby." },
  { mood: "hungry", pics: "🐟 👀", text: "This cat feels hungry. What is kind?", say: "This cat feels hungry. What is kind to do?", catSay: "This cat feels hungry. It is looking at the bowl.",
    responses: [{ id: "food", label: "Fetch food", correct: true }, { id: "splash", label: "Splash water", correct: false }, { id: "tailpull", label: "Pull its tail", correct: false }],
    praise: "Yes! Fetch some food for the hungry cat.", hintSay: "Hungry cats need food. Fetch the fish food!" },
  { mood: "sleepy", pics: "💤 🌙", text: "This cat feels sleepy. What is kind?", say: "This cat feels sleepy. What is kind to do?", catSay: "This cat feels sleepy. Its eyes are droopy.",
    responses: [{ id: "tiptoe", label: "Tiptoe away", correct: true }, { id: "loud", label: "Shout hello", correct: false }, { id: "shake", label: "Shake the bed", correct: false }],
    praise: "Yes! Tiptoe away and let the cat sleep.", hintSay: "Sleepy cats need quiet. Tiptoe away!" },
  { mood: "happy", pics: "😻 ♥", text: "This cat feels happy. What is kind?", say: "This cat feels happy. What is kind to do?", catSay: "This cat feels happy and purring.",
    responses: [{ id: "stroke", label: "Gentle stroke", correct: true }, { id: "tailpull", label: "Pull its tail", correct: false }, { id: "loud", label: "Shout loudly", correct: false }],
    praise: "Yes! A gentle stroke makes happy cats purr.", hintSay: "Happy cats love a gentle stroke." },
  { mood: "play", pics: "🧶 ✨", text: "This cat wants to play. What is kind?", say: "This cat wants to play. What is kind to do?", catSay: "This cat feels excited to play.",
    responses: [{ id: "yarn", label: "Play with yarn", correct: true }, { id: "snatch", label: "Snatch the yarn", correct: false }, { id: "grab", label: "Grab the cat", correct: false }],
    praise: "Yes! Play gently with the yarn.", hintSay: "Playful cats love gentle yarn games." }
];
const FEEL_ACCESSORIES = [null, "bow", "star", "collar", null];
function feelStartRound(announce) {
  const F = state.feelings;
  F.started = true;
  F.busy = false;
  F.wrongs = 0;
  clearPulses($("#screen-feelings"));
  const roundNum = F.roundIdx;
  F.mode = (roundNum % 2 === 1) ? "kind" : "pick";
  $("#feelChoices").style.display = "";
  $("#feelKind").hidden = F.mode !== "kind";
  $("#feelChoices").hidden = F.mode === "kind";
  if (F.mode === "pick") {
    if (!F.pickDeck && window.ProcGen && window.ProcGen.makeDeck) {
      F.pickDeck = window.ProcGen.makeDeck(FEELS.map(function (f) { return f.id; }));
    }
    const pickId = F.pickDeck ? F.pickDeck.next() : null;
    const target = F.pickDeck
      ? (FEELS.filter(function (f) { return f.id === pickId; })[0] || FEELS[0])
      : FEELS[roundNum % FEELS.length];
    F.mood = target.id;
    const others = shuffle(FEELS.filter(f => f.id !== target.id)).slice(0, 2);
    const choices = shuffle([target].concat(others));
    const pals = shuffle(CAT_PALETTES);
    const wrap = $("#feelChoices");
    wrap.innerHTML = "";
    choices.forEach((f, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "feel-card";
      b.dataset.mood = f.id;
      b.setAttribute("aria-label", "Cat feeling " + f.words);
      b.innerHTML = "<span class=\"feel-cat\" aria-hidden=\"true\">" + catSVG({ mood: f.mood, palette: pals[i % pals.length], accessory: FEEL_ACCESSORIES[(roundNum + i) % FEEL_ACCESSORIES.length] }) + "</span><span class=\"card-word\">" + f.words.split(" and ")[0] + "</span>";
      b.addEventListener("click", () => feelHandlePick(f, b));
      wrap.appendChild(b);
    });
    setHint("feelHintPics", "feelHintText", target.pics, target.prompt);
    if (announce) speak(target.prompt);
    armIdleHint(() => { const b = $(".feel-card[data-mood=\"" + target.id + "\"]"); pulseHint(b, true); });
  } else {
    if (!F.scenDeck && window.ProcGen && window.ProcGen.makeDeck) {
      F.scenDeck = window.ProcGen.makeDeck(SCENARIOS.map(function (s, i) { return i; }));
    }
    const scenIdx = F.scenDeck ? F.scenDeck.next() : Math.floor(roundNum / 2) % SCENARIOS.length;
    const scen = SCENARIOS[scenIdx];
    F.mood = scen.mood;
    F.scenIndex = scenIdx;
    $("#feelBigCat").innerHTML = catSVG({ mood: scen.mood, palette: CAT_PALETTES[(roundNum + 1) % CAT_PALETTES.length], accessory: "collar" });
    const wrap = $("#feelResponses");
    wrap.innerHTML = "";
    shuffle(scen.responses.slice()).forEach(r => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "resp-card";
      b.dataset.resp = r.id;
      b.dataset.correct = r.correct ? "1" : "";
      b.setAttribute("aria-label", r.label);
      b.innerHTML = "<span class=\"resp-icon\" aria-hidden=\"true\">" + respIcon(r.id) + "</span><span class=\"resp-label\">" + r.label + "</span>";
      b.addEventListener("click", () => feelHandleKind(scen, r, b));
      wrap.appendChild(b);
    });
    setHint("feelHintPics", "feelHintText", scen.pics, scen.text);
    if (announce) speak(scen.say);
    armIdleHint(() => { const b = $(".resp-card[data-correct=\"1\"]"); pulseHint(b, true); });
  }
}
function feelFinishRound(praiseSay) {
  const F = state.feelings;
  F.busy = true;
  clearPulses($("#screen-feelings"));
  F.done++;
  updateStars("#feelStars", F.done);
  saveProgress();
  sfx.correct();
  setTimeout(() => sfx.celebrate(), 200);
  burstStars($("#feelStage"), 18);
  speak(praiseSay + " Tap the arrow to play again soon!");
  return wait(prefersReduced ? 80 : 1500).then(() => {
    F.roundIdx++;
    F.busy = false;
    feelStartRound(true);
  });
}
function feelHandlePick(f, btn) {
  const F = state.feelings;
  if (F.busy || F.mode !== "pick") return;
  clearIdleHint();
  const target = FEELS.find(x => x.id === F.mood);
  if (f.id !== F.mood) {
    F.wrongs++;
    sfx.gentle();
    wiggle(btn);
    speak("Look again. " + target.hint);
    setHint("feelHintPics", "feelHintText", target.pics, target.prompt);
    const good = $(".feel-card[data-mood=\"" + F.mood + "\"]");
    if (F.wrongs >= 1) pulseHint(good, true);
    armIdleHint(() => pulseHint(good, true));
    return;
  }
  btn.classList.add("pop-in");
  feelFinishRound(target.praise);
}
function feelHandleKind(scen, r, btn) {
  const F = state.feelings;
  if (F.busy || F.mode !== "kind") return;
  clearIdleHint();
  if (!r.correct) {
    F.wrongs++;
    sfx.gentle();
    wiggle(btn);
    speak(scen.hintSay);
    const good = $(".resp-card[data-correct=\"1\"]");
    if (F.wrongs >= 1) pulseHint(good, true);
    armIdleHint(() => pulseHint(good, true));
    return;
  }
  btn.classList.add("pop-in");
  $("#feelBigCat").innerHTML = catSVG({ mood: "happy", palette: CAT_PALETTES[(F.roundIdx + 1) % CAT_PALETTES.length], accessory: "collar" });
  burstStars($("#feelBigCat"), 14);
  feelFinishRound(scen.praise);
}
/* #feelBigCat narration: delegated [data-narrate="feel"] handler above speaks the current question. */

/* ================================================================
   STATION 3 — COUNT WITH CATS
   Tap-to-count, numeral matching (incl. teens), picture addition,
   and paw pattern completion. Rising tones + filling dots.
   ================================================================ */
const COUNT_MODES = ["tap", "numeral", "add", "pattern"];
const PAW_PAIRS = [
  ["#ef476f", "#118ab2"], ["#f4a259", "#4361ee"], ["#06d6a0", "#ef476f"], ["#ffb703", "#4361ee"], ["#8e6cc8", "#06d6a0"]
];
function countKindItemHTML(kind, i) {
  if (kind === "paw") return "<span class=\"count-paw\" aria-hidden=\"true\">" + pawSVG(PAW_PAIRS[i % PAW_PAIRS.length][0]) + "</span>";
  const pal = CAT_PALETTES[(i + state.count.done) % CAT_PALETTES.length];
  return catSVG({ mood: "normal", palette: pal, baby: kind === "kitten" });
}
function renderCountDots(total, filled) {
  const el = $("#countDots");
  el.innerHTML = "";
  for (let i = 0; i < total; i++) {
    const d = document.createElement("span");
    d.className = "count-dot" + (i < filled ? " on" : "");
    el.appendChild(d);
  }
}
function showCountStage(which) {
  $("#countGrid").hidden = which !== "grid";
  $("#countScene").hidden = which !== "scene";
  $("#patternRow").hidden = which !== "pattern";
  $("#countChoices").hidden = which === "grid" || which === "pattern-none";
  if (which === "grid") $("#countChoices").hidden = true;
  if (which === "scene") $("#countChoices").hidden = false;
  if (which === "pattern") $("#countChoices").hidden = false;
}
function countStartRound(announce) {
  const N = state.count;
  N.started = true;
  N.busy = false;
  N.wrongs = 0;
  N.tapped = {};
  clearPulses($("#screen-count"));
  $("#countChoices").innerHTML = "";
  if (!N.modeDeck && window.ProcGen && window.ProcGen.makeDeck) {
    N.modeDeck = window.ProcGen.makeDeck(COUNT_MODES.slice());
  }
  const mode = N.modeDeck ? N.modeDeck.next() : COUNT_MODES[N.modeIdx % COUNT_MODES.length];
  N.mode = mode;
  const done = N.done;

  if (mode === "tap") {
    let max = 3, min = 1;
    if (done >= 12) { min = 8; max = 13; }
    else if (done >= 8) { min = 5; max = 10; }
    else if (done >= 4) { min = 3; max = 8; }
    else if (done >= 2) { min = 2; max = 5; }
    let target = min + Math.floor(Math.random() * (max - min + 1));
    if (target === N.target) target = clamp(target + 1, min, max);
    N.target = target;
    N.kind = pick(["cat", "cat", "kitten", "paw"]);
    showCountStage("grid");
    const grid = $("#countGrid");
    grid.innerHTML = "";
    for (let i = 0; i < target; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "count-item";
      b.dataset.idx = String(i);
      b.setAttribute("aria-label", (N.kind === "paw" ? "Paw print" : (N.kind === "kitten" ? "Kitten" : "Cat")) + " to count");
      b.innerHTML = countKindItemHTML(N.kind, i) + "<span class=\"count-num\" aria-hidden=\"true\"></span>";
      b.addEventListener("click", () => countHandleTap(i, b));
      grid.appendChild(b);
    }
    renderCountDots(target, 0);
    const noun = N.kind === "paw" ? "paw prints" : (N.kind === "kitten" ? "kittens" : "cats");
    setHint("countHintPics", "countHintText", N.kind === "paw" ? "🐾 👆" : "🐱 👆", "Tap each one and count the " + noun + "!");
    if (announce) speak("Tap each one and count! One by one!");
  } else if (mode === "numeral") {
    N.numeralRounds++;
    const teen = done >= 4 && (N.numeralRounds % 2 === 0 || Math.random() < 0.35);
    N.target = teen ? 11 + Math.floor(Math.random() * 6) : 4 + Math.floor(Math.random() * 7);
    N.kind = pick(["cat", "kitten", "paw"]);
    showCountStage("scene");
    $("#countDots").innerHTML = "";
    const scene = $("#countScene");
    scene.innerHTML = "";
    const grid = document.createElement("div");
    grid.className = "count-grid";
    for (let i = 0; i < N.target; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "count-item mini-cat-btn";
      b.dataset.idx = String(i);
      b.setAttribute("aria-label", "Count this one");
      b.innerHTML = countKindItemHTML(N.kind, i);
      b.style.width = "clamp(72px, 13vmin, 92px)";
      b.style.height = "clamp(72px, 13vmin, 92px)";
      b.addEventListener("click", () => {
        sfx.pop();
        countTone(i + 1);
        speak(NUMWORDS[i + 1] + "!");
        b.classList.remove("pop-in"); void b.offsetWidth; b.classList.add("pop-in");
      });
      grid.appendChild(b);
    }
    scene.appendChild(grid);
    renderNumeralChoices(N.target);
    const noun = N.kind === "paw" ? "paw prints" : (N.kind === "kitten" ? "kittens" : "cats");
    setHint("countHintPics", "countHintText", "🔢 ❓", "How many " + noun + "? Tap the number!");
    if (announce) speak("How many " + noun + "? Tap the number!");
    armIdleHint(() => { const b = $(".num-card[data-value=\"" + N.target + "\"]"); pulseHint(b, true); });
  } else if (mode === "add") {
    let a = 1 + Math.floor(Math.random() * 5);
    let b = 1 + Math.floor(Math.random() * 5);
    if (done >= 8) { a = 2 + Math.floor(Math.random() * 6); b = 2 + Math.floor(Math.random() * 6); }
    N.addA = a; N.addB = b; N.target = a + b;
    showCountStage("scene");
    $("#countDots").innerHTML = "";
    const scene = $("#countScene");
    scene.innerHTML = "";
    const groups = document.createElement("div");
    groups.className = "add-groups";
    const mkGroup = (count, where, footer, below) => {
      const g = document.createElement("div");
      g.className = "add-group";
      g.setAttribute("data-narrate", "count");
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", "Hear the question");
      let items = "";
      for (let i = 0; i < count; i++) items += "<span class=\"mini-cat\">" + catSVG({ mood: "normal", palette: CAT_PALETTES[i % CAT_PALETTES.length] }) + "</span>";
      const itemsHtml = "<span class=\"add-items\">" + items + "</span>";
      g.innerHTML = (below ? footer + itemsHtml : itemsHtml + footer) + "<span class=\"add-where\">" + where + "</span>";
      return g;
    };
    const sofaFooter = "<svg viewBox=\"0 0 200 44\" focusable=\"false\" aria-hidden=\"true\"><rect x=\"10\" y=\"14\" width=\"180\" height=\"22\" rx=\"8\" fill=\"#4361ee\"/><rect x=\"2\" y=\"6\" width=\"24\" height=\"34\" rx=\"8\" fill=\"#4361ee\"/><rect x=\"174\" y=\"6\" width=\"24\" height=\"34\" rx=\"8\" fill=\"#4361ee\"/><path d=\"M20 40 v4 M180 40 v4\" stroke=\"#22304a\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>";
    const tableFooter = "<svg viewBox=\"0 0 200 44\" focusable=\"false\" aria-hidden=\"true\"><rect x=\"20\" y=\"8\" width=\"160\" height=\"12\" rx=\"5\" fill=\"#8a5a33\"/><path d=\"M36 20 v22 M164 20 v22\" stroke=\"#8a5a33\" stroke-width=\"8\" stroke-linecap=\"round\"/></svg>";
    groups.appendChild(mkGroup(a, "sofa", sofaFooter));
    const plus = document.createElement("span");
    plus.className = "add-plus"; plus.textContent = "+"; plus.setAttribute("aria-hidden", "true");
    groups.appendChild(plus);
    groups.appendChild(mkGroup(b, "under the table", tableFooter, true));
    scene.appendChild(groups);
    const caption = document.createElement("div");
    caption.className = "add-caption";
    caption.setAttribute("data-narrate", "self");
    caption.setAttribute("tabindex", "0");
    caption.setAttribute("role", "button");
    caption.setAttribute("aria-label", "Hear this");
    caption.textContent = a + " + " + b + " = ?";
    scene.appendChild(caption);
    renderNumeralChoices(N.target);
    setHint("countHintPics", "countHintText", "🐱 ➕ 🐱", a + " cats on the sofa and " + b + " under the table. How many altogether?");
    if (announce) speak(a + " cats on the sofa, and " + b + " cats under the table. How many cats altogether? Tap the number!");
    armIdleHint(() => { const bEl = $(".num-card[data-value=\"" + N.target + "\"]"); pulseHint(bEl, true); });
  } else { /* pattern */
    const pair = PAW_PAIRS[Math.floor(Math.random() * PAW_PAIRS.length)];
    const aab = done >= 6 && Math.random() < 0.4;
    N.patternPair = pair;
    N.patternAAB = aab;
    const seq = aab ? [0, 0, 1, 0, 0] : [0, 1, 0, 1];
    N.patternAnswer = aab ? 1 : 0;
    showCountStage("pattern");
    $("#countDots").innerHTML = "";
    const row = $("#patternRow");
    row.innerHTML = "";
    seq.forEach(idx => {
      const d = document.createElement("div");
      d.className = "pattern-slot filled";
      d.innerHTML = pawSVG(pair[idx]);
      row.appendChild(d);
    });
    const gap = document.createElement("div");
    gap.className = "pattern-slot gap";
    gap.id = "patternGap";
    gap.textContent = "❓";
    row.appendChild(gap);
    const wrap = $("#countChoices");
    wrap.innerHTML = "";
    shuffle([0, 1]).forEach(idx => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "num-card paw-choice";
      b.dataset.value = String(idx);
      b.setAttribute("aria-label", "Next paw");
      b.innerHTML = "<span class=\"paw-icon\" aria-hidden=\"true\">" + pawSVG(pair[idx]) + "</span><span class=\"choice-label\">Tap!</span>";
      b.addEventListener("click", () => countHandlePattern(idx, b));
      wrap.appendChild(b);
    });
    setHint("countHintPics", "countHintText", "🐾 ❓", "What paw comes next in the pattern?");
    if (announce) speak("Look at the paw pattern! What comes next?");
    armIdleHint(() => { const b = $(".paw-choice[data-value=\"" + N.patternAnswer + "\"]"); pulseHint(b, true); });
  }
}
function renderNumeralChoices(target) {
  const wrap = $("#countChoices");
  wrap.innerHTML = "";
  const opts = new Set([target]);
  const deltas = shuffle([1, -1, 2, -2, 3]);
  for (let i = 0; i < deltas.length && opts.size < 3; i++) {
    const v = target + deltas[i];
    if (v >= 1 && v <= 20) opts.add(v);
  }
  let guard = 0;
  while (opts.size < 3 && guard++ < 20) opts.add(clamp(target + 1 + Math.floor(Math.random() * 4), 1, 20));
  shuffle(Array.from(opts)).forEach(v => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "num-card";
    b.dataset.value = String(v);
    b.setAttribute("aria-label", "Number " + v);
    b.innerHTML = "<span class=\"num\">" + v + "</span><span class=\"num-paws\" aria-hidden=\"true\">🐾</span>";
    b.addEventListener("click", () => countHandleNumeral(v, b));
    wrap.appendChild(b);
  });
}
function countFinishRound(praiseSay) {
  const N = state.count;
  N.busy = true;
  clearPulses($("#screen-count"));
  N.done++;
  N.modeIdx++;
  updateStars("#countStars", N.done);
  saveProgress();
  sfx.correct();
  setTimeout(() => sfx.celebrate(), 200);
  burstStars($("#countStage"), 18);
  speak(praiseSay);
  return wait(prefersReduced ? 80 : 1600).then(() => {
    N.busy = false;
    countStartRound(true);
  });
}
function countHandleTap(i, btn) {
  const N = state.count;
  if (N.busy || N.mode !== "tap" || N.tapped[i]) return;
  clearIdleHint();
  N.tapped[i] = true;
  const countSoFar = Object.keys(N.tapped).length;
  btn.classList.add("counted");
  btn.classList.add("pop-in");
  const numEl = btn.querySelector(".count-num");
  if (numEl) numEl.textContent = String(countSoFar);
  countTone(countSoFar);
  renderCountDots(N.target, countSoFar);
  speak(NUMWORDS[countSoFar] + "!");
  if (countSoFar >= N.target) {
    countFinishRound("You counted " + NUMWORDS[N.target] + " " + (N.kind === "paw" ? "paw prints" : (N.kind === "kitten" ? "kittens" : "cats")) + "! Well done!");
  }
}
function countHandleNumeral(v, btn) {
  const N = state.count;
  if (N.busy || (N.mode !== "numeral" && N.mode !== "add")) return;
  clearIdleHint();
  if (v !== N.target) {
    N.wrongs++;
    sfx.gentle();
    wiggle(btn);
    if (N.mode === "add") speak("Count again slowly. " + N.addA + " and " + N.addB + " more. Tap the total!");
    else speak("Count again slowly, one by one. Then tap the number!");
    const good = $(".num-card[data-value=\"" + N.target + "\"]");
    if (N.wrongs >= 1) pulseHint(good, true);
    armIdleHint(() => pulseHint(good, true));
    return;
  }
  btn.classList.add("pop-in");
  const noun = N.mode === "add" ? "cats altogether" : (N.kind === "paw" ? "paw prints" : (N.kind === "kitten" ? "kittens" : "cats"));
  countFinishRound("Yes! There are " + NUMWORDS[N.target] + " " + noun + "!");
}
function countHandlePattern(idx, btn) {
  const N = state.count;
  if (N.busy || N.mode !== "pattern") return;
  clearIdleHint();
  if (idx !== N.patternAnswer) {
    N.wrongs++;
    sfx.gentle();
    wiggle(btn);
    speak(N.patternAAB ? "Look! Two orange, one blue, two orange... next is blue!" : "Look at the colours going back and forth. What comes next?");
    const good = $(".paw-choice[data-value=\"" + N.patternAnswer + "\"]");
    if (N.wrongs >= 1) pulseHint(good, true);
    armIdleHint(() => pulseHint(good, true));
    return;
  }
  btn.classList.add("pop-in");
  const gap = $("#patternGap");
  if (gap) {
    gap.innerHTML = pawSVG(N.patternPair[idx]);
    gap.classList.remove("gap");
    gap.classList.add("filled", "pop-in");
  }
  countFinishRound("Yes! That paw comes next!");
}

/* ---------------- home artwork ---------------- */
function renderHomeArt() {
  $("#homeMascot").innerHTML = catSVG({ mood: "happy", palette: CAT_PALETTES[0], accessory: "collar" });
  $("#homeCardCare").innerHTML = "<span class=\"home-art-row\">" + catSVG({ mood: "play", palette: CAT_PALETTES[0] }) + "<span class=\"home-art-paws\">" + pawSVG("#ef476f") + "</span></span>";
  $("#homeCardFeel").innerHTML = "<span class=\"home-art-row\">" +
    catSVG({ mood: "happy", palette: CAT_PALETTES[1] }) +
    catSVG({ mood: "sleepy", palette: CAT_PALETTES[2] }) +
    catSVG({ mood: "worried", palette: CAT_PALETTES[3] }) + "</span>";
  $("#homeCardCount").innerHTML = "<span class=\"home-art-row home-art-count\">" + pawSVG("#4361ee") + "<span class=\"home-art-nums\">1 2 3</span>" + pawSVG("#ef476f") + "</span>";
}

/* ---------------- init ---------------- */
renderHomeArt();
renderCareCards();
careSetCat("normal", "");
updateHearts();
updateStars("#feelStars", state.feelings.done);
updateStars("#countStars", state.count.done);
syncParentButtons();
setHint($("#homeBubble .bubble-pics"), $("#homeBubble .bubble-text"), "👆 🐱 🔢", "Tap a picture to play!");
if ("speechSynthesis" in window) { try { window.speechSynthesis.getVoices(); } catch (e) {} }

/* iOS 10 / Safari 10.1 touch + visible-height rules (ES5).
   Real-hardware failures this fixes (see HANDOVER notes in git history):
   1) Tap bridge: old Safari may not synthesise a click for a tap that
      lands on an inline-SVG child of a button, on a div-based
      narratable, or after any touchmove. A genuine tap sequence
      (touchstart -> touchend, little movement, same target) therefore
      fires the control's click directly; preventDefault on touchend
      stops the native synthetic click, and a capture-phase guard
      swallows any late native click so handlers run exactly once.
      Press-and-hold "Grown-ups" buttons are excluded (their native
      click carries the hold/keyboard semantics). The parent walks
      never throw on SVG targets (Safari 10 matches() gaps), and CSS
      pointer-events:none on button/[data-narrate] descendants makes
      the HTML control itself the hit target for native synthesis.
   2) Targeted touchmove prevention: play-surface drags must not scroll
      or bounce the kiosk page, but taps starting on buttons, canvases
      (tracing) and inside grown-ups panels / internal scrollers are
      left alone so taps are never suppressed.
   3) Visible-height sizing: 100vh is taller than the visible area when
      iPad Safari's toolbars overlay the bottom of the screen, which
      pushed bottom-row controls under the toolbar. The app shell is
      sized from window.innerHeight via --app-height (and a direct
      style), minus the 96px iPad-Safari bar zone on classic iPad
      Safari, refreshed on resize/orientationchange. */
(function () {
    function manualMatch(el, sel) {
        /* Fallback for Safari 10 SVG elements whose matches() is missing
           or throws: tag / #id / .class / [attr] checks by hand. */
        try {
            if (!sel) return false;
            var c = sel.charAt(0);
            if (c === "#") return el.id === sel.slice(1);
            if (c === ".") {
                if (el.classList && el.classList.contains) return el.classList.contains(sel.slice(1));
                var cls = (el.className && el.className.baseVal !== undefined) ? el.className.baseVal : (el.className || "");
                return (" " + String(cls) + " ").indexOf(" " + sel.slice(1) + " ") >= 0;
            }
            if (c === "[") {
                var attr = sel.slice(1, sel.length - 1).split("=")[0];
                return !!(el.hasAttribute && el.hasAttribute(attr));
            }
            return ((el.tagName || el.localName || "") + "").toLowerCase() === sel.toLowerCase();
        } catch (err) { return false; }
    }
    function elMatches(el, sel) {
        if (!el || el.nodeType !== 1) return false;
        var m = null;
        try { m = el.matches || el.webkitMatchesSelector; } catch (err) { m = null; }
        if (m) {
            try { return !!m.call(el, sel); } catch (err) { return manualMatch(el, sel); }
        }
        return manualMatch(el, sel);
    }
    function touchClosest(el, sel) {
        while (el && el.nodeType === 1) {
            if (elMatches(el, sel)) return el;
            el = el.parentNode;
        }
        return null;
    }
    function nearestInteractive(el) {
        var narratable = null;
        while (el && el.nodeType === 1) {
            if (elMatches(el, '[data-hour-hit]')) return el;
            if (elMatches(el, 'button')) return el;
            if (!narratable && (elMatches(el, '[data-narrate]') || elMatches(el, '.narratable-text') || elMatches(el, '.speakable'))) narratable = el;
            el = el.parentNode;
        }
        return narratable;
    }
    var HOLD_SEL = '#parentBtn';
    var supEl = null, supUntil = 0, supManualDone = false;
    document.addEventListener('click', function (e) {
        if (!supEl) return;
        if (Date.now() > supUntil) { supEl = null; return; }
        if (nearestInteractive(e.target) === supEl) {
            if (!supManualDone) { supManualDone = true; return; }
            supEl = null;
            if (e.stopPropagation) e.stopPropagation();
            if (e.preventDefault) e.preventDefault();
        }
    }, true);
    function dispatchClick(el) {
        if (el.click) { el.click(); return; }
        try {
            var ev = document.createEvent('MouseEvents');
            ev.initMouseEvent('click', true, true, window, 0, 0, 0, 0, 0, false, false, false, false, 0, null);
            el.dispatchEvent(ev);
        } catch (err) { /* tap already handled as best effort */ }
    }
    function fireTap(el) {
        supEl = el; supUntil = Date.now() + 1000; supManualDone = false;
        try { dispatchClick(el); } catch (err) {}
        supManualDone = true;
        window.setTimeout(function () { if (Date.now() > supUntil) supEl = null; }, 1100);
    }
    var touchStart = null;
    document.addEventListener('touchstart', function (e) {
        try {
            var t = e.touches && e.touches[0];
            touchStart = t ? { x: t.clientX, y: t.clientY, time: Date.now(), el: nearestInteractive(e.target) } : null;
        } catch (err) { touchStart = null; }
    }, false);
    document.addEventListener('touchcancel', function () { touchStart = null; }, false);
    document.addEventListener('touchend', function (e) {
        if (!touchStart) return;
        var t = e.changedTouches && e.changedTouches[0];
        var start = touchStart;
        touchStart = null;
        if (!start.el || start.el.disabled) return;
        if (HOLD_SEL && elMatches(start.el, HOLD_SEL)) return;
        /* Sloppy-tap pass (real iPad retest): NO distance/time budget.
           A 5-year-old's press wanders 30-80px within the button and
           lasts well over 800ms, and iOS 10 cancels its own click
           synthesis for such taps -- the old 28px/800ms bridge budget
           cancelled them too, so trained-on-centre harnesses passed
           while real kid taps activated nothing. Activate iff the
           touch ENDS on the same interactive element it started on,
           resolved through SVG/text children at both ends (the end
           point is re-hit-tested, so sliding off onto another control
           does not fire this one). */
        var endEl = null, probed = false;
        if (t) {
            try {
                var ptEl = document.elementFromPoint(t.clientX, t.clientY);
                if (ptEl) { probed = true; endEl = nearestInteractive(ptEl); }
            } catch (err) { endEl = null; }
        }
        if (!probed) {
            try { endEl = nearestInteractive((t && t.target) || e.target); } catch (err) { endEl = null; }
        }
        if (endEl !== start.el) return;
        if (e.preventDefault) e.preventDefault();
        fireTap(start.el);
    }, false);
    function blockPlayTouchMove(e) {
        var t = e.target;
        if (t && (touchClosest(t, 'canvas') || touchClosest(t, '.zoo-grid') || touchClosest(t, '.parents-panel') || touchClosest(t, '.parent-panel') || touchClosest(t, '#parentsPanel') || touchClosest(t, '#parentPanel') || touchClosest(t, '#parents-panel'))) return;
        if (e.preventDefault) e.preventDefault();
    }
    document.addEventListener('touchmove', blockPlayTouchMove, false);
    document.addEventListener('gesturestart', function (e) { if (e.preventDefault) e.preventDefault(); });
    function visibleHeight() {
        var h = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
        if (!h) return 0;
        var ua = navigator.userAgent || '';
        var isIPadSafari = /iPad/.test(ua) && /Safari\//.test(ua) && !/CriOS|FxiOS/.test(ua) && !navigator.standalone;
        /* 144px, not 96px: landscape iPad Safari bars (top+bottom)
           plus rotation settle leave the bottom rows under the toolbar
           at 96px on the real iPad 4 -- owner retest, pass 2. Standalone
           / WebView (Shield kiosk) excluded above, so no reserve there. */
        if (isIPadSafari) h -= 144;
        return h > 200 ? h : window.innerHeight || h;
    }
    function setAppHeight() {
        var h = visibleHeight();
        if (!h) return;
        try { document.documentElement.style.setProperty('--app-height', h + 'px'); } catch (err) {}
        var app = document.getElementById('app') || document.querySelector('.app-shell') || document.getElementById('game-container');
        if (app) app.style.height = h + 'px';
        var cls = document.documentElement.classList;
        if (cls) {
            if (h <= 700) cls.add('vp-short'); else cls.remove('vp-short');
            if (h <= 560) cls.add('vp-veryshort'); else cls.remove('vp-veryshort');
        }
    }
    setAppHeight();
    window.addEventListener('resize', setAppHeight, false);
    window.addEventListener('orientationchange', function () {
        window.setTimeout(setAppHeight, 60);
        window.setTimeout(setAppHeight, 350);
        window.setTimeout(setAppHeight, 900);
    }, false);
    window.addEventListener('load', setAppHeight, false);
    document.addEventListener('DOMContentLoaded', setAppHeight, false);
    window.setTimeout(setAppHeight, 400);
    window.setTimeout(setAppHeight, 1000);
})();
