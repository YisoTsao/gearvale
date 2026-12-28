"""居民需求的圖：菜園、雜貨鋪（各三級）和日用品。用法 /tmp/bl/bin/python home_sprites.py [名稱開頭]，輸出到 art-raw/home，再跑 tools/pack_home.py"""
import sys,os
PICK=sys.argv[1] if len(sys.argv)>1 else ''; sys.argv=[sys.argv[0],'x','zzz']
from zone_sprites import *
import town_sprites as TS
TS.only=''; TS.OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../art-raw/home/'); os.makedirs(TS.OUT,exist_ok=True); TS.meta.clear()
M('pane','#D6F0EC',.15,coat=.5); M('cab','#7DB24E',.8,noise=.1); M('cab2','#A7D06A',.8,noise=.1); M('egg','#7A4C8C',.35); M('tom','#D9412F',.35); M('pump','#EE8A2C',.6)
def frame(b,x,y,z,w,d): # 種植箱
    b.box(x,y,z,w,d,.16,'timber',.012); b.box(x,y,z+.1,w-.08,d-.08,.08,'soil',.01)
def crop(b,x,y,z,k,s):
    if k==0: b.sph(x,y,z+.06,.1,'cab',(1,1,.75),ico=2,jit=.12,seed=s); b.sph(x,y,z+.1,.06,'cab2',ico=1,jit=.1,seed=s+3)
    if k==1: b.cyl(x,y,z,.012,.42,'timber',seg=5,bev=0); [b.sph(x+.05*math.cos(i*2.1),y+.05*math.sin(i*2.1),z+.1+.1*i,.07,'lf',ico=1,jit=.2,seed=s+i) for i in range(4)]; [b.sph(x+.075*math.cos(i*2.6+s),y-.06,z+.12+.11*i,.036,'tom',ico=2) for i in range(3)]
    if k==2: [b.tube([(x,y,z),(x+.03*math.cos(a),y+.03*math.sin(a),z+.1),(x+.1*math.cos(a),y+.1*math.sin(a),z+.17)],.014,'lf2',4) for a in(.3,1.6,2.9,4.2,5.4)]; b.sph(x,y,z+.01,.045,'veg')
    if k==3: b.sph(x,y,z+.06,.1,'pump',(1,1,.75),ico=2,jit=.03,seed=s); b.cyl(x,y,z+.12,.014,.05,'lf',seg=5,bev=0); b.sph(x+.12,y+.04,z+.05,.06,'lf',ico=1,jit=.2,seed=s)
def garden(l=1): # 菜園：木框菜畦、番茄架、玻璃溫室；升級後溫室加高
    b=B(); b.box(0,0,0,2.94,2.94,.07,'stoneL',.02); b.box(0,0,.04,2.84,2.84,.05,'grassP',.02); b.box(-.05,-.35,.09,.3,2.1,.014,'path',.004); b.box(0,-.35,.09,2.6,.26,.014,'path',.004)
    for i,(x,y,k) in enumerate(((-.8,-.95,0),(.7,-.95,1),(-.8,.2,2))):
        frame(b,x,y,.08,1.16,.78); [crop(b,x-.42+.21*u,y-.2+.2*v,.26,k,i*31+u*5+v) for u in range(5) for v in range(3) if k!=1 or v!=1]
    x,y=-.85,1.05; frame(b,x,y,.08,1.1,.5); [crop(b,x-.38+.25*u,y,.26,3,u) for u in range(4)]
    x,y=.66,.62; W,D=1.26,1.16; b.box(x,y,.08,W+.06,D+.06,.2,'brickL',.015)
    for k in range(l):
        up(b,.5*k); b.box(x,y,.28,W-.06,D-.06,.5,'pane',.01); [b.box(x+u*W/2,y+v*D/2,.28,.055,.055,.52,'white',.006) for u,v in((-1,-1),(1,-1),(1,1))]; [b.box(x-W/2+W*q/4,y-D/2,.28,.035,.045,.5,'white',.004) for q in(1,2,3)]; [b.box(x+W/2,y-D/2+D*q/4,.28,.045,.035,.5,'white',.004) for q in(1,2,3)]; b.box(x,y,.76,W+.05,D+.05,.05,'white',.008)
        [b.sph(x-.4+.2*i,y-D/2+.02,.4+.05*(i%2),.075,('cab','lf2','cab2')[i%3],ico=1,jit=.2,seed=i+k*9) for i in range(5)]
    up(b,.5*(l-1)); b.prism(x,y,.8,W,D,.46,'pane','X',.05); [beam(b,(x-W/2+W*q/4,y-D/2-.05,.8),(x-W/2+W*q/4,y,1.27),.035,'white') for q in range(5)]; b.box(x,y,1.24,W+.12,.05,.05,'white',.006); b.box(x+.2,y-.3,1.02,.3,.04,.24,'white',.006,tilt=('X',-.5)); b.X=Matrix()
    b.box(x-.32,y-D/2-.03,.1,.32,.05,.58,'roofG',.012); b.box(x-.32,y-D/2-.055,.36,.2,.02,.26,'pane',.005)
    b.cyl(-.18,.95,.08,.17,.3,'timber',seg=16); [b.torus(-.18,.95,z,.172,.014,'steelD') for z in(.15,.32)]; b.cyl(-.18,.95,.37,.145,.015,'aqua',seg=16,bev=0) # 水桶
    b.cyl(1.2,-.32,.08,.02,.62,'timber',seg=6,bev=0); b.cyl(1.2,-.32,.52,.016,.5,'timber','X',seg=6,bev=0); b.box(1.2,-.32,.34,.2,.12,.24,'blue',.03); b.sph(1.2,-.32,.68,.09,'hay'); b.cyl(1.2,-.32,.73,.17,.02,'mustD',seg=14,bev=0); b.cyl(1.2,-.32,.75,.09,.11,'mustD',r2=.05,seg=12) # 稻草人
    b.box(.0,-1.2,.1,.26,.2,.12,'red',.03); b.cyl(-.14,-1.2,.13,.06,.03,'dark','X',seg=12); fence(b,-1.4,-1.42,-.3,-1.42); fence(b,.3,-1.42,1.4,-1.42); fence(b,1.42,-1.4,1.42,-.1); return b.mesh('gn')
def pot(b,x,y,z,s=1,m='copper'): b.cyl(x,y,z,.075*s,.1*s,m,seg=14); b.torus(x,y,z+.1*s,.077*s,.009,'dark'); b.cyl(x+.13*s,y,z+.075*s,.012,.12*s,'dark','X',seg=5,bev=0)
def shop(l=1): # 雜貨鋪：黃牆綠簷、條紋雨棚、門口擺滿鍋子、水桶和雨靴
    b=B(); base(b,2,top='path'); x,y=.0,.22; walls(b,x,y,.1,1.62,1.26,.95,'wY'); F=y-.63
    b.box(-.42,F-.03,.12,.38,.05,.62,'white',.012); b.box(-.42,F-.05,.12,.3,.04,.56,'roofG',.01); b.box(-.42,F-.07,.38,.2,.02,.24,'glassW',.006)
    b.box(.3,F-.03,.28,.8,.05,.46,'white',.012); b.box(.3,F-.05,.32,.72,.03,.38,'glassW',.008); [pot(b,.06+.24*i,F-.08,.33,.8,('copper','blue','red')[i]) for i in range(3)]; b.box(.3,F-.1,.28,.84,.14,.05,'timber',.008)
    for q in range(8): b.box(-.7+.2*q,F-.2,.86,.2,.42,.04,'white' if q%2 else 'teal',.004,tilt=('X',.35))
    [win(b,x+.81,y+q,.36,'x',.28,.36,'glassW','roofG') for q in(-.3,.3)]
    for k in range(1,l): up(b,.7*k); walls(b,x,y,.35,1.62,1.26,.7,'wY'); b.box(x,y,.31,1.7,1.34,.07,'white',.012); [win(b,x+q,F,.5,'y',.26,.34,'glassW','roofG') for q in(-.5,.0,.5)]; [win(b,x+.81,y+q,.5,'x',.26,.34,'glassW','roofG') for q in(-.3,.3)]; k==1 and flowers(b,x,F-.08,.46,1.3)
    up(b,.7*(l-1)); b.prism(x,y,1.05,1.62,1.26,.6,'roofG','X',.12); b.box(x,F-.02,1.05,.86,.12,.42,'white',.02); b.box(x,F-.09,1.1,.72,.03,.32,'roofG',.012); b.cyl(x-.12,F-.12,1.26,.1,.03,'copper','Y',seg=20); b.box(x+.07,F-.12,1.245,.2,.02,.035,'copper',.004); chim(b,x+.5,y+.3,1.25,.5,s=.18); b.X=Matrix() # 招牌是一支平底鍋
    crate(b,.72,-.78,.26,.1); [b.sph(.72+u*.06,-.78+v*.06,.39,.05,('tom','cab2','pump','cab')[i],ico=1) for i,(u,v) in enumerate(((-1,-1),(1,-1),(-1,1),(1,1)))]
    for i,q in enumerate((.18,.38)): b.cyl(q,-.8,.1,.075,.16,('blue','red')[i],r2=.095,seg=16); b.torus(q,-.8,.26,.096,.009,'white'); b.torus(q,-.8,.27,.09,.008,'dark','Y',0,PI)
    for q in(-.72,-.6): b.box(q,-.8,.1,.085,.17,.05,'must',.02); b.cyl(q,-.755,.13,.046,.2,'must',r2=.052,seg=12)
    [b.cyl(-.16+q,-.58,.1,.012,.62,'timber',seg=5,bev=0) for q in(0,.07)]; b.cyl(-.16,-.58,.1,.05,.13,'hay',r2=.02,seg=10); return b.mesh('sh')
def goods2(): # 日用品：藤籃裡有鍋子、刷子和雨靴
    b=B(); b.cyl(0,0,0,.19,.17,'wood',r2=.25,seg=18); b.torus(0,0,.17,.25,.022,'timber'); b.torus(0,0,.09,.222,.012,'timber'); pot(b,-.08,-.06,.16,1.35); b.cyl(.12,.02,.12,.05,.27,'must',seg=14); b.box(.12,-.04,.3,.1,.05,.05,'must',.02); b.cyl(-.02,.12,.12,.014,.34,'timber',seg=6,bev=0); b.box(-.02,.12,.42,.15,.06,.05,'red',.01); b.box(-.02,.12,.46,.14,.05,.05,'hay',.01); return b.mesh('gd')
for k,f,n,H,rise in(('garden',garden,3,1.5,.5),('shop',shop,2,2.0,.7)):
    for l in(1,2,3):
        if (nm:=k if l==1 else f'{k}_{l}').startswith(PICK): ms(f(l),nm,n,H+rise*(l-1))
if 'it_goods'.startswith(PICK): go.hide_render=True; shot([put(goods2(),0,0,0,.0,1)],'it_goods',160,160,0,.17,ppu=170)
P=TS.OUT+'meta.json'; old=json.load(open(P)) if os.path.exists(P) else {}; old.update(TS.meta); json.dump(old,open(P,'w')); print('home done',list(TS.meta))
