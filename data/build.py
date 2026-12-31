"""Makes ../monthly.js: returns for every month and exchange rates. Run: python data/build.py <folder with the downloaded files>
Files: kf.zip, dev.zip, xus.zip, em.zip  = Kenneth R. French data library (F-F_Research_Data_Factors, Developed_3_Factors, Developed_ex_US_3_Factors, Emerging_5_Factors)
       ndx.csv, gs5.csv                  = fred.stlouisfed.org NASDAQ100 and GS5;  gold.csv = github.com/datasets/gold-prices;  btc.csv = github.com/coinmetrics/data
       fxe.csv                           = BIS WS_XRU, monthly, end of period (rows of the countries below)
The pattern inside each year comes from these files. The months are then moved evenly so that every calendar year ends exactly at the yearly return in history.js."""
import csv,io,json,math,re,subprocess,sys,zipfile
from pathlib import Path
D=Path(sys.argv[1]); R=Path(__file__).parent.parent; LAST=2025
year=json.loads(subprocess.check_output(['node','-e','const h=require("./history.js").HIST;console.log(JSON.stringify(h))'],cwd=R))
def french(f):
    o={}
    with zipfile.ZipFile(D/f) as z: t=z.read(z.namelist()[0]).decode('latin1')
    for l in t.splitlines():
        p=[x.strip() for x in l.split(',')]
        if re.fullmatch(r'\d{6}',p[0]): o[int(p[0][:4]),int(p[0][4:])]=1+(float(p[1])+float(p[-1]))/100
    return o
def table(f,c=1,name=None):
    o={}
    for i,p in enumerate(csv.reader(open(D/f,encoding='utf8'))):
        if i==0: c=p.index(name) if name else c; continue
        if len(p)>c and p[c] not in('','.'): o[int(p[0][:4]),int(p[0][5:7])]=float(p[c]) # the last value of the month stays
    return o
prev=lambda k:(k[0]-1,12) if k[1]==1 else (k[0],k[1]-1)
change=lambda t:{k:v/t[prev(k)] for k,v in t.items() if prev(k) in t}
us=french('kf.zip'); dev=french('dev.zip')
def bonds(): # five-year bond bought at last month's yield and sold at this month's
    y=table('gs5.csv'); o={}
    for k,v in y.items():
        if prev(k) in y: a,b=y[prev(k)]/100,v/100; n=59/12; q=(1+b/2)**(-2*n); o[k]=1+a/12+(a/b)*(1-q)+q-1
    return o
SHAPE={'world':lambda y:dev if y>1990 else us,'sp':lambda y:us,'nasdaq':0,'em':0,'eafe':0,'agg':0,'gold':0,'btc':0,'bill':None,'homes':None}
one={'nasdaq':change(table('ndx.csv')),'em':french('em.zip'),'eafe':french('xus.zip'),'agg':bonds(),'gold':change(table('gold.csv')),'btc':change(table('btc.csv',name='PriceUSD'))}
out={}
for k,h in year.items():
    f=SHAPE[k]; first=None; v=[]
    for y in range(h['first'],LAST+1):
        src=(f(y) if callable(f) else one.get(k)); want=math.log(1+h['v'][y-h['first']]/100)
        if src is None: m=[want/12]*12
        else:
            if not all((y,i) in src for i in range(1,13)):
                if y==1986 and k=='nasdaq': src={**src,(1986,1):1.0} # the index began on 2 January 1986
                else: assert first is None,(k,y); continue
            m=[math.log(src[y,i]) for i in range(1,13)]; d=(want-sum(m))/12
            if abs(d)>.004: print(k,y,'moved by %.2f %% a month'%(d*100))
            m=[x+d for x in m]
        first=first or y; v+=[round((math.exp(x)-1)*1e4) for x in m]
    out[k]=[first,v]; print(k,first,len(v))
START={'EUR':('DE',1970),'CZK':('CZ',1994),'PLN':('PL',1995),'HUF':('HU',1993),'RON':('RO',2006),'UAH':('UA',1997),'SEK':('SE',1970),'DKK':('DK',1970),'NOK':('NO',1970),'GBP':('GB',1970),'CHF':('CH',1970)}
lev={}
for p in csv.reader(open(D/'fxe.csv',encoding='utf8')): lev.setdefault(p[4][:2],{})[int(p[7][:4]),int(p[7][5:7])]=float(p[8])
fx={}
for c,(a,y0) in START.items():
    ks=[(y,m) for y in range(y0,LAST+1) for m in range(1,13)]
    if c=='CZK': ks=[(1993,m) for m in range(2,13)]+ks
    fx[c]=[ks[0][0]*12+ks[0][1]-1,[round((lev[a][k]/lev[a][prev(k)]-1)*1e4) for k in ks]]; print(c,ks[0],len(ks),min(fx[c][1]),max(fx[c][1]))
pack=lambda d:'{\n'+',\n'.join(f"  {k}: [{a}, '{' '.join(map(str,v))}']" for k,(a,v) in d.items())+'\n}'
(R/'monthly.js').write_text(f"""/* Made by data/build.py, which names the sources. Changes in one month, in hundredths of a percent.
   MRET: returns in US dollars, first = first year. World shares before 1991 follow the monthly pattern of US shares.
   Bills and homes have no monthly pattern, so their year is spread evenly.
   MFX: change of the US dollar against a currency, first = year * 12 + month - 1. The euro before 1999 is the German mark.
   Currencies start after their last reform or period of very high inflation. */
const MRET = {pack(out)};
const MFX = {pack(fx)};
if (typeof module !== 'undefined') module.exports = {{ MRET, MFX }};
""",'utf8',newline='\n')
