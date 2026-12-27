"""Phase 6、7 的圖：分區的新建築、地標、裝飾、貨品，以及河港、火車站、機場、世界工程和交通工具。
用法 zone_sprites.py all [名稱開頭]（up＝只算升級後的樣子，up:coach＝只算其中一種），輸出到 art-raw/town，再跑 tools/pack.py。"""
import sys
ARG=sys.argv[2] if len(sys.argv)>2 else ''; sys.argv=[sys.argv[0],'x','']
from town_sprites import *
import town_sprites as TS
TS.only=ARG[3:] if ARG[:2]=='up' else ARG; meta.clear(); T4=Matrix.Translation
M('hay','#E9C25A',.9,noise=.1); M('hayD','#C99A3A',.9,noise=.1); M('veg','#E8743B',.7); M('veg2','#C7443E',.6); M('grassP','#8CC25A',.9,noise=.08); M('path','#E3D3AE',.9,noise=.05); M('sky','#A9DDF0',.2,coat=.5); M('rail','#6B7A80',.4,.5); M('tar','#5B666B',.9,noise=.05); M('navy','#33567F',.6,noise=.05); M('lav','#B9A6E0',.6); M('wL','#DDE8E4',.7,noise=.03)
def base(b,n,m='stoneL',top='conc'): b.box(0,0,0,n-.06,n-.06,.1,m,.02); b.box(0,0,.07,n-.16,n-.16,.05,top,.015)
def bush(b,x,y,z,r=.16,m='lf',s=1): b.sph(x,y,z+r*.7,r,m,(1,1,.9),ico=2,jit=.07,seed=int(x*31+y*17)+s); b.sph(x+r*.6,y-r*.5,z+r*.5,r*.6,'lf2',ico=2,jit=.07,seed=s)
def flag(b,x,y,z,h,m='red'): b.cyl(x,y,z,.018,h,'white',seg=8,bev=0); b.box(x+.13,y,z+h-.17,.26,.015,.16,m,.004); b.sph(x,y,z+h,.028,'must')
def walls(b,x,y,z,w,d,h,m,trim='white'):
    b.box(x,y,z,w,d,h,m,.02); b.box(x,y,z,w+.06,d+.06,.12,'stoneL',.015); b.box(x,y,z+h-.06,w+.1,d+.1,.08,trim,.012); [b.box(x+u*w/2,y+v*d/2,z,.09,.09,h,trim,.012) for u,v in((-1,-1),(1,-1),(1,1))]
def up(b,z): b.X=T4((0,0,z)) # 之後畫的東西整個抬高 z，拿來墊出加高的樓層
def farm(l=1): # 農場：四畦菜、紅穀倉、風車、稻草
    b=B(); b.box(0,0,0,2.94,2.94,.07,'stoneL',.02); b.box(0,0,.04,2.8,2.8,.05,'soil',.02); r=random.Random(5)
    for j in range(5):
        y=-1.12+.36*j; L=2.5 if j<2 else 1.15; X=0 if j<2 else -.68; b.box(X,y,.08,L,.24,.08,'soil',.03)
        for i in range(int(L/.17)): x=X-L/2+.1+i*.17; m=(('lf2','veg'),('crop','hay'),('lf','veg2'),('crop','hay'),('lf2','veg'))[j]; b.sph(x,y,.2,.075,m[0],(1,1,.9),ico=1,jit=.15,seed=i+j*20); (i+j)%2 and b.sph(x+.03,y-.05,.23,.042,m[1],ico=1)
    x,y=.72,.62; b.box(x,y,.08,1.22,1.3,.78,'red',.02); b.box(x,y,.08,1.28,1.36,.12,'stoneL',.015); [b.box(x+u*.61,y+v*.65,.08,.08,.08,.8,'white',.01) for u,v in((-1,-1),(1,-1),(1,1))]; [b.box(x-.5+.2*i,y-.655,.2,.02,.02,.62,'brickD',.003) for i in range(6)]
    b.box(x-.1,y-.67,.1,.56,.05,.6,'white',.012); b.box(x-.1,y-.69,.1,.48,.04,.54,'brickD',.01); [beam(b,(x-.1-s*.22,y-.72,.12),(x-.1+s*.22,y-.72,.62),.045,'white') for s in(-1,1)]; win(b,x+.62,y-.25,.34,'x',.24,.28); win(b,x+.62,y+.28,.34,'x',.24,.28)
    for k in range(1,l): up(b,.55*k); b.box(x,y,.3,1.22,1.3,.56,'red',.02); b.box(x,y,.3,1.28,1.36,.06,'white',.012); [b.box(x+u*.61,y+v*.65,.3,.08,.08,.56,'white',.01) for u,v in((-1,-1),(1,-1),(1,1))]; [win(b,x+q,y-.65,.42,'y',.22,.26) for q in(-.34,.0,.34)]; [win(b,x+.62,y+q,.42,'x',.24,.26) for q in(-.28,.28)]
    up(b,.55*(l-1)); b.prism(x,y,.86,1.22,1.3,.66,'roofT','X',.13); b.box(x+.63,y,1.0,.04,.26,.26,'white',.01); b.box(x+.65,y,1.03,.03,.2,.2,'timber',.005); b.X=Matrix()
    x,y=-.98,1.05; l>1 and b.cyl(x,y,.08,.3,.42*(l-1)+.05,'stoneL',r2=.26,seg=20); up(b,.42*(l-1)); b.cyl(x,y,.08,.26,.95,'wA',r2=.18,seg=20); [b.torus(x,y,z,.245-.07*(z-.1),.018,'white') for z in(.35,.7)]; b.cyl(x,y,1.02,.25,.3,'roofB',r2=.02,seg=20,bev=.01); b.cyl(x,y-.26,1.02,.05,.14,'must','Y',seg=12)
    for k in range(4): a=k*PI/2+.5; c,s=math.cos(a),math.sin(a); beam(b,(x,y-.33,1.02),(x+c*.52,y-.33,1.02+s*.52),.035,'timber'); [b.box(x+c*(.2+.11*q)-s*.055,y-.34,1.02+s*(.2+.11*q)+c*.055-.05,.1,.015,.1,'white',.003) for q in range(3)]
    b.X=Matrix()
    for x,y,z in((-.32,.42,.08),(-.32,.78,.08),(-.32,.6,.33)): b.cyl(x,y,z+.14,.15,.3,'hay','X',seg=18); [b.torus(x+q,y,z+.14,.152,.012,'hayD','X') for q in(-.08,.08)]
    fence(b,-1.4,-1.42,1.4,-1.42); fence(b,1.42,-1.4,1.42,-.2); barrel(b,1.25,-.25); crate(b,.95,-.28,.22,.08); [b.sph(.95+q*.06,-.28,.33,.055,'veg' if q else 'veg2',ico=1) for q in(-1,0,1)]; return b.mesh('fm')
def inn(l=1): # 旅店：兩層樓、露台、藍屋頂、招牌
    b=B(); base(b,2,top='path'); x,y=.05,.2; walls(b,x,y,.1,1.6,1.3,1.5,'wE'); b.box(x,y,.82,1.68,1.38,.07,'white',.012)
    F=y-.65; b.box(x-.3,F-.03,.1,.4,.05,.6,'white',.012); b.box(x-.3,F-.05,.1,.32,.04,.54,'roofB',.01); b.box(x-.3,F-.07,.36,.2,.02,.2,'glassW',.006); awn(b,x-.3,F-.02,.8,.62,'blue')
    win(b,x+.4,F,.32,'y',.3,.34,'glassW','roofB'); [win(b,x+q,F,1.0,'y',.26,.34,'glassW','roofB') for q in(-.5,.0,.5)]; [win(b,x+.8,y+q,z,'x',.26,.34,'glassW','roofB') for q in(-.32,.32) for z in(.32,1.0)]
    b.box(x,F-.17,.93,1.5,.3,.05,'white',.01); fence(b,x-.73,F-.3,x+.73,F-.3,.95); [flowers(b,x+q,F-.34,.98,.4) for q in(-.45,.45)]
    for k in range(1,l): up(b,.72*k); walls(b,x,y,.88,1.6,1.3,.72,'wE'); b.box(x,y,.82,1.68,1.38,.07,'white',.012); [win(b,x+q,F,1.0,'y',.26,.34,'glassW' if (k+i)%2 else 'glass','roofB') for i,q in enumerate((-.5,.0,.5))]; [win(b,x+.8,y+q,1.0,'x',.26,.34,'glassW','roofB') for q in(-.32,.32)]; b.box(x,F-.13,.93,1.5,.22,.05,'white',.01); fence(b,x-.73,F-.22,x+.73,F-.22,.95); [flowers(b,x+q,F-.26,.98,.4) for q in(-.45,.45)]
    up(b,.72*(l-1)); b.prism(x,y,1.6,1.6,1.3,.62,'roofB','X',.12); [dorm(b,x+q,y-.38,1.68,.36,'roofB') for q in(-.42,.42)]; chim(b,x+.45,y+.32,1.85,.5,s=.18); b.X=Matrix()
    b.cyl(-.78,-.78,.1,.03,.75,'dark',seg=8,bev=0); b.box(-.6,-.78,.62,.36,.05,.22,'must',.02); b.box(-.6,-.81,.66,.28,.02,.14,'white',.005); b.sph(-.6,-.83,.73,.045,'roofB',ico=1)
    b.cyl(.55,-.75,.1,.03,.5,'white',seg=8,bev=0); b.cyl(.55,-.75,.56,.34,.14,'blue',r2=.02,seg=8,bev=.005); b.cyl(.55,-.75,.3,.14,.03,'wood',seg=14); [b.cyl(.55+q,-.75,.1,.07,.12,'red',seg=10) for q in(-.24,.24)]; bush(b,-.15,-.8,.1,.12); return b.mesh('in')
def lab(l=1): # 研究所：圓頂天窗、太陽能板、天線
    b=B(); base(b,2,'concD','wL'); walls(b,-.12,.2,.1,1.45,1.35,.95,'wL','teal'); F=.2-.675
    b.box(-.45,F-.03,.1,.44,.05,.62,'white',.012); b.box(-.45,F-.05,.1,.36,.04,.56,'sky',.01); b.box(-.45,F-.2,.76,.62,.36,.05,'teal',.012); [b.cyl(-.45+q,F-.34,.1,.022,.68,'steel',seg=8,bev=0) for q in(-.26,.26)]
    b.box(.2,F-.03,.32,.62,.05,.44,'white',.012); b.box(.2,F-.05,.36,.54,.04,.36,'sky',.008); [b.box(.2+q,F-.075,.36,.02,.015,.36,'white',.002) for q in(-.09,.09)]; [win(b,.6,.2+q,.34,'x',.36,.4,'sky') for q in(-.34,.34)]
    for k in range(1,l): up(b,.8*k); walls(b,-.12,.2,.27,1.45,1.35,.78,'wL','teal'); [win(b,-.12+q,F,.42,'y',.34,.4,'sky') for q in(-.44,.0,.44)]; [win(b,.6,.2+q,.42,'x',.36,.4,'sky') for q in(-.34,.34)]
    up(b,.8*(l-1)); b.box(-.12,.2,1.05,1.5,1.4,.05,'concD',.01); b.cyl(-.38,.42,1.08,.44,.16,'white',seg=30); b.sph(-.38,.42,1.24,.41,'sky',cut=0); [b.torus(-.38,.42,1.24,.415,.018,'white',a,0,PI) for a in('X','Y')]; b.sph(-.38,.42,1.67,.04,'must')
    [ (b.box(.34,.0+q,1.14,.52,.34,.03,'panel',.006,tilt=('X',.45)), [b.box(.34+u,.0+q-.005,1.165,.012,.33,.012,'white',.001,tilt=('X',.45)) for u in(-.09,.09)]) for q in(-.2,.32)]
    b.cyl(.42,.72,1.08,.025,.85,'steel',seg=8,bev=0); b.sph(.42,.68,1.78,.2,'white',(1,.45,1)); b.cyl(.42,.55,1.8,.015,.14,'dark','Y',seg=6,bev=0); b.sph(.42,.72,1.96,.035,'glowC')
    b.X=Matrix(); b.box(.78,-.72,.1,.26,.26,.34,'white',.03); b.box(.78,-.86,.24,.16,.02,.12,'glowC',.004); bush(b,-.8,-.78,.1,.14); bush(b,.05,-.8,.1,.11,'lf2',4); return b.mesh('lb')
def park(): # 社區公園（住宅區地標）：涼亭、池塘、鞦韆
    b=B(); b.box(0,0,0,1.94,1.94,.08,'stoneL',.02); b.box(0,0,.04,1.84,1.84,.06,'grassP',.02); b.box(0,-.1,.09,.3,1.6,.015,'path',.005); b.box(0,.05,.09,1.7,.28,.014,'path',.005)
    x,y=.5,.52; b.cyl(x,y,.09,.38,.1,'white',seg=6); [b.cyl(x+.31*math.cos(k*PI/3+.5),y+.31*math.sin(k*PI/3+.5),.18,.026,.6,'white',seg=8,bev=0) for k in range(6)]; b.cyl(x,y,.78,.47,.38,'roofT',r2=.03,seg=6,bev=.012); b.sph(x,y,1.18,.05,'must'); b.cyl(x,y,.18,.12,.13,'wood',seg=14)
    x,y=-.52,-.52; b.cyl(x,y,.08,.33,.06,'stoneL',seg=20); b.cyl(x,y,.12,.28,.03,'aqua',seg=20,bev=0); [b.sph(x+q,y+w,.155,.05,'lf2',(1,1,.3)) for q,w in((.1,.1),(-.12,.02))]; b.sph(x+.1,y+.1,.18,.025,'pink'); b.sph(x-.02,y-.12,.18,.05,'white',(1.3,.8,.8)); b.sph(x+.05,y-.13,.23,.03,'white')
    x,y=.55,-.55; [beam(b,(x+u*.32,y+v*.16,.08),(x+u*.32,y,.62),.045,'red') for u in(-1,1) for v in(-1,1)]; b.cyl(x,y,.62,.025,.72,'must','X',seg=8,bev=0); [(b.box(x+q,y,.22,.17,.1,.025,'blue',.006),[b.cyl(x+q+w,y,.23,.007,.4,'dark',seg=5,bev=0) for w in(-.07,.07)]) for q in(-.15,.15)]
    rtree(b,-.55,.6,.08,1.15,'lf'); rtree(b,-.12,.74,.08,.8,'lf2'); [b.sph(-.85+.12*i,-.88,.13,.05,('red','must','white','pink')[i%4],ico=1,jit=.1,seed=i) for i in range(5)]; lampw(b,.0,.3,.5); b.cyl(0,.33,.09,.02,.45,'dark',seg=6,bev=0); return b.mesh('pk')
def market(): # 市集大廳（商業區地標）：玻璃拱廊、攤位
    b=B(); base(b,3,top='path'); x,y=0,.5; walls(b,x,y,.1,2.5,1.6,.95,'wY'); F=y-.8
    [ (b.box(x+q,F-.03,.12,.56,.06,.72,'white',.015), b.box(x+q,F-.055,.12,.46,.04,.62,'glassW',.01), awn(b,x+q,F-.03,.86,.7,m)) for q,m in((-.82,'red'),(0,'teal'),(.82,'red'))]; [win(b,1.25,y+q,.32,'x',.34,.42,'glassW','red') for q in(-.45,.0,.45)]
    b.prism(x,y,1.06,2.5,1.6,.5,'roofG','X',.1); b.box(x,y,1.5,2.0,.5,.22,'white',.015); b.box(x,y-.24,1.54,1.86,.05,.15,'sky',.006); b.prism(x,y,1.7,2.0,.5,.24,'roofG','X',.06)
    b.box(0,F-.06,1.16,.9,.1,.36,'white',.02); b.box(0,F-.12,1.21,.76,.03,.26,'red',.01); [b.sph(-.25+.17*i,F-.15,1.34,.05,'must',ico=1) for i in range(4)]; [flag(b,q,y,1.9,.42,m) for q,m in((-.9,'must'),(.9,'red'))]
    r=random.Random(3)
    for i,(x,c) in enumerate(((-.95,'must'),(.1,'blue'),(1.0,'teal'))): b.box(x,-1.02,.12,.62,.36,.2,'wood',.012); [b.sph(x+r.uniform(-.24,.24),-1.02+r.uniform(-.12,.12),.35,.05,('veg','lf2','veg2','hay')[(i+j)%4],ico=1) for j in range(14)]; [b.cyl(x+u*.3,-1.0+.12,.12,.018,.72,'white',seg=6,bev=0) for u in(-1,1)]; awn(b,x,-.86,.82,.74,c)
    [crate(b,x_,y_,.18,.12) for x_,y_ in((-1.3,-1.3),(.55,-1.3))]; barrel(b,1.3,-1.3); return b.mesh('mk')
def power(): # 蒸汽發電廠（工業區地標）
    b=B(); base(b,3,'concD','conc'); walls(b,-.35,-.25,.1,1.9,1.5,1.05,'brick'); F=-1.0; bricks
    [(b.box(-.35+q,F-.03,.28,.3,.05,.62,'white',.012), b.box(-.35+q,F-.05,.32,.23,.04,.54,'fire' if q==0 else 'glassW',.01)) for q in(-.62,0,.62)]; [win(b,.6,-.25+q,.38,'x',.3,.5) for q in(-.42,.1)]; b.prism(-.35,-.25,1.15,1.9,1.5,.5,'slate','X',.1); b.box(-.35,-.25,1.56,1.2,.34,.16,'steelD',.015); b.prism(-.35,-.25,1.72,1.2,.34,.16,'slate','X',.05)
    for x,y,h in((-1.0,.98,2.3),(-.35,1.05,2.6)): b.cyl(x,y,.1,.24,h,'brick',r2=.16,seg=22,bev=.01); [b.torus(x,y,.1+h*q,.245-.08*q,.022,'white') for q in(.3,.65)]; b.torus(x,y,.1+h,.165,.035,'dark'); b.cyl(x,y,.1,.3,.22,'stoneL',seg=22)
    x,y=.92,.75; b.cyl(x,y,.1,.42,.95,'white',r2=.27,seg=30,bev=.01); b.cyl(x,y,1.0,.27,.35,'white',r2=.33,seg=30,bev=.01); b.torus(x,y,1.35,.325,.022,'mint'); b.torus(x,y,.3,.4,.02,'teal'); b.cyl(x,y,1.32,.28,.02,'smoke',seg=20,bev=0)
    b.pipe([(.55,.2,.75),(.92,.2,.75),(.92,.4,.75)],.07,'copper'); b.pipe([(-.35,.5,.9),(-.35,.8,.9)],.08,'steel'); b.gear(1.0,-.62,.56,.34,.12,'must','Y',14); b.gear(.62,-.68,.3,.2,.1,'copper','Y',9); b.box(1.0,-.45,.1,.55,.4,.3,'steelD',.03)
    [ (b.box(1.2,-1.15+.0*i,.1,.1,.1,.9,'teal',.01), b.box(1.2,-1.15,.86,.5,.05,.05,'teal',.008), [b.cyl(1.2+q,-1.15,.9,.028,.1,'white',seg=8) for q in(-.2,0,.2)]) for i in(0,)]; b.box(-1.15,-1.2,.1,.44,.3,.16,'timber',.02); [b.sph(-1.15+(i%3-1)*.12,-1.2+(i%2-.5)*.12,.29,.08,'coal',ico=1,jit=.15,seed=i) for i in range(7)]; return b.mesh('pw')
def mill(): # 水車磨坊（農業區地標）
    b=B(); b.box(0,0,0,1.94,1.94,.08,'stoneL',.02); b.box(0,0,.04,1.84,1.84,.06,'grassP',.02); b.box(.66,0,.06,.5,1.84,.05,'aqua',.01); [b.box(.66+q,0,.05,.07,1.86,.1,'stoneL',.015) for q in(-.27,.27)]
    x,y=-.2,.18; b.box(x,y,.08,1.1,1.15,.42,'stoneL',.025); b.box(x,y,.48,1.02,1.08,.72,'wA',.02); [b.box(x+u*.51,y+v*.54,.48,.08,.08,.72,'timber',.01) for u,v in((-1,-1),(1,-1),(1,1))]; b.box(x,y,.46,1.12,1.18,.06,'timber',.01); [beam(b,(x-.47,y-.56,.52),(x-.1,y-.56,1.16),.05)for _ in(0,)]; b.box(x-.2,y-.59,.08,.34,.05,.56,'timber',.012); win(b,x+.22,y-.54,.68,'y',.24,.28,'glassW','roofT'); win(b,x+.51,y+.25,.74,'x',.24,.28)
    b.prism(x,y,1.2,1.06,1.12,.62,'roofT','Y',.12); chim(b,x-.3,y+.3,1.35,.45,s=.16)
    X,Y,Z=.66,-.05,.5; [b.torus(X+q,Y,Z,.5,.03,'timber','X') for q in(-.12,.12)]
    for k in range(10): a=k*PI/5; c,s=math.cos(a),math.sin(a); beam(b,(X,Y,Z),(X,Y+c*.5,Z+s*.5),.035); b.box(X,Y+c*.5,Z+s*.5-.055,.28,.03,.11,'wood',.004,tilt=('X',a))
    b.cyl(X-.1,Y,Z,.06,.6,'dark','X',seg=12); [b.cyl(-.66+.22*i,-.72,.08,.09,.2,'cream',r2=.075,seg=12) for i in range(3)]; b.cyl(-.44,-.72,.27,.085,.18,'cream',seg=12); bush(b,-.8,.8,.08,.15); b.sph(X,Y-.5,.13,.12,'white',(1.2,.7,.4),ico=2,jit=.1); return b.mesh('ml')
def ware(): # 中央倉庫（物流區地標）：雙拱大倉、吊車、貨櫃
    b=B(); base(b,3,'concD','conc')
    for x in(-.72,.5):
        b.box(x,.45,.1,1.16,1.9,.7,'wC' if x<0 else 'wB',.02); b.cyl(x,.45,.8,.6,1.96,'roofB' if x<0 else 'roofT','Y',seg=36,bev=.01); [b.torus(x,.45+q,.8,.605,.022,'white','Y',0,PI) for q in(-.97,-.48,0,.48,.97)]; F=-.5; b.box(x,F-.03,.1,.72,.05,.66,'white',.012); b.box(x,F-.05,.1,.62,.04,.6,'teal' if x<0 else 'must',.01); [b.box(x,F-.075,.18+.12*v,.62,.012,.02,'dark',0) for v in range(4)]; b.cyl(x,F-.02,1.1,.13,.05,'glassW','Y',seg=18)
    [win(b,1.08,.45+q,.28,'x',.26,.3) for q in(-.5,.1,.6)]
    for i,(x,y,z,m) in enumerate(((-1.05,-1.08,.1,'red'),(-1.05,-1.08,.42,'must'),(-.28,-1.12,.1,'blue'))): b.box(x,y,z,.66,.32,.31,m,.012); [b.box(x-.27+.09*k,y-.165,z+.03,.025,.012,.25,m,.002) for k in range(7)]; b.box(x+.335,y,z+.03,.012,.26,.25,'white',.003)
    X,Y=.95,-.98; b.box(X,Y,.1,.4,.4,.14,'stoneL',.02); b.box(X,Y,.24,.13,.13,1.5,'must',.015); [beam(b,(X-.06,Y-.075,.3+.24*k),(X+.06,Y-.075,.54+.24*k),.022,'mustD') for k in range(6)]; b.box(X-.38,Y,1.7,1.35,.1,.1,'must',.012); b.box(X+.22,Y,1.6,.22,.2,.18,'dark',.02); b.box(X,Y,1.74,.2,.22,.24,'red',.03); beam(b,(X,Y,2.02),(X-.95,Y,1.8),.02,'dark'); b.cyl(X-.9,Y,1.05,.01,.66,'dark',seg=5,bev=0); crate(b,X-.9,Y,.26,.8); return b.mesh('wh')
def tower(): # 觀景塔（觀光區地標）
    b=B(); b.box(0,0,0,1.94,1.94,.08,'stoneL',.02); b.box(0,0,.04,1.84,1.84,.06,'path',.02); b.cyl(0,0,.08,.62,.12,'stoneL',seg=8); H=2.3
    P=lambda k,z:(.5*(1-.42*z/H)*math.cos(k*PI/3+.52),.5*(1-.42*z/H)*math.sin(k*PI/3+.52),z+.18); 
    for k in range(6): beam(b,P(k,0),P(k,H),.075,'white'); [ (beam(b,P(k,z),P(k+1,z),.045,'teal'), beam(b,P(k,z),P(k+1,z+.55),.03,'must')) for z in(0,.57,1.14,1.71)]
    b.cyl(0,0,.18,.16,H,'wA',seg=16,bev=0); [b.torus(0,0,.3+.4*i,.165,.015,'red') for i in range(6)]; b.cyl(0,0,.18,.3,.36,'red',seg=8); b.box(0,-.3,.18,.18,.05,.3,'timber',.01)
    z=.18+H; b.cyl(0,0,z,.62,.09,'timber',seg=24); b.cyl(0,0,z+.08,.42,.46,'white',seg=20,bev=.01); b.cyl(0,0,z+.16,.43,.26,'sky',seg=20,bev=0); [b.box(.43*math.cos(k*PI/4),.43*math.sin(k*PI/4),z+.14,.035,.035,.32,'white',.004) for k in range(8)]; b.torus(0,0,z+.24,.6,.017,'must'); [b.cyl(.6*math.cos(k*PI/6),.6*math.sin(k*PI/6),z+.08,.012,.17,'must',seg=5,bev=0) for k in range(12)]
    b.cyl(0,0,z+.52,.6,.42,'roofT',r2=.03,seg=24,bev=.012); b.sph(0,0,z+.97,.055,'must'); flag(b,0,0,z+.95,.36,'teal'); [ (b.cyl(x,y,.08,.12,.14,'terra',r2=.15,seg=12), bush(b,x,y,.2,.13,'lf2')) for x,y in((-.72,-.72),(.72,-.72),(.72,.72))]; return b.mesh('tw')
def dome(): # 天文台（科技區地標）
    b=B(); base(b,3,'concD','wL'); b.cyl(-.1,.2,.1,1.05,.85,'wL',seg=40); b.torus(-.1,.2,.2,1.06,.05,'stoneL'); b.torus(-.1,.2,.95,1.08,.05,'teal')
    for k in range(9): a=-PI*.62+k*PI*.13; x,y=-.1+1.05*math.cos(a),.2+1.05*math.sin(a); b.X=T4((x,y,.36))@Matrix.Rotation(a+PI/2,4,'Z'); b.box(0,-.01,0,.22,.06,.38,'white',.012); b.box(0,-.03,.03,.16,.04,.32,'glassW' if k%2 else 'sky',.006); b.X=Matrix()
    b.sph(-.1,.2,.98,.98,'roofB',cut=0); [b.tube([(-.1+.99*math.cos(t)*math.cos(a),.2+.99*math.cos(t)*math.sin(a),.98+.99*math.sin(t)) for t in [i*PI/20 for i in range(11)]],.02,'white',6) for a in [k*PI/4 for k in range(8)]]
    b.X=T4((-.1,.2,.98))@Matrix.Rotation(-PI/4,4,'Z')@Matrix.Rotation(-.72,4,'Y'); b.box(.72,0,-.17,.62,.36,.34,'dark',.03); b.cyl(1.05,0,0,.15,1.0,'white','X',seg=24); b.cyl(1.5,0,0,.19,.16,'must','X',seg=24); b.cyl(1.59,0,0,.15,.03,'sky','X',seg=24,bev=0); b.X=Matrix()
    b.box(.95,-.95,.1,.8,.72,.62,'wL',.02); b.box(.95,-.95,.7,.9,.82,.07,'teal',.012); b.box(.95,-1.33,.1,.34,.05,.48,'white',.012); b.box(.95,-1.35,.1,.27,.04,.42,'sky',.01); win(b,1.35,-.95,.3,'x',.3,.26,'sky'); b.box(.95,-.95,.77,.5,.4,.03,'panel',.006,tilt=('X',.4))
    x,y=-1.05,-1.05; b.cyl(x,y,.1,.14,.2,'stoneL',seg=14); b.torus(x,y,.56,.23,.018,'must','X'); b.torus(x,y,.56,.23,.018,'must','Y'); b.torus(x,y,.56,.23,.018,'must'); b.sph(x,y,.56,.09,'blue'); b.cyl(x,y,.28,.02,.08,'dark',seg=6,bev=0); bush(b,-.45,-1.2,.1,.14); bush(b,1.2,1.2,.1,.18); return b.mesh('dm')
def deco(k):
    b=B()
    if k=='res': b.cyl(0,.1,0,.025,.5,'timber',seg=8,bev=0); b.box(0,.1,.46,.2,.28,.17,'roofB',.05); b.box(.08,-.03,.52,.05,.02,.12,'red',.004); [b.sph(-.2+.1*i,-.18,.07,.07,('pink','lf2','must','lf','white')[i],ico=1,jit=.12,seed=i) for i in range(5)]; b.box(0,-.18,0,.6,.16,.06,'stoneL',.015)
    if k=='com': [b.cyl(q,0,0,.02,1.15,'white',seg=8,bev=0) for q in(-.36,.36)]; b.tube([(-.36,0,1.1),(-.18,0,1.0),(0,0,.96),(.18,0,1.0),(.36,0,1.1)],.008,'dark',4); [b.box(-.27+.135*i,0,.8+.05*abs(i-2),.09,.012,.15,('red','must','teal','white','blue')[i],.003) for i in range(5)]; b.box(0,.02,0,.34,.04,.42,'wood',.01,tilt=('X',-.15)); b.box(0,-.015,.08,.26,.02,.28,'dark',.004,tilt=('X',-.15))
    if k=='ind': b.pipe([(-.35,.1,0),(-.35,.1,.42),(.3,.1,.42),(.3,.1,0)],.07,'copper',.12); [b.torus(-.35+q,.1,.42,.075,.02,'dark','X') for q in(.2,.45)]; b.cyl(0,.0,.42,.09,.03,'red','Y',seg=12); b.box(-.05,-.2,0,.36,.26,.16,'timber',.015); [b.sph(-.05+(i%3-1)*.1,-.2+(i%2-.5)*.1,.18,.07,'coal' if i%2 else 'oreI',ico=1,jit=.15,seed=i) for i in range(6)]
    if k=='agr': b.cyl(-.12,.08,.15,.16,.32,'hay','X',seg=18); [b.torus(-.12+q,.08,.15,.162,.012,'hayD','X') for q in(-.08,.08)]; b.cyl(.24,.0,0,.022,.62,'timber',seg=6,bev=0); b.cyl(.24,0,.44,.018,.46,'timber','X',seg=6,bev=0); b.box(.24,0,.28,.2,.12,.24,'red',.03); b.sph(.24,0,.6,.09,'hay'); b.cyl(.24,0,.64,.16,.02,'mustD',seg=14,bev=0); b.cyl(.24,0,.66,.09,.12,'mustD',r2=.05,seg=12)
    if k=='log': crate(b,-.16,.08,.28,0); crate(b,-.14,.09,.22,.28); crate(b,.17,-.06,.24,0); b.cyl(.3,.24,0,.025,.85,'white',seg=8,bev=0); b.box(.3,.22,.7,.3,.03,.12,'must',.006,rot=.0); b.box(.3,.2,.54,.24,.03,.1,'teal',.006)
    if k=='tou': [b.tube([(-.34*math.cos(t),0,.5+.42*math.sin(t)) for t in [i*PI/10 for i in range(11)]],.03,'white',6)]; [b.cyl(q,0,0,.03,.52,'white',seg=8,bev=0) for q in(-.34,.34)]; [b.sph(-.36*math.cos(i*PI/12),-.02,.5+.44*math.sin(i*PI/12),.06,('pink','lf2','red','white')[i%4],ico=1,jit=.12,seed=i) for i in range(13)]; [b.sph(q,0,.08+.12*j,.055,'lf' if j%2 else 'pink',ico=1,jit=.1,seed=j) for q in(-.34,.34) for j in range(4)]
    if k=='tec': b.cyl(0,0,0,.13,.08,'dark',seg=12); b.cyl(0,0,.06,.03,.82,'white',seg=10,bev=0); b.box(0,0,.84,.42,.3,.025,'panel',.006,tilt=('X',.5)); b.sph(0,-.1,.66,.06,'glowC'); b.torus(0,0,.3,.05,.014,'glowC'); b.box(.3,.05,0,.18,.18,.24,'wL',.03); b.box(.3,-.05,.12,.11,.02,.06,'glowG',.003)
    return b.mesh('dc')
def goods(k):
    b=B()
    if k=='food': b.cyl(0,0,0,.2,.16,'wood',r2=.25,seg=18); b.torus(0,0,.16,.25,.022,'timber'); [b.sph(.13*math.cos(i*1.26),.13*math.sin(i*1.26),.22,.085,('veg2','veg','lf2','hay','veg2')[i],ico=2,jit=.05,seed=i) for i in range(5)]; b.sph(0,0,.3,.09,'lf2',ico=2,jit=.1); b.torus(0,0,.17,.22,.015,'timber','Y',0,PI)
    if k=='post': b.box(0,0,0,.4,.32,.3,'blue',.03); b.box(0,0,0,.08,.335,.31,'must',.01); b.box(0,0,0,.415,.08,.31,'must',.01); [b.torus(q*.07,0,.35,.055,.02,'must','Y') for q in(-1,1)]; b.sph(0,0,.32,.03,'must'); b.box(.16,-.2,0,.14,.12,.12,'red',.02)
    if k=='chip': b.cyl(0,0,.22,.21,.1,'copper','Y',seg=28); b.cyl(0,-.055,.22,.17,.02,'white','Y',seg=26,bev=0); [b.box(.13*math.cos(a),-.07,.22+.13*math.sin(a)-.012,.024,.012,.024,'dark',0) for a in [i*PI/5 for i in range(6)]]; b.tube([(0,-.075,.22),(.09,-.075,.32)],.012,'red',5); b.cyl(0,-.07,.22,.03,.02,'must','Y',seg=12,bev=0); b.box(0,0,0,.3,.18,.05,'wood',.012); b.cyl(0,0,.42,.03,.06,'copper',seg=8); b.torus(0,0,.5,.045,.013,'copper','Y')
    return b.mesh('gd')
def harbor(l=1): # 河港：碼頭、倉庫、吊臂、燈塔。朝水的一面是 -Y
    b=B(); b.box(0,.35,0,2.94,2.2,.12,'stoneL',.02); b.box(0,.35,.09,2.84,2.1,.05,'conc',.015); b.box(0,-1.05,.02,2.94,.86,.09,'wood',.01); [b.box(-1.4+.2*i,-1.05,.1,.17,.84,.03,'timber' if i%3==0 else 'wood',.005) for i in range(15)]; [b.cyl(x,-1.42,-.02,.06,.3,'woodD',seg=10) for x in(-1.35,-.45,.45,1.35)]; [b.torus(x,-1.42,.2,.065,.015,'hay') for x in(-1.35,-.45,.45,1.35)]
    walls(b,-.45,.62,.12,1.7,1.2,.85,'wC'); [(b.box(-.45+q,.0,.12,.5,.05,.6,'white',.012),b.box(-.45+q,-.02,.12,.42,.04,.54,'navy',.01)) for q in(-.42,.42)]; win(b,.4,.62,.4,'x',.34,.3,'glassW','navy'); 
    for k in range(1,l): up(b,.7*k); walls(b,-.45,.62,.27,1.7,1.2,.7,'wC'); [win(b,-.45+q,.02,.42,'y',.3,.34,'glassW','navy') for q in(-.55,0,.55)]; [win(b,.4,.62+q,.42,'x',.28,.34,'glassW','navy') for q in(-.3,.3)]
    up(b,.7*(l-1)); b.prism(-.45,.62,.98,1.7,1.2,.55,'roofB','X',.12); b.box(-.45,-.03,.98,.5,.05,.26,'white',.015); b.torus(-.45,-.08,1.1,.07,.016,'navy','Y'); b.box(-.45,-.08,1.03,.02,.02,.16,'navy',0); b.X=Matrix()
    x,y=1.05,.85; l>1 and b.cyl(x,y,.12,.36,.5*(l-1)+.05,'stoneL',r2=.31,seg=24); up(b,.5*(l-1)); b.cyl(x,y,.12,.3,1.5,'white',r2=.2,seg=24,bev=.01); [b.cyl(x,y,.12+.3*i+.12,.3-.02*i-.004,.15,'red',r2=.29-.02*i,seg=24,bev=0) for i in range(0,5,2)]; b.cyl(x,y,1.62,.28,.06,'dark',seg=20); b.cyl(x,y,1.68,.15,.24,'glassW',seg=14,bev=0); [b.cyl(x+.16*math.cos(k*PI/3),y+.16*math.sin(k*PI/3),1.68,.012,.24,'dark',seg=5,bev=0) for k in range(6)]; b.cyl(x,y,1.92,.22,.2,'red',r2=.02,seg=20,bev=.01)
    b.X=Matrix(); X,Y=.75,-.5; b.box(X,Y,.12,.34,.34,.3,'must',.03); b.box(X,Y,.4,.14,.14,.7,'must',.015); beam(b,(X,Y,1.05),(X-.05,Y-.85,1.5),.07,'must'); beam(b,(X,Y,1.12),(X-.05,Y-.85,1.52),.02,'dark'); b.cyl(X-.05,Y-.84,.75,.009,.74,'dark',seg=5,bev=0); crate(b,X-.05,Y-.84,.24,.5); [crate(b,q,w,.24,.12) for q,w in((-1.2,-.4),(-.9,-.45))]; crate(b,-1.1,-.42,.2,.36); barrel(b,-.3,-.45); barrel(b,-.08,-.4); return b.mesh('hb')
def train_st(l=1): # 火車站：鐘塔、月台、鐵軌
    b=B(); base(b,3,top='path'); b.box(0,-1.02,.1,2.94,.78,.05,'tar',.01); [b.box(-1.36+.18*i,-1.02,.13,.08,.62,.04,'timber',.005) for i in range(16)]; [b.box(0,-1.02+q,.17,2.94,.045,.05,'rail',.004) for q in(-.19,.19)]; b.box(0,-.42,.1,2.84,.4,.16,'stoneL',.015); b.box(0,-.6,.24,2.84,.04,.03,'must',.004)
    walls(b,0,.62,.1,2.4,1.2,.95,'wD'); [(b.box(q,.0,.12,.38,.05,.66,'white',.014),b.box(q,-.02,.12,.3,.04,.58,'teal' if q==0 else 'glassW',.01)) for q in(-.85,-.42,0,.42,.85)]; [win(b,1.2,.62+q,.36,'x',.3,.4,'glassW','roofT') for q in(-.3,.3)]
    for k in range(1,l): up(b,.75*k); walls(b,0,.62,.3,2.4,1.2,.75,'wD'); [win(b,q,.02,.46,'y',.3,.36,'glassW','roofT') for q in(-.9,-.45,.45,.9)]; [win(b,1.2,.62+q,.46,'x',.3,.36,'glassW','roofT') for q in(-.3,.3)]
    up(b,.75*(l-1)); b.prism(0,.62,1.05,2.4,1.2,.56,'roofT','X',.12); b.X=Matrix()
    b.box(0,-.22,.86,2.6,.62,.05,'roofG',.01,tilt=('X',.12)); [b.cyl(q,-.48,.24,.022,.6,'white',seg=8,bev=0) for q in(-1.2,-.4,.4,1.2)]
    up(b,.75*(l-1)); b.box(0,.45,1.05,.62,.62,1.25,'wA',.02); [b.box(u*.31,.45+v*.31,1.05,.07,.07,1.25,'white',.01) for u,v in((-1,-1),(1,-1),(1,1))]; b.cyl(0,.13,1.92,.21,.05,'white','Y',seg=24); b.cyl(0,.105,1.92,.175,.03,'glassW','Y',seg=24,bev=0); b.box(0,.085,1.92,.022,.012,.14,'dark',0); b.box(.04,.085,1.91,.09,.012,.022,'dark',0); b.cyl(.32,.45,1.92,.21,.05,'white','X',seg=24); b.cyl(.345,.45,1.92,.175,.03,'glassW','X',seg=24,bev=0); b.box(.365,.45,1.92,.012,.022,.14,'dark',0); b.box(0,.45,2.28,.74,.74,.07,'white',.012); b.cyl(0,.45,2.34,.52,.55,'roofT',r2=.03,seg=4,rot=PI/4,bev=.012); b.sph(0,.45,2.92,.05,'must')
    b.X=Matrix(); [b.box(q,-.36,.26,.36,.12,.03,'wood',.006) for q in(-.8,.8)]; crate(b,-.3,-.4,.2,.26); b.cyl(1.32,-.55,.1,.025,1.0,'white',seg=8,bev=0); b.box(1.32,-.58,.86,.07,.05,.24,'dark',.01); b.sph(1.32,-.615,1.03,.03,'red'); b.sph(1.32,-.615,.93,.03,'glowG'); return b.mesh('ts')
def airfield(l=1): # 機場：塔台、機棚、跑道
    b=B(); b.box(0,0,0,3.94,3.94,.08,'stoneL',.02); b.box(0,0,.04,3.84,3.84,.05,'grassP',.02); b.box(0,-1.2,.08,3.84,1.15,.03,'tar',.006); [b.box(-1.6+.53*i,-1.2,.11,.3,.07,.006,'white',0) for i in range(7)]; [b.box(-1.75,-1.2+.16*i-.4,.11,.16,.09,.006,'white',0) for i in range(6)]; [b.sph(-1.8+.6*i,-1.2+q,.13,.035,'glassW') for i in range(7) for q in(-.55,.55)]; b.box(.5,-.45,.08,1.5,.5,.025,'tar',.006)
    x,y=.75,.8; b.box(x,y,.08,1.9,1.5,.5,'wE',.02); b.cyl(x,y,.55,.95,1.54,'roofB','Y',seg=40,bev=.01) if 0 else None
    P=[(x+.95*math.cos(t),.52+.62*math.sin(t)) for t in [i*PI/12 for i in range(13)]]
    for i in range(12): p,q=P[i],P[i+1]; L=math.hypot(q[0]-p[0],q[1]-p[1]); a=math.atan2(q[1]-p[1],q[0]-p[0]); b.box((p[0]+q[0])/2,y,(p[1]+q[1])/2,L*1.08,1.62,.07,'roofT' if i%2 else 'white',.008,tilt=('Y',-a))
    b.cyl(x,y-.7,.52,.9,.06,'wE','Y',seg=40,bev=0); b.X=T4((x,y-.74,.52))@Matrix.Diagonal((1,1,.65,1)); b.cyl(0,0,0,.88,.03,'wE','Y',seg=40,bev=0); b.X=Matrix(); b.box(x,y-.77,.08,1.4,.05,.72,'white',.012); [b.box(x-.5+.33*i,y-.79,.1,.3,.04,.66,'teal' if i%2 else 'mint',.008) for i in range(4)]
    x,y=-1.2,.9; walls(b,x,y,.08,.85,.85,.8,'wA'); win(b,x,y-.42,.32,'y',.3,.3,'sky'); win(b,x+.42,y,.32,'x',.3,.3,'sky'); l>1 and (b.cyl(x,y,.85,.27,.6*(l-1)+.1,'white',seg=16,bev=.01), [b.torus(x,y,1.05+.6*k,.275,.02,'teal') for k in range(l-1)]); up(b,.6*(l-1)); b.cyl(x,y,.85,.24,1.0,'white',seg=16,bev=.01); b.torus(x,y,1.3,.245,.02,'red'); b.cyl(x,y,1.82,.36,.36,'sky',r2=.46,seg=8,bev=.01); b.cyl(x,y,1.78,.4,.07,'white',seg=8); b.cyl(x,y,2.17,.52,.09,'teal',seg=8); b.cyl(x,y,2.25,.015,.4,'dark',seg=5,bev=0); b.sph(x,y,2.66,.035,'glow'); b.X=Matrix()
    if l>1: # 航廈，第 3 級再加一層
        x,y=-.28,1.3; [(up(b,.6*k), walls(b,x,y,.08,.82,.9,.6,'wL','teal'), [win(b,x+q,y-.45,.24,'y',.26,.28,'sky') for q in(-.2,.2)], win(b,x+.41,y,.24,'x',.3,.28,'sky')) for k in range(l-1)]; up(b,.6*(l-2)); b.box(x,y,.68,.94,1.0,.06,'roofB',.012); b.X=T4((x,y,.6*(l-2)+.9))@Matrix.Rotation(-.6,4,'Y'); b.sph(0,0,0,.2,'white',(.4,1,1)); b.X=Matrix(); b.cyl(x,y,.6*(l-2)+.72,.03,.18,'steel',seg=8)
    b.cyl(-.35,.3,.08,.025,.85,'white',seg=8,bev=0); [b.cyl(-.23+.12*i,.3,.86,.075-.012*i,.12,('red','white','red')[i],'X',r2=.063-.012*i,seg=12,bev=0) for i in range(3)]; bush(b,-1.7,1.7,.08,.18); bush(b,-.4,1.6,.08,.16,'lf2'); [crate(b,.1+.26*i,-.3,.2,.1) for i in range(2)]; return b.mesh('af')
def wonder(s): # 世界工程：環球展覽塔，分三期蓋
    b=B(); b.box(0,0,0,3.94,3.94,.1,'stoneL',.025); b.box(0,0,.07,3.8,3.8,.05,'path',.02); b.cyl(0,0,.1,1.6,.14,'white',seg=48); b.cyl(0,0,.2,1.5,.06,'aqua',seg=48,bev=0); b.cyl(0,0,.2,1.15,.14,'stoneL',seg=40); [ (b.cyl(1.62*math.cos(a),1.62*math.sin(a),.1,.1,.3,'white',seg=12), b.sph(1.62*math.cos(a),1.62*math.sin(a),.46,.09,'glassW')) for a in [k*PI/4+PI/8 for k in range(8)]]
    if s>0:
        H=2.3; Q=lambda k,z:(.95*(1-.75*(z/H)**.6)*math.cos(k*PI/2+PI/4),.95*(1-.75*(z/H)**.6)*math.sin(k*PI/2+PI/4),z+.3)
        for k in range(4):
            zs=[H*i/8 for i in range(9)]; b.tube([Q(k,z) for z in zs],.07,'teal',6)
            for i in range(8): beam(b,Q(k,zs[i]),Q(k+1,zs[i+1]),.035,'must'); beam(b,Q(k+1,zs[i]),Q(k,zs[i+1]),.035,'must'); beam(b,Q(k,zs[i+1]),Q(k+1,zs[i+1]),.045,'teal')
        b.cyl(0,0,1.15,.62,.1,'white',seg=24); b.torus(0,0,1.33,.6,.018,'must'); b.cyl(0,0,1.22,.38,.24,'sky',seg=20,bev=.01); b.cyl(0,0,2.58,.42,.09,'white',seg=24)
        if s==1: [b.box(q*.55,-1.0,.34,.03,.03,1.3,'timber',.004) for q in(-1,1)]; [b.box(0,-1.0,z,1.2,.22,.04,'wood',.006) for z in(.8,1.4)]; b.box(1.2,-1.2,.12,.12,.12,2.2,'must',.012); b.box(.75,-1.2,2.28,1.5,.09,.09,'must',.01); b.cyl(.15,-1.2,1.75,.01,.55,'dark',seg=5,bev=0); crate(b,.15,-1.2,.24,1.5)
    if s>1:
        z=3.35; b.sph(0,0,z,.66,'sky'); [b.torus(0,0,z,.67,.022,'must',a) for a in('X','Y','Z')]; r=random.Random(8); [b.sph(.6*math.cos(a)*math.cos(e),.6*math.sin(a)*math.cos(e),z+.6*math.sin(e),r.uniform(.16,.26),'lf2',(1,1,1),ico=2,jit=.12,seed=i) for i,(a,e) in enumerate(((-.9,.3),(-.2,-.2),(-1.7,.0),(-.6,.9),(.6,.4),(-1.3,-.6)))]
        b.torus(0,0,z,.98,.04,'copper'); b.gear(.98,0,z,.16,.1,'must','X',9) if 0 else None; [b.sph(.98*math.cos(a),.98*math.sin(a),z,.075,'red' if k%2 else 'must') for k,a in enumerate([i*PI/3 for i in range(6)])]; b.cyl(0,0,z+.62,.03,.5,'white',seg=8,bev=0); b.sph(0,0,z+1.15,.08,'must'); [flag(b,1.45*math.cos(a),1.45*math.sin(a),.24,.95,('red','must','teal','blue')[k]) for k,a in enumerate([i*PI/2 for i in range(4)])]
    else: [b.cyl(1.0*math.cos(k*PI/2+PI/4),1.0*math.sin(k*PI/2+PI/4),.3,.16,.3,'concD',seg=14) for k in range(4)] if s==0 else None; s==0 and [crate(b,x,y,.3,.12) for x,y in((-1.5,-1.4),(-1.15,-1.5),(1.5,-1.3))]
    return b.mesh('wd')
def plane(i): # 朝 +X 的雙翼機
    b=B(); m=('red','teal')[i]; b.cyl(0,0,.22,.13,.7,'white','X',seg=20,bev=.03); b.sph(.35,0,.22,.13,m,(1.2,1,1)); b.cyl(-.42,0,.24,.13,.26,'white','X',r2=.05,seg=18,bev=.01); b.box(.08,0,.3,.26,.17,.13,'sky',.05); b.box(.05,0,.16,.3,1.5,.035,m,.012); b.box(.05,0,.44,.3,1.5,.035,m,.012); [b.cyl(.05+q,t*.55,.18,.01,.27,'timber',seg=5,bev=0) for q in(-.09,.09) for t in(-1,1)]; b.box(-.5,0,.26,.18,.5,.025,m,.008); b.box(-.52,0,.26,.18,.025,.22,m,.008); b.cyl(.52,0,.22,.035,.05,'must','X',seg=10); b.cyl(.55,0,.22,.24,.01,'sky','X',seg=24,bev=0); [b.cyl(.15,t*.18,.06,.06,.04,'dark','Y',seg=12) for t in(-1,1)]; [beam(b,(.15,t*.17,.07),(.12,t*.08,.16),.02,'dark') for t in(-1,1)]; return b.mesh('pl')
def loco(i): # 0 車頭、1 貨車、2 客車，朝 +X
    b=B(); b.box(0,0,.1,.98,.36,.07,'dark',.012); [b.cyl(q,t*.17,.09,.085,.04,'dark' if i else 'red','Y',seg=14) for q in((-.32,.32) if i else (-.3,-.05,.24)) for t in(-1,1)]
    if i==0: b.cyl(.14,0,.32,.15,.62,'teal','X',seg=22); [b.torus(.14+q,0,.32,.152,.014,'must','X') for q in(-.2,.05,.28)]; b.cyl(.46,0,.32,.13,.03,'dark','X',seg=18); b.box(-.32,0,.16,.32,.36,.42,'teal',.02); b.box(-.32,0,.56,.4,.42,.05,'red',.012); win(b,-.32,-.18,.32,'y',.15,.14,'glassW'); b.cyl(.34,0,.44,.05,.22,'dark',r2=.075,seg=12); b.sph(.08,0,.48,.06,'must'); b.box(.52,0,.08,.08,.36,.09,'red',.01,tilt=('Y',.3)); b.cyl(.48,0,.47,.04,.05,'glassW','X',seg=10,bev=0)
    if i==1: b.box(0,0,.17,.9,.36,.22,'mustD',.012); [b.box(-.4+.16*k,-.185,.17,.03,.015,.22,'timber',.002) for k in range(6)]; [crate(b,-.27+.27*k,0,.22,.33) for k in range(3)]
    if i==2: b.box(0,0,.17,.92,.36,.4,'red',.03); b.box(0,0,.3,.93,.37,.03,'cream',.004); [b.box(-.32+.16*k,-.185,.35,.11,.015,.14,'glassW',.004) for k in range(5)]; [b.box(-.32+.16*k,.185,.35,.11,.015,.14,'glassW',.004) for k in range(5)]; b.box(0,0,.56,.98,.4,.05,'slate',.02)
    return b.mesh('lc')
def ship(i): # 朝 +X 的貨船
    b=B(); b.box(-.05,0,0,1.3,.5,.2,'navy' if i else 'red',.08,taper=1.1); b.X=T4((.62,0,0))@Matrix.Rotation(PI/4,4,'Z'); b.box(0,0,0,.36,.36,.2,'navy' if i else 'red',.05,taper=1.1); b.X=Matrix(); b.box(-.03,0,.19,1.34,.5,.04,'wood',.01); b.box(-.5,0,.22,.32,.36,.26,'white',.02); b.box(-.5,0,.48,.38,.42,.04,'roofT' if i else 'teal',.01); [b.box(-.5+q,-.185,.3,.09,.015,.11,'glassW',.003) for q in(-.08,.08)]; b.box(-.335,0,.3,.015,.22,.12,'glassW',.003); b.cyl(-.58,0,.5,.06,.2,'must',seg=14); b.cyl(-.58,0,.66,.062,.05,'dark',seg=14,bev=0); [b.box(-.1+.27*k,q,.22,.24,.2,.18,('must','red','teal','blue','white','must')[k*2+(q>0)],.012) for k in range(3) for q in(-.11,.11)]; b.box(.03,0,.4,.24,.2,.17,'blue',.012); flag(b,.62,0,.2,.35,'red'); return b.mesh('sh')
def coach(l=1): # 長途貨運站：雨棚、裝卸台、貨車、城際路牌
    b=B(); base(b,3,'concD','tar'); [b.box(-1.05+.42*i,-.95,.12,.24,.05,.006,'white',0) for i in range(6)]; walls(b,-.35,.75,.1,1.9,1.05,.8,'wB'); [(b.box(-.35+q,.22,.24,.5,.05,.5,'white',.012),b.box(-.35+q,.2,.24,.42,.04,.44,'must' if q else 'teal',.01)) for q in(-.6,0,.6)]; b.box(-.35,.05,.1,1.9,.32,.13,'stoneL',.012)
    for k in range(1,l): up(b,.7*k); walls(b,-.35,.75,.2,1.9,1.05,.7,'wB'); [win(b,-.35+q,.23,.34,'y',.3,.34,'glassW','roofT') for q in(-.6,0,.6)]; win(b,.6,.75,.34,'x',.3,.3,'glassW','roofT')
    up(b,.7*(l-1)); b.prism(-.35,.75,.9,1.9,1.05,.48,'roofT','X',.12); b.X=Matrix()
    b.box(-.35,-.02,.82,2.1,.62,.05,'must',.012,tilt=('X',.14)); [b.cyl(-.35+q,-.28,.1,.024,.7,'white',seg=8,bev=0) for q in(-.95,0,.95)]; win(b,.6,.75,.34,'x',.3,.3,'glassW','roofT')
    x,y=1.08,.95; l>1 and b.box(x,y,.1,.5,.5,.7*(l-1),'wA',.02); up(b,.7*(l-1)); b.box(x,y,.1,.5,.5,1.15,'wA',.02); [b.box(x+u*.25,y+v*.25,.1,.06,.06,1.15,'white',.01) for u,v in((-1,-1),(1,-1),(1,1))]; win(b,x,y-.25,.8,'y',.2,.24); win(b,x+.25,y,.8,'x',.2,.24); b.cyl(x,y,1.25,.44,.42,'roofT',r2=.03,seg=4,rot=PI/4,bev=.012); b.sph(x,y,1.7,.045,'must')
    b.X=Matrix(); x,y=1.2,-.35; b.cyl(x,y,.1,.03,1.25,'white',seg=8,bev=0); [(b.box(x-.02,y-.04,.98-.22*i,.5,.04,.17,m,.01),b.box(x-.02,y-.065,1.05-.22*i,.32,.01,.035,'white',0)) for i,m in enumerate(('teal','navy','must'))]
    for q,m,f in((-.75,'red',0),(.2,'blue',0)): b.X=T4((q,-.95+f,.09))@Matrix.Rotation(PI if m=='blue' else 0,4,'Z'); b.box(-.02,0,.08,.98,.36,.06,'dark',.015); b.box(.34,0,.14,.28,.38,.34,m,.05); b.box(.44,0,.32,.05,.28,.12,'glassW',.01); b.box(-.18,0,.16,.62,.4,.38,'white',.02); b.box(-.18,-.205,.28,.4,.012,.12,m,.003); [b.cyl(u,t*.19,.08,.09,.06,'dark','Y',seg=14) for u in(-.32,.3) for t in(-1,1)]; b.X=Matrix()
    [crate(b,-1.1+.24*i,.02,.18,.23) for i in range(3)]; barrel(b,.35,.0); return b.mesh('ch')
RISE=dict(farm=.55,inn=.72,lab=.8,coach=.7,harbor=.7,rail=.75,air=.6)
go.hide_render=False
for f,n,H in((coach,3,2.0),(farm,3,1.8),(inn,2,2.5),(lab,2,2.1),(park,2,1.4),(market,3,2.4),(power,3,2.9),(mill,2,2.0),(ware,3,2.2),(tower,2,4.0),(dome,3,2.4),(harbor,3,2.3),(train_st,3,3.1),(airfield,4,2.8)):
    k={'train_st':'rail','airfield':'air'}.get(f.__name__,f.__name__)
    if k.startswith(ARG): ms(f(),k,n,H)
    for l in(2,3): # 升級後的樣子：加高的樓層、塔和航廈
        if k in RISE and (not ARG or ARG[:2]=='up') and f'{k}_{l}'.startswith(TS.only): ms(f(l),f'{k}_{l}',n,H+RISE[k]*(l-1))
for s in range(3):
    if f'wonder_{s}'.startswith(ARG): ms(wonder(s),f'wonder_{s}',4,(1.2,2.9,4.8)[s])
for k in('res','com','ind','agr','log','tou','tec'):
    if f'zd_{k}'.startswith(ARG): ms(deco(k),f'zd_{k}',.9,1.2)
def cactus(s): # 仙人掌：主幹、手臂、小花
    r=random.Random(s); b=B(); H_=(.95,.7,.5)[s]; b.cyl(0,0,0,.13,H_,'cactus',r2=.12,seg=12,bev=.03); b.sph(0,0,H_,.125,'cactus',(1,1,.9)); [b.cyl(.12*math.cos(a),.12*math.sin(a),.03,.008,H_-.05,'cactusL',seg=5,bev=0) for a in [i*PI/4 for i in range(8)]]
    for sx,z,h in((1,.38,.34),(-1,.26,.3))[:2 if s<2 else 0]: b.tube([(0,0,z*H_/.9),(sx*.2,0,z*H_/.9),(sx*.27,0,z*H_/.9+.08),(sx*.27,0,z*H_/.9+h*H_)],.07,'cactus',10); b.sph(sx*.27,0,z*H_/.9+h*H_,.07,'cactus')
    b.sph(0,0,H_+.11,.06,'pink'); s==2 and [b.sph(.24*math.cos(a),.24*math.sin(a),.09,.12,'cactus',(1,1,.9)) for a in(.3,2.2,4.4)]; [b.sph(r.uniform(-.35,.35),r.uniform(-.35,.35),.02,.05,'rockL' if 'rockL' in MATS else 'stoneL',ico=1,jit=.1,seed=i) for i in range(3)]; return b.mesh('ca')
if 'cactus'.startswith(ARG) or not ARG:
    'cactus' in MATS or M('cactus','#4E9A5B',.7,noise=.05); 'cactusL' in MATS or M('cactusL','#7CC07A',.7)
    for s in range(3): ms(cactus(s),f'cactus_{s}',.8,1.2)
def turn4(me,name,w,h,up=.3):
    for d in range(4): go.hide_render=False; shot([put(me,0,0,0,d*PI/2)],f'{name}_{d}',w,h,.12,up)
if 'plane'.startswith(ARG[:5]) or not ARG:
    for i in range(2): me=plane(i); [ (setattr(go,'hide_render',True), shot([put(me,0,0,0,d*PI/2)],f'plane{i}_{d}',240,200,0,.2)) for d in range(4)]
if 'train'.startswith(ARG[:5]) or not ARG: [turn4(loco(i),f'train{i}',180,150) for i in range(3)]
if 'ship'.startswith(ARG[:4]) or not ARG:
    for i in range(2): me=ship(i); [ (setattr(go,'hide_render',True), shot([put(me,0,0,0,d*PI/2)],f'ship{i}_{d}',240,200,0,.25)) for d in range(4)]
json.dump(meta,open(OUT+f'meta_bz{ARG}.json'.replace(':','_'),'w'))
if not ARG or ARG.startswith('it'):
    TS.meta.clear(); go.hide_render=True
    for k in('food','post','chip'): shot([put(goods(k),0,0,0,.0,1)],f'it_{k}',160,160,0,.17,ppu=170)
print('zone done',len(meta))
