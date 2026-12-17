"use strict";
/* Number Line Hop — ES5 only (iOS 10 / Safari 10.1 target).
   No const/let, arrows, template literals, Promises or Pointer Events.
   Sound: WebAudio created only after the first tap. Speech: guarded
   speechSynthesis; the game is fully playable silently by picture. */

function $(id) { return document.getElementById(id); }
var prefersReduced = false;
try { prefersReduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { prefersReduced = false; }
var NLGen = window.NLGen;
var SVGNS = "http://www.w3.org/2000/svg";

function repeatStr(s, n) { var out = "", i; for (i = 0; i < n; i++) out += s; return out; }
function randInt(lo, hi) { return lo + Math.floor(Math.random() * (hi - lo + 1)); }
function word(n) { return NLGen ? NLGen.numberWord(n) : String(n); }
function capWord(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

var CHARS = [
  { id: "frog", name: "Frog", emoji: "\uD83D\uDC38",
    svg: '<svg viewBox="0 0 100 100" focusable="false"><ellipse cx="22" cy="84" rx="14" ry="7" fill="#16a34a"/><ellipse cx="78" cy="84" rx="14" ry="7" fill="#16a34a"/><ellipse cx="50" cy="64" rx="36" ry="27" fill="#22c55e"/><ellipse cx="50" cy="72" rx="22" ry="14" fill="#bbf7d0"/><circle cx="32" cy="36" r="13" fill="#ffffff"/><circle cx="68" cy="36" r="13" fill="#ffffff"/><circle cx="33" cy="38" r="6" fill="#1e293b"/><circle cx="67" cy="38" r="6" fill="#1e293b"/><path d="M34 66 Q50 78 66 66" fill="none" stroke="#14532d" stroke-width="4" stroke-linecap="round"/></svg>' },
  { id: "bunny", name: "Bunny", emoji: "\uD83D\uDC30",
    svg: '<svg viewBox="0 0 100 100" focusable="false"><ellipse cx="36" cy="24" rx="9" ry="24" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" transform="rotate(-10 36 24)"/><ellipse cx="64" cy="24" rx="9" ry="24" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" transform="rotate(10 64 24)"/><ellipse cx="36" cy="26" rx="4" ry="15" fill="#f9a8d4" transform="rotate(-10 36 26)"/><ellipse cx="64" cy="26" rx="4" ry="15" fill="#f9a8d4" transform="rotate(10 64 26)"/><circle cx="50" cy="66" r="28" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/><circle cx="40" cy="62" r="4" fill="#1e293b"/><circle cx="60" cy="62" r="4" fill="#1e293b"/><polygon points="46,70 54,70 50,76" fill="#ef476f"/><path d="M50 76 L50 81 M42 83 Q50 88 58 83" fill="none" stroke="#ef476f" stroke-width="3" stroke-linecap="round"/></svg>' },
  { id: "rocket", name: "Rocket", emoji: "\uD83D\uDE80",
    svg: '<svg viewBox="0 0 100 100" focusable="false"><polygon points="38,74 50,96 62,74" fill="#fb923c"/><polygon points="44,74 50,88 56,74" fill="#facc15"/><path d="M50 6 Q72 30 70 58 L64 76 L36 76 L30 58 Q28 30 50 6 Z" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><path d="M30 60 L16 80 L34 76 Z" fill="#ef476f"/><path d="M70 60 L84 80 L66 76 Z" fill="#ef476f"/><circle cx="50" cy="40" r="11" fill="#7dd3fc" stroke="#0284c7" stroke-width="3"/><circle cx="46" cy="36" r="3" fill="#ffffff"/></svg>' },
  { id: "bird", name: "Birdie", emoji: "\uD83D\uDC26",
    svg: '<svg viewBox="0 0 100 100" focusable="false"><ellipse cx="50" cy="58" rx="34" ry="30" fill="#38bdf8"/><ellipse cx="50" cy="68" rx="20" ry="16" fill="#e0f2fe"/><path d="M20 54 Q34 44 38 60 Q28 66 20 54 Z" fill="#0284c7"/><circle cx="58" cy="50" r="4.5" fill="#1e293b"/><circle cx="59.5" cy="48.5" r="1.5" fill="#ffffff"/><polygon points="78,54 92,60 78,66" fill="#f59e0b"/><path d="M50 30 Q54 18 64 20" fill="none" stroke="#0284c7" stroke-width="4" stroke-linecap="round"/><path d="M42 86 L42 94 M58 86 L58 94" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/></svg>' }
];

var state = {
  screen: "home",
  mode: null,
  muted: false,
  talkOn: true,
  soundOn: true,
  gestured: false,
  audioCreated: false,
  lastSpeech: "",
  promptSpeech: "",
  eqSpeech: "",
  buildSpeech: "",
  rounds: { forward: 0, back: 0, tens: 0, further: 0 },
  prevHopF: null, prevHopB: null, prevTensNumber: null, prevFurther: null,
  lastCharIdx: -1,
  lastTensKind: null,
  busy: false,
  round: null
};
window.__NL = { state: state, gen: NLGen, version: 1 };

/* ---------------- audio (after first tap only) ---------------- */
var actx = null, masterGain = null;
function initAudio() {
  if (actx) return;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    masterGain = actx.createGain();
    masterGain.gain.value = 0.5;
    masterGain.connect(actx.destination);
    state.audioCreated = true;
  } catch (e) { actx = null; }
}
function unlockAudio() {
  state.gestured = true;
  initAudio();
  if (actx && actx.state === "suspended") { try { actx.resume(); } catch (e) {} }
}
document.addEventListener("touchstart", unlockAudio, false);
document.addEventListener("pointerdown", unlockAudio, false);
document.addEventListener("mousedown", unlockAudio, false);

function tone(freqA, freqB, dur, type, vol, delay) {
  if (!actx || state.muted || !state.soundOn) return;
  try {
    var t0 = actx.currentTime + (delay || 0);
    var osc = actx.createOscillator(), g = actx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freqA, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.22, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(masterGain);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  } catch (e) {}
}
function sfxPop() { tone(520, 880, 0.12, "sine", 0.2, 0); }
function sfxBoing() { tone(340, 110, 0.26, "sine", 0.28, 0); tone(110, 300, 0.2, "sine", 0.2, 0.2); }
function sfxGentle() { tone(392, 330, 0.16, "triangle", 0.15, 0); tone(330, 294, 0.2, "triangle", 0.15, 0.15); }
function sfxCorrect() { var f = [523, 659, 784, 1047], i; for (i = 0; i < f.length; i++) tone(f[i], f[i], 0.22, "triangle", 0.22, i * 0.09); }
function sfxTapNumber(n) { tone(320 + n * 18, 420 + n * 18, 0.13, "triangle", 0.2, 0); }

/* ---------------- speech (guarded; silent play always works) ---------------- */
function cleanSpeech(t) {
  if (!t) return "";
  return String(t).replace(/\s+/g, " ").replace(/\s+([,.!?])/g, "$1").trim();
}
function speak(text) {
  text = cleanSpeech(text);
  if (!text) return;
  state.lastSpeech = text;
  if (state.muted || !state.talkOn) return;
  if (!state.gestured && !state.audioCreated) return;
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(text);
    u.rate = 0.92; u.pitch = 1.12;
    try { u.lang = "en-US"; } catch (e1) {}
    var voices = [], v = null, i;
    try { voices = window.speechSynthesis.getVoices() || []; } catch (e2) { voices = []; }
    for (i = 0; i < voices.length; i++) {
      if (/^en/i.test(voices[i].lang || "") && /female|zira|samantha|google us/i.test(voices[i].name || "")) { v = voices[i]; break; }
    }
    if (!v) { for (i = 0; i < voices.length; i++) { if (/^en/i.test(voices[i].lang || "")) { v = voices[i]; break; } } }
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
function stopSpeech() { try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch (e) {} }

/* ---------------- small DOM helpers ---------------- */
function mkEl(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = text;
  return e;
}
function clearEl(el) { while (el && el.firstChild) el.removeChild(el.firstChild); }
function wiggle(el) {
  if (!el || prefersReduced) return;
  el.classList.remove("wiggle");
  void el.offsetWidth;
  el.classList.add("wiggle");
  setTimeout(function () { el.classList.remove("wiggle"); }, 500);
}
function pulseTemp(el, ms) {
  if (!el) return;
  el.classList.add("hint-pulse");
  setTimeout(function () { el.classList.remove("hint-pulse"); }, ms || 1500);
}
function burstStars() {
  if (prefersReduced) return;
  var layer = $("burstLayer");
  if (!layer) return;
  var glyphs = ["\u2B50", "\u2728", "\uD83D\uDCA1"], i, s;
  for (i = 0; i < 16; i++) {
    s = mkEl("span", "burst-star", glyphs[i % glyphs.length]);
    s.style.left = (6 + Math.random() * 88) + "%";
    s.style.top = (Math.random() * 30) + "%";
    layer.appendChild(s);
  }
  setTimeout(function () { clearEl(layer); }, 1700);
}
function showPop(text) {
  var p = $("popNum");
  if (!p) return;
  p.textContent = text;
  p.classList.remove("show");
  void p.offsetWidth;
  p.classList.add("show");
}

/* ---------------- prompt + equation ---------------- */
function setPrompt(pics, text, speech) {
  var pp = $("promptPics"), pt = $("promptText");
  if (pp) pp.textContent = pics;
  if (pt) pt.textContent = text;
  state.promptSpeech = speech || text;
  if (speech) speak(speech);
}
function setEq(chips, speech) {
  var inner = $("eqInner");
  clearEl(inner);
  var i, c;
  for (i = 0; i < chips.length; i++) {
    c = chips[i];
    if (c.kind === "chip") inner.appendChild(mkEl("span", "eq-chip" + (c.cls ? " " + c.cls : ""), c.text));
    else if (c.kind === "arrow") inner.appendChild(mkEl("span", "eq-arrow", c.text));
    else if (c.kind === "lab") inner.appendChild(mkEl("span", "eq-lab", c.text));
    else if (c.kind === "dot") inner.appendChild(mkEl("span", "eq-dot" + (c.cls ? " " + c.cls : ""), ""));
  }
  if (speech) {
    state.eqSpeech = speech;
    var row = $("eqRow");
    if (row) row.setAttribute("aria-label", speech + ". Tap to hear again.");
  }
}

/* ---------------- characters ---------------- */
function pickChar() {
  var idx = 0;
  if (CHARS.length > 1) {
    do { idx = randInt(0, CHARS.length - 1); } while (idx === state.lastCharIdx);
  }
  state.lastCharIdx = idx;
  return CHARS[idx];
}
function pickCharPair() {
  var a = pickChar(), b = pickChar();
  while (b.id === a.id) b = pickChar();
  return [a, b];
}

/* ---------------- the line ---------------- */
function pctOf(v, bound) { return 6 + (v / bound) * 88; }
function xOf(v, bound) { return 60 + (v / bound) * 880; }
function svgEl(name, attrs) {
  var e = document.createElementNS(SVGNS, name), k;
  if (attrs) { for (k in attrs) { if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]); } }
  return e;
}
var lineArcsG = null;

function renderLine(bound, kind) {
  var svg = $("lineSvg"), layer = $("tickLayer");
  clearEl(svg); clearEl(layer);
  svg.setAttribute("viewBox", "0 0 1000 240");
  var i, v, x, t;
  /* main track */
  svg.appendChild(svgEl("rect", { x: 56, y: 161, width: 888, height: 9, rx: 4, fill: "#8a5a33" }));
  if (kind === "back") {
    svg.appendChild(svgEl("polygon", { points: "52,158 52,174 34,166", fill: "#118ab2" }));
  } else {
    svg.appendChild(svgEl("polygon", { points: "948,158 948,174 966,166", fill: "#ef476f" }));
  }
  if (bound === 20) {
    for (v = 0; v <= 20; v++) {
      x = xOf(v, 20);
      var big = (v % 5 === 0);
      svg.appendChild(svgEl("line", { x1: x, y1: big ? 146 : 152, x2: x, y2: 176, stroke: big ? "#ea580c" : "#64748b", "stroke-width": big ? 5 : 3, "stroke-linecap": "round" }));
      t = svgEl("text", { x: x, y: 208, "text-anchor": "middle", "font-size": 27, "font-weight": "bold", fill: big ? "#9a3412" : "#334155" });
      t.textContent = String(v);
      svg.appendChild(t);
      var btn = mkEl("button", "tick-btn", "");
      btn.type = "button";
      btn.style.left = pctOf(v, 20) + "%";
      btn.style.marginLeft = "-24px";
      btn.setAttribute("data-tick", String(v));
      btn.setAttribute("aria-label", word(v));
      (function (val) {
        btn.addEventListener("click", function () { onLineTap20(val); });
      })(v);
      layer.appendChild(btn);
    }
  } else {
    /* tens houses + fine ticks */
    for (v = 0; v <= 100; v++) {
      x = xOf(v, 100);
      if (v % 10 === 0) {
        var g = svgEl("g", {});
        g.appendChild(svgEl("polygon", { points: (x - 27) + ",106 " + (x + 27) + ",106 " + x + ",84", fill: "#ef476f" }));
        g.appendChild(svgEl("rect", { x: x - 23, y: 106, width: 46, height: 36, rx: 8, fill: "#ede9fe", stroke: "#7c3aed", "stroke-width": 3 }));
        g.appendChild(svgEl("rect", { x: x - 7, y: 120, width: 14, height: 22, rx: 3, fill: "#7c3aed", opacity: 0.55 }));
        svg.appendChild(g);
        t = svgEl("text", { x: x, y: 208, "text-anchor": "middle", "font-size": 30, "font-weight": "bold", fill: "#5b21b6" });
        t.textContent = String(v);
        svg.appendChild(t);
      } else if (v % 5 === 0) {
        svg.appendChild(svgEl("line", { x1: x, y1: 150, x2: x, y2: 172, stroke: "#64748b", "stroke-width": 3, "stroke-linecap": "round" }));
      } else {
        svg.appendChild(svgEl("line", { x1: x, y1: 156, x2: x, y2: 170, stroke: "#a8bdd0", "stroke-width": 2 }));
      }
    }
    for (i = 0; i <= 9; i++) {
      var seg = mkEl("button", "seg-btn", "");
      seg.type = "button";
      seg.style.left = pctOf(i * 10, 100) + "%";
      seg.style.width = (88 / 10) + "%";
      seg.setAttribute("data-seg", String(i));
      seg.setAttribute("aria-label", "Between " + word(i * 10) + " and " + word(i * 10 + 10));
      (function (s, b) {
        b.addEventListener("click", function () { onSegmentTap(s, b); });
      })(i, seg);
      layer.appendChild(seg);
    }
  }
  lineArcsG = svgEl("g", { id: "arcG" });
  svg.appendChild(lineArcsG);
}
function drawArc(fromV, toV, bound, back) {
  if (!lineArcsG) return;
  var x1 = xOf(fromV, bound), x2 = xOf(toV, bound), mid = (x1 + x2) / 2;
  var p = svgEl("path", {
    d: "M" + x1 + " 158 Q" + mid + " 104 " + x2 + " 158",
    fill: "none", stroke: back ? "#0284c7" : "#059669", "stroke-width": 6,
    "stroke-linecap": "round", "stroke-dasharray": "1 13", "class": "arc-path"
  });
  lineArcsG.appendChild(p);
}

/* ---------------- controls builders ---------------- */
function clearControls() { clearEl($("controlRow")); }
function makeBigBtn(cls, sub, lab, handler) {
  var b = mkEl("button", "big-btn " + cls, "");
  b.type = "button";
  var s = mkEl("span", "big-sub");
  if (typeof sub === "string") s.textContent = sub; else if (sub) s.appendChild(sub);
  b.appendChild(s);
  if (lab) b.appendChild(mkEl("span", "big-lab", lab));
  b.addEventListener("click", handler);
  return b;
}
function makeDots(n) {
  var d = mkEl("span", "choice-dots", ""), i;
  for (i = 0; i < n; i++) d.appendChild(mkEl("i", "", ""));
  return d;
}
function makeRodBar() {
  var bar = mkEl("div", "rod-bar", ""), i;
  for (i = 0; i < 10; i++) bar.appendChild(mkEl("i", "", ""));
  return bar;
}
function makeMiniRod() {
  var r = mkEl("span", "mini-rod", ""), i;
  for (i = 0; i < 10; i++) r.appendChild(mkEl("i", "", ""));
  return r;
}
function makeMiniBuild(tens, ones) {
  var wrap = mkEl("span", "choice-build", ""), i;
  for (i = 0; i < tens; i++) wrap.appendChild(makeMiniRod());
  if (ones > 0) {
    var g = mkEl("span", "choice-mini-ones", "");
    for (i = 0; i < ones; i++) g.appendChild(mkEl("i", "", ""));
    wrap.appendChild(g);
  }
  if (tens === 0 && ones === 0) wrap.textContent = "0";
  return wrap;
}
function makeBuildEl(tens, ones) {
  var root = mkEl("div", "rod-row", ""), i;
  if (tens === 0 && ones === 0) {
    root.appendChild(mkEl("span", "build-empty", "Tap TEN or ONE!"));
    return root;
  }
  if (tens > 0) {
    var col = mkEl("div", "rod-col", "");
    for (i = 0; i < tens; i++) col.appendChild(makeRodBar());
    root.appendChild(col);
    root.appendChild(mkEl("span", "build-lab", tens + (tens === 1 ? " ten" : " tens")));
  }
  if (ones > 0) {
    var g = mkEl("div", "ones-group", "");
    for (i = 0; i < ones; i++) g.appendChild(mkEl("span", "one-sq", ""));
    root.appendChild(g);
    root.appendChild(mkEl("span", "build-lab", ones + (ones === 1 ? " one" : " ones")));
  }
  return root;
}
function refreshBuildArea(tens, ones) {
  var inner = $("buildInner");
  clearEl(inner);
  inner.appendChild(makeBuildEl(tens, ones));
}
function showAgain() {
  clearControls();
  var b = makeBigBtn("again-btn", "\u27A1\uFE0F", "Again!", function () {
    if (state.busy) return;
    sfxPop();
    startMode(state.mode);
  });
  b.setAttribute("aria-label", "Again, a new round");
  $("controlRow").appendChild(b);
  pulseTemp(b, 1600);
}
function showListenBtn() {
  clearControls();
  var b = makeBigBtn("listen-btn", "\uD83D\uDD0A", "Hear again", function () {
    sfxPop();
    speak(state.promptSpeech);
  });
  b.setAttribute("aria-label", "Hear the clue again");
  $("controlRow").appendChild(b);
}
function showChoiceCards(values, buildSub, handler) {
  clearControls();
  var row = $("controlRow"), i;
  for (i = 0; i < values.length; i++) {
    (function (val) {
      var b = mkEl("button", "choice-card", "");
      b.type = "button";
      b.setAttribute("data-value", String(val));
      b.setAttribute("aria-label", word(val));
      b.appendChild(mkEl("span", "choice-num", String(val)));
      if (buildSub) b.appendChild(buildSub(val));
      b.addEventListener("click", function () { handler(val, b); });
      row.appendChild(b);
    })(values[i]);
  }
}

/* ---------------- navigation ---------------- */
var TITLES = {
  home: ["\uD83D\uDC38", "Number Line Hop!"],
  forward: ["\uD83D\uDC38\u27A1\uFE0F", "Hop Forward"],
  back: ["\uD83D\uDC30\u2B05\uFE0F", "Hop Back"],
  tens: ["\uD83C\uDFE0", "Tens and Ones"],
  further: ["\uD83D\uDE80", "Which is Further?"]
};
function showScreen(name) {
  state.screen = name;
  $("screen-home").classList.toggle("active", name === "home");
  $("screen-game").classList.toggle("active", name === "game");
  var t = TITLES[name] || TITLES.home;
  $("stationTitleIcon").textContent = t[0];
  $("stationTitleText").textContent = t[1];
  if (name !== "game") stopSpeech();
}
function levelFor(mode) {
  var done = state.rounds[mode] || 0;
  var lv = Math.floor(done / 3);
  return lv > 2 ? 2 : lv;
}
function decompositionSpeech(tens, ones) {
  var tWord = tens === 0 ? "" : (tens === 1 ? "one ten" : word(tens) + " tens");
  var oWord = ones === 0 ? "no ones" : (ones === 1 ? "one one" : word(ones) + " ones");
  if (!tWord) return oWord;
  return tWord + " and " + oWord;
}

/* ---------------- hop modes ---------------- */
function startHop(dir) {
  var mode = dir > 0 ? "forward" : "back";
  var lvl = levelFor(mode), gen;
  var prev = dir > 0 ? state.prevHopF : state.prevHopB;
  gen = dir > 0 ? NLGen.genHopForward(Math.random, lvl, prev) : NLGen.genHopBack(Math.random, lvl, prev);
  if (dir > 0) state.prevHopF = gen.key; else state.prevHopB = gen.key;
  var ch = pickChar();
  state.mode = mode;
  state.round = {
    mode: mode, dir: dir, start: gen.start, steps: gen.steps, landing: gen.landing,
    choices: gen.choices, pos: gen.start, hopsDone: 0, trail: [gen.start],
    phase: "hop", char: ch, level: lvl
  };
  showScreen("game");
  $("stationTitleIcon").textContent = (dir > 0 ? TITLES.forward : TITLES.back)[0];
  $("stationTitleText").textContent = (dir > 0 ? TITLES.forward : TITLES.back)[1];
  $("buildArea").hidden = true;
  $("eqRow").hidden = false;
  $("charBtnA").hidden = true;
  $("charBtnB").hidden = true;
  clearEl($("burstLayer"));
  renderLine(20, dir > 0 ? "forward" : "back");
  var art = $("hopperArt");
  art.innerHTML = ch.svg;
  var hb = $("hopperBtn");
  hb.hidden = false;
  hb.classList.toggle("flip", dir < 0);
  hb.classList.remove("celebrate");
  hb.style.transform = "";
  hb.style.left = pctOf(gen.start, 20) + "%";
  $("hopperNum").textContent = String(gen.start);
  var dots = repeatStr("\u25CF", gen.steps);
  var text = dir > 0
    ? "Start at " + gen.start + ". Hop " + gen.steps + " more!"
    : "Start at " + gen.start + ". Hop " + gen.steps + " back!";
  var speech = dir > 0
    ? "Start at " + word(gen.start) + ". Hop " + word(gen.steps) + " more! Tap HOP!"
    : "Start at " + word(gen.start) + ". Hop " + word(gen.steps) + " back! Tap HOP!";
  setPrompt(ch.emoji + " " + dots + " " + (dir > 0 ? "\u27A1\uFE0F" : "\u2B05\uFE0F"), text, speech);
  refreshHopEq();
  var hopBtn = makeBigBtn(dir > 0 ? "" : "back-btn", ch.emoji + " HOP! " + (dir > 0 ? "\u27A1\uFE0F" : "\u2B05\uFE0F"), "Tap!", function () { doHop(); });
  hopBtn.setAttribute("aria-label", "Hop");
  clearControls();
  $("controlRow").appendChild(hopBtn);
  state.round.hopBtn = hopBtn;
  pulseTemp(hopBtn, 2200);
}
function refreshHopEq() {
  var r = state.round;
  if (!r) return;
  var chips = [{ kind: "chip", text: String(r.start), cls: "big" }];
  chips.push({ kind: "arrow", text: r.dir > 0 ? "\u27A1" : "\u2B05" });
  var i;
  for (i = 1; i < r.trail.length; i++) chips.push({ kind: "chip", text: String(r.trail[i]) });
  var remaining = r.steps - r.hopsDone;
  for (i = 0; i < remaining; i++) chips.push({ kind: "dot" });
  if (r.phase === "done") {
    chips = [
      { kind: "chip", text: String(r.start), cls: "big" },
      { kind: "arrow", text: r.dir > 0 ? "+" + r.steps : "\u2212" + r.steps },
      { kind: "chip", text: String(r.landing), cls: "hl big" }
    ];
  }
  setEq(chips, r.dir > 0
    ? word(r.start) + " and " + word(r.steps) + " more is " + word(r.landing) + "."
    : word(r.start) + ", hop back " + word(r.steps) + ", is " + word(r.landing) + ".");
}
function animateHopper(fromV, toV, bound, done) {
  var btn = $("hopperBtn");
  var from = pctOf(fromV, bound);
  function finish() {
    btn.style.left = pctOf(toV, bound) + "%";
    btn.style.transform = "";
    done();
  }
  if (prefersReduced || !window.requestAnimationFrame) {
    setTimeout(finish, prefersReduced ? 30 : 60);
    return;
  }
  var startT = Date.now(), dur = 480;
  function step() {
    var t = (Date.now() - startT) / dur;
    if (t > 1) t = 1;
    var eased = 1 - Math.pow(1 - t, 2);
    btn.style.left = (from + (pctOf(toV, bound) - from) * eased) + "%";
    btn.style.transform = "translateY(" + (-Math.sin(Math.PI * t) * 44) + "px)";
    if (t < 1) window.requestAnimationFrame(step);
    else finish();
  }
  window.requestAnimationFrame(step);
}
function doHop() {
  var r = state.round;
  if (!r || r.phase !== "hop" || state.busy) return;
  state.busy = true;
  var from = r.pos, to = r.pos + r.dir;
  drawArc(from, to, 20, r.dir < 0);
  sfxBoing();
  animateHopper(from, to, 20, function () {
    r.pos = to;
    r.hopsDone++;
    r.trail.push(to);
    $("hopperNum").textContent = String(to);
    showPop(String(to));
    tone(300 + to * 24, 420 + to * 24, 0.14, "triangle", 0.2, 0);
    speak(word(to));
    refreshHopEq();
    state.busy = false;
    if (r.hopsDone >= r.steps) {
      r.phase = "choosing";
      setTimeout(function () { presentHopChoices(); }, 600);
    } else if (r.hopBtn) {
      pulseTemp(r.hopBtn, 1400);
    }
  });
}
function presentHopChoices() {
  var r = state.round;
  if (!r || r.phase !== "choosing") return;
  r.phase = "choose";
  var qText = "Where will " + r.char.name + " land?";
  r.questionSpeech = "Where did " + r.char.name + " land?";
  setPrompt(r.char.emoji + " \u2753", qText, r.questionSpeech);
  showChoiceCards(r.choices, function (val) { return makeDots(val); }, function (val, btn) { onHopChoice(val, btn); });
}
function onHopChoice(val, btn) {
  var r = state.round;
  if (!r || r.phase !== "choose" || state.busy) return;
  if (val === r.landing) {
    r.phase = "done";
    state.rounds[r.mode]++;
    btn.classList.add("correct");
    sfxCorrect();
    burstStars();
    showPop(String(r.landing));
    var hb = $("hopperBtn");
    hb.classList.add("celebrate");
    setTimeout(function () { hb.classList.remove("celebrate"); }, 1700);
    var text, speech;
    if (r.dir > 0) {
      text = "Yes! " + r.start + " and " + r.steps + " more is " + r.landing + "!";
      speech = "Yes! " + capWord(word(r.start)) + " and " + word(r.steps) + " more is " + word(r.landing) + "! Great hopping!";
    } else {
      text = "Yes! " + r.start + " hop back " + r.steps + " is " + r.landing + "!";
      speech = "Yes! " + capWord(word(r.start)) + " hop back " + word(r.steps) + " is " + word(r.landing) + "! Great hopping!";
    }
    setPrompt("\u2B50 \uD83C\uDF89 " + r.char.emoji, text, speech);
    refreshHopEq();
    showAgain();
  } else {
    sfxGentle();
    wiggle(btn);
    var wrap = $("lineWrap");
    wrap.classList.add("pulse-path");
    setTimeout(function () { wrap.classList.remove("pulse-path"); }, 1450);
    pulseTemp($("eqRow"), 1450);
    setPrompt(r.char.emoji + " " + repeatStr("\u25CF", r.steps) + " \u2753",
      "Where will " + r.char.name + " land?", null);
    speak(r.questionSpeech);
  }
}

/* ---------------- tens and ones ---------------- */
function startTens() {
  var lvl = levelFor("tens");
  var g = NLGen.genTensNumber(Math.random, lvl, state.prevTensNumber);
  state.prevTensNumber = g.number;
  var kind = Math.random() < 0.5 ? "build" : "read";
  state.lastTensKind = kind;
  state.mode = "tens";
  state.round = {
    mode: "tens", kind: kind, number: g.number, tens: g.tens, ones: g.ones,
    word: g.word, choices: g.choices,
    builtTens: 0, builtOnes: 0, phase: kind, level: lvl, btns: {}
  };
  showScreen("game");
  $("stationTitleIcon").textContent = TITLES.tens[0];
  $("stationTitleText").textContent = TITLES.tens[1];
  $("hopperBtn").hidden = true;
  $("charBtnA").hidden = true;
  $("charBtnB").hidden = true;
  $("eqRow").hidden = true; /* tens mode: prompt + build area carry the numbers; saves vertical room */
  $("buildArea").hidden = false;
  clearEl($("burstLayer"));
  renderLine(100, "tens");
  var r = state.round;
  if (kind === "read") {
    refreshBuildArea(r.tens, r.ones);
    var decomp = decompositionSpeech(r.tens, r.ones);
    state.buildSpeech = capWord(r.word) + "! " + capWord(decomp) + ".";
    setPrompt("\uD83C\uDFE0 \u2753", "What number is this?", "What number is this? Tap the number!");
    setEq([
      { kind: "chip", text: String(r.tens), cls: "big" }, { kind: "lab", text: "tens" },
      { kind: "arrow", text: "+" },
      { kind: "chip", text: String(r.ones), cls: "big" }, { kind: "lab", text: "ones" }
    ], capWord(decomp) + ".");
    showChoiceCards(r.choices, function (val) {
      return makeMiniBuild(Math.floor(val / 10), val % 10);
    }, function (val, btn) { onTensChoice(val, btn); });
  } else {
    refreshBuildArea(0, 0);
    state.buildSpeech = "Make " + r.word + " with tens and ones!";
    setPrompt("\uD83C\uDFE0 \uD83D\uDD1F 1\uFE0F\u20E3", "Make " + r.number + "!",
      "Make " + r.word + "! Tap a ten rod, then ones!");
    refreshBuildEq();
    clearControls();
    var tenBtn = makeBigBtn("ten-btn", makeRodBar(), "TEN +", function () { onBuildTap("ten", tenBtn); });
    tenBtn.setAttribute("aria-label", "Add one ten rod");
    var oneBtn = makeBigBtn("one-btn", "\uD83D\uDFE6", "ONE +", function () { onBuildTap("one", oneBtn); });
    oneBtn.setAttribute("aria-label", "Add one one");
    var undoBtn = makeBigBtn("undo-btn", "\u21A9\uFE0F", "Take away", function () { onBuildTap("undo", undoBtn); });
    undoBtn.setAttribute("aria-label", "Take one away");
    var checkBtn = makeBigBtn("check-btn", "\uD83D\uDC40", "Show on line!", function () { onBuildCheck(checkBtn); });
    checkBtn.setAttribute("aria-label", "Show my number on the line");
    var row = $("controlRow");
    row.appendChild(tenBtn); row.appendChild(oneBtn); row.appendChild(undoBtn); row.appendChild(checkBtn);
    r.btns.ten = tenBtn; r.btns.one = oneBtn; r.btns.undo = undoBtn; r.btns.check = checkBtn;
    pulseTemp(tenBtn, 2200);
  }
}
function builtValue(r) { return r.builtTens * 10 + r.builtOnes; }
function refreshBuildEq() {
  var r = state.round;
  if (!r) return;
  var done = r.phase === "done";
  setEq([
    { kind: "lab", text: "Make" },
    { kind: "chip", text: String(r.number), cls: done ? "hl big" : "big" },
    { kind: "arrow", text: "=" },
    { kind: "chip", text: String(builtValue(r)), cls: done ? "hl" : "" },
    { kind: "lab", text: r.builtTens + "/" + r.tens + " tens, " + r.builtOnes + "/" + r.ones + " ones" }
  ], "Make " + r.word + ". That is " + decompositionSpeech(r.tens, r.ones) + ".");
}
function onBuildTap(which, btn) {
  var r = state.round;
  if (!r || r.phase !== "build" || state.busy) return;
  if (which === "ten") {
    if (r.builtTens >= 10) { wiggle(btn); sfxGentle(); speak("That is lots of tens!"); return; }
    r.builtTens++;
    sfxPop();
    speak(r.builtTens === 1 ? "One ten! Ten!" : word(r.builtTens) + " tens! " + word(r.builtTens * 10) + "!");
  } else if (which === "one") {
    if (r.builtOnes >= 9) { wiggle(btn); sfxGentle(); speak("Nine ones is nearly another ten!"); return; }
    r.builtOnes++;
    sfxPop();
    speak(word(r.builtOnes) + (r.builtOnes === 1 ? " one!" : " ones!"));
  } else {
    if (r.builtOnes > 0) r.builtOnes--;
    else if (r.builtTens > 0) r.builtTens--;
    else { wiggle(btn); return; }
    tone(700, 420, 0.14, "triangle", 0.2, 0);
    speak(word(builtValue(r)) + "!");
  }
  refreshBuildArea(r.builtTens, r.builtOnes);
  refreshBuildEq();
  state.buildSpeech = "You made " + word(builtValue(r)) + ": " + decompositionSpeech(r.builtTens, r.builtOnes) + ".";
}
function onBuildCheck(btn) {
  var r = state.round;
  if (!r || r.phase !== "build" || state.busy) return;
  if (builtValue(r) !== r.number) {
    sfxGentle();
    wiggle(btn);
    var hint = capWord(r.word) + " is " + decompositionSpeech(r.tens, r.ones) + ".";
    if (r.builtTens !== r.tens) pulseTemp(r.btns.ten, 1600);
    if (r.builtOnes !== r.ones) pulseTemp(r.btns.one, 1600);
    setPrompt("\uD83C\uDFE0", "Make " + r.number + "!", null);
    speak(hint + " Count your tens and ones!");
    return;
  }
  r.phase = "place";
  sfxCorrect();
  var where = r.ones === 0
    ? r.word + " is right at " + word(r.tens * 10) + "! Tap the " + word(r.tens * 10) + " house!"
    : "Tap where " + r.word + " lives, between " + word(r.tens * 10) + " and " + word(r.tens * 10 + 10) + "!";
  setPrompt("\uD83C\uDFE0 \uD83D\uDC48", "Tap where " + r.number + " lives!", "Great! " + capWord(where));
  state.buildSpeech = capWord(r.word) + ": " + decompositionSpeech(r.tens, r.ones) + ".";
  showListenBtn();
}
function onTensChoice(val, btn) {
  var r = state.round;
  if (!r || r.phase !== "read" || state.busy) return;
  if (val === r.number) {
    finishTensRound(btn);
  } else {
    sfxGentle();
    wiggle(btn);
    pulseTemp($("buildArea"), 1500);
    speak("Look at the rods! " + capWord(decompositionSpeech(r.tens, r.ones)) + ". How many is that?");
  }
}
function finishTensRound(btn) {
  var r = state.round;
  r.phase = "done";
  state.rounds.tens++;
  if (btn) btn.classList.add("correct");
  sfxCorrect();
  burstStars();
  showPop(String(r.number));
  var decomp = decompositionSpeech(r.tens, r.ones);
  setPrompt("\u2B50 \uD83C\uDF89 \uD83C\uDFE0",
    "Yes! " + r.number + " is " + r.tens + " tens and " + r.ones + " ones!",
    "Yes! " + capWord(r.word) + "! " + capWord(decomp) + "!");
  setEq([
    { kind: "chip", text: String(r.number), cls: "hl big" },
    { kind: "arrow", text: "=" },
    { kind: "chip", text: String(r.tens), cls: "hl" }, { kind: "lab", text: "tens" },
    { kind: "arrow", text: "+" },
    { kind: "chip", text: String(r.ones), cls: "hl" }, { kind: "lab", text: "ones" }
  ], capWord(r.word) + " is " + decomp + ".");
  var layer = $("tickLayer"), i, kids = layer.children;
  for (i = 0; i < kids.length; i++) {
    if (kids[i].getAttribute("data-seg") === String(NLGen.segmentFor(r.number))) {
      kids[i].classList.add("correct-seg");
    }
  }
  showAgain();
}
function onSegmentTap(seg, btn) {
  var r = state.round;
  if (!r || r.mode !== "tens") {
    speak("Between " + word(seg * 10) + " and " + word(seg * 10 + 10) + "!");
    showPop(String(seg * 10));
    sfxTapNumber(seg * 10);
    return;
  }
  if (r.phase === "place") {
    if (NLGen.segmentAccepts(r.number, seg)) {
      btn.classList.add("correct-seg");
      finishTensRound(null);
    } else {
      sfxGentle();
      wiggle(btn);
      var layer = $("tickLayer"), i, kids = layer.children, correctBtn = null;
      for (i = 0; i < kids.length; i++) {
        if (kids[i].getAttribute("data-seg") === String(NLGen.segmentFor(r.number))) correctBtn = kids[i];
      }
      pulseTemp(correctBtn, 1800);
      if (r.ones === 0) {
        speak(r.word + " is right at " + word(r.tens * 10) + ". Tap again!");
      } else {
        speak(r.word + " lives between " + word(r.tens * 10) + " and " + word(r.tens * 10 + 10) + ". Tap again!");
      }
    }
    return;
  }
  speak("Between " + word(seg * 10) + " and " + word(seg * 10 + 10) + "!");
  showPop(String(seg * 10));
  sfxTapNumber(seg * 10);
}

/* ---------------- which is further ---------------- */
function placeCharBtn(btn, ch, val, bound) {
  btn.querySelector(".char-art").innerHTML = ch.svg;
  btn.querySelector(".char-num").textContent = String(val);
  btn.style.left = pctOf(val, bound) + "%";
  btn.classList.remove("celebrate", "flip");
  btn.hidden = false;
}
function startFurther() {
  var lvl = levelFor("further");
  var g = NLGen.genFurther(Math.random, lvl, state.prevFurther);
  state.prevFurther = g.key;
  var pair = pickCharPair();
  state.mode = "further";
  state.round = {
    mode: "further", bound: g.bound, a: g.a, b: g.b, further: g.further, nearer: g.nearer,
    chars: pair, phase: "further", level: lvl
  };
  showScreen("game");
  $("stationTitleIcon").textContent = TITLES.further[0];
  $("stationTitleText").textContent = TITLES.further[1];
  $("hopperBtn").hidden = true;
  $("buildArea").hidden = true;
  $("eqRow").hidden = false;
  clearEl($("burstLayer"));
  renderLine(g.bound, "further");
  placeCharBtn($("charBtnA"), pair[0], g.a, g.bound);
  placeCharBtn($("charBtnB"), pair[1], g.b, g.bound);
  var r = state.round;
  setPrompt(pair[0].emoji + " \u2194\uFE0F " + pair[1].emoji + " \u2753",
    "Which friend is further along?",
    "Which friend is further along? Tap a friend!");
  setEq([
    { kind: "chip", text: pair[0].emoji + " " + g.a, cls: "big" },
    { kind: "arrow", text: "\u2194\uFE0F" },
    { kind: "chip", text: pair[1].emoji + " " + g.b, cls: "big" }
  ], pair[0].name + " is at " + word(g.a) + ". " + pair[1].name + " is at " + word(g.b) + ". Which is further along?");
  showListenBtn();
  pulseTemp($("charBtnA"), 1600);
  setTimeout(function () { pulseTemp($("charBtnB"), 1600); }, 350);
}
function onFurtherTap(which) {
  var r = state.round;
  if (!r || r.phase !== "further" || state.busy) return;
  var btn = which === "a" ? $("charBtnA") : $("charBtnB");
  var val = which === "a" ? r.a : r.b;
  if (val === r.further) {
    r.phase = "done";
    state.rounds.further++;
    btn.classList.add("celebrate");
    sfxCorrect();
    burstStars();
    showPop(String(r.further));
    setPrompt("\u2B50 \uD83C\uDF89", "Yes! " + r.further + " is further than " + r.nearer + "!",
      "Yes! " + capWord(word(r.further)) + " is further than " + word(r.nearer) + "!");
    var chipsA = { kind: "chip", text: r.chars[0].emoji + " " + r.a, cls: r.a === r.further ? "hl big" : "big" };
    var chipsB = { kind: "chip", text: r.chars[1].emoji + " " + r.b, cls: r.b === r.further ? "hl big" : "big" };
    setEq([chipsA, { kind: "arrow", text: "\u2194\uFE0F" }, chipsB],
      word(r.further) + " is further than " + word(r.nearer) + ".");
    showAgain();
  } else {
    sfxGentle();
    wiggle(btn);
    var otherBtn = which === "a" ? $("charBtnB") : $("charBtnA");
    pulseTemp(otherBtn, 1800);
    showPop(String(val));
    speak(capWord(word(val)) + " is not as far. Which is further along?");
  }
}

/* ---------------- line tap (0-20 ticks) ---------------- */
function onLineTap20(v) {
  var r = state.round;
  if (state.busy) return;
  if (r && r.phase === "hop" && v === r.pos + r.dir) { doHop(); return; }
  showPop(String(v));
  sfxTapNumber(v);
  speak(word(v) + "!");
}

/* ---------------- mode entry ---------------- */
function startMode(mode) {
  state.busy = false;
  if (mode === "forward") startHop(1);
  else if (mode === "back") startHop(-1);
  else if (mode === "tens") startTens();
  else if (mode === "further") startFurther();
}

/* ---------------- top bar + home + parents ---------------- */
$("homeBtn").addEventListener("click", function () {
  sfxPop();
  state.round = null;
  showScreen("home");
  $("homePromptText").textContent = "Tap a picture to play!";
  speak("Tap a picture to play!");
});
$("speakBtn").addEventListener("click", function () {
  sfxPop();
  if (state.screen === "home") speak("Tap a picture to play!");
  else speak(state.promptSpeech || state.lastSpeech);
});
$("muteBtn").addEventListener("click", function () {
  state.muted = !state.muted;
  var b = $("muteBtn");
  b.textContent = state.muted ? "\uD83D\uDD07" : "\uD83D\uDD0A";
  b.setAttribute("aria-pressed", state.muted ? "true" : "false");
  b.setAttribute("aria-label", state.muted ? "Sound back on" : "Sound off");
  if (state.muted) stopSpeech();
  else { sfxPop(); speak(state.promptSpeech || state.lastSpeech); }
});
$("homePrompt").addEventListener("click", function () { sfxPop(); speak("Tap a picture to play! Tap a picture to hop!"); });
var modeBtns = document.querySelectorAll(".mode-btn");
var mi;
for (mi = 0; mi < modeBtns.length; mi++) {
  (function (btn) {
    btn.addEventListener("click", function () {
      sfxPop();
      startMode(btn.getAttribute("data-mode"));
    });
  })(modeBtns[mi]);
}
$("promptBtn").addEventListener("click", function () {
  sfxPop();
  speak(state.promptSpeech);
});
$("eqRow").addEventListener("click", function () {
  sfxPop();
  speak(state.eqSpeech || state.promptSpeech);
});
$("buildArea").addEventListener("click", function () {
  unlockAudio();
  sfxPop();
  speak(state.buildSpeech || state.promptSpeech);
});
$("buildArea").addEventListener("keydown", function (e) {
  if (e.keyCode === 13 || e.keyCode === 32) { sfxPop(); speak(state.buildSpeech || state.promptSpeech); }
});
$("hopperBtn").addEventListener("click", function () {
  var r = state.round;
  sfxTapNumber(r ? r.pos : 0);
  if (r) speak(word(r.pos) + "!");
});
$("charBtnA").addEventListener("click", function () { onFurtherTap("a"); });
$("charBtnB").addEventListener("click", function () { onFurtherTap("b"); });

$("parentsBtn").addEventListener("click", function () {
  sfxPop();
  $("parentsPanel").hidden = false;
});
$("closeParentsBtn").addEventListener("click", function () {
  sfxPop();
  $("parentsPanel").hidden = true;
});
$("talkBtn").addEventListener("click", function () {
  state.talkOn = !state.talkOn;
  this.setAttribute("aria-pressed", state.talkOn ? "true" : "false");
  if (!state.talkOn) stopSpeech(); else speak("Talking on!");
});
$("soundBtn").addEventListener("click", function () {
  state.soundOn = !state.soundOn;
  this.setAttribute("aria-pressed", state.soundOn ? "true" : "false");
  sfxPop();
});

/* init */
try { if ("speechSynthesis" in window) window.speechSynthesis.getVoices(); } catch (e) {}

/* ================================================================
   iOS 10 / Safari 10.1 bridge (adapted from kids-physics-logic pass 2).
   Sloppy-tap rule: NO distance/duration budget. A tap fires iff the
   touch ENDS (re-hit-tested via elementFromPoint, resolved through
   SVG/text children) on the same interactive element it started on.
   touchmove is blocked on the play surface to stop scroll/bounce.
   Visible height: --app-height = innerHeight minus the 144px iPad
   Safari bar reserve (standalone excluded), with vp-short classes.
   ================================================================ */
(function () {
  function manualMatch(el, sel) {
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
  function nearestInteractive(el) {
    var narratable = null;
    while (el && el.nodeType === 1) {
      if (elMatches(el, "button")) return el;
      if (!narratable && (elMatches(el, "[data-narrate]"))) narratable = el;
      el = el.parentNode;
    }
    return narratable;
  }
  var supEl = null, supUntil = 0, supManualDone = false;
  document.addEventListener("click", function (e) {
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
      var ev = document.createEvent("MouseEvents");
      ev.initMouseEvent("click", true, true, window, 0, 0, 0, 0, 0, false, false, false, false, 0, null);
      el.dispatchEvent(ev);
    } catch (err) {}
  }
  function fireTap(el) {
    supEl = el; supUntil = Date.now() + 1000; supManualDone = false;
    try { dispatchClick(el); } catch (err) {}
    supManualDone = true;
    window.setTimeout(function () { if (Date.now() > supUntil) supEl = null; }, 1100);
  }
  var touchStart = null;
  document.addEventListener("touchstart", function (e) {
    try {
      var t = e.touches && e.touches[0];
      touchStart = t ? { x: t.clientX, y: t.clientY, time: Date.now(), el: nearestInteractive(e.target) } : null;
    } catch (err) { touchStart = null; }
  }, false);
  document.addEventListener("touchcancel", function () { touchStart = null; }, false);
  document.addEventListener("touchend", function (e) {
    if (!touchStart) return;
    var t = e.changedTouches && e.changedTouches[0];
    var start = touchStart;
    touchStart = null;
    if (!start.el || start.el.disabled) return;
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
  document.addEventListener("touchmove", function (e) {
    if (e.preventDefault) e.preventDefault();
  }, false);
  document.addEventListener("gesturestart", function (e) { if (e.preventDefault) e.preventDefault(); });
  function visibleHeight() {
    var h = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
    if (!h) return 0;
    var ua = navigator.userAgent || "";
    var isIPadSafari = /iPad/.test(ua) && /Safari\//.test(ua) && !/CriOS|FxiOS/.test(ua) && !navigator.standalone;
    if (isIPadSafari) h -= 144;
    return h > 200 ? h : window.innerHeight || h;
  }
  function setAppHeight() {
    var h = visibleHeight();
    if (!h) return;
    try { document.documentElement.style.setProperty("--app-height", h + "px"); } catch (err) {}
    var app = document.getElementById("app");
    if (app) app.style.height = h + "px";
    var cls = document.documentElement.classList;
    if (cls) {
      if (h <= 700) cls.add("vp-short"); else cls.remove("vp-short");
      if (h <= 560) cls.add("vp-veryshort"); else cls.remove("vp-veryshort");
    }
  }
  setAppHeight();
  window.addEventListener("resize", setAppHeight, false);
  window.addEventListener("orientationchange", function () {
    window.setTimeout(setAppHeight, 60);
    window.setTimeout(setAppHeight, 350);
    window.setTimeout(setAppHeight, 900);
  }, false);
  window.addEventListener("load", setAppHeight, false);
  document.addEventListener("DOMContentLoaded", setAppHeight, false);
  window.setTimeout(setAppHeight, 400);
  window.setTimeout(setAppHeight, 1000);
})();
