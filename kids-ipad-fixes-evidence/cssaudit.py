import re, glob
files=["kids-physics-logic/style.css","kids-words-stories/style.css","kids-shop-and-clocks/style.css","kids-cats/style.css","kids-learning-game/style.css","toddler-word-game/styles.css"]
for f in files+["letter-garden/index.html"]:
    txt=open(f).read()
    if f.endswith("index.html"):
        txt="\n".join(re.findall(r'<style>(.*?)</style>',txt,re.S))
    # naive rule split
    print("\n==",f)
    for m in re.finditer(r'([^{}]+)\{([^{}]*)\}',txt):
        sel=m.group(1).strip().splitlines()[-1].strip()[:70]
        decls={}
        order=[]
        for d in m.group(2).split(';'):
            if ':' not in d: continue
            p,v=d.split(':',1); p=p.strip(); v=v.strip()
            decls.setdefault(p,[]).append(v)
        for p,vs in decls.items():
            for i,v in enumerate(vs):
                if re.search(r'\b(min|max|clamp)\(',v) and i==0:
                    print(f" NOFALLBACK {sel} :: {p}: {v}")
                if re.search(r'\b(min|max|clamp)\(',v) and i>0 and re.search(r'\b(width|height)\b',p):
                    pass
        # aspect-ratio / inset / gap usages count separately later
    for pat in [r'aspect-ratio\s*:',r'\binset\s*:',r'\bgap\s*:',r'place-items',r'100dvh',r'env\(',r':focus-visible',r'overscroll-behavior',r'backdrop-filter',r'clip-path',r'scroll-behavior']:
        c=len(re.findall(pat,txt))
        if c: print(f" feature {pat}: {c}")
