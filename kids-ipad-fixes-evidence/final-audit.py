import re, glob
games=["kids-physics-logic","kids-words-stories","kids-shop-and-clocks","kids-cats","kids-learning-game","letter-garden","toddler-word-game"]
jsfiles=[]
for g in games:
    for f in sorted(glob.glob(g+"/**/*.js",recursive=True)):
        if "lucide" not in f: jsfiles.append(f)
    if g=="letter-garden": jsfiles.append("letter-garden/index.html")
apis=[
 ("replaceAll",r"\.replaceAll\("),("Array/String.at(",r"\.(at)\(\s*-?\d"),("Object.hasOwn",r"Object\.hasOwn"),
 ("structuredClone",r"structuredClone"),("Promise.allSettled",r"allSettled"),(".flat(/.flatMap(",r"\.(flat|flatMap)\("),
 ("globalThis",r"globalThis"),("padStart/padEnd",r"pad(Start|End)"),("trimStart/trimEnd",r"trim(Start|End)"),
 ("Object.values",r"Object\.values"),("Object.entries",r"Object\.entries"),("Object.assign",r"Object\.assign"),
 ("String.matchAll",r"matchAll"),("AbortController",r"AbortController"),("ResizeObserver",r"ResizeObserver"),
 ("IntersectionObserver",r"IntersectionObserver"),("URLSearchParams",r"URLSearchParams"),("fetch(",r"\bfetch\("),
 ("logical assignment ??= ||= &&=",r"(\?\?=|\|\|=|&&=)"),("optional chaining ?.",r"\?\."),("nullish ??",r"\?\?"),
 ("class fields (rough)",r"^\s{4}[A-Za-z_]+\s*=\s*[^=]"),("top-level await",r"^\s*await\s"),("import/export",r"^\s*(import|export)\s"),
 ("Element.animate",r"\.animate\("),("el.closest(",r"\.closest\("),("focus({})",r"\.focus\(\{"),
 ("PointerEvent",r"PointerEvent"),("setPointerCapture",r"setPointerCapture"),("Array.from",r"Array\.from"),
 ("Array.find",r"\.find\("),("Array.includes/String.includes",r"\.includes\("),("String.repeat",r"\.repeat\("),
 ("Promise",r"Promise"),("Map/Set",r"new (Map|Set)\b"),("matchMedia",r"matchMedia"),
]
print("== RUNTIME API INVENTORY (own JS only, excl. vendored lucide) ==")
for name,pat in apis:
    hits=[]
    for f in jsfiles:
        t=open(f,errors='ignore').read()
        c=len(re.findall(pat,t,re.M))
        if c: hits.append(f"{f}:{c}")
    print(f"{name:38} {' | '.join(hits) if hits else 'none'}")
print("\n== lucide.min.js ==")
t=open("toddler-word-game/lucide.min.js",errors='ignore').read()
for name,pat in apis:
    c=len(re.findall(pat,t,re.M))
    if c: print(f"{name:38} {c}")
print("\n== HANDLER INVENTORY ==")
for f in jsfiles:
    t=open(f,errors='ignore').read()
    ev={}
    for e in ["click","pointerdown","pointerup","pointermove","touchstart","touchend","touchmove","mousedown","keydown","gesturestart"]:
        c=len(re.findall(r"addEventListener\(['\"]"+e+r"['\"]",t))
        if c: ev[e]=c
    oc=len(re.findall(r"onclick\s*=",t))
    if ev or oc: print(f"{f}: {ev} onclick-prop={oc}")
