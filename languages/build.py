"""Builds ../lang.js. en.txt has "key|text"; every other file has only the texts, in the same order and with the same # sections."""
import hashlib,json,re,sys
from pathlib import Path
D=Path(__file__).parent
def read(p):
    out=[];sec=None
    for l in p.read_text('utf8').splitlines():
        l=l.strip()
        if not l: continue
        if l.startswith('# '): sec=l; out.append((sec,[]))
        else: out[-1][1].append(l)
    return out
en=read(D/'en.txt'); LANG={'en':{k:v for _,ls in en for k,v in (l.split('|',1) for l in ls)}}; bad=0
for p in sorted(D.glob('*.txt')):
    if p.stem=='en': continue
    t=read(p); LANG[p.stem]={}
    if [s for s,_ in t]!=[s for s,_ in en]: print(p.stem,'sections differ',[s for s,_ in t]); bad=1; continue
    for (s,a),(_,b) in zip(en,t):
        if len(a)!=len(b): print(p.stem,s,'has',len(b),'lines, needs',len(a)); bad=1; continue
        for x,y in zip(a,b):
            k,v=x.split('|',1); h=lambda q:sorted(re.findall(r'\{\w+\}',q))
            if h(v)!=h(y): print(p.stem,k,'placeholders differ:',y); bad=1
            LANG[p.stem][k]=y
if bad: sys.exit(1)
(D.parent/'lang.js').write_text('/* Made by languages/build.py. Edit the .txt files, not this one. */\nvar LANG = '+json.dumps(LANG,ensure_ascii=False,indent=0)+";\nif (typeof module !== 'undefined') module.exports = LANG;\n",'utf8',newline='\n')
print(len(LANG),'languages,',len(LANG['en']),'texts each')
# stamp the files with a version, so browsers never mix old and new ones after an update
R=D.parent; v=hashlib.sha1(b''.join(f.read_bytes() for f in sorted([*R.glob('*.js'),*R.glob('*.css')]))).hexdigest()[:8]
p=R/'index.html'; p.write_text(re.sub(r'((?:src|href)="[\w-]+\.(?:js|css))(?:\?v=\w+)?"',rf'\1?v={v}"',p.read_text('utf8')),'utf8',newline='\n'); print('version',v)
