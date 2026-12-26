"""Phase 4 的模組：施工鷹架、住宅庭院、工廠後院。每一塊都是一格，錨點在格子的地面中心。
用法 yard_sprites.py all [名稱開頭]，輸出到 art-raw/town，再跑 tools/pack.py。
"""
import sys
ARG=sys.argv[2] if len(sys.argv)>2 else ''; sys.argv=[sys.argv[0],'x','']
from town_sprites import *
import town_sprites as TS
TS.only=ARG; meta.clear()
def face(b,s): b.X=Matrix.Rotation((s+1)*PI/2,4,'Z')
def scaf(s): # 鷹架：一格寬、一層高，立在牆外；只有看得到的 +X、-Y 兩面
    b=B(); face(b,s); y=-.56
    for v in(-.46,.46): [b.tube([(v,y+q,0),(v,y+q,FH)],.024,'wood',6) for q in(0,-.2)]; [b.tube([(v,y+.02,z),(v,y-.22,z)],.016,'timber',5) for z in(.42,.88)]
    b.box(0,y-.1,.44,1.0,.22,.035,'wood',.006); [b.box(0,y-.1+q*.07,.477,1.0,.008,.004,'timber',0) for q in(-1,1)]
    b.tube([(-.46,y-.2,.02),(.46,y-.2,.44)],.016,'must',5); b.tube([(-.46,y-.2,.7),(.46,y-.2,.7)],.016,'wood',5); b.tube([(-.46,y-.2,.88),(.46,y-.2,.88)],.018,'wood',5)
    b.X=Matrix(); return b
def hedge(b,x,y,L,ax): # 矮樹籬
    for i in range(int(L/.11)): t=(i+.5)/int(L/.11)*L-L/2; b.sph(x+(t if ax=='x' else 0),y+(t if ax=='y' else 0),.13,.095,('lf','lf2')[i%2],ico=1,jit=.12,seed=i)
def picket(b,s): # 白色木柵欄
    face(b,s); [b.box(0,-.47,z,.98,.02,.035,'white',.004) for z in(.12,.26)]; [b.box((v-2.5)*.165,-.485,.03,.07,.022,.32,'white',.008) for v in range(6)]; b.X=Matrix()
def chainl(b,s): # 工廠矮圍欄
    face(b,s); [b.box(v*.47,-.47,0,.05,.05,.46,'teal',.008) for v in(-1,1)]; [b.box(0,-.47,z,.94,.025,.04,'teal',.004) for z in(.1,.38)]; [b.box((v-3)*.13,-.47,.12,.018,.018,.28,'steelD',0) for v in range(7)]; b.X=Matrix()
def yard(i): # 住宅庭院
    b=B(); b.box(0,0,0,.98,.98,.03,'lf2',0)
    if i==0: b.box(0,0,.02,.3,.98,.03,'stoneL',.008); [flowers(b,q*.33,.02,.03,.84,'x') for q in(-1,1)]
    if i==1: rtree(b,.12,.14,.02,.95); b.box(-.28,-.2,.03,.14,.44,.12,'wood',.012); b.box(-.36,-.2,.13,.03,.44,.14,'wood',.008); [b.sph(.05*v-.1,-.38,.05,.05,('red','white','must','pink')[v%4],ico=1,seed=v) for v in range(6)]
    if i==2: # 菜圃
        for q in(-1,0,1): b.box(q*.3,0,.02,.2,.84,.07,'timber',.01); [b.sph(q*.3,(v-2)*.17,.12,.06,('lf','must','lf','red','lf')[(v+q)%5],ico=1,jit=.15,seed=v+q) for v in range(5)]
    if i==3: # 曬衣架和小水缽
        b.box(-.1,.1,.02,.62,.5,.03,'stoneL',.01); [b.cyl(v*.34-.05,.2,.02,.018,.62,'white',seg=6,bev=0) for v in(-1,1)]; b.tube([(-.39,.2,.6),(-.05,.2,.55),(.29,.2,.6)],.009,'dark',4); [b.box((v-1.5)*.15-.05,.2,.33,.12,.014,.23,('red','white','teal','must')[v],.003) for v in range(4)]; b.cyl(.28,-.26,.02,.15,.12,'white',seg=16); b.cyl(.28,-.26,.12,.12,.03,'aqua',seg=16,bev=0)
    return b
def works(i): # 工廠後院
    b=B(); b.box(0,0,0,.98,.98,.03,'concD',0); b.box(0,0,.02,.94,.94,.015,'stoneL',0)
    if i==0: b.box(-.05,.05,.03,.8,.66,.06,'timber',.01); [crate(b,x,y,.27,z) for x,y,z in((-.25,.15,.09),(.05,.15,.09),(-.2,-.13,.09),(-.1,.13,.36))]; b.cyl(.25,-.1,.09,.12,.3,'teal',seg=16); b.cyl(.28,.17,.09,.12,.3,'red',seg=16)
    if i==1: # 礦石堆和手推車
        for v in range(26): a=v*2.4; r=.028*v**.8; b.box(-.12+math.cos(a)*r*1.4,.12+math.sin(a)*r*1.4,.03,.17,.15,.3-.01*v,('rock','steelD','slate')[v%3],.03,rot=a)
        b.box(.24,-.28,.14,.34,.22,.16,'red',.03); [b.cyl(.24+q*.1,-.4,.11,.08,.03,'dark','Y',seg=14) for q in(-1,1)]
    if i==2: # 鋼管架
        [b.box(x,0,.03,.06,.7,.5,'teal',.01) for x in(-.36,.36)]; [b.cyl(0,-.27+q*.135+.067*(z%2),.12+z*.12,.06,.86,('steel','copper')[z%2],'X',seg=14,bev=0) for z in range(3) for q in range(5-(z%2))]
    if i==3: # 儲槽與管線
        [b.cyl(x,.12,.03,.21,.72,'white',seg=22) for x in(-.24,.24)]; [b.cyl(x,.12,.75,.22,.1,'teal',r2=.06,seg=22) for x in(-.24,.24)]; [b.torus(x,.12,.36,.215,.016,'must',seg=22) for x in(-.24,.24)]; b.pipe([(-.24,-.1,.2),(-.24,-.3,.2),(.24,-.3,.2),(.24,-.1,.2)],.045,'copper'); b.gear(0,-.36,.2,.09,.03,'red','Y',8)
    return b
def one(b,n,h,sh): go.hide_render=not sh; ms(b.mesh('y'),n,1,h,sh)
for s in(0,3): one(scaf(s),f'sc_{s}',FH+.1,False)
for i in range(4): one(yard(i),f'yd_h{i}',1.2,True); one(works(i),f'yd_w{i}',.95,True)
for s in range(4):
    for k,f in(('h',picket),('w',chainl)): b=B(); f(b,s); one(b,f'fn_{k}{s}',.5,False)
json.dump(meta,open(OUT+f'meta_by{ARG}.json','w')); print('yard done',len(meta))
