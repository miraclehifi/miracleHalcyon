import warnings; warnings.filterwarnings('ignore')
exec(open('contrast.py',encoding='utf8').read().split("for n,d in")[0])
B=(('title','ink',(400,296,700,326)),('lead','ink',(400,350,800,370)),('para','ink-muted',(400,392,1040,482)),('links','ink-muted',(400,502,690,520)),('nav','ink-muted',(1140,24,1395,44)),('logo','ink',(40,24,193,46)),('switch','ink-muted',(680,756,758,772)))
for f in "02 03 04 06 07 08 10 11 12 13 14 15".split():
    d=1 if f in ("02","04","06","08","10","12","14") else 0; im=Image.open(f'out/{f}/view.png').convert('RGB'); o=[]
    for z,t,b in B:
        v=sorted(cr(L(h(tok[t][d])),L(p)) for p in im.crop(b).getdata()); o.append(f"{z} {v[len(v)//200]:.2f}/{v[len(v)//2]:.2f}")
    print(f,' '.join(o))
