#!/usr/bin/env python3
"""Second-pass harness: sloppy kid taps + click-synthesis-off + SVG-child dispatch.
Raw TouchEvent dispatch (touchstart/touchmove/touchend) with NO synthetic click:
the touchend bridge alone must activate. Variants: centre, SVG-leaf-child,
40px wander, 1200ms hold, corner, and CDP touchscreen.tap (synthesis ON).
Also: elementFromPoint overlap audit + bottom-clipping audit at several heights.
Run: python3 harness2.py [before|after]  (label only affects output header)
"""
import sys, os, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAMES = {
    "physics": ROOT + "/kids-physics-logic/index.html",
    "cats": ROOT + "/kids-cats/index.html",
    "shop": ROOT + "/kids-shop-and-clocks/index.html",
    "words": ROOT + "/kids-words-stories/index.html",
}
IPADUA = "Mozilla/5.0 (iPad; CPU OS 10_3_4 like Mac OS X) AppleWebKit/603.2.4 (KHTML, like Gecko) Version/10.0 Mobile/14E277 Safari/602.1"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
LABEL = sys.argv[1] if len(sys.argv) > 1 else "run"
OUT = []
def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True)
    OUT.append(s)
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "results-%s.txt" % LABEL), "a") as f:
            f.write(s + "\n")
    except Exception:
        pass

INIT_BASE = """
try{Object.defineProperty(window,'PointerEvent',{value:undefined,configurable:true});}catch(e){try{delete window.PointerEvent;}catch(e2){}}
"""
INIT_SVG_SABOTAGE = """
try{var P=window.SVGElement&&SVGElement.prototype; if(P){P.matches=function(){throw new Error('svg matches missing');};}}catch(e){}
"""

INSTRUMENT = r"""
() => {
  window.__clicks = [];
  if (!window.__inst) {
    window.__inst = true;
    document.addEventListener('click', function(e){
      try {
        var b = e.target, found = null, hops = 0;
        while (b && b.nodeType === 1 && hops < 12) {
          if (b.tagName === 'BUTTON' || (b.getAttribute && b.getAttribute('data-hour-hit'))) { found = b; break; }
          b = b.parentNode; hops++;
        }
        window.__clicks.push({
          target: (e.target.tagName||'') + '.' + (typeof e.target.className === 'string' ? e.target.className : ''),
          btnId: found ? (found.id || '') : '',
          btnCls: found ? String(found.className.baseVal !== undefined ? found.className.baseVal : found.className) : '',
          hourHit: found && found.getAttribute ? (found.getAttribute('data-hour-hit') || '') : ''
        });
      } catch (err) { window.__clicks.push({target:'ERR:'+err}); }
    }, true);
    try {
      window.__speech = [];
      if (window.speechSynthesis && !window.speechSynthesis.__spy) {
        var orig = window.speechSynthesis.speak.bind(window.speechSynthesis);
        window.speechSynthesis.speak = function(u){ window.__speech.push(String(u && u.text || '')); try{return orig(u);}catch(e){} };
        window.speechSynthesis.__spy = true;
      }
    } catch (e) {}
  }
  window.__clicks.length = 0;
}
"""

# Raw touch tap. mode: 'ep' elementFromPoint start/end targets; 'same' end dispatched on start el
# (real touch capture); 'svg' dispatch on given element found by JS (opts.svgPath handled python-side via el ref index)
RAWTAP = r"""
async (o) => {
  function mkTouch(el, x, y) {
    return new Touch({identifier: 11, target: el, clientX: x, clientY: y,
      pageX: x + window.scrollX, pageY: y + window.scrollY, screenX: x, screenY: y, radiusX: 12, radiusY: 12, rotationAngle: 0, force: 1});
  }
  function fire(type, el, x, y, end) {
    var t = mkTouch(el, x, y);
    var init = {bubbles: true, cancelable: true, composed: true,
      touches: end ? [] : [t], targetTouches: end ? [] : [t], changedTouches: [t]};
    var ev;
    try { ev = new TouchEvent(type, init); } catch (e) { return 'TouchEvent ctor fail: ' + e; }
    el.dispatchEvent(ev);
    return null;
  }
  var startEl = o.svgElRef !== undefined && o.svgElRef !== null
      ? o.svgElRef
      : document.elementFromPoint(o.x1, o.y1);
  if (!startEl) return 'no elementFromPoint at start';
  var r1 = fire('touchstart', startEl, o.x1, o.y1, false);
  if (o.hold > 30) await new Promise(function(res){ setTimeout(res, o.hold); });
  if (o.dx || o.dy) fire('touchmove', startEl, o.x2, o.y2, false);
  var endEl = startEl;
  if (o.endMode === 'ep') { var ep = document.elementFromPoint(o.x2, o.y2); if (ep) endEl = ep; }
  var r2 = fire('touchend', endEl, o.x2, o.y2, true);
  return {startTag: startEl.tagName, startCls: String(startEl.className && startEl.className.baseVal !== undefined ? startEl.className.baseVal : startEl.className || ''),
          endTag: endEl.tagName, err: r1 || r2};
}
"""

def game_setup_js(game, station):
    # JS-click navigation (setup only, not under test)
    if game == "physics":
        return "document.querySelector('[data-goto=\"%s\"]').click();" % station
    if game == "cats":
        return "document.querySelector('[data-goto=\"%s\"]').click();" % station
    if game == "words":
        return "document.querySelector('[data-goto=\"%s\"]').click();" % station
    if game == "shop":
        return station  # raw JS given by caller
    return ""

class Ctx:
    def __init__(self, p, w=1024, h=768, sabotage=False):
        self.errs = []
        self._p = p
        self._sabotage = sabotage
        self.browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        ctx = self.browser.new_context(viewport={"width": w, "height": h}, has_touch=True, is_mobile=True, user_agent=IPADUA)
        self.pg = ctx.new_page()
        self.pg.set_default_timeout(6000)
        pg = self.pg
        pg.on("console", lambda m: self.errs.append("console.%s: %s" % (m.type, m.text)) if m.type == "error" else None)
        pg.on("pageerror", lambda e: self.errs.append("pageerror: %s" % e))
        pg.add_init_script(INIT_BASE)
        if sabotage:
            pg.add_init_script(INIT_SVG_SABOTAGE)
        self.w, self.h = w, h
    def _relaunch(self):
        try: self.browser.close()
        except Exception: pass
        self.browser = self._p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        ctx = self.browser.new_context(viewport={"width": self.w, "height": self.h}, has_touch=True, is_mobile=True, user_agent=IPADUA)
        self.pg = ctx.new_page()
        self.pg.set_default_timeout(6000)
        pg = self.pg
        pg.on("console", lambda m: self.errs.append("console.%s: %s" % (m.type, m.text)) if m.type == "error" else None)
        pg.on("pageerror", lambda e: self.errs.append("pageerror: %s" % e))
        pg.add_init_script(INIT_BASE)
        if self._sabotage:
            pg.add_init_script(INIT_SVG_SABOTAGE)
        log("  [browser relaunched]")
    def open(self, game):
        try:
            self.pg.goto("file://" + GAMES[game])
        except Exception:
            self._relaunch()
            self.pg.goto("file://" + GAMES[game])
        self.pg.wait_for_timeout(600)
        self.pg.evaluate("document.documentElement.classList.add('legacy-gap')")
        self.pg.wait_for_timeout(250)
        self.pg.evaluate(INSTRUMENT)
    def setup(self, game, station_js):
        if station_js:
            self.pg.evaluate(station_js)
            self.pg.wait_for_timeout(350)
        self.pg.evaluate(INSTRUMENT)  # reset click log after setup navigation
    def clicks(self):
        return self.pg.evaluate("window.__clicks ? window.__clicks.length : -1")
    def click_targets(self):
        return self.pg.evaluate("window.__clicks || []")
    def resize(self, w, h):
        self.pg.set_viewport_size({"width": w, "height": h})
        self.pg.wait_for_timeout(300)
        self.w, self.h = w, h
    def close(self):
        self.browser.close()

def geom(pg, selector, index):
    """Return box info + point coordinates + svg leaf info for nth match."""
    return pg.evaluate("""([sel, idx]) => {
      var els = document.querySelectorAll(sel);
      var el = els[idx]; if (!el) return null;
      var r = el.getBoundingClientRect();
      // largest SVG descendant leaf (rect/circle/path/text/polygon/ellipse...)
      var best = null, bestArea = 0;
      var leaves = el.querySelectorAll('svg *');
      for (var i = 0; i < leaves.length; i++) {
        try { var b = leaves[i].getBoundingClientRect(); var a = b.width * b.height;
          if (a > bestArea && b.width > 8 && b.height > 8) { bestArea = a; best = {x: b.x + b.width/2, y: b.y + b.height/2, tag: leaves[i].tagName, w: Math.round(b.width), h: Math.round(b.height)}; }
        } catch(e) {}
      }
      return {x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width/2, cy: r.y + r.height/2,
              tag: el.tagName, id: el.id || '', cls: String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className),
              svgLeaf: best,
              visible: r.width > 2 && r.height > 2 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'};
    }""", [selector, index])

def svg_leaf_dispatch(pg, selector, index):
    """Dispatch raw touch directly ON largest SVG leaf (simulates Safari10 pointer-events failing on SVG)."""
    return pg.evaluate("""async ([sel, idx]) => {
      var el = document.querySelectorAll(sel)[idx]; if (!el) return 'no el';
      var best = null, bestArea = 0;
      var leaves = el.querySelectorAll('svg *');
      for (var i = 0; i < leaves.length; i++) {
        try { var b = leaves[i].getBoundingClientRect(); var a = b.width*b.height;
          if (a > bestArea && b.width > 8 && b.height > 8) { bestArea = a; best = leaves[i]; } } catch(e){}
      }
      if (!best) return 'no svg leaf';
      var r = best.getBoundingClientRect(); var x = r.x + r.width/2, y = r.y + r.height/2;
      function mkTouch(tel, tx, ty){ return new Touch({identifier:11,target:tel,clientX:tx,clientY:ty,pageX:tx,pageY:ty,screenX:tx,screenY:ty,radiusX:12,radiusY:12,force:1}); }
      var t = mkTouch(best, x, y);
      best.dispatchEvent(new TouchEvent('touchstart', {bubbles:true,cancelable:true,touches:[t],targetTouches:[t],changedTouches:[t]}));
      await new Promise(function(res){ setTimeout(res, 120); });
      var t2 = mkTouch(best, x, y);
      best.dispatchEvent(new TouchEvent('touchend', {bubbles:true,cancelable:true,touches:[],targetTouches:[],changedTouches:[t2]}));
      return 'dispatched on ' + best.tagName;
    }""", [selector, index])

def run_variant(c, game, station_js, selector, index, variant, state_expr):
    c.open(game)
    c.setup(game, station_js)
    g = geom(c.pg, selector, index)
    if not g or not g.get("visible"):
        log("  %-44s %-16s NO-VISIBLE-BOX %s" % (label_of(selector, index), variant, g))
        return "skip"
    before = None
    if state_expr:
        try: before = c.pg.evaluate(state_expr)
        except Exception as e: before = "ERR"
    n0 = c.clicks()
    detail = ""
    if variant == "cdp-centre":
        c.pg.touchscreen.tap(g["cx"], g["cy"])
        c.pg.wait_for_timeout(600)
    elif variant == "svgchild":
        if not g.get("svgLeaf"):
            log("  %-44s %-16s n/a (no SVG leaf) box=%.0fx%.0f@%.0f,%.0f" % (label_of(selector, index), variant, g["w"], g["h"], g["x"], g["y"]))
            return "na"
        detail = svg_leaf_dispatch(c.pg, selector, index)
        c.pg.wait_for_timeout(450)
    else:
        if variant == "centre":
            o = {"x1": g["cx"], "y1": g["cy"], "x2": g["cx"], "y2": g["cy"], "hold": 120, "dx": 0, "dy": 0, "endMode": "same"}
        elif variant == "sloppy40":
            o = {"x1": g["cx"], "y1": g["cy"], "x2": g["cx"] + 40, "y2": g["cy"] + 12, "hold": 250, "dx": 40, "dy": 12, "endMode": "ep"}
        elif variant == "long1200":
            o = {"x1": g["cx"], "y1": g["cy"], "x2": g["cx"], "y2": g["cy"], "hold": 1200, "dx": 0, "dy": 0, "endMode": "same"}
        elif variant == "sloppy+long":
            o = {"x1": g["cx"], "y1": g["cy"], "x2": g["cx"] + 32, "y2": g["cy"] + 18, "hold": 1100, "dx": 32, "dy": 18, "endMode": "ep"}
        elif variant == "corner":
            o = {"x1": g["x"] + 12, "y1": g["y"] + 12, "x2": g["x"] + 12, "y2": g["y"] + 12, "hold": 120, "dx": 0, "dy": 0, "endMode": "same"}
        else:
            raise ValueError(variant)
        detail = str(c.pg.evaluate(RAWTAP, o))
        c.pg.wait_for_timeout(450)
    n = c.clicks() - n0
    tgts = c.click_targets()
    after = None
    if state_expr:
        try: after = c.pg.evaluate(state_expr)
        except Exception: after = "ERR"
    changed = (before != after) if state_expr else None
    ok = (n == 1)
    log("  %-44s %-16s clicks=%d %s stateChg=%s %s box=%.0fx%.0f@%.0f,%.0f %s" % (
        label_of(selector, index), variant, n, "OK" if ok else "FAIL", changed, detail[:60], g["w"], g["h"], g["x"], g["y"],
        ("before=%r after=%r" % (before, after)) if state_expr else ""))
    return "ok" if ok else "fail"

def label_of(sel, idx):
    return "%s[%d]" % (sel, idx)

VARIANTS = ["centre", "svgchild", "sloppy40", "long1200", "sloppy+long", "corner", "cdp-centre"]

# (game, station setup JS, selector, index picked dynamically or fixed, state_expr)
CONTROLS = [
    # physics
    ("physics", game_setup_js("physics", "ramp"), ".slope-btn", 2, "window.__KP.state.ramp.level"),
    ("physics", game_setup_js("physics", "ramp"), "#rampGo", 0, "String(window.__KP.state.ramp.busy) + '/' + window.__KP.state.ramp.ballAtTop"),
    ("physics", game_setup_js("physics", "seesaw"), "#blockAdd", 0, "window.__KP.state.seesaw.blocks"),
    ("physics", game_setup_js("physics", "seesaw"), "#tipBtn", 0, "document.getElementById('predictPanel').hidden"),
    ("physics", None, "#predictLeft", 0, "window.__KP.state.seesaw.predicted"),  # special setup below
    ("physics", game_setup_js("physics", "sort"), ".bin-btn", 0, "String(window.__KP.state.sort.busy)"),
    # cats
    ("cats", game_setup_js("cats", "care"), ".care-card", 0, "window.__KC.state.care.wrongs + window.__KC.state.care.completed"),
    ("cats", None, "#scoopBtn", 0, "window.__KC.state.care.scoopsDone"),  # special setup
    ("cats", game_setup_js("cats", "feelings"), ".feel-card", 0, "window.__KC.state.feelings.wrongs"),
    ("cats", None, ".count-item", 0, "window.__KC.state.count.done"),  # special setup
    # shop
    ("shop", "KidsShopClocks.startShop(0);", "[data-testid='toy-card']", 0, "KidsShopClocks.state.shop.basket.length"),
    ("shop", None, "[data-testid='goto-till']", 0, "KidsShopClocks.state.shop.stage"),
    ("shop", None, "[data-testid='coin-5']", 0, "KidsShopClocks.paidTotalOf(KidsShopClocks.state.shop.paid)"),  # special setup
    ("shop", "KidsShopClocks.startClock(0);", "[data-testid='clock-choice']", 0, "String(KidsShopClocks.state.clock.done)+'/'+KidsShopClocks.state.clock.attempts"),
    ("shop", "KidsShopClocks.startClock(1);", "[data-testid='hour-num-3']", 0, "KidsShopClocks.state.clock.setHour"),
    ("shop", "KidsShopClocks.startClock(3);", "[data-testid='minute-zone-30']", 0, "KidsShopClocks.state.clock.setMinute"),
    ("shop", "KidsShopClocks.startClock(1);", "[data-testid='clock-check']", 0, "String(KidsShopClocks.state.clock.done)"),
    # words
    ("words", game_setup_js("words", "rhyme"), "#rhymeChoices button", 0, "null"),
    ("words", game_setup_js("words", "build"), "#buildTiles button", 0, "null"),
    ("words", game_setup_js("words", "story"), "#storyCards button", 0, "null"),
]

SPECIAL_SETUP = {
    "#predictLeft": """(() => new Promise(function(res){
      window.__KP.state.seesaw.charIndex = 2; window.__KP.state.seesaw.blocks = 0; window.__KP.state.seesaw.busy = false;
      document.querySelector('[data-goto="seesaw"]').click();
      setTimeout(function(){ document.getElementById('blockAdd').click();
        setTimeout(function(){ document.getElementById('tipBtn').click(); setTimeout(res, 450); }, 950); }, 450); }))()""",
    "#scoopBtn": """document.querySelector('[data-goto="care"]').click();
      (function(){ var S=window.__KC.state; S.care.foodTurns=1; S.care.need='food'; S.care.phase='choose'; S.care.busy=false;
        var b=document.querySelector('.care-card[data-need="food"]'); if(b) b.click(); })();""",
    ".count-item": """window.__KC.state.count.modeDeck = {next: function(){ return 'tap'; }};
      document.querySelector('[data-goto="count"]').click();""",
    "[data-testid='goto-till']": """KidsShopClocks.startShop(0);
      (function(){ var sh=KidsShopClocks.state.shop;
        sh.listIds.forEach(function(idx){ var b=document.querySelector('[data-action="toy"][data-idx="'+idx+'"]'); if(b) b.click(); }); })();""",
    "[data-testid='coin-5']": """KidsShopClocks.startShop(0);
      (function(){ var sh=KidsShopClocks.state.shop;
        sh.listIds.forEach(function(idx){ var b=document.querySelector('[data-action="toy"][data-idx="'+idx+'"]'); if(b) b.click(); });
        var go=document.querySelector('[data-action="goto-till"]'); if(go) go.click(); })();""",
}

def overlap_audit(c, game, station_js, label):
    c.open(game)
    c.setup(game, station_js)
    res = c.pg.evaluate("""() => {
      function resolveBtn(el){ var b=el; var hops=0;
        while(b && b.nodeType===1 && hops<14){ if(b.tagName==='BUTTON') return b; b=b.parentNode; hops++; } return null; }
      var out = [];
      var btns = document.querySelectorAll('button');
      for (var i=0;i<btns.length;i++){
        var el=btns[i]; var r=el.getBoundingClientRect(); var s=getComputedStyle(el);
        if (r.width<4||r.height<4||s.display==='none'||s.visibility==='hidden') continue;
        var total=0, selfHit=0, other=null;
        for (var gx=0; gx<5; gx++) for (var gy=0; gy<5; gy++){
          var x=r.x+r.width*(gx+0.5)/5, y=r.y+r.height*(gy+0.5)/5;
          var top=document.elementFromPoint(x,y); if(!top) continue; total++;
          if (resolveBtn(top)===el) selfHit++; else if(!other) other=(top.tagName||'')+'.'+String(top.className&&top.className.baseVal!==undefined?top.className.baseVal:top.className).slice(0,40);
        }
        if (total && selfHit<total) out.push({btn:(el.id||el.className||el.tagName), pct:Math.round(100*selfHit/total), other:other, w:Math.round(r.width), h:Math.round(r.height)});
      }
      return out;
    }""")
    log("OVERLAP [%s %s] %s" % (game, label, res if res else "all buttons 100% self-hit on 5x5 grid"))
    return res

def bottom_audit(c, game, station_js, label):
    bad = c.pg.evaluate("""() => {
      var app=document.getElementById('app')||document.querySelector('.app-shell');
      var appB=app?app.getBoundingClientRect().bottom:window.innerHeight;
      var appR=app?app.getBoundingClientRect().right:window.innerWidth;
      var out=[];
      var btns=document.querySelectorAll('button');
      for(var i=0;i<btns.length;i++){ var el=btns[i]; var r=el.getBoundingClientRect(); var s=getComputedStyle(el);
        if(r.width<4||r.height<4||s.display==='none'||s.visibility==='hidden') continue;
        if(r.bottom>window.innerHeight+1||r.bottom>appB+1||r.right>window.innerWidth+1||r.right>appR+1||r.x<-1)
          out.push({btn:(el.id||String(el.className).slice(0,40)), b:Math.round(r.bottom), appB:Math.round(appB), ih:window.innerHeight, r:Math.round(r.right), iw:window.innerWidth, h:Math.round(r.height)});
      }
      return {appH: app?Math.round(app.getBoundingClientRect().height):null, bad:out};
    }""")
    log("BOTTOM[%s %s @%dx%d] appH=%s clipped=%s" % (game, label, c.w, c.h, bad["appH"], bad["bad"] if bad["bad"] else "NONE"))
    return bad

def main():
    log("=== harness2 label=%s ===" % LABEL)
    results = {}
    with sync_playwright() as p:
        c = Ctx(p)
        # --- control variants ---
        for (game, setup_js, sel, idx, state_expr) in CONTROLS:
            if setup_js is None:
                setup_js = SPECIAL_SETUP.get(sel, "")
            key = "%s %s[%d]" % (game, sel, idx)
            log("CONTROL %s" % key)
            row = {}
            for v in VARIANTS:
                if state_expr == "null": state_expr = None
                try:
                    row[v] = run_variant(c, game, setup_js, sel, idx, v, state_expr)
                except Exception as e:
                    log("  %-44s %-16s EXC %s" % (label_of(sel, idx), v, e))
                    row[v] = "exc"
                    try: c.open(game); c.setup(game, setup_js)
                    except Exception: pass
            results[key] = row
        # --- hour-hit SVG circle direct dispatch (shop set-clock) ---
        log("CONTROL shop hour-hit circle[data-hour-hit=3] (dispatch on SVG circle)")
        for v in ["svgchild", "corner"]:
            c.open("shop"); c.setup("shop", "KidsShopClocks.startClock(1);")
            before = c.pg.evaluate("KidsShopClocks.state.clock.setHour")
            if v == "svgchild":
                r = c.pg.evaluate("""async () => {
                  var el=document.querySelector('[data-hour-hit="3"]'); if(!el) return 'no circle';
                  var b=el.getBoundingClientRect(); var x=b.x+b.width/2,y=b.y+b.height/2;
                  function mk(tel,tx,ty){return new Touch({identifier:7,target:tel,clientX:tx,clientY:ty,pageX:tx,pageY:ty,screenX:tx,screenY:ty,radiusX:10,radiusY:10,force:1});}
                  var t=mk(el,x,y); el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,cancelable:true,touches:[t],targetTouches:[t],changedTouches:[t]}));
                  await new Promise(function(res){setTimeout(res,120);});
                  var t2=mk(el,x,y); el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,cancelable:true,touches:[],targetTouches:[],changedTouches:[t2]}));
                  return 'on circle '+el.tagName; }""")
                c.pg.wait_for_timeout(400)
            else:
                r = run_variant(c, "shop", "KidsShopClocks.startClock(1);", "[data-hour-hit='3']", 0, "centre", "KidsShopClocks.state.clock.setHour")
                log("  hour-hit via generic centre dispatch: %s" % r); continue
            after = c.pg.evaluate("KidsShopClocks.state.clock.setHour")
            log("  hour-hit svgchild clicks=%s setHour %s->%s %s" % (c.clicks(), before, after, r))
        # --- clock entry mode ---
        c.open("shop")
        c.pg.evaluate("try{localStorage.clear();}catch(e){}")
        c.pg.evaluate("KidsShopClocks.state.clock.flow=5; KidsShopClocks.startClock();")
        c.pg.wait_for_timeout(300)
        entry = c.pg.evaluate("""() => ({flow: KidsShopClocks.state.clock.flow, mode: KidsShopClocks.state.clock.mode,
          hasChoices: !!document.querySelector('[data-testid="clock-choice"]'),
          hasNumPad: !!document.querySelector('[data-testid="hour-num-1"]')})""")
        log("CLOCK ENTRY (flow preset 5, startClock() no arg): %s" % entry)
        c.open("shop")
        c.pg.evaluate("document.getElementById('home-clock-btn').click();")
        c.pg.wait_for_timeout(400)
        entry2 = c.pg.evaluate("""() => ({flow: KidsShopClocks.state.clock.flow, mode: KidsShopClocks.state.clock.mode,
          nChoices: document.querySelectorAll('[data-testid="clock-choice"]').length})""")
        log("CLOCK ENTRY via home button (fresh page): %s" % entry2)
        c.pg.evaluate("""() => { var ck=KidsShopClocks.state.clock;
          var i=-1; ck.choices.forEach(function(c,k){ if(c.hour===ck.targetHour && c.minute===ck.targetMinute) i=k; });
          document.querySelectorAll('[data-testid="clock-choice"]')[i].click(); }""")
        c.pg.wait_for_timeout(400)
        prog1 = c.pg.evaluate("({done: KidsShopClocks.state.clock.done, hasAgain: !!document.querySelector('[data-testid=clock-again]')})")
        log("CLOCK RECOGNISE correct-choice -> %s" % prog1)
        c.pg.evaluate("document.querySelector('[data-testid=clock-again]').click();")
        c.pg.wait_for_timeout(400)
        prog2 = c.pg.evaluate("({flow: KidsShopClocks.state.clock.flow, mode: KidsShopClocks.state.clock.mode})")
        log("CLOCK AGAIN progression -> %s (expect flow 1 / set)" % prog2)
        # --- overlap audits ---
        overlap_audit(c, "physics", game_setup_js("physics", "ramp"), "ramp")
        overlap_audit(c, "physics", game_setup_js("physics", "seesaw"), "seesaw")
        overlap_audit(c, "physics", game_setup_js("physics", "sort"), "sort")
        overlap_audit(c, "cats", game_setup_js("cats", "care"), "care")
        overlap_audit(c, "cats", game_setup_js("cats", "feelings"), "feelings")
        overlap_audit(c, "cats", game_setup_js("cats", "count"), "count")
        overlap_audit(c, "shop", "KidsShopClocks.startShop(0);", "shop-list")
        overlap_audit(c, "shop", SPECIAL_SETUP["[data-testid='coin-5']"], "shop-till")
        overlap_audit(c, "shop", "KidsShopClocks.startClock(0);", "clock-recognise")
        overlap_audit(c, "shop", "KidsShopClocks.startClock(1);", "clock-set")
        overlap_audit(c, "words", game_setup_js("words", "rhyme"), "rhyme")
        # --- bottom audits at heights ---
        stations = [
            ("physics", game_setup_js("physics", "ramp"), "ramp"),
            ("physics", game_setup_js("physics", "seesaw"), "seesaw"),
            ("physics", game_setup_js("physics", "sort"), "sort"),
            ("cats", game_setup_js("cats", "care"), "care"),
            ("cats", game_setup_js("cats", "feelings"), "feelings"),
            ("cats", game_setup_js("cats", "count"), "count"),
            ("shop", "KidsShopClocks.startShop(0);", "shop-list"),
            ("shop", SPECIAL_SETUP["[data-testid='coin-5']"], "shop-till"),
            ("shop", "KidsShopClocks.startClock(0);", "clock-rec"),
            ("shop", "KidsShopClocks.startClock(1);", "clock-set"),
            ("words", game_setup_js("words", "rhyme"), "rhyme"),
        ]
        for (game, js, lab) in stations:
            c.open(game); c.setup(game, js)
            for h in [768, 720, 672, 600]:
                c.resize(1024, h)
                c.pg.evaluate("document.documentElement.classList.add('legacy-gap')")
                bottom_audit(c, game, js, lab)
            c.resize(1024, 768)
        if c.errs:
            log("PAGE ERRORS (%d): %s" % (len(c.errs), c.errs[:12]))
        else:
            log("PAGE ERRORS: none")
        c.close()
    # --- sabotaged SVG matches pass (svgchild variant only, key controls) ---
    log("=== SVG-matches sabotage pass ===")
    with sync_playwright() as p:
        c = Ctx(p, sabotage=True)
        for (game, setup_js, sel, idx, state_expr) in CONTROLS[:1] + [x for x in CONTROLS if x[2] in (".care-card", "[data-testid='clock-choice']", "[data-testid='coin-5']")]:
            if setup_js is None: setup_js = SPECIAL_SETUP.get(sel, "")
            log("SABOTAGE CONTROL %s %s[%d] svgchild" % (game, sel, idx))
            try:
                run_variant(c, game, setup_js, sel, idx, "svgchild", None if state_expr == "null" else state_expr)
                run_variant(c, game, setup_js, sel, idx, "sloppy40", None if state_expr == "null" else state_expr)
            except Exception as e:
                log("  EXC %s" % e)
        log("SABOTAGE PAGE ERRORS: %s" % (c.errs[:8] if c.errs else "none"))
        c.close()
    # --- modern Chrome (no sabotage, desktop UA) spot flow: shop clock recognise end-to-end via native clicks ---
    log("=== SUMMARY %s ===" % LABEL)
    for k, row in results.items():
        log("SUMMARY %-52s %s" % (k, row))
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "results-%s.txt" % LABEL)
    with open(path, "w") as f:
        f.write("\n".join(OUT) + "\n")

if __name__ == "__main__":
    main()
