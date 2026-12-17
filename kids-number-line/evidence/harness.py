#!/usr/bin/env python3
"""Headless-Chrome (Playwright) verification for Number Line Hop over file://.

Environment forces the hard baseline: PointerEvent deleted, legacy-gap
class forced, no native click synthesis relied on (all sloppy taps below
are synthetic touch sequences handled only by the page touch bridge),
speechSynthesis replaced by a spy. Sloppy taps: 40px-wander, 1200ms-hold,
combined wander+hold, corner, edge, and taps whose touchstart target is an
inline-SVG leaf inside the button.
"""
import json, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = (ROOT / "index.html").resolve().as_uri()
EV = ROOT / "evidence"
EV.mkdir(exist_ok=True)

WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
         "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
         "seventeen", "eighteen", "nineteen", "twenty"]

INIT_JS = r"""
(function () {
  try { delete window.PointerEvent; } catch (e) {}
  try { Object.defineProperty(window, 'PointerEvent', { value: undefined, configurable: true }); } catch (e) {}
  try {
    if (document.documentElement) document.documentElement.classList.add('legacy-gap');
    document.addEventListener('DOMContentLoaded', function () {
      document.documentElement.classList.add('legacy-gap');
    });
  } catch (e) {}
  window.__speech = [];
  window.__clickCounts = {};
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  try {
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
      speak: function (u) { window.__speech.push(u.text); },
      cancel: function () {},
      getVoices: function () { return []; }
    } });
  } catch (e) {
    window.speechSynthesis = {
      speak: function (u) { window.__speech.push(u.text); },
      cancel: function () {},
      getVoices: function () { return []; }
    };
  }
  function ni(el) {
    while (el && el.nodeType === 1) {
      var tag = (el.tagName || '').toUpperCase();
      if (tag === 'BUTTON' || (el.hasAttribute && el.hasAttribute('data-narrate'))) return el;
      el = el.parentNode;
    }
    return null;
  }
  function keyFor(el) {
    if (!el) return '';
    if (el.id) return '#' + el.id;
    var d = el.dataset || {};
    if (d.mode) return 'mode:' + d.mode;
    if (d.tick !== undefined) return 'tick:' + d.tick;
    if (d.seg !== undefined) return 'seg:' + d.seg;
    if (d.value !== undefined) return 'choice:' + d.value;
    var cls = String(el.className || '').replace(/hint-pulse/g, '').replace(/wiggle/g, '').replace(/correct/g, '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    return cls + '|' + (el.textContent || '').trim().slice(0, 24);
  }
  window.__ni = ni; window.__keyFor = keyFor;
  document.addEventListener('click', function (e) {
    var b = ni(e.target);
    if (b) { var k = keyFor(b); window.__clickCounts[k] = (window.__clickCounts[k] || 0) + 1; }
  }, false);
  window.__sloppyStart = function (sel, opts) {
    var el = document.querySelector(sel);
    if (!el) return { error: 'no el ' + sel };
    var r = el.getBoundingClientRect();
    var x, y;
    if (opts.corner) { x = r.left + 14; y = r.top + 14; }
    else if (opts.edge) { x = r.right - 6; y = r.top + r.height / 2; }
    else { x = r.left + r.width / 2; y = r.top + r.height / 2; }
    var sx = x, sy = y, ex = x, ey = y;
    if (opts.wander) {
      sx = Math.max(r.left + 6, x - 18); sy = Math.max(r.top + 6, y - 14);
      ex = Math.min(r.right - 8, x + 30); ey = Math.min(r.bottom - 8, y + 20);
    }
    var startTarget;
    if (opts.leaf) {
      var n = el.querySelector('svg');
      if (n) { while (n.firstElementChild) n = n.firstElementChild; startTarget = n; }
      else startTarget = el;
    } else {
      startTarget = document.elementFromPoint(sx, sy) || el;
    }
    function mkT(cx, cy) {
      return new Touch({ identifier: 12345, target: startTarget, clientX: cx, clientY: cy,
                         pageX: cx, pageY: cy, radiusX: 10, radiusY: 10 });
    }
    function fire(type, cx, cy, touches) {
      var ev = new TouchEvent(type, { bubbles: true, cancelable: true,
        touches: touches, targetTouches: touches, changedTouches: touches });
      startTarget.dispatchEvent(ev);
    }
    var t0 = mkT(sx, sy);
    fire('touchstart', sx, sy, [t0]);
    if (opts.wander) {
      var tm = mkT((sx + ex) / 2, (sy + ey) / 2); fire('touchmove', (sx + ex) / 2, (sy + ey) / 2, [tm]);
      var tm2 = mkT(ex, ey); fire('touchmove', ex, ey, [tm2]);
    }
    window.__pendingTap = { target: startTarget, ex: ex, ey: ey };
    return { elKey: keyFor(el) };
  };
  window.__sloppyEnd = function () {
    var p = window.__pendingTap;
    if (!p) return { error: 'no pending tap' };
    var t = new Touch({ identifier: 12345, target: p.target, clientX: p.ex, clientY: p.ey,
                        pageX: p.ex, pageY: p.ey, radiusX: 10, radiusY: 10 });
    var ev = new TouchEvent('touchend', { bubbles: true, cancelable: true,
      touches: [], targetTouches: [], changedTouches: [t] });
    p.target.dispatchEvent(ev);
    window.__pendingTap = null;
    return { ok: true };
  };
})();
"""

ROUND_JS = """(() => { const r = window.__NL.state.round; if (!r) return null;
  const o = {}; ['mode','dir','start','steps','landing','pos','hopsDone','phase','kind','number','tens','ones',
    'word','builtTens','builtOnes','bound','a','b','further','nearer','level'].forEach(k => {
      if (r[k] !== undefined) o[k] = r[k]; });
  o.choices = r.choices || null; o.charName = r.char ? r.char.name : null;
  o.key = (r.start !== undefined) ? (r.mode + ':' + r.start + ':' + r.steps) : null;
  return o; })()"""

STATE_JS = """(() => ({ screen: window.__NL.state.screen, mode: window.__NL.state.mode,
  rounds: window.__NL.state.rounds, promptSpeech: window.__NL.state.promptSpeech,
  lastSpeech: window.__NL.state.lastSpeech, talkOn: window.__NL.state.talkOn,
  soundOn: window.__NL.state.soundOn, gestured: window.__NL.state.gestured }))()"""

MEASURE_JS = """(() => {
  const app = document.getElementById('app'); const ar = app.getBoundingClientRect();
  const bad = [];
  document.querySelectorAll('button, [data-narrate]').forEach(el => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const tag = el.id || el.className || el.tagName;
    if (r.height < 59.5) bad.push({ kind: 'small-target', el: String(tag), h: r.height });
    if (r.bottom > ar.bottom + 2 || r.right > window.innerWidth + 2 || r.left < ar.left - 2 || r.top < ar.top - 2)
      bad.push({ kind: 'overflow', el: String(tag), rect: [r.left, r.top, r.right, r.bottom], appBottom: ar.bottom });
  });
  return { bad, appBottom: ar.bottom, inner: [window.innerWidth, window.innerHeight],
           scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight }; })()"""

matrix = []
failures = []
errors = []

def expect(cond, label):
    if not cond:
        failures.append(label)
        raise AssertionError(label)
    print("  ok:", label)

def sloppy(page, selector, variant="plain", leaf=False, label=None):
    opts = {"wander": "wander" in variant, "corner": variant == "corner",
            "edge": variant == "edge", "leaf": leaf}
    start = page.evaluate("([s, o]) => window.__sloppyStart(s, o)", [selector, opts])
    expect("error" not in start, f"sloppy start {label or selector}: {start}")
    key = start["elKey"]
    before = page.evaluate("(k) => window.__clickCounts[k] || 0", key)
    if "hold" in variant:
        time.sleep(1.25)
    page.evaluate("() => window.__sloppyEnd()")
    page.wait_for_timeout(260)
    after = page.evaluate("(k) => window.__clickCounts[k] || 0", key)
    delta = after - before
    row = {"target": label or selector, "selector": selector, "variant": variant,
           "leaf": leaf, "key": key, "fires": delta}
    matrix.append(row)
    print(f"  tap {variant:13s} leaf={leaf} {label or selector}: fires={delta}")
    expect(delta == 1, f"exactly once: {label or selector} {variant} fires={delta}")
    return delta

def rnd(page):
    return page.evaluate(ROUND_JS)

def st(page):
    return page.evaluate(STATE_JS)

def wait_round(page, **want):
    for _ in range(60):
        r = rnd(page)
        if r and all(r.get(k) == v for k, v in want.items()):
            return r
        page.wait_for_timeout(150)
    raise AssertionError(f"wait_round {want} last={rnd(page)}")

def wait_phase(page, phase):
    return wait_round(page, phase=phase)

def ensure_long_hop_round(page, mode):
    """JS-click through rounds until a fresh round with >=3 hops is live."""
    for _ in range(10):
        r = wait_round(page, mode=mode, phase="hop")
        if r["steps"] >= 3 and r["hopsDone"] == 0:
            return r
        while rnd(page)["hopsDone"] < r["steps"]:
            before = rnd(page)["hopsDone"]
            click_js(page, "#controlRow .big-btn")
            wait_round(page, hopsDone=before + 1)
        r = wait_phase(page, "choose")
        click_js(page, f'.choice-card[data-value="{r["landing"]}"]')
        wait_phase(page, "done")
        click_js(page, "#controlRow .big-btn")
    return wait_round(page, mode=mode, phase="hop")

def click_js(page, selector):
    # el.click() within 1s of a bridge-fired tap on the SAME element is eaten
    # by the duplicate-suppression window (real second taps re-arm via the
    # bridge, so this is a harness-only artefact). Wait the window out.
    page.wait_for_timeout(1050)
    page.evaluate("(s) => { const e = document.querySelector(s); if (!e) throw new Error('missing ' + s); e.click(); }", selector)
    page.wait_for_timeout(180)

def main():
    shots = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        ctx = browser.new_context(
            viewport={"width": 1024, "height": 768}, has_touch=True,
            user_agent=("Mozilla/5.0 (iPad; CPU OS 10_0 like Mac OS X) AppleWebKit/602.1.50 "
                        "(KHTML, like Gecko) Version/10.0 Mobile/14A345 Safari/602.1"))
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
        page.add_init_script(INIT_JS)
        page.goto(URL)
        page.wait_for_timeout(600)
        print("URL:", URL)
        print("PointerEvent typeof:", page.evaluate("typeof window.PointerEvent"))
        print("legacy-gap:", page.evaluate("document.documentElement.classList.contains('legacy-gap')"))
        expect(page.evaluate("typeof window.PointerEvent") == "undefined", "PointerEvent deleted")
        expect(page.evaluate("document.documentElement.classList.contains('legacy-gap')"), "legacy-gap forced")
        page.screenshot(path=str(EV / "01-home-1024x768.png")); shots["home"] = "01-home-1024x768.png"

        # real touchscreen tap sanity (CDP touch path)
        box = page.locator('[data-mode="forward"]').bounding_box()
        page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        page.wait_for_timeout(400)
        expect(rnd(page) and rnd(page)["mode"] == "forward", "real touchscreen tap enters Hop Forward")
        hb = page.locator("#homeBtn").bounding_box()
        page.touchscreen.tap(hb["x"] + hb["width"] / 2, hb["y"] + hb["height"] / 2)
        page.wait_for_timeout(300)
        expect(st(page)["screen"] == "home", "real touchscreen tap returns home")

        # ---------- HOP FORWARD ----------
        print("== Hop Forward ==")
        sloppy(page, '[data-mode="forward"]', "plain", label="mode forward")
        r = wait_round(page, mode="forward", phase="hop")
        page.screenshot(path=str(EV / "02-hop-forward-1024x768.png")); shots["forward"] = "02-hop-forward-1024x768.png"
        # prompt re-narration
        s_before = len(page.evaluate("window.__speech"))
        sloppy(page, "#promptBtn", "wander", label="prompt bubble")
        sp = page.evaluate("window.__speech")
        expect(len(sp) == s_before + 1 and sp[-1] == st(page)["promptSpeech"], "prompt tap re-speaks prompt exactly once")
        # line exploration tap (not the successor)
        tv = (r["pos"] + r["dir"] + 2) % 21
        sloppy(page, f'[data-tick="{tv}"]', "corner", label=f"line tick {tv}")
        expect(page.evaluate("window.__NL.state.lastSpeech") == WORDS[tv] + "!", f"line tap speaks '{WORDS[tv]}'")
        expect(page.evaluate("document.getElementById('popNum').textContent") == str(tv), "line tap pops number big")
        expect(rnd(page)["hopsDone"] == 0, "exploration line tap does not hop")
        # successor-tick hop on this preliminary round, then finish it fast
        nxt = rnd(page)["pos"] + rnd(page)["dir"]
        sloppy(page, f'[data-tick="{nxt}"]', "wander", label="successor tick (hop by tapping line)")
        wait_round(page, hopsDone=1)
        expect(rnd(page)["hopsDone"] == 1, "successor tick advances exactly one hop")
        while rnd(page)["hopsDone"] < rnd(page)["steps"]:
            before_hops = rnd(page)["hopsDone"]
            click_js(page, "#controlRow .big-btn")
            wait_round(page, hopsDone=before_hops + 1)
        rr = wait_phase(page, "choose")
        click_js(page, f'.choice-card[data-value="{rr["landing"]}"]')
        wait_phase(page, "done")
        click_js(page, "#controlRow .big-btn")
        # long round (>=3 hops) so the HOP button itself gets every variant
        r = ensure_long_hop_round(page, "forward")
        expect(r["steps"] >= 3, f"long forward round steps={r['steps']}")
        prev_key = r["key"]
        variants = ["wanderhold", "leaf", "hold", "wander", "edge", "corner"]
        vi = 0
        while rnd(page)["hopsDone"] < r["steps"]:
            before_hops = rnd(page)["hopsDone"]
            v = variants[vi % len(variants)]; vi += 1
            sloppy(page, "#controlRow .big-btn", v, leaf=(v == "leaf"), label=f"HOP button {v}")
            reached = wait_round(page, hopsDone=before_hops + 1)
            expect(reached["hopsDone"] == before_hops + 1, f"hop advances exactly one (now {reached['hopsDone']})")
        r = wait_phase(page, "choose")
        arcs = page.evaluate("document.querySelectorAll('#arcG .arc-path').length")
        expect(arcs == r["steps"], f"hop arcs drawn ({arcs} == steps)")
        wrong = [c for c in r["choices"] if c != r["landing"]][0]
        sloppy(page, f'.choice-card[data-value="{wrong}"]', "wander", label=f"wrong landing choice {wrong}")
        expect(rnd(page)["phase"] == "choose", "wrong choice: gentle retry, still choosing")
        rounds_before = st(page)["rounds"]["forward"]
        sloppy(page, f'.choice-card[data-value="{r["landing"]}"]', "hold", label="correct landing choice")
        r = wait_phase(page, "done")
        expect(st(page)["rounds"]["forward"] == rounds_before + 1, "correct choice completes round once")
        page.screenshot(path=str(EV / "05-solved-hop-1024x768.png")); shots["solved"] = "05-solved-hop-1024x768.png"
        sloppy(page, "#controlRow .big-btn", "plain", label="Again button")
        r = wait_round(page, mode="forward", phase="hop")
        expect(r["key"] != prev_key, "new round prompt differs from previous")
        sloppy(page, "#homeBtn", "wanderhold", label="home button")
        expect(st(page)["screen"] == "home", "home return from hop forward")

        # ---------- HOP BACK ----------
        print("== Hop Back ==")
        sloppy(page, '[data-mode="back"]', "edge", label="mode back")
        r = wait_round(page, mode="back", phase="hop")
        page.screenshot(path=str(EV / "03-hop-back-1024x768.png")); shots["back"] = "03-hop-back-1024x768.png"
        expect(r["landing"] == r["start"] - r["steps"] and r["landing"] >= 0, "back landing invariant in page")
        r = ensure_long_hop_round(page, "back")
        expect(r["steps"] >= 3 and r["landing"] == r["start"] - r["steps"], f"long back round steps={r['steps']}")
        vi = 0
        back_variants = ["wanderhold", "leaf", "hold", "wander"]
        while rnd(page)["hopsDone"] < r["steps"]:
            before_hops = rnd(page)["hopsDone"]
            v = back_variants[vi % len(back_variants)]; vi += 1
            sloppy(page, "#controlRow .big-btn", v, leaf=(v == "leaf"), label=f"HOP BACK button {v}")
            wait_round(page, hopsDone=before_hops + 1)
        r = wait_phase(page, "choose")
        wrong = [c for c in r["choices"] if c != r["landing"]][0]
        sloppy(page, f'.choice-card[data-value="{wrong}"]', "plain", label="wrong back choice")
        expect(rnd(page)["phase"] == "choose", "wrong back choice retries gently")
        sloppy(page, f'.choice-card[data-value="{r["landing"]}"]', "corner", label="correct back choice")
        wait_phase(page, "done")
        sloppy(page, "#homeBtn", "plain", label="home from back")

        # ---------- TENS AND ONES ----------
        print("== Tens and Ones ==")
        sloppy(page, '[data-mode="tens"]', "hold", label="mode tens")
        kinds_done = set()
        for attempt in range(30):
            r = wait_round(page, mode="tens")
            expect(r["number"] == 10 * r["tens"] + r["ones"], f"tens decomp {r['number']}={r['tens']}t+{r['ones']}o")
            if r["kind"] == "read":
                if "tens" not in shots:
                    page.screenshot(path=str(EV / "04-tens-1024x768.png")); shots["tens"] = "04-tens-1024x768.png"
                wrong = [c for c in r["choices"] if c != r["number"]][0]
                sloppy(page, f'.choice-card[data-value="{wrong}"]', "wander" if attempt else "plain", label="wrong tens choice")
                expect(rnd(page)["phase"] == "read", "wrong tens choice retries gently")
                sloppy(page, f'.choice-card[data-value="{r["number"]}"]', "edge", label="correct tens choice (READ)")
                wait_phase(page, "done")
            else:
                expect(r["phase"] == "build", "build round starts in build phase")
                if "tens" not in shots:
                    page.screenshot(path=str(EV / "04-tens-1024x768.png")); shots["tens"] = "04-tens-1024x768.png"
                # wrong check first
                sloppy(page, ".check-btn", "edge", label="check with empty build (wrong)")
                expect(rnd(page)["phase"] == "build", "wrong build check stays in build")
                for i in range(r["tens"]):
                    if i < 2:
                        sloppy(page, ".ten-btn", "wander" if i else "plain", label=f"TEN rod tap {i+1}")
                    else:
                        click_js(page, ".ten-btn")
                for i in range(r["ones"]):
                    if i < 2:
                        sloppy(page, ".one-btn", "corner" if i else "plain", label=f"ONE tap {i+1}")
                    else:
                        click_js(page, ".one-btn")
                rr = rnd(page)
                expect(rr["builtTens"] * 10 + rr["builtOnes"] == rr["number"], f"built value matches target {rr['number']}")
                sloppy(page, ".check-btn", "wander", label="check correct build")
                expect(wait_phase(page, "place")["phase"] == "place", "correct build advances to place-it")
                accepted = {r["tens"]} | ({r["tens"] - 1} if r["ones"] == 0 else set())
                wrong_seg = [s for s in range(10) if s not in accepted][0]
                sloppy(page, f'[data-seg="{wrong_seg}"]', "plain", label=f"wrong segment {wrong_seg}")
                expect(rnd(page)["phase"] == "place", "wrong segment retries gently")
                sloppy(page, f'[data-seg="{r["tens"]}"]', "hold", label="correct segment (place)")
                wait_phase(page, "done")
            kinds_done.add(r["kind"])
            print("  tens kind done:", r["kind"], "number", r["number"])
            if len(kinds_done) >= 2:
                break
            sloppy(page, "#controlRow .big-btn", "plain", label="tens Again")
        expect(kinds_done == {"build", "read"}, f"both tens sub-flows played: {kinds_done}")
        sloppy(page, "#homeBtn", "plain", label="home from tens")

        # ---------- WHICH IS FURTHER ----------
        print("== Which is Further ==")
        sloppy(page, '[data-mode="further"]', "wanderhold", leaf=True, label="mode further (SVG leaf)")
        r = wait_round(page, mode="further", phase="further")
        page.screenshot(path=str(EV / "06-further-1024x768.png")); shots["further"] = "06-further-1024x768.png"
        expect(r["further"] > r["nearer"] and r["a"] != r["b"], "further positions unequal, greater wins")
        near_btn = "#charBtnA" if r["a"] == r["nearer"] else "#charBtnB"
        far_btn = "#charBtnB" if near_btn == "#charBtnA" else "#charBtnA"
        sloppy(page, near_btn, "corner", label="nearer friend (wrong)")
        expect(rnd(page)["phase"] == "further", "nearer tap retries gently")
        sloppy(page, far_btn, "wander", leaf=True, label="further friend (correct)")
        wait_phase(page, "done")
        page.screenshot(path=str(EV / "07-further-solved-1024x768.png"))
        sloppy(page, "#homeBtn", "plain", label="home from further")

        # ---------- grown-ups ----------
        print("== Grown-ups ==")
        sloppy(page, "#parentsBtn", "hold", label="grown-ups open")
        expect(page.evaluate("!document.getElementById('parentsPanel').hidden"), "parents panel opens")
        sloppy(page, "#talkBtn", "wander", label="talk toggle off")
        expect(st(page)["talkOn"] is False, "talk toggled off")
        sloppy(page, "#soundBtn", "plain", label="sound toggle off")
        expect(st(page)["soundOn"] is False, "sound toggled off")
        sloppy(page, "#talkBtn", "corner", label="talk toggle on")
        sloppy(page, "#soundBtn", "edge", label="sound toggle on")
        expect(st(page)["talkOn"] is True and st(page)["soundOn"] is True, "toggles restored")
        sloppy(page, "#closeParentsBtn", "hold", label="grown-ups close")
        expect(page.evaluate("document.getElementById('parentsPanel').hidden"), "parents panel closes")

        # top-bar speaker + mute
        sloppy(page, "#speakBtn", "wander", label="top speaker button")
        sloppy(page, "#muteBtn", "plain", label="mute button")
        sloppy(page, "#muteBtn", "plain", label="unmute button")

        # ---------- viewport fits ----------
        print("== Viewport fits ==")
        # Spec sizes + phone portrait. (844x390 short-landscape is measured
        # separately under a desktop UA in the report; with the iPad-Safari
        # 144px reserve its app height would be 246px, where >=60px targets
        # physically cannot all fit.)
        viewports = [(1024, 768), (1024, 720), (1024, 672), (1024, 600), (1280, 800), (390, 844)]
        fit_results = {}
        for (w, h) in viewports:
            page.set_viewport_size({"width": w, "height": h})
            page.goto(URL)
            page.wait_for_timeout(500)
            per = {}
            m = page.evaluate(MEASURE_JS)
            per["home"] = m
            for mode in ["forward", "back", "tens", "further"]:
                click_js(page, f'[data-mode="{mode}"]')
                page.wait_for_timeout(350)
                per[mode] = page.evaluate(MEASURE_JS)
                click_js(page, "#homeBtn")
            fit_results[f"{w}x{h}"] = per
            summary = {k: (len(v["bad"]), v["appBottom"], v["inner"]) for k, v in per.items()}
            print(f"  {w}x{h}: " + "; ".join(f"{k}: bad={n} appBottom={b} inner={i}" for k, (n, b, i) in summary.items()))
            for mode_name, mm in per.items():
                expect(not mm["bad"], f"fit {w}x{h} {mode_name}: {mm['bad'][:3]}")
        # back to reference size for a final home screenshot sanity
        page.set_viewport_size({"width": 1024, "height": 768})
        page.goto(URL); page.wait_for_timeout(400)

        print("== Console/page errors ==")
        print(errors if errors else "(none)")
        expect(not errors, f"zero console/page errors (got {errors[:5]})")

        print("== Sloppy matrix summary ==")
        from collections import Counter
        var_count = Counter(rw["variant"] for rw in matrix)
        leaf_count = sum(1 for rw in matrix if rw["leaf"])
        print(f"total synthetic taps: {len(matrix)}; by variant: {dict(var_count)}; SVG-leaf taps: {leaf_count}")
        print("all taps fired exactly once:", all(rw["fires"] == 1 for rw in matrix))
        print("FAILURES:", failures)
        print("SHOTS:", json.dumps(shots))
        print("FIT SIZES:", list(fit_results.keys()))
        browser.close()
    if failures:
        sys.exit(1)

if __name__ == "__main__":
    main()
