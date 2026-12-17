#!/usr/bin/env python3
"""Targeted rechecks: predictLeft corner, shop bottoms after till restructure, EXC-lost variants."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness2 as H
from playwright.sync_api import sync_playwright

def main():
    with sync_playwright() as p:
        c = H.Ctx(p)
        # predictLeft corner debug + rerun
        for v in ["corner", "centre"]:
            c.open("physics")
            c.setup("physics", H.SPECIAL_SETUP["#predictLeft"])
            g = H.geom(c.pg, "#predictLeft", 0)
            info = c.pg.evaluate("""([x,y]) => {
              var el = document.elementFromPoint(x,y);
              var chain = []; var b = el;
              while (b && chain.length < 6) { chain.push((b.tagName||'') + '.' + String(b.className && b.className.baseVal!==undefined ? b.className.baseVal : b.className).slice(0,30)); b = b.parentNode; }
              var btn = document.getElementById('predictLeft'); var r = btn.getBoundingClientRect();
              return {x:x,y:y,hit:chain,btnRect:{x:r.x,y:r.y,w:r.width,h:r.height}, panelHidden: document.getElementById('predictPanel').hidden, busy: window.__KP.state.seesaw.busy};
            }""", [g["x"]+9, g["y"]+9])
            print("predict corner probe:", info, flush=True)
            r = H.run_variant(c, "physics", H.SPECIAL_SETUP["#predictLeft"], "#predictLeft", 0, v, "window.__KP.state.seesaw.predicted")
            print("predict", v, "->", r, flush=True)
        # EXC-lost variants
        for (game, setup_js, sel, idx, expr, v) in [
            ("physics", H.game_setup_js("physics", "ramp"), "#rampGo", 0, "String(window.__KP.state.ramp.busy)", "centre"),
            ("physics", H.game_setup_js("physics", "seesaw"), "#blockAdd", 0, "window.__KP.state.seesaw.blocks", "long1200"),
            ("physics", H.game_setup_js("physics", "seesaw"), "#tipBtn", 0, "document.getElementById('predictPanel').hidden", "sloppy40"),
        ]:
            r = H.run_variant(c, game, setup_js, sel, idx, v, expr)
            print("lost-variant", sel, v, "->", r, flush=True)
        # shop bottoms at all heights, both till + list + clock-set
        for (js, lab) in [("KidsShopClocks.startShop(0);", "shop-list"),
                         (H.SPECIAL_SETUP["[data-testid='coin-5']"], "shop-till"),
                         ("KidsShopClocks.startClock(1);", "clock-set"),
                         ("KidsShopClocks.startClock(3);", "clock-set-half")]:
            c.open("shop"); c.setup("shop", js)
            for h in [768, 720, 672, 600]:
                c.resize(1024, h)
                H.bottom_audit(c, "shop", js, lab)
            c.resize(1024, 768)
        # overlap shop till/clock-rec at 768
        H.overlap_audit(c, "shop", H.SPECIAL_SETUP["[data-testid='coin-5']"], "shop-till-again")
        H.overlap_audit(c, "shop", "KidsShopClocks.startClock(0);", "clock-rec-again")
        print("TARGETED ERRORS:", c.errs[:8] if c.errs else "none", flush=True)
        c.close()

if __name__ == "__main__":
    main()
