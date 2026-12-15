import sys; sys.path.insert(0,'/tmp/kids-evidence')
from harness import *
fails=0
def check(c): 
    global fails
    if not c.close(): fails+=1

def physics(p,w,h,ipad,full=True):
    c=Ctx(p,w,h,ipad=ipad); c.open("physics"); c.measure("home")
    c.tap(".card-ramp","ramp-card"); c.measure("ramp")
    c.tap(".slope-btn[data-level='1']","slope1"); c.tap(".slope-btn[data-level='3']","slope3")
    log(" level=",c.state("window.__KP.state.ramp.level"))
    c.tap("#rampGo","rampGO",wait=250); c.pg.wait_for_timeout(2800)
    log(" againAfterRun=",c.state("document.getElementById('rampAgain').style.visibility"))
    if c.state("document.getElementById('rampAgain').style.visibility")=="visible": c.tap("#rampAgain","rampAgain")
    c.tap("#homeBtn","home"); c.tap(".card-seesaw","seesaw-card"); c.measure("seesaw")
    c.tap("#blockAdd","blockAdd1"); c.tap("#blockAdd","blockAdd2"); c.pg.wait_for_timeout(900)
    log(" blocks=",c.state("window.__KP.state.seesaw.blocks"))
    c.tap("#blockRemove","blockRemove"); c.pg.wait_for_timeout(900); c.tap("#blockAdd","blockAdd3"); c.pg.wait_for_timeout(900)
    c.tap("#tipBtn","tip"); c.pg.wait_for_timeout(600); c.measure("seesaw-predict?")
    panel=c.state("document.getElementById('predictPanel').hidden")
    log(" predictHidden=",panel)
    if panel==False:
        c.tap("#predictLeft","predictLeft"); c.pg.wait_for_timeout(1600)
    else:
        c.tap("#tipBtn","tip2"); c.pg.wait_for_timeout(1600)
    ag=c.state("document.getElementById('seesawAgain').style.visibility"); log(" seesawAgainVis=",ag)
    if ag=="visible": c.tap("#seesawAgain","seesawAgain")
    c.tap("#homeBtn","home2"); c.tap(".card-sort","sort-card"); c.measure("sort")
    for i in range(3):
        key=c.state("window.__KP.state.sort.item && window.__KP.state.sort.item.cat")
        log(f" sort round{i} itemCat={key}")
        if key:
            sel="#binA" if c.pg.locator("#binA").get_attribute("data-key")==key else "#binB"
            c.tap(sel,f"sort-bin-{i}"); c.pg.wait_for_timeout(1600)
        else: break
    done=c.state("window.__KP.state.sort.done"); log(" sortDone=",done)
    c.tap("#sortChange","sortChange"); c.pg.wait_for_timeout(600); c.measure("sort-after-change")
    c.shot(f"physics-{w}x{h}-{'ipad' if ipad else 'gen'}")
    return check(c)

def words(p,w,h,ipad):
    c=Ctx(p,w,h,ipad=ipad); c.open("words"); c.measure("home"); c.shot(f"words-home-{w}x{h}-{'ipad' if ipad else 'gen'}")
    c.tap(".card-rhyme","rhyme-card"); c.measure("rhyme"); c.tap("[data-correct='1']","rhyme-correct")
    log(" rhymeReady=",c.state("document.getElementById('rhymeNext').classList.contains('ready')"))
    c.tap("#rhymeNext","rhymeNext"); c.measure("rhyme2")
    c.tap("#homeBtn","home"); c.tap(".card-build","build-card"); c.measure("build")
    for k in range(4):
        letter=c.state("(()=>{var t=document.getElementById('buildPromptText').textContent;var m=t.match(/word (\\w+)\\?/);if(!m)return null;var done=document.querySelectorAll('#buildSlots .slot-done').length;return m[1][done]||null})()")
        log(f" build step{k} need={letter}")
        if not letter: break
        idx=c.state(f"(()=>{{var bs=[...document.querySelectorAll('#buildTiles button')];for(var i=0;i<bs.length;i++){{if(!bs[i].classList.contains('tile-used')&&bs[i].textContent.trim()==='{letter}')return i}}return -1}})()")
        if idx is None or idx<0: break
        c.tap("#buildTiles button",f"build-tile{k}",index=int(idx))
        if c.state("document.getElementById('buildNext').classList.contains('ready')"): log(" buildDone=ready"); break
    c.tap("#homeBtn","home2"); c.tap(".card-story","story-card"); c.measure("story")
    for k in range(5):
        placed=c.state("document.querySelectorAll('#storySlots .slot-done').length")
        log(f" story placed={placed}")
        idx=c.state(f"(()=>{{var bs=[...document.querySelectorAll('#storyCards button')];for(var i=0;i<bs.length;i++){{if(bs[i].dataset.step=='{placed}')return i}}return -1}})()")
        if idx is None or idx<0: break
        c.tap("#storyCards button",f"story-step{k}",index=int(idx))
        if c.state("document.getElementById('storyNext').classList.contains('ready')"): log(" storyDone=ready"); break
    c.tap("#homeBtn","home3"); c.tap(".card-feelings","feel-card"); c.measure("feelings")
    c.tap("#feelChoices [data-correct='1']","feel-correct1"); c.pg.wait_for_timeout(1300); c.measure("feelings2")
    c.tap("#feelChoices [data-correct='1']","feel-correct2")
    log(" feelReady=",c.state("document.getElementById('feelNext').classList.contains('ready')"))
    c.tap("#homeBtn","home4"); c.tap(".card-trace","trace-card"); c.measure("trace")
    c.tap("#tracePrompt","tracePrompt")
    box=c.pg.locator("#traceCanvas").bounding_box()
    if box: c.tap_xy(box['x']+box['width']/2,box['y']+box['height']/2,"traceCanvasTap",expect=0,wait=300)
    c.shot(f"words-trace-{w}x{h}")
    return check(c)

def cats(p,w,h,ipad):
    c=Ctx(p,w,h,ipad=ipad); c.open("cats"); c.measure("home")
    # care: correct taps x3 rounds
    c.tap(".card-care","care-card"); c.measure("care")
    for r in range(3):
        need=c.state("window.__KC.state.care.need"); phase=c.state("window.__KC.state.care.phase")
        log(f" care round{r} need={need} phase={phase}")
        if phase=="scoop":
            c.tap("#scoopBtn","scoop"); c.pg.wait_for_timeout(1800); continue
        if phase=="routine":
            step=c.state("window.__KC.state.care.routineStep")
            # tap any routine card matching hint: tap all cards one by one until phase changes handled by tapping correct via dataset.step? inspect cards
            c.tap_all_visible(".care-card","routine-card",wait=1200,maxn=3); c.pg.wait_for_timeout(1200); continue
        if need: c.tap(f".care-card[data-need='{need}']",f"care-correct{r}"); c.pg.wait_for_timeout(2200)
        else: break
    log(" careCompleted=",c.state("window.__KC.state.care.completed"))
    c.tap("#homeBtn","home"); c.tap(".card-feel","feel-card"); c.measure("feelings")
    c.tap_all_visible(".feel-card","feel-mood",wait=900,maxn=3); c.pg.wait_for_timeout(1500); c.measure("feelings-after")
    c.tap("#homeBtn","home2"); c.tap(".card-count","count-card"); c.measure("count")
    c.tap_all_visible(".count-item","count-item",wait=350,maxn=4)
    c.tap_all_visible(".num-card","count-num",wait=900,maxn=3); c.pg.wait_for_timeout(1200); c.measure("count-after")
    c.shot(f"cats-{w}x{h}-{'ipad' if ipad else 'gen'}")
    return check(c)

def shop(p,w,h,ipad):
    c=Ctx(p,w,h,ipad=ipad); c.open("shop"); c.measure("home")
    c.tap("#home-shop-btn","shop-card"); c.measure("shop-list")
    # tap each distinct toy once until basket full (go unlocked); toy cards toggle, so never re-tap same index
    for i in range(6):
        locked=c.state("(()=>{var b=document.querySelector('.shop-next-row .big-action-btn');return b?b.classList.contains('locked'):null})()")
        donechips=c.state("document.querySelectorAll('.list-chip.done').length")
        log(" shop locked=",locked,"doneChips=",donechips)
        if locked==False: break
        c.tap(".toy-card",f"toy{i}",index=i,wait=550)
    c.measure("shop-list2")
    go=c.state("(()=>{var b=document.querySelector('.shop-next-row .big-action-btn');return b&&!b.classList.contains('locked')})()")
    log(" shopGoEnabled=",go)
    if go: c.tap(".shop-next-row .big-action-btn","shopGo",wait=900)
    c.measure("till"); c.shot(f"shop-till-{w}x{h}-{'ipad' if ipad else 'gen'}")
    c.tap_all_visible(".coin-btn","coin",wait=600,maxn=3); c.pg.wait_for_timeout(1000); c.measure("till-after-coins")
    c.tap("#home-btn","shop-home")
    c.tap("#home-clock-btn","clock-card"); c.measure("clock-rec")
    # tap correct choice: aria-label matches prompt phrase in prompt-parent-hint (contains phrase)
    idx=c.state("(()=>{var hint=document.getElementById('prompt-parent-hint').textContent||'';var bs=[...document.querySelectorAll('[data-testid=clock-choice]')];for(var i=0;i<bs.length;i++){var lab=bs[i].getAttribute('aria-label');if(lab&&hint.indexOf(lab.replace('Clock showing ',''))>=0)return i}return -1})()")
    log(" clockCorrectIdx=",idx)
    if idx is not None and idx>=0: c.tap("[data-testid='clock-choice']","clock-correct",index=int(idx),wait=1100)
    c.measure("clock-after")
    ag=c.state("!!document.querySelector('[data-testid=clock-again]')"); log(" clockAgainShown=",ag)
    # preset flows are tested separately (bigclock)
    return check(c)

def shopset(p,w,h,ipad):
    c=Ctx(p,w,h,ipad=ipad,preset="localStorage.setItem('kidsShopClocks.v1', JSON.stringify({sound:true,speech:false,stars:0,shopRound:0,clockFlow:3}))")
    c.open("shop"); c.tap("#home-clock-btn","clock-card"); c.measure("clock-set")
    info=c.state("(()=>{var el=document.querySelector('.big-clock');if(!el)return null;var r=el.getBoundingClientRect();return{w:Math.round(r.width),h:Math.round(r.height)}})()")
    log(" bigClockRect=",info)
    sweep=c.state("(()=>{var t=document.getElementById('prompt-parent-hint').textContent||'';return t})()")
    log(" clockHint=",sweep)
    # target from digital display in prompt visual
    target=c.state("(()=>{var e=document.querySelector('.prompt-visual .pnum');return e?e.textContent.trim():null})()")
    log(" clockTargetDigital=",target)
    if target:
        parts=target.split(":"); hour=parts[0]; minute=parts[1]
        c.tap(f"[data-testid='hour-num-{hour}']",f"hour-{hour}")
        # minute zone testid minute-zone-<m>
        c.tap(f"[data-testid='minute-zone-{minute}']",f"minute-{minute}")
    c.tap("[data-testid='clock-check']","clockCheck",wait=1100); c.measure("clock-set-after")
    log(" clockAgain=",c.state("!!document.querySelector('[data-testid=clock-again]')"))
    c.shot(f"shop-clockset-{w}x{h}-{'ipad' if ipad else 'gen'}")
    # also tap a clock-face hour hit circle (center of clock top via evaluating a [data-hour-hit] element box from JS svg circle)
    return check(c)

def learning(p,w,h,ipad):
    c=Ctx(p,w,h,ipad=ipad); c.open("learning"); c.measure("home")
    boxes=c.pg.locator(".home-card").count(); log(" homeCards=",boxes)
    if boxes: c.tap(".home-card","home-card0",index=0,wait=900)
    c.measure("game1")
    c.tap_all_visible(".choice-card","choice",wait=700,maxn=3)
    c.measure("game1-after")
    c.tap("#home-btn","learning-home")
    c.measure("home2")
    return check(c)

def letter(p,w,h,ipad):
    c=Ctx(p,w,h,ipad=ipad); c.open("letter"); c.measure("home")
    c.tap(".room.zoo","zoo-room",wait=800); c.measure("zoo")
    c.tap_all_visible(".lt","zoo-letter",wait=400,maxn=2)
    log(" zooCardHidden=",c.state("document.getElementById('zoo-card').hidden"))
    # close card by tapping it
    try: c.tap("#zoo-card .card","zooCardClose")
    except Exception: pass
    c.pg.evaluate("go('menu')"); c.pg.wait_for_timeout(500)
    c.tap(".room.farm","farm-room",wait=800); c.measure("farm")
    c.tap_all_visible(".tile","farm-tile",wait=500,maxn=3)
    c.tap("#hint","farmHint")
    c.pg.evaluate("go('menu')"); c.pg.wait_for_timeout(500)
    c.tap(".room.trace","trace-room",wait=800); c.measure("trace")
    c.tap("#trace-canvas","traceCanvasArea",expect=0,wait=300) if False else None
    # buttons are .btn in actions (hear/clear/next) - tap via evaluate go menu first? they have onclick handlers; use locator by onclick attr? generic tap all .btn visible except round home
    c.tap_all_visible("#trace .btn","traceBtn",wait=500,maxn=3)
    c.shot(f"letter-{w}x{h}")
    return check(c)

def toddler(p,w,h,ipad):
    c=Ctx(p,w,h,ipad=ipad); c.open("toddler"); c.measure("home")
    c.tap("#speak-target-btn","speakTarget")
    c.tap_all_visible(".option-card","option",wait=700,maxn=3); c.pg.wait_for_timeout(800); c.measure("after-option")
    hasNext=c.state("!!document.querySelector('.btn-indigo')"); log(" toddlerNextShown=",hasNext)
    if hasNext: c.tap(".btn-indigo","toddlerNext",wait=700)
    c.measure("round2")
    if c.state("!!document.querySelector('.btn-story')"): c.tap(".btn-story","storyBtn",wait=800)
    c.shot(f"toddler-{w}x{h}")
    return check(c)

with sync_playwright() as p:
    which=sys.argv[1] if len(sys.argv)>1 else "physics,words,cats,shop"
    w=int(sys.argv[2]) if len(sys.argv)>2 else 1024; h=int(sys.argv[3]) if len(sys.argv)>3 else 768
    ipad=(sys.argv[4]=="ipad") if len(sys.argv)>4 else True
    for name in which.split(","):
        fn={"physics":physics,"words":words,"cats":cats,"shop":shop,"learning":learning,"letter":letter,"toddler":toddler}[name]
        try:
            if name=="shop": shopset(p,w,h,ipad)
            fn(p,w,h,ipad)
        except Exception as e:
            log(f"FATAL {name}: {e}"); fails+=1
    log(f"TOTAL-ERROR-FAILS={fails}")
    open("/tmp/kids-evidence/flows-result.txt","w").write("\n".join(RESULTS))
