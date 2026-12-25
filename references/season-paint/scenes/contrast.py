from PIL import Image
import re
css=open('../../../src/styles/tokens.css',encoding='utf8').read()
tok={}
for n,a,b in re.findall(r'--(ink[a-z-]*|accent[a-z-]*):\s*light-dark\(\s*(#\w+)\s*,\s*(#\w+)\s*\)',css): tok[n]=(a,b)
def L(c):
    f=lambda v:(v/12.92 if v<=.03928 else ((v+.055)/1.055)**2.4)
    r,g,b=[f(v/255) for v in c[:3]]; return .2126*r+.7152*g+.0722*b
h=lambda s:tuple(int((s[1:] if len(s)==7 else ''.join(c*2 for c in s[1:]))[i:i+2],16) for i in(0,2,4))
cr=lambda a,b:(max(a,b)+.05)/(min(a,b)+.05)
for n,d in (('01',0),('05',0),('09',0),('16',1)):
    im=Image.open(f'out/r{n}.png').convert('RGB')
    for zone,box in (('正文',(404,168,1036,516)),('顶栏右',(1140,14,1395,54)),('logo',(40,14,190,54))):
        px=[L(p) for p in im.crop(box).resize((80,40)).getdata()]
        worst=max(px) if d else min(px)
        print(n,zone,{k:round(cr(L(h(v[d])),worst),2) for k,v in tok.items()})
