"""地面底圖：可建造平地、礦地、沃土、河流、沙灘、瀑布斷崖與外圍山林。
用法 town_ground.py 輸出 w h samples [res] [--quad[=uv]] [--crop=x0,y0,x1,y1] [--field] [--mask] [--mark=地標,狀態+…]
水面不畫在圖裡：河和潟湖的位置是透明的（樹和橋的影子留著），遊戲用著色器畫會動的水。
--field 算水面資料（離岸距離、沙灘、流向）存成 public/a/water.webp 和 src/data/water.json；--mask 算瀑布被樹和石頭擋住的範圍"""
import sys,time,json,os; from world import *; import bld,nature as NT
reset(); bld.build_all(); NT.mats(); R=random.Random(7); out,w,h,spp=sys.argv[1],*map(int,sys.argv[2:5]); res=float(sys.argv[5]) if len(sys.argv)>5 else 5
M('road','#D8C8A6',.9,noise=.05); M('kerb','#F1E5C8',.85); M('timber','#8A5A36',.8); M('wheat','#F0C64B',.9,noise=.1); M('crop','#7DB84C',.9,noise=.1); M('soil','#A8743F',.95,noise=.1)
# 格座標 g（第 i 格佔 i..i+1）＝ 世界座標 + 20.5
FY=31.; LIP=-30.6; LAG=(27.4,-12.6,4.3,6.0) # 瀑布中心線、崖邊；潟湖的中心和半徑
def lag(X,Y): return (np.hypot((X-LAG[0])/LAG[2],(Y-LAG[1])/LAG[3])-1)*LAG[2] # 離潟湖邊多遠，負的在水裡
def fallc(X): return FY+.5*np.sin(X/4.)*ss(-31.5,-36,X)
def hf(X,Y):
    n=fbm(X,Y,.13,40,3)-.5; w=ss(-26.9,-28.8,X+n*1.6)
    m2=-Y+n*7+.15*X; h=1.4*ss(-29,-30.5,m2)*ss(8,-4,X)
    r=(X-27.5-1.7*np.sin(Y/7.)); h=h-1.35*ss(3.4,2.1,np.abs(r)+n*.6)
    r2=X+24.4+.9*np.sin(Y/6.+1); h=h*ss(1.5,3.5,np.abs(r2))-1.5*ss(2.3,1.1,np.abs(r2)+n*.5)*ss(46,40,np.abs(Y))
    # 礦山高地：平台高 3，後方一層層往上到雪峰，前方降成森林緩坡
    k=X+n*9+.12*Y; q=-Y+n*8; up=1.7*ss(-60,-61.5,k)+2.0*ss(-66,-67.8,k)+2.4*ss(-73,-75,k)+2.6*ss(-81,-83.5,k)
    un=1.6*ss(-18.5,-20,q)+1.9*ss(-26,-27.8,q)+2.2*ss(-34,-36,q); dn=1.5*ss(-18.3,-19.8,Y+n*4)+1.5*ss(-26,-27.5,Y+n*6)
    H=3-dn+np.maximum(up,un)*ss(-26,-19,Y); f2=ss(1.2,0,np.maximum(np.abs(X+42)-12.6,np.abs(Y+1.5)-14.6)); H=H*(1-f2)+3*f2; h=h*(1-w)+H*w
    # 瀑布：溪床切過高地，兩段跌落，中間一座小平台，底下沖出一個深潭
    c=fallc(X); d=np.where(Y<c,(c-Y)-np.clip(X-LIP,0,3)*1.25,Y-c)+n*.5; T=6.0-3.6*ss(LIP-.1,LIP+.55,X)-3.9*ss(-28.5,-27.8,X); h=h+(T-h)*ss(2.7,1.75,d)*ss(-25,-26,X); h=np.minimum(h,8-9.6*ss(2.7,1.7,np.hypot(X+26.2,(Y-FY)*.85)+n*.5))
    f=ss(24,21.5,np.maximum(np.abs(X+.5),np.abs(Y+.5))); h=h*(1-f)
    e=lag(X,Y)+n*.9; q=np.interp(e,[-4.3,-1.5,0,1.2,3.0,3.4,9],[-1.9,-1.15,-.55,-.25,-.03,0,9]); k=np.clip(.5+(q-h)/.7,0,1); return np.where(e<6,np.where(e>3.2,np.minimum(h,q),q*(1-k)+h*k-.175*k*(1-k)*4*ss(3.2,1.5,e)),h) # 沙灘緩緩下到水裡，和河岸平順接上
hz=lambda x,y: float(hf(np.array([[x]],float),np.array([[y]],float))[0,0])
ORE=[(6,11,4.3),(5,30,4.1),(-28,27,3.9)]; CU=[(-27,12,4.4),(-16,28,3.9)]; FER=[(32,9,4.6),(32,30,4.4)]
bl=[(x-20.5,y-20.5,r,'#A9A196') for x,y,r in ORE]+[(x-20.5,y-20.5,r,'#9C6B3C') for x,y,r in FER]+[(x-20.5,y-20.5,r,'#B97E55') for x,y,r in CU]
def alp(X,Y,H,c,n1,n2):
    k=ss(-25,-31,X); c=mix(c,C('#93B283')[None,None]*(1+(n2-.5)*.25)[...,None],k*.8); c=mix(c,C('#B4AE9E')[None,None]*(1+(n2-.5)*.2)[...,None],k*ss(.56,.7,n1)*.65); c=mix(c,C('#F4F8FB')[None,None],ss(7.6,8.6,H+(n2-.5)*2))
    wet=ss(3.6,1.6,np.abs(Y-FY)+(n2-.5))*ss(-33,-30,X)*ss(-24.5,-26,X); c=mix(c,C('#6F675C')[None,None]*(1+(n2-.5)*.3)[...,None],wet*.7) # 瀑布旁的濕石頭
    e=lag(X,Y)+(n1-.5)*1.6; return mix(c,C('#F4DDA6')[None,None]*(1+(n2-.5)*.09)[...,None],ss(3.3,2.6,e+(n2-.5)*1.1))
terrain(hf,-112,68,-90,92,res,GRASS,None,-.55,bl,biome=alp)
mt=lambda x,y: abs(x+42)<12.9 and abs(y+1.5)<14.9
ext=lambda x,y: max(abs(x+.5),abs(y+.5))>21 and not mt(x,y)
occ=set(); OB=[] # 水裡的障礙物：(x, y, 半徑)，浪花會繞著它們
for i in range(20,36): [occ.add((i,j)) for j in range(-23,-3) if float(lag(np.array(i+.5),np.array(j+.5)))<3.2]
def field(x,y,w_,d,m):
    b=B(); b.box(0,0,-.03,w_,d,.07,'soil',.02); n=int(d/.42); [b.box(0,(i+.5)/n*d-d/2,.03,w_-.2,.22,.18,m,.06) for i in range(n)]; put(b.mesh('f'),x,y,hz(x,y)); [occ.add((i,j)) for i in range(int(x-w_/2)-1,int(x+w_/2)+2) for j in range(int(y-d/2)-1,int(y+d/2)+2)]
for x,y,m in((37,-6,'wheat'),(37,1,'crop'),(44,-6,'crop'),(44,1,'wheat'),(37,8,'crop')): field(x,y,5.4,5.2,m)
for x,y in((-1,-25.5),(6,-26),(-9,-26)): field(x,y,5,4.6,'wheat' if x%2 else 'crop')
rd=B(); rd.box(27.6,-1.5,-.3,10.4,1.7,.36,'conc',.03); rd.box(27.6,-1.5,.05,10.4,1.3,.03,'road',0)
for s in(-1,1): rd.box(27.6,-1.5+s*.8,0,10.4,.16,.34,'kerb',.03)
for x in(25.4,27.6,29.8): rd.box(x,-1.5,-1.6,.5,1.5,1.4,'conc',.05); OB+=[(x,-1.5+q,.32) for q in(-.55,-.2,.2,.55)]
rd.box(37.5,-1.5-.0,-.02,9.8,1.1,.05,'road',0); rd.box(21,-1.5,-.03,3,1.0,.06,'road',0); put(rd.mesh('rd'),0,0); [occ.add((i,-2)) for i in range(20,46)]; [occ.add((i,-1)) for i in range(20,46)]; [occ.add((i,-3)) for i in range(20,33)]
put('boat',28.6,16,-.55,-PI/2,.62); OB+=[(28.6,16+q,.42) for q in(-.8,-.4,0,.4,.8)]; put(NT.rowboat('cloth1'),29.4,-10.6,-.6,.5,1.15); OB+=[(29.4+q,-10.6+q*.55,.26) for q in(-.45,-.15,.15,.45)]; put(NT.rowboat('cloth3'),23.3,-16.2,-.36,1.1,1.1)
# 瀑布：水由遊戲畫，這裡只留斷崖、石頭，和水流的路線
def prof():
    P=[(x,6.3) for x in np.arange(-66,LIP,.5)]+[(LIP+.95*t,6.3-3.55*t*t) for t in np.linspace(0,1,14)]; P+=[(x,2.75) for x in np.linspace(LIP+1.05,-28.5,6)]+[(-28.45+1.0*t,2.75-3.3*t*t) for t in np.linspace(0,1,14)]; return P
WD=lambda x: 1.5 if x<LIP-3 else 1.5+.25*(x-LIP+3)/3 if x<LIP else 1.75 # 半寬
def ribbon(m):
    bm=bmesh.new(); prev=None
    for x,z in prof():
        c=float(fallc(np.array(x))); a=[bm.verts.new((x,c+t*WD(x),z)) for t in(-1,-.5,0,.5,1)]
        if prev: [bm.faces.new((prev[i],a[i],a[i+1],prev[i+1])) for i in range(4)]
        prev=a
    b=B(); b.add(bm,m); return put(b.mesh('rb'),0,0)
[occ.add((i,j)) for i in range(-68,-20) for j in range(28,35)]; [occ.add((i,j)) for i in range(-34,-22) for j in range(22,36)]
CW=[NT.crag(20+i,True) for i in range(4)]; CGW=[NT.crag(30+i) for i in range(3)]
for x,y,z,q in((-30.75,29.35,5.95,.5),(-30.7,32.75,5.95,.62),(-28.6,29.5,2.3,.6),(-28.75,30.75,2.35,.42),(-28.6,32.6,2.3,.75),(-29.5,33.0,2.4,.8),(-27.2,28.7,-.8,.9),(-26.9,33.6,-.8,1.0),(-26.2,29.2,-.85,.6),(-26.5,32.9,-.9,.62),(-25.4,28.6,-.9,.5),(-27.35,31.55,-.95,.55)): put(R.choice(CW),x,y,z,R.uniform(0,6),q); z<-.5 and OB.append((x,y,q*.62))
for i in range(46): # 峽谷兩側和斷崖上的石塊
    x=R.uniform(-30.6,-26.6); t=R.choice((-1,1)); y=FY+t*R.uniform(2.3,4.6)-(max(0,x-LIP)*.9 if t<0 else 0); z=hz(x,y); q=R.uniform(.4,1.05); put(R.choice(CW+CGW),x,y,max(z-.25*q,-.9),R.uniform(0,6),q)
for x in np.arange(-64,LIP-1,.62): # 溪邊的石頭
    for t in(-1,1): R.random()<.8 and put(R.choice(CW),x+R.uniform(-.4,.4),float(fallc(np.array(x)))+t*R.uniform(1.6,2.0),6.0,R.uniform(0,6),R.uniform(.22,.5))
# ---------- 沙灘 ----------
PB=[NT.palm(i) for i in range(3)]
for x,y,q in((21.6,-7.2,1.2),(20.9,-9.6,1.05),(22.0,-18.6,1.2),(33.9,-17.6,1.1),(34.2,-8.6,1.15),(20.6,-15.7,1.0)): put(R.choice(PB),x,y,hz(x,y)-.02,R.uniform(-.6,.6),q)
for x,y,c,k in((22.2,-11.4,'cloth1','cloth3'),(21.6,-13.9,'cloth3','cloth1'),(33.2,-13.6,'cloth4','cloth3')): z=hz(x,y); put(NT.parasol(c),x,y,z,0,1.25); put(NT.deckchair(k),x+.35,y-.75,hz(x+.35,y-.75),PI+.2,1.25); put(NT.towel(c),x+.75,y+.55,hz(x+.75,y+.55)+.02,.25,1.15)
put(NT.beachbits('hut'),21.4,-17.0,hz(21.4,-17.0)+.05,PI/2-PI/2,1.05)
for k,x,y,q in(('castle',22.95,-13.1,1),('ball',22.7,-9.6,1.2),('drift',23.0,-7.9,1),('drift',32.6,-10.2,1.1),('star',22.9,-15.0,1),('star',23.0,-11.2,.8),('shell',23.2,-14.2,1.1),('shell',22.6,-8.8,1),('shell',32.5,-12.0,1.1),('star',32.4,-15.4,.9)): put(NT.beachbits(k,2),x,y,hz(x,y)+.01,R.uniform(0,6) if k!='hut' else 0,q)
# ---------- 細景：草叢、碎石、岩塊、蘆葦、睡蓮、農舍、風車 ----------
M('gr1','#5E9E45',.9); M('gr2','#8CC25A',.9); M('gr3','#B7D672',.9); M('reed','#7E9A4A',.9); M('barnR','#C9503C',.8); M('wallC','#FBF1DC',.85); M('rfT','#E0694C',.75); M('rfB','#4C7FA6',.75); M('petal','#F7B7C5',.8); M('rkA','#A9917A',.9,noise=.12); M('rkB','#C7AE92',.9,noise=.12); M('rkG','#A6A49C',.9,noise=.1); M('cuA','#B5764A',.7,noise=.1)
def tuft(m,sd,n=8,h=.2):
    b=B(); q=random.Random(sd)
    for i in range(n): a=q.uniform(0,2*PI); d=q.uniform(0,.13); b.tube([(d*math.cos(a),d*math.sin(a),0),(d*1.35*math.cos(a),d*1.35*math.sin(a),h*.55),(d*2.1*math.cos(a),d*2.1*math.sin(a),h*q.uniform(.75,1.1))],.014,m if i%2 else 'gr3',4)
    return b.mesh('tf')
TF=[NT.grass(i,12+i%3*3,.17+.03*(i%3)) for i in range(7)]; RD=[NT.reed(i) for i in range(4)]; FW={k:[NT.flowers(k,i) for i in range(2)] for k in NT.FL}; BS=[NT.bush(i,(None,None,'ptP','ptW','ptY')[i]) for i in range(5)]
TR={k:[NT.tree(k,i*5+1) for i in range(4)] for k in('leaf1','leaf2','leaf3','pink','pine','snowpine')}
def peb(ms,sd):
    b=B(); q=random.Random(sd); [b.sph(q.uniform(-.26,.26),q.uniform(-.26,.26),.02,q.uniform(.035,.1),ms[i%len(ms)],(1.1,1,.7),ico=1,jit=.14,seed=sd*9+i) for i in range(7)]; return b.mesh('pb')
PG,PC=[peb(('rkG','rkA'),i) for i in range(3)],[peb(('cuA','rkA','cuA'),i+5) for i in range(3)]
CG=[NT.crag(i+1) for i in range(6)]
sprout=B(); [sprout.sph(.1*math.cos(a),.1*math.sin(a),.07,.06,'gr1',(1.5,.8,.6),ico=1) for a in(0,2,4)]; SP=sprout.mesh('sp')
LY=[NT.lily(i) for i in range(3)]
for x,y,r_ in ORE+CU+FER:
    for i in range(int(r_*r_*(3.0 if (x,y,r_) not in FER else 4.2))):
        a,d=R.uniform(0,2*PI),r_*R.random()**.5*.93; u,v=x-20.5+d*math.cos(a),y-20.5+d*math.sin(a); put(SP if (x,y,r_) in FER else R.choice(PC if (x,y,r_) in CU else PG),u,v,hz(u,v),R.uniform(0,6),R.uniform(.7,1.3))
for i in range(2600):
    u,v=(R.uniform(-22,21),R.uniform(-22,21)) if i%5<3 else (R.uniform(-55,-29),R.uniform(-17,14)); z=hz(u,v)
    if z>-.05 and abs(hz(u+.4,v)-z)<.12: put(R.choice(TF),u,v,z,R.uniform(0,6),R.uniform(.7,1.25))
for i in range(170): # 兩條河的岸邊
    v=R.uniform(-46,46); c,o=((27.5+1.7*math.sin(v/7.),2.75) if i%3 else (-24.4-.9*math.sin(v/6.+1),1.75)); u=c+R.choice((-1,1))*(o+R.uniform(-.25,.45)); z=hz(u,v)
    if (abs(v+1.5)<2.2 or float(lag(np.array(u),np.array(v)))<3.4) and i%3 or abs(v-FY)<3.4: continue
    if i%4==0: q=R.uniform(.35,.7); put(R.choice(CG),u,v,-.62,R.uniform(0,6),q); OB.append((u,v,q*.62))
    elif i%4==1 and i%3: put(R.choice(LY),c+R.choice((-1,1))*R.uniform(1.2,1.9),v,-.53,R.uniform(0,6),R.uniform(.9,1.5))
    elif z<.0: put(R.choice(RD),u,v,max(z,-.6),R.uniform(0,6),R.uniform(.8,1.25))
def house(x,y,w_,d,h,rf,wall,rot=0,big=False):
    b=B(); b.box(0,0,-.1,w_+.12,d+.12,.22,'conc',.02); b.box(0,0,.1,w_,d,h,wall,.02); b.prism(0,0,.1+h,w_,d,d*.52,rf,'X',.16); [b.box(u*w_/2,v*d/2,.1,.09,.09,h,'kerb',.01) for u in(-1,1) for v in(-1,1)]; n=max(2,int(w_/.6))
    for i in range(n):
        t=(i+.5)/n*w_-w_/2
        if i==n//2: b.box(t,-d/2-.02,.1,.62 if big else .34,.05,.72 if big else .58,'kerb',.01); b.box(t,-d/2-.05,.1,.52 if big else .26,.04,.65 if big else .52,'timber',.01)
        else: b.box(t,-d/2-.02,.42,.34,.05,.38,'kerb',.01); b.box(t,-d/2-.045,.46,.26,.03,.3,'glassW',.005)
    b.box(w_/2+.02,0,.42,.05,.36,.38,'kerb',.01); b.box(w_/2+.045,0,.46,.03,.28,.3,'glassW',.005); b.box(-w_*.28,d*.16,.1+h,.2,.2,d*.62,'brick',.01); b.box(-w_*.28,d*.16,.1+h+d*.62,.27,.27,.06,'kerb',.01); put(b.mesh('hs'),x,y,hz(x,y),rot); [occ.add((i,j)) for i in range(int(x-w_/2)-2,int(x+w_/2)+2) for j in range(int(y-d/2)-2,int(y+d/2)+2)]
house(48.6,-6.4,2.4,1.7,.95,'barnR','barnR',0,True); house(48.8,-1.6,1.9,1.4,.8,'rfT','wallC'); house(48.6,2.6,1.7,1.4,.8,'rfB','wallC'); house(-13.6,-26.4,2.0,1.5,.85,'rfT','wallC'); house(10.6,-26,1.8,1.4,.8,'rfB','wallC')
def mill(x,y,s_=1.25):
    b=B(); b.cyl(0,0,0,.72,.3,'conc',seg=24); b.cyl(0,0,.28,.62,1.7,'wallC',r2=.44,seg=24); [b.cyl(0,0,.28+q*1.7,.63-.18*q,.05,'timber',seg=24) for q in(.33,.66,.98)]; b.cyl(0,0,2.0,.54,.62,'rfT',r2=.05,seg=24); b.box(0,-.58,.2,.3,.1,.62,'timber',.02); b.box(0,-.5,1.25,.22,.12,.3,'glassW',.02); b.cyl(0,-.66,1.9,.07,.42,'timber','Y')
    for i in range(4):
        a=i*PI/2+.4; ux,uz=math.cos(a),math.sin(a); b.tube([(0,-.86,1.9),(ux*1.35,-.86,1.9+uz*1.35)],.03,'timber',5); bm=bmesh.new(); P=[(ux*q-uz*o,-.87,1.9+uz*q+ux*o) for q,o in((.3,0),(1.33,0),(1.33,.34),(.3,.28))]; bm.faces.new([bm.verts.new(v) for v in P]); b.add(bm,'wallC')
    put(b.mesh('ml'),x,y,hz(x,y),0,s_); [occ.add((i,j)) for i in range(int(x)-3,int(x)+3) for j in range(int(y)-3,int(y)+2)]
mill(41,12.2); mill(1.9,-29.4,1.15)
hay=B(); [hay.cyl(u,v,.17,.17,.3,'wheat','X',seg=14) for u,v in((0,0),(.42,.1),(.15,.45))]; HY_=hay.mesh('hay'); [put(HY_,x,y,hz(x,y),R.uniform(0,3)) for x,y in((40.4,-9.3),(47.2,-9.2),(33.7,-2.9),(2.4,-24.4),(-5,-24.3))]
fl=B(); [fl.box(i*.42,0,0,.05,.05,.3,'kerb',.006) for i in range(-6,7)]; [fl.box(0,0,q,5.2,.035,.04,'kerb',.004) for q in(.12,.23)]; FL=fl.mesh('fl')
for x,y in((37,-6),(44,-6),(37,8),(44,1)): put(FL,x,y-2.95,hz(x,y-2.95)); put(FL,x+3.0,y,hz(x+3,y),PI/2)
# 舊礦坑口與軌道
def portal(x,y):
    b=B(); z=hz(x+2,y)
    for i in range(16): a=i/15*PI; b.sph(-.9+R.uniform(-.5,.2),math.cos(a)*2.0,.2+math.sin(a)*1.9,R.uniform(.7,1.05),'rock',ico=2,jit=.13,seed=i)
    b.sph(-1.7,0,.9,2.0,'rock',ico=2,jit=.12,seed=77); b.box(-.05,0,0,.5,1.7,1.75,'coal',.02)
    for t in(-1,1): b.box(.25,t*.95,0,.28,.26,1.9,'timber',.03); b.cyl(.42,t*.95,1.35,.1,.22,'glassW')
    b.box(.25,0,1.85,.34,2.5,.28,'timber',.03); b.box(.42,0,2.1,.08,1.1,.42,'must',.02)
    for t in(-1,1): b.box(2.3,t*.28,.07,4.4,.06,.07,'steelD',.01)
    for i in range(9): b.box(.4+i*.5,0,.01,.16,.86,.06,'woodD',.01)
    b.box(3.2,0,.2,.95,.66,.42,'steelD',.04,taper=1.12); [b.sph(3.2+R.uniform(-.3,.3),R.uniform(-.2,.2),.62,.17,'oreC',ico=1,jit=.12,seed=i) for i in range(7)]; [b.cyl(3.2+u,v,.17,.13,.06,'dark','Y',seg=14) for u in(-.3,.3) for v in(-.3,.36)]
    put(b.mesh('po'),x,y,z); [occ.add((i,j)) for i in range(int(x)-4,int(x)+6) for j in range(int(y)-4,int(y)+3)]
portal(-59.4,1.5)
tr=lambda L: R.choice(TR[R.choice(L)[2:]])
for i in range(-108,62):
    for j in range(-86,88):
        if (i,j) in occ or abs(i+j+21)>88 or abs(i-j+22)>112: continue
        x,y=i+.5+R.uniform(-.3,.3),j+.5+R.uniform(-.3,.3); a=(i-j)/2**.5*.5
        q=R.random(); inn=not ext(x,y)
        if inn:
            if q<.075: put(R.choice(FW[R.choice(('daisy','clover','buttercup','clover','mix'))]),x,y,hz(x,y),q*90,R.uniform(.7,1))
            continue
        z=hz(x,y)
        if z<-.1: continue
        sl=max(abs(hz(x+.45,y)-z),abs(hz(x,y+.45)-z))
        if sl>.14:
            if sl>.75: [put(R.choice(CG),x+R.uniform(-.5,.5),y+R.uniform(-.6,.6),max(-.5,hz(x,y)-R.uniform(.1,1.6)),R.uniform(0,6),R.uniform(.8,1.9)) for _ in range(2)]
            elif sl>.3 and R.random()<.5: put(R.choice(CG),x,y,z-.12,R.uniform(0,6),R.uniform(.7,1.5))
            elif sl<.3 and R.random()<.3: put(R.choice(TF),x,y,z,q*6,1.4)
            continue
        f=float(fbm(np.array([x]),np.array([y]),.1,70,3)[0]); e=min(1,(max(abs(x+.5),abs(y+.5))-21)/8); e=e if x>-28 else min(1,.25+max(abs(x+42)-13,abs(y+1.5)-15)/9); p=(.32+.5*e) if f>.44 else .07
        if q<p: put(tr(['t_snowpine'] if z>7.4 else ['t_pine','t_pine','t_pine','t_leaf2'] if x<-27 else ['t_pine','t_pine','t_leaf2','t_leaf1'] if z>1 or x<-22 else ['t_leaf1','t_leaf2','t_leaf3','t_pine','t_leaf1','t_pink' if R.random()<.35 else 't_leaf3']),x,y,z-.03,q*90,R.uniform(1.0,1.6))
        elif q<p+.18: put(R.choice(BS) if q<p+.05 else R.choice(FW[R.choice(('fern','fern','mushroom','bluebell') if f>.44 else NT.FL)]),x,y,z,q*90,R.uniform(1,1.3))
print('objs',len(bpy.data.objects)); PPU=64/2**.5; # 畫面 5120×2880，中心＝格 (-1.25, 21.25)
setup(w,h,5120/PPU,(-21.75,.75,0),spp); sc=bpy.context.scene; sc.cycles.max_bounces=4
OPT={a.split('=')[0]:a.partition('=')[2] for a in sys.argv if a.startswith('--')}; ROOT=os.path.normpath(os.path.dirname(os.path.abspath(__file__))+'/../..')+'/'
if '--field' in OPT:
    from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf; from PIL import Image
    X0,Y0,X1,Y1,K=-40,-70,36,70,8; xs=np.arange(X0+.5/K,X1,1/K); ys=np.arange(Y0+.5/K,Y1,1/K); X,Y=np.meshgrid(xs,ys); Z=hf(X,Y); gx=np.gradient(Z,axis=1)*K; gy=np.gradient(Z,axis=0)*K; Z=Z+ss(.8,2,np.hypot(gx,gy))*(fbm(X,Y,1.6,9,2)-.5)*.5; w=Z<-.55
    d=(edt(w)-edt(~w))/K; d=gf(d,1.2)
    be=ss(2.2,.6,lag(X,Y))
    for x,y,q in OB: d=np.where(be<.3,np.minimum(d,np.hypot(X-x,Y-y)-q),d) # 潟湖裡的小船不算，不然會被當成小島
    c1=-24.3-.9*np.sin(Y/6.+1); c2=27.5+1.7*np.sin(Y/7.); west=X<0; tx=np.where(west,-.15*np.cos(Y/6.+1),1.7/7*np.cos(Y/7.)); L=np.hypot(tx,1); v=np.where(west,1,.8)*ss(-.1,.9,d)*(1-be*.9); fx,fy=-tx/L*v,-v/L
    q=np.hypot(X+26.6,Y-FY)+1e-3; k=ss(5,1,q)*.8; fx=fx*(1-k)+(X+26.6)/q*k; fy=fy*(1-k)+(Y-FY)/q*k; h=lambda a: a.reshape(a.shape[0]//2,2,a.shape[1]//2,2).mean((1,3)); e=lambda a: (np.clip(h(a),0,1)*255).round().astype('u1')
    z=np.zeros_like(d); A=np.stack([e((d+1.5)/5.5),e(be),e(z)],-1); D=np.stack([e(fx*.5+.5),e(fy*.5+.5),e(z)],-1); Image.fromarray(np.concatenate([A,D],0)).save(ROOT+'public/a/water.webp',lossless=True,method=6); print('field',A.shape,os.path.getsize(ROOT+'public/a/water.webp')//1024,'KB')
    P=prof(); J=dict(rect=[X0+20.5,Y0+20.5,X1-X0,Y1-Y0],fall=[[round(float(x)+20.5,3),round(float(fallc(np.array(x)))+20.5,3),round(WD(x),3),round(float(z_),3)] for x,z_ in P],pool=[-27.2+20.5,FY+20.5],lagoon=[LAG[0]+20.5,LAG[1]+20.5,LAG[2],LAG[3]])
    # 瀑布在畫面上的範圍（世界像素），給遮罩用
    U=[((a[0]+a[1]+q*a[2])*32,(a[0]-a[1]-q*a[2])*16-a[3]*39.2) for a in J['fall'] for q in(-1,1)]; J['mask']=[math.floor(min(u[0] for u in U)-4),max(-1800,math.floor(min(u[1] for u in U)-4)),math.ceil(max(u[0] for u in U)+4),math.ceil(max(u[1] for u in U)+4)]; json.dump(J,open(ROOT+'src/data/water.json','w'),separators=(',',':')); print(J['mask']); sys.exit()
sc.render.film_transparent=True; bpy.data.objects['wat'].is_shadow_catcher=True
def crop(x0,y0,x1,y1): r=sc.render; r.use_border=r.use_crop_to_border=True; r.border_min_x=max(0,(x0+1920)/5120); r.border_max_x=min(1,(x1+1920)/5120); r.border_min_y=max(0,1-(y1+1800)/2880); r.border_max_y=min(1,1-(y0+1800)/2880) # 世界像素
if '--mask' in OPT: # 瀑布白、其他全黑
    bpy.data.objects['wat'].is_shadow_catcher=False; rb=ribbon('foam')
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt=m.node_tree; o=next((n for n in nt.nodes if n.type=='OUTPUT_MATERIAL'),None)
        if o: g=nt.nodes.new('ShaderNodeEmission'); g.inputs[0].default_value=(1,1,1,1) if m==MATS['foam'] else (0,0,0,1); nt.links.new(g.outputs[0],o.inputs['Surface'])
    for o in bpy.data.objects:
        if o.name.startswith('wat'): o.hide_render=True
    sc.view_settings.view_transform='Raw'; sc.cycles.max_bounces=0; sc.cycles.use_denoising=False; sc.cycles.use_adaptive_sampling=False; sc.render.film_transparent=False; sc.world.node_tree.nodes['Background'].inputs[1].default_value=0; crop(*json.load(open(ROOT+'src/data/water.json'))['mask']); render(out)
elif '--mark' in OPT: # 地標：--mark=mill,0+mill,1+… 每一種算一張小圖，範圍寫進 json
    import marks
    J={}
    for q in OPT['--mark'].split('+'):
        k,on=q.split(','); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type=='MESH' and o.data.name.startswith('mk')]; marks.build(k,int(on),hz); J[k]=marks.rect(k,hz); crop(*J[k]); render(out.replace('.png',f'_{k}{on}.png')); print('MARK',q,J[k],flush=True)
    json.dump(J,open(out.replace('.png','.json'),'w'))
elif '--crop' in OPT: crop(*map(float,OPT['--crop'].split(','))); render(out)
elif '--quad' in OPT: # 大圖分四塊算，省記憶體；--quad=01 只算一塊
    e=.006
    for i,(u,v) in enumerate([q for q in((0,0),(1,0),(0,1),(1,1)) if OPT['--quad'] in('',f'{q[0]}{q[1]}')]): sc.render.border_min_x=max(0,u/2-e); sc.render.border_max_x=min(1,u/2+.5+e); sc.render.border_min_y=max(0,v/2-e); sc.render.border_max_y=min(1,v/2+.5+e); sc.render.use_border=sc.render.use_crop_to_border=True; t=time.time(); render(out.replace('.png',f'_q{u}{v}.png')); print('Q',i,time.time()-t,flush=True)
else: render(out)
