#!/usr/bin/env python3
"""Modern-Chrome spot checks: no legacy-gap, no iPad UA, no sabotage.
Native click flows + CDP touchscreen centre taps + bottom audit at 1024x768/600."""
import os
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
def main():
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        for (w, h) in [(1024, 768), (1024, 600)]:
            ctx = b.new_context(viewport={"width": w, "height": h}, has_touch=True)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            # physics: native click flow ramp
            pg.goto("file://" + ROOT + "/kids-physics-logic/index.html"); pg.wait_for_timeout(600)
            pg.evaluate("document.querySelector('[data-goto=ramp]').click()"); pg.wait_for_timeout(300)
            pg.evaluate("document.querySelector('.slope-btn[data-level=\"3\"]').click()"); pg.wait_for_timeout(200)
            lvl = pg.evaluate("window.__KP.state.ramp.level")
            pg.evaluate("document.getElementById('rampGo').click()"); pg.wait_for_timeout(400)
            busy = pg.evaluate("window.__KP.state.ramp.busy")
            print("modern physics %dx%d level=%s busyAfterGo=%s" % (w, h, lvl, busy), flush=True)
            # cats: care flow via CDP tap on correct card
            pg.goto("file://" + ROOT + "/kids-cats/index.html"); pg.wait_for_timeout(600)
            pg.evaluate("document.querySelector('[data-goto=care]').click()"); pg.wait_for_timeout(400)
            need = pg.evaluate("window.__KC.state.care.need")
            box = pg.locator('.care-card[data-need="%s"]' % need).bounding_box()
            pg.touchscreen.tap(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
            pg.wait_for_timeout(600)
            print("modern cats %dx%d need=%s busy=%s" % (w, h, need, pg.evaluate("window.__KC.state.care.busy")), flush=True)
            # shop: clock entry must be recognise; choose correct by native click
            pg.goto("file://" + ROOT + "/kids-shop-and-clocks/index.html"); pg.wait_for_timeout(600)
            pg.evaluate("document.getElementById('home-clock-btn').click()"); pg.wait_for_timeout(400)
            mode = pg.evaluate("KidsShopClocks.state.clock.mode")
            idx = pg.evaluate("""() => { var ck=KidsShopClocks.state.clock; var i=-1;
              ck.choices.forEach(function(c,k){ if(c.hour===ck.targetHour && c.minute===ck.targetMinute) i=k; }); return i; }""")
            pg.evaluate("document.querySelectorAll('[data-testid=clock-choice]')[%d].click()" % idx); pg.wait_for_timeout(400)
            done = pg.evaluate("KidsShopClocks.state.clock.done")
            print("modern shop-clock %dx%d entryMode=%s correctDone=%s" % (w, h, mode, done), flush=True)
            # shop list bottom audit (modern layout)
            pg.evaluate("KidsShopClocks.startShop(0);"); pg.wait_for_timeout(400)
            bad = pg.evaluate("""() => { var app=document.getElementById('app'); var ab=app.getBoundingClientRect().bottom; var out=[];
              document.querySelectorAll('button').forEach(function(el){ var r=el.getBoundingClientRect(); var s=getComputedStyle(el);
                if(r.width>4&&r.height>4&&s.display!=='none'&&s.visibility!=='hidden'&&r.bottom>ab+1) out.push(el.className+' b='+Math.round(r.bottom)); });
              return out; }""")
            print("modern shop-list bottom %dx%d clipped=%s" % (w, h, bad if bad else "NONE"), flush=True)
            ctx.close()
        b.close()
    print("modern errors:", errs[:8] if errs else "none", flush=True)

if __name__ == "__main__":
    main()
