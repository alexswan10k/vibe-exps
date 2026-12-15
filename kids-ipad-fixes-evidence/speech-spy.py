import sys, re; sys.path.insert(0,'/tmp/kids-evidence')
from harness import *
SPY="""window.__utt=[];
window.SpeechSynthesisUtterance=function(t){this.text=t;};
window.speechSynthesis={cancel:function(){},speak:function(u){window.__utt.push(u&&u.text!==undefined?u.text:String(u));},getVoices:function(){return[];},pause:function(){},resume:function(){}};
"""
EXPECTED={'a':'A is for ant.','b':'B is for bear.','c':'C is for cat.','d':'D is for dog.','e':'E is for elephant.','f':'F is for fish.','g':'G is for goat.','h':'H is for horse.','i':'I is for ice cream.','j':'J is for jet.','k':'K is for key.','l':'L is for lamp.','m':'M is for moon.','n':'N is for nut.','o':'O is for octopus.','p':'P is for pig.','q':'Q is for queen.','r':'R is for rainbow.','s':'S is for sun.','t':'T is for tree.','u':'U is for umbrella.','v':'V is for van.','w':'W is for whale.','x':'X is the last sound in fox.','y':'Y is for yacht.','z':'Z is for zip.'}
BAD=re.compile(r"[\U0001F000-\U0001FAFF☀-➿️·•★♥→]|[\\/+=]|([A-Za-z])\1\1")
def audit_utts(label,utts):
    bad=[u for u in utts if u and BAD.search(u)]
    log(f" speech-audit[{label}] utterances={len(utts)} bad={bad if bad else 'NONE'}")
    for u in utts[:14]: log(f"   utt: {u!r}")
    return not bad
with sync_playwright() as p:
    # ---- Letter Zoo: all 26 tiles ----
    c=Ctx(p,1024,768,ipad=True); c.open("letter")
    log(" spyPatch=", c.state("(()=>{try{window.__utt=[];window.speechSynthesis.speak=function(u){window.__utt.push(u&&u.text!==undefined?u.text:String(u));};window.speechSynthesis.cancel=function(){};window.speechSynthesis.getVoices=function(){return[];};return 'patched'}catch(e){return 'ERR '+e}})()"))
    c.tap(".room.zoo","zoo-room",wait=700)
    letters="abcdefghijklmnopqrstuvwxyz"; ok=0
    for i,L in enumerate(letters):
        c.pg.evaluate("window.__utt.length=0")
        c.tap(".lt",f"tile-{L}",index=i,wait=450)
        utts=c.state("window.__utt.slice()")
        first=utts[0] if utts else None
        good = first==EXPECTED[L]
        if good: ok+=1
        log(f"  zoo {L}: first={first!r} expected={EXPECTED[L]!r} {'OK' if good else 'MISMATCH'}")
        # close card overlay by tapping it
        try:
            box=c.pg.locator("#zoo-card .card").bounding_box()
            if box: c.tap_xy(box['x']+box['width']/2,box['y']+box['height']/2,"close-card",expect=1,wait=350)
        except Exception: pass
        c.pg.wait_for_timeout(250)
    log(f"LETTER ZOO: {ok}/26 first-utterances match curated speakText")
    # deep dive A / X / Z full sequences
    for L in ["a","x","z"]:
        i=letters.index(L)
        c.pg.evaluate("window.__utt.length=0")
        c.tap(".lt",f"deep-{L}",index=i,wait=300)
        c.pg.wait_for_timeout(5200)
        utts=c.state("window.__utt.slice()")
        log(f" deep {L} utterances={utts}")
        audit_utts(f"zoo-{L}-full",utts)
        try:
            box=c.pg.locator("#zoo-card .card").bounding_box()
            if box: c.tap_xy(box['x']+box['width']/2,box['y']+box['height']/2,"close-card",expect=1,wait=300)
        except Exception: pass
    # farm: tap a tile (letter sound) + hint + sound-out, audit utterances
    c.pg.evaluate("go('farm')"); c.pg.wait_for_timeout(800)
    c.pg.evaluate("window.__utt.length=0")
    c.tap(".tile","farm-tile0",wait=500)
    c.tap("#hint","farm-hint",wait=500)
    loc=c.pg.locator("#farm button",has_text="Sound it out").first; box=loc.bounding_box()
    if box: c.tap_xy(box['x']+box['width']/2,box['y']+box['height']/2,"farm-soundout",1,400)
    c.pg.wait_for_timeout(4200)
    audit_utts("letter-farm",c.state("window.__utt.slice()"))
    c.close()
