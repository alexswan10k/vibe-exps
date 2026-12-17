#!/usr/bin/env python3
"""Narration spot-check after bridge rewiring: CDP tap (touchstart unlocks audio)
on speak/prompt controls, speechSynthesis.speak spy records utterances."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import harness2 as H
from playwright.sync_api import sync_playwright

def main():
    with sync_playwright() as p:
        c = H.Ctx(p)
        # cats: tap speak button on home
        c.open("cats")
        box = c.pg.locator("#speakBtn").bounding_box()
        c.pg.touchscreen.tap(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        c.pg.wait_for_timeout(600)
        print("cats speakBtn speech:", c.pg.evaluate("window.__speech || []"), "lastSpeech:", c.pg.evaluate("window.__KC.state.lastSpeech"), flush=True)
        # cats: prompt bubble in care station
        c.pg.evaluate("document.querySelector('[data-goto=care]').click()")
        c.pg.wait_for_timeout(700)
        n0 = c.pg.evaluate("(window.__speech||[]).length")
        box = c.pg.locator("#careHint").bounding_box()
        c.pg.touchscreen.tap(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        c.pg.wait_for_timeout(500)
        print("cats careHint tap utterances +%d:" % (c.pg.evaluate("(window.__speech||[]).length")-n0), c.pg.evaluate("window.__speech||[]"), flush=True)
        # shop: prompt card tap (touchstart unlocks, bridge/native click speaks)
        c.open("shop")
        c.pg.evaluate("KidsShopClocks.startClock(0);")
        c.pg.wait_for_timeout(500)
        n0 = c.pg.evaluate("(window.__speech||[]).length")
        box = c.pg.locator("#prompt-card").bounding_box()
        c.pg.touchscreen.tap(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        c.pg.wait_for_timeout(600)
        sp = c.pg.evaluate("window.__speech||[]")
        print("shop prompt-card tap utterances +%d last=%r" % (len(sp)-n0, sp[-1] if sp else ""), flush=True)
        # physics: speak button
        c.open("physics")
        box = c.pg.locator("#speakBtn").bounding_box()
        c.pg.touchscreen.tap(box["x"]+box["width"]/2, box["y"]+box["height"]/2)
        c.pg.wait_for_timeout(600)
        print("physics speakBtn speech:", c.pg.evaluate("window.__speech || []"), flush=True)
        print("speech-check errors:", c.errs[:6] if c.errs else "none", flush=True)
        c.close()

if __name__ == "__main__":
    main()
