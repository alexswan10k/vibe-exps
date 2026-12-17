"use strict";
/* Pip's Play Park — physics & logic playground. No build step, no assets.
   Sound: WebAudio synth created only after the first pointer tap. Speech: speechSynthesis clues. */

const $ = (s, r) => (r || document).querySelector(s);
if (typeof Element !== "undefined" && Element.prototype && !Element.prototype.remove) {
  Element.prototype.remove = function () { if (this.parentNode) this.parentNode.removeChild(this); };
}
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------- state (exposed for verification) ---------------- */
const state = {
  screen: "home",
  audioCreated: false,
  muted: false,
  lastSpeech: "",
  ramp: { level: 2, tried: new Set(), busy: false, ballAtTop: true },
  seesaw: { blocks: 0, charIndex: 0, angle: 0, tipped: false, busy: false, predicted: null },
  sort: { ruleIndex: 0, done: 0, busy: false, item: null, pool: [], patternIndex: 0 }
};
window.__KP = { state, version: 1 };

/* ---------------- audio (WebAudio synth, after first tap only) ---------------- */
let actx = null, masterGain = null, noiseBuffer = null;
function initAudio() {
  if (actx || state.muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    masterGain = actx.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(actx.destination);
    noiseBuffer = actx.createBuffer(1, actx.sampleRate * 1, actx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    state.audioCreated = true;
  } catch (e) { /* audio is optional */ }
}
function unlockAudioOnGesture() {
  initAudio();
  if (actx && actx.state === "suspended") { try { actx.resume(); } catch (e) {} }
}
document.addEventListener("pointerdown", unlockAudioOnGesture);
// Safari <13 has no Pointer Events: touchstart drives the same unlock.
document.addEventListener("touchstart", unlockAudioOnGesture);

function tone(freqA, freqB, dur, type, vol, when) {
  if (!actx || state.muted) return;
  try {
    const t0 = actx.currentTime + (when || 0);
    const osc = actx.createOscillator(), g = actx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t0 + 0.02);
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
    g.gain.setValueAtTime(vol || 0.2, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(masterGain);
    src.start(t0); src.stop(t0 + dur + 0.05);
  } catch (e) {}
}
const sfx = {
  pop() { tone(520, 880, 0.12, "sine", 0.22); },
  select() { tone(660, 990, 0.14, "triangle", 0.22); },
  correct() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, "triangle", 0.24, i * 0.09)); },
  gentle() { tone(392, 330, 0.18, "triangle", 0.16); tone(330, 294, 0.22, "triangle", 0.16, 0.16); },
  boing() { tone(340, 90, 0.28, "sine", 0.3); tone(90, 260, 0.22, "sine", 0.22, 0.24); },
  thud() { tone(150, 60, 0.22, "sine", 0.35); noiseBurst(0.12, 300, 0.15); },
  splash() { noiseBurst(0.35, 1400, 0.3); tone(800, 300, 0.3, "sine", 0.12, 0.02); },
  slide() { tone(300, 900, 0.45, "sine", 0.2); tone(900, 400, 0.3, "sine", 0.18, 0.42); },
  whoosh(level) { tone(240 + level * 120, 900 + level * 260, 0.5, "sine", 0.18); noiseBurst(0.4, 900 + level * 400, 0.1); },
  celebrate() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.26, "triangle", 0.24, i * 0.11)); }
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
  if (state.muted || !state.audioCreated) return;
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.92; u.pitch = 1.15; u.lang = "en-US";
    const voices = window.speechSynthesis.getVoices();
    const v = voices.find(vv => /^en/i.test(vv.lang) && /female|zira|samantha|google us/i.test(vv.name)) || voices.find(vv => /^en/i.test(vv.lang));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
function stopSpeech() { try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch (e) {} }

/* ---------------- shared helpers ---------------- */
function setBubble(id, pics, text) {
  const b = document.getElementById(id);
  if (!b) return;
  const p = b.querySelector(".bubble-pics"), t = b.querySelector(".bubble-text");
  if (p && pics != null) p.textContent = pics;
  if (t && text != null) t.textContent = text;
}
function wiggle(el) {
  if (!el || prefersReduced) return;
  el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle");
  setTimeout(() => el.classList.remove("wiggle"), 950);
}
function pulseHint(el, on) { if (el) el.classList.toggle("hint-pulse", !!on); }
function burstStars(container, count) {
  if (!container || prefersReduced) return;
  const layer = document.createElement("div");
  layer.className = "burst-layer";
  container.style.position = container.style.position || "relative";
  container.appendChild(layer);
  const glyphs = ["⭐", "✨", "🌟", "💛"];
  for (let i = 0; i < (count || 22); i++) {
    const s = document.createElement("span");
    s.className = "burst-star";
    s.textContent = glyphs[i % glyphs.length];
    s.style.left = (8 + Math.random() * 84) + "%";
    s.style.top = "-40px";
    layer.appendChild(s);
    const dx = (Math.random() - 0.5) * 160, dy = 260 + Math.random() * 220;
    try {
      const anim = s.animate([
        { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(${(Math.random() - 0.5) * 420}deg)`, opacity: 0.9 }
      ], { duration: 1100 + Math.random() * 700, delay: Math.random() * 250, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" });
      anim.finished.catch(() => {}).then(() => s.remove());
    } catch (e) { setTimeout(() => s.remove(), 1200); }
  }
  setTimeout(() => layer.remove(), 2400);
}
function tween(duration, fn, ease) {
  return new Promise(resolve => {
    if (prefersReduced) { fn(1); resolve(); return; }
    const start = performance.now();
    function frame(now) {
      /* Pass 2: never leave the promise unsettled (busy flags depend on
         it) if a frame callback throws on an old engine. */
      try {
        const t = clamp((now - start) / duration, 0, 1);
        fn(ease ? ease(t) : t);
        if (t < 1) requestAnimationFrame(frame); else resolve();
      } catch (e) { resolve(); }
    }
    requestAnimationFrame(frame);
  });
}
const easeOutBounce = t => { const n1 = 7.5625, d1 = 2.75; if (t < 1/2.75) return n1*t*t; if (t < 2/2.75) return n1*(t-=1.5/2.75)*t+0.75; if (t < 2.5/2.75) return n1*(t-=2.25/2.75)*t+0.9375; return n1*(t-=2.625/2.75)*t+0.984375; };

/* ---------------- navigation ---------------- */
const TITLES = {
  home: ["🦊", "Play!"],
  ramp: ["🎢", "Ramp & Roll"],
  seesaw: ["⚖️", "Seesaw Balance"],
  sort: ["🧺", "Sort & Logic"]
};
function showScreen(name) {
  state.screen = name;
  $$(".screen").forEach(s => s.classList.toggle("active", s.id === "screen-" + name));
  const t = TITLES[name] || TITLES.home;
  $("#stationTitleIcon").textContent = t[0];
  $("#stationTitleText").textContent = t[1];
  stopSpeech();
  if (name === "home") { setBubble("homeBubble", "👆 🎢 ⚖️ 🧺", "Tap a picture to play!"); speak("Tap a picture to play!"); }
  if (name === "ramp") { rampResetBall(false); speak("Pick a ramp! Then tap GO!"); }
  if (name === "seesaw") { if (state.seesaw.tipped) seesawResetRound(false); speak(seesawIntroText()); }
  if (name === "sort") { sortStartRound(state.sort.ruleIndex, true); }
  const home = $("#homeBtn");
  try { home.focus({ preventScroll: true }); } catch (e) {}
}

/* ---------------- top bar ---------------- */
$("#homeBtn").addEventListener("click", () => { sfx.pop(); showScreen("home"); });
$("#muteBtn").addEventListener("click", () => {
  state.muted = !state.muted;
  const btn = $("#muteBtn");
  btn.textContent = state.muted ? "🔇" : "🔊";
  btn.setAttribute("aria-pressed", String(state.muted));
  if (state.muted) stopSpeech();
  else { initAudio(); sfx.pop(); if (state.lastSpeech) speak(state.lastSpeech); }
});
$("#speakBtn").addEventListener("click", () => {
  sfx.pop();
  let clue = state.lastSpeech;
  if (!clue) clue = state.screen === "home" ? "Tap a picture to play!" : "";
  if (clue) speak(clue);
});
$$(".station-card").forEach(card => {
  card.addEventListener("click", () => { sfx.pop(); showScreen(card.dataset.goto); });
});

/* ================================================================
   STATION 1 — RAMP & ROLL
   Heights: gentle / middle / steep. Exit speed grows with height:
   gentle stops short, middle reaches the basket, steep jumps over.
================================================================ */
const RAMP = {
  groundY: 330, ballR: 26, topX: 118, bottomX: 370,
  levels: {
    1: { topY: 258, rampMs: 1250, groundDist: 82,  flyDist: 0 },
    2: { topY: 176, rampMs: 950,  groundDist: 218, flyDist: 0 },
    3: { topY: 92,  rampMs: 680,  groundDist: 120, flyDist: 315 }
  }
};
const ballG = $("#ballG"), ballSpin = $("#ballSpin");
function rampDraw(level) {
  const L = RAMP.levels[level];
  $("#rampBody").setAttribute("points", `${RAMP.topX - 28},${L.topY} ${RAMP.bottomX},${RAMP.groundY} ${RAMP.topX - 28},${RAMP.groundY}`);
  const surf = $("#rampSurface");
  surf.setAttribute("x1", RAMP.topX - 14); surf.setAttribute("y1", L.topY);
  surf.setAttribute("x2", RAMP.bottomX); surf.setAttribute("y2", RAMP.groundY);
  const deck = $("#rampTopDeck");
  deck.setAttribute("y", L.topY - 8);
  const sup = $("#rampSupport");
  const midX = RAMP.topX + 40;
  sup.setAttribute("x1", midX); sup.setAttribute("x2", midX);
  sup.setAttribute("y1", L.topY + (RAMP.groundY - L.topY) * 0.45);
  sup.setAttribute("y2", RAMP.groundY);
}
function ballPos(x, y, rotDeg) {
  ballG.setAttribute("transform", `translate(${x} ${y})`);
  ballSpin.setAttribute("transform", `rotate(${rotDeg || 0})`);
}
function rampTopBallPos() {
  const L = RAMP.levels[state.ramp.level];
  return { x: RAMP.topX, y: L.topY - RAMP.ballR + 4 };
}
function rampResetBall(announce) {
  const p = rampTopBallPos();
  ballPos(p.x, p.y, 0);
  state.ramp.ballAtTop = true;
  $("#rampAgain").style.visibility = "hidden";
  $$(".slope-btn").forEach(b => pulseHint(b, false));
  if (announce) sfx.pop();
}
function rampMarkTried() {
  state.ramp.tried.add(state.ramp.level);
  $$("#rampStars span").forEach(sp => {
    const lvl = Number(sp.dataset.star);
    const on = state.ramp.tried.has(lvl);
    sp.textContent = on ? "⭐" : "☆";
    sp.classList.toggle("on", on);
  });
}
$$(".slope-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    if (state.ramp.busy) return;
    state.ramp.level = Number(btn.dataset.level);
    $$(".slope-btn").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    rampDraw(state.ramp.level);
    rampResetBall(false);
    sfx.select();
    const names = { 1: "Flat!", 2: "Middle!", 3: "Steep!" };
    setBubble("rampHint", "🎢", names[state.ramp.level] + " Tap GO!");
    speak(names[state.ramp.level] + " Tap GO ball!");
    pulseHint($("#rampGo"), true);
  });
});
$("#rampAgain").addEventListener("click", () => {
  if (state.ramp.busy) return;
  rampResetBall(false);
  sfx.pop();
  setBubble("rampHint", "🎢 👆 ⚽", "Pick a ramp, then tap GO!");
  speak("Pick a ramp! Then tap GO!");
  $$(".slope-btn").forEach(b => pulseHint(b, true));
});
$("#rampGo").addEventListener("click", () => {
  const R = state.ramp;
  if (R.busy) return;
  if (!R.ballAtTop) { rampResetBall(false); }
  R.busy = true;
  $$(".slope-btn").forEach(b => pulseHint(b, false));
  pulseHint($("#rampGo"), false);
  $("#rampAgain").style.visibility = "hidden";
  const L0 = RAMP.levels[R.level];
  const jit = (window.ProcGen && window.ProcGen.rampJitter) ? window.ProcGen.rampJitter(R.level) : { ground: 0, fly: 0 };
  const L = { topY: L0.topY, rampMs: L0.rampMs, groundDist: L0.groundDist + jit.ground, flyDist: Math.max(0, L0.flyDist + jit.fly) };
  const start = rampTopBallPos();
  const groundBallY = RAMP.groundY - RAMP.ballR;
  let travelled = 0;
  let endX = 0;
  sfx.whoosh(R.level);
  // Phase 1: accelerate down the ramp. Phase 2: jump (steep) or roll out.
  tween(prefersReduced ? 400 : L.rampMs, t => {
    const e = Math.pow(t, 1.55);
    const x = start.x + (RAMP.bottomX - start.x) * e;
    const y = start.y + (groundBallY - start.y) * Math.pow(t, 1.1);
    ballPos(x, y, travelled * 2 + x * 0.4);
  }).then(() => {
    travelled += 260;
    if (L.flyDist > 0 && !prefersReduced) {
      return tween(720, t => {
        const x = RAMP.bottomX + L.flyDist * t;
        const arc = Math.sin(t * Math.PI) * 105;
        ballPos(x, groundBallY - arc, travelled * 2 + x * 0.4);
      }).then(() => {
        endX = RAMP.bottomX + L.flyDist + L.groundDist;
        return tween(450, t => {
          const x = RAMP.bottomX + L.flyDist + L.groundDist * (1 - Math.pow(1 - t, 2));
          ballPos(x, groundBallY, travelled * 2 + x * 0.4);
        });
      });
    }
    endX = RAMP.bottomX + L.groundDist + (L.flyDist || 0) * 0.55;
    return tween(prefersReduced ? 350 : 780, t => {
      const x = RAMP.bottomX + (endX - RAMP.bottomX) * (1 - Math.pow(1 - t, 2.1));
      ballPos(x, groundBallY, travelled * 2 + x * 0.4);
    });
  }).then(() => {
    R.ballAtTop = false;
    R.busy = false;
    rampMarkTried();
    $("#rampAgain").style.visibility = "visible";
    $$(".slope-btn").forEach(b => pulseHint(b, true));
    const inBasket = endX >= 545 && endX <= 635;
    if (inBasket) {
      sfx.boing(); setTimeout(() => sfx.celebrate(), 180);
      burstStars($("#screen-ramp .scene-wrap"), 20);
      setBubble("rampHint", "⭐ 🏀 🎉", "Hoop! The ball reached the star!");
      speak("Hoop! You reached the star! Try a different ramp!");
    } else if (R.level === 3) {
      sfx.boing();
      burstStars($("#screen-ramp .scene-wrap"), 14);
      setBubble("rampHint", "🚀 ✨", "Whee! The steep ramp flew too far!");
      speak("Whee! Too fast! Too far! Try the middle ramp!");
    } else {
      sfx.thud();
      setBubble("rampHint", "🐢 🎢", "Too slow! Try a steeper ramp!");
      speak("Too slow! Try a steeper ramp!");
    }
  });
});

/* ================================================================
   STATION 2 — SEESAW BALANCE
   Friend weighs N blocks (shown as 🧱 dots). Child adds blocks,
   optionally predicts which side goes down, then sees the tip.
================================================================ */
const CHARS = [
  { emoji: "🐻", name: "Bear", weight: 2 },
  { emoji: "🐶", name: "Puppy", weight: 1 },
  { emoji: "🐘", name: "Elephant", weight: 3 },
  { emoji: "🐱", name: "Cat", weight: 2 },
  { emoji: "🦁", name: "Lion", weight: 3 },
  { emoji: "🐰", name: "Bunny", weight: 1 }
];
const BLOCK_COLORS = ["#ef476f", "#ffd166", "#06d6a0", "#118ab2"];
const plankG = $("#plankG"), blockStack = $("#blockStack");
function seesawEnsureDeck() {
  const S = state.seesaw;
  if (!S.charDeck) {
    const idxs = [];
    for (let i = 0; i < CHARS.length; i++) idxs.push(i);
    S.charDeck = (window.ProcGen && window.ProcGen.makeDeck) ? window.ProcGen.makeDeck(idxs) : null;
    S.charPos = 0;
    if (S.charDeck) S.charIndex = S.charDeck.next();
  }
}
function curChar() {
  seesawEnsureDeck();
  return CHARS[state.seesaw.charIndex % CHARS.length];
}
function seesawIntroText() {
  const c = curChar();
  return `${c.name} needs ${c.weight} block${c.weight === 1 ? "" : "s"}. Tap the plus to add blocks!`;
}
function drawBlocks() {
  while (blockStack.firstChild) blockStack.removeChild(blockStack.firstChild);
  const n = state.seesaw.blocks;
  for (let i = 0; i < n; i++) {
    const r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    r.setAttribute("x", 598); r.setAttribute("y", 220 - 36 * (i + 1) + 6);
    r.setAttribute("width", 66); r.setAttribute("height", 32); r.setAttribute("rx", 7);
    r.setAttribute("fill", BLOCK_COLORS[i % BLOCK_COLORS.length]);
    r.setAttribute("stroke", "#ffffff"); r.setAttribute("stroke-width", "3");
    blockStack.appendChild(r);
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", 631); t.setAttribute("y", 220 - 36 * (i + 1) + 30);
    t.setAttribute("font-size", "20"); t.setAttribute("text-anchor", "middle"); t.setAttribute("fill", "#ffffff");
    t.textContent = "★";
    blockStack.appendChild(t);
  }
  $("#blockAddCount").textContent = n === 0 ? "0 blocks" : "🧱".repeat(n);
}
function seesawAngleFor(blocks) {
  const diff = blocks - curChar().weight; // + : right (blocks) down
  return clamp(diff * 7.5, -21, 21);
}
function seesawAnimateAngle(to, ms, bounce) {
  const from = state.seesaw.angle;
  return tween(prefersReduced ? 200 : ms, t => {
    const e = bounce && !prefersReduced ? easeOutBounce(t) : (1 - Math.pow(1 - t, 3));
    state.seesaw.angle = from + (to - from) * e;
    plankG.setAttribute("transform", `rotate(${state.seesaw.angle.toFixed(2)} 400 260)`);
  });
}
function seesawRefreshIdle(sayHint) {
  const c = curChar();
  $("#charEmoji").textContent = c.emoji;
  $("#charDots").textContent = "🧱".repeat(c.weight);
  $("#predictLeftEmoji").textContent = c.emoji;
  drawBlocks();
  $("#seesawAgain").style.visibility = "hidden";
  if (sayHint) {
    const need = c.weight - state.seesaw.blocks;
    if (need > 0) { setBubble("seesawHint", `${c.emoji} ${"🧱".repeat(c.weight)}`, `${c.name} needs ${c.weight}. Add blocks!`); }
    else if (need === 0) { setBubble("seesawHint", "⚖️ ⭐", "Just right! Tap Tip it!"); }
    else { setBubble("seesawHint", "🧱 ⬆️", "Too many! Tap take away."); }
  }
}
function seesawResetRound(advanceChar) {
  const S = state.seesaw;
  seesawEnsureDeck();
  if (advanceChar && S.charDeck) S.charIndex = S.charDeck.next();
  else if (advanceChar) S.charIndex = (S.charIndex + 1) % CHARS.length;
  S.blocks = 0; S.tipped = false; S.predicted = null;
  $("#predictPanel").hidden = true;
  $("#balanceStar").setAttribute("opacity", "0");
  seesawRefreshIdle(true);
  seesawAnimateAngle(0, 450, true);
  pulseHint($("#blockAdd"), true); pulseHint($("#tipBtn"), false);
}
function seesawAfterBlockChange() {
  const S = state.seesaw;
  if (S.tipped) { S.tipped = false; $("#balanceStar").setAttribute("opacity", "0"); }
  drawBlocks();
  seesawRefreshIdle(true);
  return seesawAnimateAngle(seesawAngleFor(S.blocks), 520, true).then(() => {
    pulseHint($("#tipBtn"), S.blocks > 0);
    pulseHint($("#blockAdd"), false);
  });
}
$("#blockAdd").addEventListener("click", () => {
  const S = state.seesaw;
  if (S.busy) return;
  if (S.blocks >= 4) { wiggle($("#blockAdd")); sfx.gentle(); speak("Full! No more room."); return; }
  S.busy = true; sfx.pop();
  S.blocks++;
  seesawAfterBlockChange().then(() => { S.busy = false; });
});
$("#blockRemove").addEventListener("click", () => {
  const S = state.seesaw;
  if (S.busy) return;
  if (S.blocks <= 0) { wiggle($("#blockRemove")); sfx.gentle(); speak("No blocks to take away."); return; }
  S.busy = true; tone(700, 420, 0.14, "triangle", 0.2);
  S.blocks--;
  seesawAfterBlockChange().then(() => { S.busy = false; });
});
$("#tipBtn").addEventListener("click", () => {
  const S = state.seesaw;
  if (S.busy) return;
  const c = curChar();
  if (S.blocks === c.weight) {
    S.busy = true;
    seesawAnimateAngle(-4, 260, false)
      .then(() => seesawAnimateAngle(3, 260, false))
      .then(() => seesawAnimateAngle(0, 300, false))
      .then(() => {
        $("#balanceStar").setAttribute("opacity", "1");
        sfx.celebrate();
        burstStars($("#screen-seesaw .scene-wrap"), 20);
        setBubble("seesawHint", "⚖️ ⭐ 🎉", "Balanced! Just right!");
        speak("Just right! Balanced! Great guessing!");
        S.tipped = true; S.busy = false;
        $("#seesawAgain").style.visibility = "visible";
        pulseHint($("#seesawAgain"), true);
      });
    return;
  }
  S.predicted = null;
  $("#predictPanel").hidden = false;
  sfx.pop();
  speak("Which side will go down? Tap a picture!");
  setBubble("seesawHint", "❓ ⬇️", "Which side goes down?");
});
$("#predictClose").addEventListener("click", () => {
  $("#predictPanel").hidden = true;
  sfx.pop();
  speak(seesawIntroText());
});
$$(".predict-card").forEach(card => {
  card.addEventListener("click", () => {
    const S = state.seesaw;
    if (S.busy || $("#predictPanel").hidden) return;
    const side = card.id === "predictLeft" ? "left" : "right";
    S.predicted = side;
    $("#predictPanel").hidden = true;
    S.busy = true; S.tipped = true;
    const c = curChar();
    const actual = S.blocks > c.weight ? "right" : "left";
    const target = seesawAngleFor(S.blocks);
    sfx.slide();
    seesawAnimateAngle(target, 750, true).then(() => {
    $("#seesawAgain").style.visibility = "visible";
    pulseHint($("#seesawAgain"), true);
    if (side === actual) {
      sfx.celebrate();
      burstStars($("#screen-seesaw .scene-wrap"), 20);
      const locked = actual === "left" ? `${c.name} went down!` : "The blocks went down!";
      setBubble("seesawHint", "🎉 ⭐", locked + " You guessed right!");
      speak((actual === "left" ? c.name : "The blocks") + " went down! You guessed right! Tap again!");
    } else {
      sfx.gentle();
      wiggle($("#seesawHint"));
      const truth = actual === "left" ? `${c.name}'s side went down!` : "The blocks' side went down!";
      setBubble("seesawHint", `${c.emoji} ⬇️ 🧱`, `Look! ${truth}`);
      speak("Look! " + truth + " Tap again to try a new friend!");
    }
    S.busy = false;
    });
  });
});
$("#seesawAgain").addEventListener("click", () => {
  if (state.seesaw.busy) return;
  sfx.pop();
  seesawResetRound(true);
  speak(seesawIntroText());
});

/* ================================================================
   STATION 3 — SORT & LOGIC
   Four rules cycle: float/sink, big/small, colour family, pattern.
   Correct = item flies to its bin and stays (with a real float/sink
   animation in the water tank). Wrong = gentle wiggle, hint pulse.
================================================================ */
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const SORT_ROUNDS = [
  {
    id: "float", rulePics: "🌊 ⛵ ↔️ 🪨", hintPics: "⛵ 🌊", hintText: "Floaters go in the water!",
    speak: "Float or sink? Floaters go in the water! Sinkers go on the shore!",
    bins: [
      { key: "float", art: "🌊", label: "Float · Water" },
      { key: "sink", art: "🏖️", label: "Sink · Shore" }
    ],
    pool: [
      { emoji: "⛵", cat: "float", name: "boat" }, { emoji: "🦆", cat: "float", name: "duck" },
      { emoji: "🍃", cat: "float", name: "leaf" }, { emoji: "⚽", cat: "float", name: "ball" },
      { emoji: "🍎", cat: "float", name: "apple" },
      { emoji: "🪨", cat: "sink", name: "rock" }, { emoji: "🔑", cat: "sink", name: "key" },
      { emoji: "🪙", cat: "sink", name: "coin" }, { emoji: "⚓", cat: "sink", name: "anchor" }
    ]
  },
  {
    id: "size", rulePics: "🐘 ↔️ 🐭", hintPics: "🍎", hintText: "Big things go with BIG!",
    speak: "Big or small? Big things go with big! Small things go with small!",
    bins: [
      { key: "big", art: '<span class="bin-big-circle"></span>', label: "BIG" },
      { key: "small", art: '<span class="bin-small-circle"></span>', label: "small" }
    ],
    pool: [
      { emoji: "🍎", cat: "big", name: "big apple", scale: 1 }, { emoji: "🍎", cat: "small", name: "small apple", scale: 0.42 },
      { emoji: "🐶", cat: "big", name: "big dog", scale: 1 }, { emoji: "🐶", cat: "small", name: "small dog", scale: 0.42 },
      { emoji: "⚽", cat: "big", name: "big ball", scale: 1 }, { emoji: "⚽", cat: "small", name: "small ball", scale: 0.42 },
      { emoji: "🌟", cat: "big", name: "big star", scale: 1 }, { emoji: "🌟", cat: "small", name: "small star", scale: 0.42 }
    ]
  },
  {
    id: "colour", rulePics: "🔴 ↔️ 🔵", hintPics: "🔴", hintText: "Red family goes here!",
    speak: "Red family or blue family? Put reds together and blues together!",
    bins: [
      { key: "red", art: '<span class="bin-swatches"><span style="background:#ef4444"></span><span style="background:#f87171"></span><span style="background:#fb7185"></span></span>', label: "Red family" },
      { key: "blue", art: '<span class="bin-swatches"><span style="background:#3b82f6"></span><span style="background:#60a5fa"></span><span style="background:#38bdf8"></span></span>', label: "Blue family" }
    ],
    pool: [
      { cat: "red", name: "red ball", color: "#ef4444" }, { cat: "red", name: "pink-red ball", color: "#fb7185" },
      { cat: "red", name: "light red ball", color: "#f87171" }, { cat: "red", name: "coral ball", color: "#f97316" },
      { cat: "blue", name: "blue ball", color: "#3b82f6" }, { cat: "blue", name: "light blue ball", color: "#38bdf8" },
      { cat: "blue", name: "sky ball", color: "#60a5fa" }, { cat: "blue", name: "purple-blue ball", color: "#818cf8" }
    ]
  },
  {
    id: "pattern", rulePics: "🍎 🍌 🍎 🍌 ❓", hintPics: "🍎 🍌 ❓", hintText: "What comes next?",
    speak: "Look at the pattern! What picture comes next?",
    bins: [], // rendered by pattern logic
    pool: []
  }
];
const PATTERNS = [
  ["🍎", "🍌"], ["⭐", "🌙"], ["🐶", "🐱"], ["🔴", "🔵"], ["🌻", "🌷"], ["🦆", "🐸"]
];
function sortRuleEnsureOrder() {
  const S = state.sort;
  if (!S.ruleOrder) {
    const idxs = [];
    for (let i = 0; i < SORT_ROUNDS.length; i++) idxs.push(i);
    S.ruleOrder = (window.ProcGen && window.ProcGen.shuffle) ? window.ProcGen.shuffle(idxs) : idxs;
  }
  return S.ruleOrder;
}
function curRound() {
  const order = sortRuleEnsureOrder();
  return SORT_ROUNDS[order[state.sort.ruleIndex % SORT_ROUNDS.length]];
}

function sortRenderItem(item) {
  const face = $("#sortItemFace");
  face.innerHTML = "";
  face.style.fontSize = "";
  face.style.transform = "";
  if (item.color) {
    const d = document.createElement("span");
    d.className = "colour-ball";
    d.style.background = item.color;
    d.textContent = "★";
    face.appendChild(d);
  } else {
    const s = document.createElement("span");
    s.textContent = item.emoji;
    if (item.scale) s.style.fontSize = (item.scale * 100) + "%";
    face.appendChild(s);
  }
  $("#sortItem").setAttribute("aria-label", "Sort: " + item.name);
}
function sortNextItem() {
  const S = state.sort, round = curRound();
  if (S.pool.length === 0) {
    S.pool = shuffle(round.pool);
    if (S.item && S.pool[0] === S.item) S.pool.push(S.pool.shift());
  }
  S.item = S.pool.shift();
}
function sortStarsUpdate() {
  $$("#sortStars span").forEach((sp, i) => {
    const on = i < state.sort.done;
    sp.textContent = on ? "⭐" : "☆";
    sp.classList.toggle("on", on);
  });
}
function sortRenderBins() {
  const round = curRound();
  const isPattern = round.id === "pattern";
  $$(".bin-btn").forEach((bin, i) => {
    const cfg = round.bins[i];
    let slot = "";
    if (round.id === "float") slot = '<span class="bin-slot"></span>';
    else if (round.id === "size") slot = '<span class="bin-slot"></span>';
    else if (round.id === "colour") slot = '<span class="bin-slot"></span>';
    bin.innerHTML = cfg ? `<span class="bin-art">${cfg.art}</span><span class="bin-label">${cfg.label}</span>${slot}` : "";
    bin.dataset.key = cfg ? cfg.key : "";
    bin.setAttribute("aria-label", cfg ? cfg.label : "");
    pulseHint(bin, false);
  });
  $("#sortItemWrap").style.display = isPattern ? "none" : "";
  $("#patternRow").hidden = !isPattern;
}
function sortRenderPattern() {
  const S = state.sort;
  const pair = PATTERNS[S.patternIndex % PATTERNS.length];
  const seq = [pair[0], pair[1], pair[0], pair[1]];
  const row = $("#patternRow");
  row.innerHTML = "";
  seq.forEach(e => {
    const d = document.createElement("div");
    d.className = "pattern-slot filled"; d.textContent = e; row.appendChild(d);
  });
  const gap = document.createElement("div");
  gap.className = "pattern-slot gap"; gap.id = "patternGap"; gap.textContent = "❓";
  row.appendChild(gap);
  // choices are the two bins, showing A and B big
  const order = Math.random() < 0.5 ? [pair[0], pair[1]] : [pair[1], pair[0]];
  $$(".bin-btn").forEach((bin, i) => {
    bin.innerHTML = `<span class="bin-art">${order[i]}</span><span class="bin-label">tap!</span>`;
    bin.dataset.key = order[i];
    bin.setAttribute("aria-label", "Pick " + order[i]);
    pulseHint(bin, false);
  });
  S.item = { emoji: pair[0], cat: pair[0], name: "next in pattern" };
}
function sortStartRound(idx, announce) {
  const S = state.sort;
  const order = sortRuleEnsureOrder();
  const pos = ((idx % SORT_ROUNDS.length) + SORT_ROUNDS.length) % SORT_ROUNDS.length;
  if (idx > 0 && pos === 0 && S.ruleOrder) {
    // wrapped past the end of the deck: reshuffle, never repeat the rule
    // the child just finished as the first rule of the new deck
    const prevLast = order[order.length - 1];
    let fresh = (window.ProcGen && window.ProcGen.shuffle) ? window.ProcGen.shuffle(order.slice()) : order.slice();
    if (fresh.length > 1 && fresh[0] === prevLast) {
      const tmp = fresh[0];
      fresh[0] = fresh[1];
      fresh[1] = tmp;
    }
    S.ruleOrder = fresh;
  }
  S.ruleIndex = pos;
  S.done = 0; S.pool = []; S.busy = false;
  S.patternIndex = Math.floor(Math.random() * PATTERNS.length);
  const round = curRound();
  $("#sortRulePics").textContent = round.rulePics;
  $("#sortCelebrate").hidden = true;
  sortStarsUpdate();
  if (round.id === "pattern") {
    sortRenderBins();
    sortRenderPattern();
    setBubble("sortHint", round.hintPics, round.hintText);
  } else {
    sortRenderBins();
    sortNextItem();
    sortRenderItem(S.item);
    setBubble("sortHint", round.hintPics, round.hintText);
  }
  const itemEl = $("#sortItem");
  itemEl.classList.remove("pop-in"); void itemEl.offsetWidth; itemEl.classList.add("pop-in");
  if (announce) speak(round.speak);
}
function sortFillSlot(binIdx, item) {
  const bin = $$(".bin-btn")[binIdx];
  const slot = bin.querySelector(".bin-slot");
  if (!slot) return;
  const round = curRound();
  const sp = document.createElement("span");
  if (item.color) {
    const d = document.createElement("span");
    d.className = "colour-ball"; d.style.background = item.color; d.style.width = "44px"; d.style.fontSize = "24px";
    d.textContent = "★"; sp.appendChild(d);
  } else {
    sp.textContent = item.emoji;
    sp.style.fontSize = item.scale ? (44 * item.scale) + "px" : "";
  }
  if (round.id === "float") sp.className = item.cat === "float" ? "floater" : "sinker";
  slot.innerHTML = "";
  slot.appendChild(sp);
}
function sortFlyToBin(binIdx) {
  const itemEl = $("#sortItem");
  const bin = $$(".bin-btn")[binIdx];
  if (!itemEl || !bin || prefersReduced) return Promise.resolve();
  const a = itemEl.getBoundingClientRect(), b = bin.getBoundingClientRect();
  const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
  const dy = (b.top + b.height * 0.35) - (a.top + a.height / 2);
  let anim = null;
  try {
    anim = itemEl.animate([
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.7}px,${dy * 0.5 - 30}px) scale(.8)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) scale(.45)`, opacity: 0.25 }
    ], { duration: 480, easing: "cubic-bezier(.3,.7,.4,1)", fill: "forwards" });
  } catch (e) {}
  const done = anim && anim.finished ? anim.finished.catch(() => {}) : Promise.resolve();
  return done.then(() => { itemEl.style.visibility = "hidden"; });
}
function sortItemBack() {
  const itemEl = $("#sortItem");
  itemEl.style.visibility = "";
  itemEl.style.transform = "";
  try {
    itemEl.animate([{ transform: "scale(.6)" }, { transform: "scale(1)" }], prefersReduced ? { duration: 1 } : { duration: 320, easing: "ease-out" });
  } catch (e) {}
}
function sortRoundComplete() {
  const S = state.sort;
  S.busy = true;
  $("#sortCelebrate").hidden = false;
  sfx.celebrate();
  burstStars($("#sortStage"), 24);
  speak("Great sorting! Tap the big arrow for a new game!");
  pulseHint($("#sortNext"), true);
}
function sortHandleBin(binIdx) {
  const S = state.sort, round = curRound();
  if (S.busy || !S.item) return;
  const bin = $$(".bin-btn")[binIdx];
  const tappedKey = bin.dataset.key;
  $$(".bin-btn").forEach(b => pulseHint(b, false));
  const waitMs = ms => new Promise(r => setTimeout(r, ms));

  /* ---- pattern rule ---- */
  if (round.id === "pattern") {
    S.busy = true;
    const pair = PATTERNS[S.patternIndex % PATTERNS.length];
    if (tappedKey === pair[0]) {
      sfx.correct();
      const gap = $("#patternGap");
      if (gap) { gap.textContent = pair[0]; gap.classList.remove("gap"); gap.classList.add("filled", "pop-in"); }
      S.done++;
      sortStarsUpdate();
      speak("Yes! " + pair[0] + " comes next!");
      waitMs(prefersReduced ? 60 : 950).then(() => {
        S.busy = false;
        if (S.done >= 3) { sortRoundComplete(); }
        else { S.patternIndex = (S.patternIndex + 1 + Math.floor(Math.random() * 2)) % PATTERNS.length; sortRenderPattern(); }
      });
    } else {
      sfx.gentle();
      wiggle(bin);
      const correctBin = $$(".bin-btn").find(b => b.dataset.key === pair[0]);
      pulseHint(correctBin, true);
      setBubble("sortHint", round.hintPics, "Look! \u{1F34E} \u{1F34C} \u{1F34E} \u{1F34C} \u2014 next is " + pair[0]);
      speak("Look at the pattern! " + pair[0] + ", " + pair[1] + ", " + pair[0] + ", " + pair[1] + ". Next is " + pair[0] + "!");
      S.busy = false;
    }
    return;
  }

  /* ---- sorting rules ---- */
  S.busy = true;
  const item = S.item;
  const correct = tappedKey === item.cat;
  sortFlyToBin(binIdx).then(() => {
    sortFillSlot(binIdx, item);
    if (correct) {
      if (round.id === "float") {
        if (item.cat === "float") { sfx.splash(); }
        else { sfx.thud(); }
      } else { sfx.correct(); }
      const slot = bin.querySelector(".bin-slot");
      if (slot) slot.classList.add("pop-in");
      S.done++;
      sortStarsUpdate();
      if (round.id === "float") speak(item.cat === "float" ? `It floats! The ${item.name} floats!` : `It sinks! The ${item.name} sank to the bottom!`);
      else speak("Yes! Great sorting!");
      return waitMs(prefersReduced ? 80 : 750).then(() => {
        if (slot) slot.classList.remove("pop-in");
        const el = $("#sortItem");
        el.style.visibility = ""; el.style.transform = "";
        S.busy = false;
        if (S.done >= 3) { sortRoundComplete(); }
        else { sortNextItem(); sortRenderItem(S.item); $("#sortItem").classList.remove("pop-in"); void $("#sortItem").offsetWidth; $("#sortItem").classList.add("pop-in"); }
      });
    }
    /* wrong bin — gentle: show the truth, then the item hops back */
    sfx.gentle();
    wiggle(bin);
    if (round.id === "float" && tappedKey === "float" && item.cat === "sink") {
      sfx.splash();
      speak(`Splash! The ${item.name} sinks! Sinkers go on the shore!`);
      setBubble("sortHint", "\u{1FAA8} \u{1F3D6}\uFE0F", "It sinks! Try the shore!");
    } else if (round.id === "float" && item.cat === "float") {
      speak(`The ${item.name} floats! Floaters go in the water!`);
      setBubble("sortHint", "\u{26F5} \u{1F30A}", "It floats! Try the water!");
    } else {
      speak("Try the other basket! " + round.hintText);
    }
    const correctBin = $$(".bin-btn").find(b => b.dataset.key === item.cat);
    pulseHint(correctBin, true);
    return waitMs(prefersReduced ? 80 : 900).then(() => {
      const slot = bin.querySelector(".bin-slot");
      if (slot) slot.innerHTML = "";
      sortItemBack();
      S.busy = false;
    });
  });
}
$$(".bin-btn").forEach((bin, i) => {
  bin.addEventListener("click", () => { sortHandleBin(i); });
});
$("#sortChange").addEventListener("click", () => {
  sfx.pop();
  const S = state.sort;
  if (!$("#sortCelebrate").hidden) { // dismiss celebration, then change game
    $("#sortCelebrate").hidden = true;
    pulseHint($("#sortNext"), false);
    S.busy = false;
  }
  if (S.busy) return;
  sortStartRound(S.ruleIndex + 1, true);
});
$("#sortNext").addEventListener("click", () => {
  const S = state.sort;
  S.busy = false;
  pulseHint($("#sortNext"), false);
  sortStartRound(S.ruleIndex + 1, true);
});
$("#sortItem").addEventListener("click", () => {
  if (state.sort.busy) return;
  sfx.pop();
  wiggle($("#sortItemFace"));
  const round = curRound();
  if (round.id === "float" && state.sort.item) {
    speak(state.sort.item.cat === "float" ? `The ${state.sort.item.name} floats!` : `The ${state.sort.item.name} sinks!`);
  } else { speak(round.hintText); }
});

/* ---------------- init ---------------- */
rampDraw(state.ramp.level);
$$(".slope-btn").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.level) === state.ramp.level)));
rampResetBall(false);
seesawRefreshIdle(false);
setBubble("seesawHint", "🐻 🧱🧱", `${curChar().name} needs ${curChar().weight} blocks. Tap + to add blocks!`);
plankG.setAttribute("transform", "rotate(0 400 260)");
sortStartRound(0, false);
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
      click carries the hold/keyboard semantics).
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
    var HOLD_SEL = '';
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
