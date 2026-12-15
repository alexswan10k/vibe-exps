import sys; sys.path.insert(0,'/tmp/kids-evidence')
from harness import *
STATIONS={
 "physics":[(".card-ramp","ramp"),(".card-seesaw","seesaw"),(".card-sort","sort")],
 "words":[(".card-rhyme","rhyme"),(".card-build","build"),(".card-story","story"),(".card-feelings","feelings"),(".card-trace","trace")],
 "cats":[(".card-care","care"),(".card-feel","feelings"),(".card-count","count")],
 "shop":[("#home-shop-btn","shop-list"),("#home-clock-btn","clock")],
 "learning":[(".home-card","game0"),(".home-card","game1"),(".home-card","game2")],
 "letter":[(".room.zoo","zoo"),(".room.farm","farm"),(".room.trace","trace")],
 "toddler":[],
}
HOME={"physics":"#homeBtn","words":"#homeBtn","cats":"#homeBtn","shop":"#home-btn","learning":"#home-btn","letter":".btn.round","toddler":None}
def run_one(p,name,w,h,ipad,legacy,preset=None,shotkey=False):
    c=Ctx(p,w,h,ipad=ipad,legacy=legacy,preset=preset); c.open(name); c.measure("home")
    idx_used={}
    for sel,lab in STATIONS[name]:
        idx=idx_used.get(sel,0); idx_used[sel]=idx+1
        c.tap(sel,f"to-{lab}",index=idx,wait=650)
        c.measure(lab)
        if shotkey and lab in ("ramp","care","shop-list","clock","game0","farm"):
            c.shot(f"{name}-{lab}-{w}x{h}-{'ipad' if ipad else 'gen'}-{'legacy' if legacy else 'modern'}")
        home=HOME[name]
        if home:
            ok=c.tap(home,f"home-from-{lab}",wait=500)
            if not ok:
                try: c.pg.evaluate("document.querySelector('#homeBtn,#home-btn')&&document.querySelector('#homeBtn,#home-btn').click()")
                except Exception: pass
                c.pg.wait_for_timeout(400)
    if name=="toddler":
        c.tap_all_visible(".option-card","option",wait=500,maxn=3); c.measure("after-options")
    if name=="letter":
        # zoo grid is an intentional internal scroller; report separately in measure output
        pass
    return c.close()
with sync_playwright() as p:
    games=sys.argv[1].split(",")
    sizes=[tuple(int(x) for x in s.split("x")) for s in sys.argv[2].split(",")]
    mode=sys.argv[3] if len(sys.argv)>3 else "legacy-gen"  # legacy-gen | legacy-ipad | modern
    ipad = mode=="legacy-ipad"; legacy = mode!="modern"
    for (w,h) in sizes:
        for name in games:
            try: run_one(p,name,w,h,ipad,legacy,shotkey=True)
            except Exception as e: log(f"MATRIX-FATAL {name} {w}x{h}: {e}")
    # shop clock-set preset at each size (legacy)
    if legacy and "shop" in games:
        for (w,h) in sizes:
            try:
                c=Ctx(p,w,h,ipad=ipad,legacy=legacy,preset="localStorage.setItem('kidsShopClocks.v1', JSON.stringify({sound:true,speech:false,stars:0,shopRound:0,clockFlow:5}))")
                c.open("shop"); c.tap("#home-clock-btn","clock-card",wait=700); c.measure("clock-set-quarter")
                info=c.state("(()=>{var el=document.querySelector('.big-clock');if(!el)return null;var r=el.getBoundingClientRect();return{w:Math.round(r.width),h:Math.round(r.height),b:Math.round(r.bottom)}})()")
                log(f" bigClockQuarter {w}x{h} = {info} square={info and info['w']==info['h']}")
                c.shot(f"shop-clocksetQ-{w}x{h}-{'ipad' if ipad else 'gen'}-legacy")
                c.close()
            except Exception as e: log(f"MATRIX-FATAL shopset {w}x{h}: {e}")
