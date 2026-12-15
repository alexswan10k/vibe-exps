import sys, json, os
from playwright.sync_api import sync_playwright
ROOT="/Users/alex/orca/workspaces/vibe-exps/kids-ipad-fixes"
GAMES={"physics":f"{ROOT}/kids-physics-logic/index.html","words":f"{ROOT}/kids-words-stories/index.html","shop":f"{ROOT}/kids-shop-and-clocks/index.html","cats":f"{ROOT}/kids-cats/index.html","learning":f"{ROOT}/kids-learning-game/index.html","letter":f"{ROOT}/letter-garden/index.html","toddler":f"{ROOT}/toddler-word-game/index.html"}
IPADUA="Mozilla/5.0 (iPad; CPU OS 10_3_4 like Mac OS X) AppleWebKit/603.2.4 (KHTML, like Gecko) Version/10.0 Mobile/14E277 Safari/602.1"
SHOTS="/tmp/kids-evidence/shots"; os.makedirs(SHOTS,exist_ok=True)
RESULTS=[]
def log(*a):
    s=" ".join(str(x) for x in a); print(s); RESULTS.append(s)
class Ctx:
    def __init__(self,p,w,h,ipad=False,legacy=True,preset=None):
        self.errs=[]
        self.browser=p.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args=['--no-sandbox'])
        ctx=self.browser.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=ipad,user_agent=(IPADUA if ipad else None))
        self.pg=ctx.new_page(); pg=self.pg
        pg.set_default_timeout(4000)
        pg.on("console",lambda m: self.errs.append(f"console.{m.type}: {m.text}") if m.type=="error" else None)
        pg.on("pageerror",lambda e: self.errs.append(f"pageerror: {e}"))
        pg.add_init_script("try{delete window.PointerEvent;}catch(e){} try{Object.defineProperty(window,'PointerEvent',{value:undefined,configurable:true});}catch(e){}")
        if preset: pg.add_init_script(preset)
        self.limit=h-96 if ipad else h
        self.w=w; self.h=h; self.ipad=ipad; self.legacy=legacy
    def open(self,name):
        self.pg.goto("file://"+GAMES[name]); self.pg.wait_for_timeout(650)
        if self.legacy:
            self.pg.evaluate("document.documentElement.classList.add('legacy-gap')"); self.pg.wait_for_timeout(350)
        self.pg.evaluate("""()=>{window.__clicks=[];document.addEventListener('click',function(e){try{var b=e.target;while(b&&b.nodeType===1&&!(b.tagName==='BUTTON'))b=b.parentNode;window.__clicks.push(b?(b.id||b.className||b.tagName):e.target.tagName);}catch(err){window.__clicks.push('ERR');}},true);}""")
        log(f"[{name} {self.w}x{self.h} ipad={self.ipad} legacy={self.legacy}] opened PointerEvent={self.pg.evaluate('typeof window.PointerEvent')} appH={self.appheight()}")
    def appheight(self):
        try: return self.pg.evaluate("(()=>{var a=document.getElementById('app')||document.querySelector('.app-shell')||document.getElementById('game-container');return a?Math.round(a.getBoundingClientRect().height):document.querySelector('.screen.on')?Math.round(document.querySelector('.screen.on').getBoundingClientRect().height):null})()")
        except Exception: return None
    def clicks(self): return self.pg.evaluate("window.__clicks.length")
    def measure(self,label):
        info=self.pg.evaluate("""()=>{
          const vis=el=>{const r=el.getBoundingClientRect();const s=getComputedStyle(el);return r.width>1&&r.height>1&&s.display!=='none'&&s.visibility!=='hidden';};
          return [...document.querySelectorAll('button')].filter(vis).map(el=>{const r=el.getBoundingClientRect();return{id:el.id,cls:String(el.className).slice(0,45),w:Math.round(r.width),h:Math.round(r.height),b:Math.round(r.bottom),r:Math.round(r.right),x:Math.round(r.x),y:Math.round(r.y),dis:el.disabled};});
        }""")
        bad=[]
        for bt in info:
            if bt['b']>self.limit: bad.append(f"BOTTOM {bt['id'] or bt['cls']} b={bt['b']}>{self.limit}")
            if bt['r']>self.w: bad.append(f"RIGHT {bt['id'] or bt['cls']} r={bt['r']}>{self.w}")
            if bt['x']<0 or bt['y']<0: bad.append(f"NEGATIVE {bt['id'] or bt['cls']} @({bt['x']},{bt['y']})")
        # parents (grown-ups) pill is intentionally small; play controls should be >=72 in at least one dim? report small play buttons
        small=[f"SMALL {bt['id'] or bt['cls']} {bt['w']}x{bt['h']}" for bt in info if not bt['dis'] and ('parents' not in bt['cls'] and 'parent' not in (bt['id'] or '')) and (bt['w']<70 or bt['h']<70)]
        log(f" measure[{label}] buttons={len(info)} limitBottom={self.limit} violations={bad+small if (bad+small) else 'NONE'}")
        return info
    def tap_xy(self,x,y,label,expect=1,wait=450):
        before=self.clicks()
        self.pg.touchscreen.tap(x,y); self.pg.wait_for_timeout(wait)
        n=self.clicks()-before
        status="OK" if n==expect else f"FAIL(count={n} expected {expect})"
        log(f"  tap {label} @({int(x)},{int(y)}) clicks={n} {status}")
        return n==expect
    def tap(self,sel,label,expect=1,wait=450,index=0):
        try:
            loc=self.pg.locator(sel).nth(index); box=loc.bounding_box()
            if not box: log(f"  tap {label} NO-BOX {sel}"); return False
            if box['x']+box['width']/2>self.w or box['y']+box['height']/2>self.h: log(f"  tap {label} OUT-OF-VIEWPORT box={box}"); return False
            return self.tap_xy(box['x']+box['width']/2,box['y']+box['height']/2,label,expect,wait)
        except Exception as e:
            log(f"  tap {label} ERR {e}"); return False
    def tap_all_visible(self,sel,label,wait=500,maxn=8):
        n=self.pg.locator(sel).count(); ok=0; tot=0
        for i in range(min(n,maxn)):
            try:
                box=self.pg.locator(sel).nth(i).bounding_box()
                if not box: continue
                if self.pg.locator(sel).nth(i).is_disabled(): continue
                tot+=1
                if self.tap_xy(box['x']+box['width']/2,box['y']+box['height']/2,f"{label}[{i}]",1,wait): ok+=1
            except Exception: pass
        log(f"  tap_all {label}: {ok}/{tot} fired-once")
        return ok,tot
    def shot(self,name):
        path=f"{SHOTS}/{name}.png"; self.pg.screenshot(path=path); log(f"  shot {path}")
    def state(self,expr):
        try: return self.pg.evaluate(expr)
        except Exception as e: return f"ERR {e}"
    def close(self):
        log(f" errors: {self.errs if self.errs else 'none'}")
        self.browser.close()
        return len(self.errs)==0
