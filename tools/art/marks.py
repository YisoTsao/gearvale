"""地標修復線的四處地標：風車（兩座）、燈塔、觀景台、舊礦坑。由 town_ground.py --mark=名字,狀態 使用，狀態 0 是待修、1 是修好。
和底圖同一個場景、同一個光線算，再裁成一小塊蓋在底圖上，所以影子和旁邊的樹都對得起來。rotor() 另外算風車葉片，遊戲裡自己轉"""
import sys; import numpy as np; from lib import *
# 位置（世界座標）、縮放，和要裁的範圍（世界像素，左上寬高）
SPOT=dict(mill=(1.9,-29.4,1.3),mill2=(41,12.2,1.3),light=(33.3,-8.6,1.2),view=(-29.1,24.3,1.15),mine=(-59.4,1.5,1))
def mats():
    for n,c in dict(old='#A79F8C',old2='#8B8676',moss='#7C9152',wallC='#FBF1DC',rfT='#E0694C',timber='#8A5A36',grey='#77695A',lampY='#FFD75E').items(): M('mk_'+n,c,.88)
    M('mk_lit','#FFE9A0',.4,emit=2.2)
KEEP=('crag','cr') # 岩石留著
def clear(x,y,r,names=('ml','po')): # 拿掉原本的建築和擋住的樹
    for o in list(bpy.data.objects):
        if o.type!='MESH' or o.name.startswith(('wat','ter')): continue
        d=math.hypot(o.location.x-x,o.location.y-y); n=o.data.name
        if (n.startswith(names) and d<.5) or (d<r and d>.001 and max(o.dimensions)<6 and not n.startswith(names+KEEP)): bpy.data.objects.remove(o)
def blade(b,ux,uz,L,m='mk_wallC',w=.34,y=-.87):
    bm=bmesh.new(); P=[(ux*q-uz*o,y,uz*q+ux*o) for q,o in((.3,0),(L,0),(L,w),(.3,w*.82))]; bm.faces.new([bm.verts.new(v) for v in P]); b.add(bm,m)
    for q in(.3,.55,.8,1.05,1.3):
        if q<=L: b.tube([(ux*q,y-.02,uz*q),(ux*q-uz*w,y-.02,uz*q+ux*w)],.012,'mk_timber',4)
def mill(b,on):
    A,W,R_=('conc','mk_wallC','mk_rfT') if on else ('concD','mk_old','mk_grey')
    b.cyl(0,0,0,.72,.3,A,seg=28); b.cyl(0,0,.28,.62,1.7,W,r2=.44,seg=28); [b.cyl(0,0,.28+q*1.7,.635-.18*q,.05,'mk_timber',seg=28) for q in(.33,.66,.98)]
    b.box(0,-.6,.2,.32,.1,.64,'mk_timber' if on else 'mk_grey',.02); b.box(0,-.5,1.25,.22,.12,.3,'glassW' if on else 'dark',.02); b.cyl(0,-.66,1.98,.07,.42,'mk_timber','Y',seg=10)
    if on:
        b.cyl(0,0,2.0,.56,.64,R_,r2=.05,seg=28); b.sph(0,0,2.68,.06,'must'); [b.sph(u,-.8,.12,.13,m,ico=2) for u,m in((-.62,'pink'),(.62,'pink'),(-.8,'leaf1'),(.82,'leaf1'))]
    else: # 屋頂破了一半，只剩兩片葉子
        b.cyl(0,0,2.0,.55,.3,R_,r2=.36,seg=14); [b.tube([(.42*math.cos(a),.42*math.sin(a),2.1),(.1*math.cos(a),.1*math.sin(a),2.62)],.03,'mk_timber',5) for a in(.4,1.6,2.9,4.2)]
        for a,L in((-1.25,1.25),(2.5,.7)):
            u,v=math.cos(a),math.sin(a); b.tube([(0,-.86,1.98),(u*L,-.86,1.98+v*L)],.032,'mk_grey',5); [b.tube([(u*q,-.87,1.98+v*q),(u*q-v*.28,-.87,1.98+v*q+u*.28)],.014,'mk_grey',4) for q in(.35,.6,.85,1.1) if q<L]
        [b.box(x,y,.02,.7,.12,.05,'mk_grey',.01,rot=r) for x,y,r in((.95,-.7,.5),(-.95,-.6,-.8),(.7,-1.15,1.3))]; [b.sph(.6*math.cos(a),.6*math.sin(a),.12+(i%3)*.16,.17,'mk_moss',(1,1,.8),ico=2,jit=.2,seed=i) for i,a in enumerate((-.4,-1.1,-2.3,-2.7,-1.9))]
def light(b,on):
    n=4; r=lambda k:.62-.22*k; b.cyl(0,0,-.1,.95,.42,'conc' if on else 'concD',seg=28); b.cyl(0,0,.3,.78,.14,'white' if on else 'mk_old2',seg=28)
    for i in range(n*2-1): a,c=i/(n*2-1),(i+1)/(n*2-1); b.cyl(0,0,.44+a*3,r(a),3/(n*2-1)+.004,('red' if i%2==0 else 'white') if on else ('mk_old' if i%2 else 'mk_old2'),r2=r(c),bev=0,seg=32)
    b.box(.0,-.63,.44,.34,.14,.66,'teal' if on else 'mk_grey',.03); [b.box(0,-r(k)-.0,.44+k*3,.18,.1,.26,'glassW' if on else 'dark',.02) for k in(.42,.72)]
    b.cyl(0,0,3.44,.56,.1,'teal' if on else 'mk_grey',seg=28)
    if on:
        b.torus(0,0,3.8,.52,.025,'white'); [b.tube([(.52*math.cos(a),.52*math.sin(a),3.52),(.52*math.cos(a),.52*math.sin(a),3.8)],.018,'white',5) for a in np.arange(12)*PI/6]
        b.cyl(0,0,3.54,.29,.52,'mk_lit',seg=20); [b.tube([(.31*math.cos(a),.31*math.sin(a),3.54),(.31*math.cos(a),.31*math.sin(a),4.06)],.022,'teal',5) for a in np.arange(6)*PI/3]; b.cyl(0,0,4.06,.42,.36,'red',r2=.05,seg=28); b.sph(0,0,4.46,.07,'must')
    else:
        [b.tube([(.5*math.cos(a),.5*math.sin(a),3.52),(.54*math.cos(a),.54*math.sin(a),3.78-.1*(i%2))],.018,'mk_grey',5) for i,a in enumerate((.2,.9,1.7,3.3,4.4,5.5))]; b.cyl(0,0,3.54,.27,.12,'dark',seg=20); [b.tube([(.29*math.cos(a),.29*math.sin(a),3.54),(.29*math.cos(a),.29*math.sin(a),3.54+h)],.022,'mk_grey',5) for a,h in((0,.5),(1.05,.3),(2.1,.52),(3.1,.2),(4.2,.46),(5.2,.12))]
        b.cyl(.95,-.7,.0,.4,.3,'mk_grey',r2=.05,seg=20); [b.box(x,y,.02,.6,.13,.05,'mk_timber',.01,rot=r) for x,y,r in((.6,-1.2,.4),(-.95,-.8,-.7))]; [b.sph(.86*math.cos(a),.86*math.sin(a),.12+(i%3)*.14,.18,'mk_moss',(1,1,.8),ico=2,jit=.2,seed=i) for i,a in enumerate((-.3,-1.0,-2.2,-2.6))]
def view(b,on):
    P,D=('mk_timber','wood') if on else ('mk_grey','mk_old2'); W,L=2.6,3.0
    for x in(-1.2,.2,1.35):
        for y in(-1.15,1.15): b.tube([(x,y,-2.6 if x>0 else -.6),(x,y,.3)],.075,P,6)
    [b.tube([(1.35,s,-1.6),(.2,s,.2)],.05,P,5) for s in(-1.15,1.15)]
    for i in range(12):
        x=-1.4+i*.255
        if on: b.box(x,0,.3,.235,W,.07,D if i%3 else 'must',.012)
        elif i not in(3,4,7,10,11): b.box(x,(-.2 if i%2 else .1),.3-(.12 if i in(8,9) else 0),.235,W-(.5 if i%3==0 else 0),.07,D,.012,rot=.05*(i%3-1))
    if on:
        R=[(-1.4,-1.25),(-.45,-1.25),(.5,-1.25),(1.42,-1.25),(1.42,-.42),(1.42,.42),(1.42,1.25),(.5,1.25),(-.45,1.25),(-1.4,1.25)]; [b.tube([(x,y,.35),(x,y,.95)],.035,'white',6) for x,y in R]; [b.tube([(x,y,z) for x,y in R],.03,'white',6) for z in(.62,.95)]
        b.cyl(.95,.55,.36,.05,.55,'steelD',seg=10); b.cyl(.95,.55,1.0,.1,.5,'must','X',seg=14); b.box(-.5,.9,.36,.9,.3,.3,'teal',.03) # 望遠鏡、長椅
        for x,y in((-.9,-.75),(-.9,.75),(.9,-.95),(.9,.98)): b.tube([(x,y,.35),(x,y,1.75)],.045,P,6)
        b.prism(0,0,1.75,2.2,2.3,.62,'red','X',.18); b.tube([(-1.0,-1.3,.35),(-1.0,-1.3,2.3)],.03,'white',6); b.box(-.72,-1.3,1.95,.55,.03,.32,'must',.01)
    else: [b.tube([(x,y,.3),(x+u,y,.3+h)],.035,P,6) for x,y,u,h in((-1.4,-1.25,.05,.6),(.5,-1.25,.3,.35),(1.4,1.2,.35,.3),(-.45,1.25,-.1,.55))]; b.box(.7,-.4,-.35,1.3,.16,.06,D,.01,rot=.7,tilt=None); [b.sph(x,y,.34,.2,'mk_moss',(1.2,1,.6),ico=2,jit=.2,seed=i) for i,(x,y) in enumerate(((-1.1,.6),(-1.25,-.8),(-.2,1.0)))]
def mine(b,on):
    R=random.Random(4)
    for i in range(16): a=i/15*PI; b.sph(-.9+R.uniform(-.5,.2),math.cos(a)*2.0,.2+math.sin(a)*1.9,R.uniform(.7,1.05),'rock',ico=2,jit=.13,seed=i)
    b.sph(-1.7,0,.9,2.0,'rock',ico=2,jit=.12,seed=77); b.box(-.05,0,0,.5,1.7,1.75,'coal',.02); T='mk_timber' if on else 'mk_grey'
    for t in(-1,1): b.box(.25,t*.95,0,.28,.26,1.9,T,.03)
    if on:
        b.box(.25,0,1.85,.38,2.6,.3,T,.03); b.box(.46,0,2.12,.08,1.3,.46,'must',.02); [b.sph(.5,t*.95,1.5,.17,'mk_lit',ico=2) for t in(-1,1)]; b.sph(.32,0,1.55,.13,'mk_lit',ico=2)
        for t in(-1,1): b.box(2.6,t*.28,.07,5.0,.06,.07,'steel',.01)
        for i in range(10): b.box(.4+i*.5,0,.01,.16,.86,.06,'woodD',.01)
        for c,m in((2.3,'copper'),(3.7,'cryst')): b.box(c,0,.2,.95,.66,.42,'teal',.04,taper=1.12); [b.sph(c+R.uniform(-.3,.3),R.uniform(-.2,.2),.64,.19,m,ico=1,jit=.12,seed=i) for i in range(8)]; [b.cyl(c+u,v,.17,.13,.06,'dark','Y',seg=14) for u in(-.3,.3) for v in(-.3,.36)]
        for x in(1.4,4.6): b.tube([(x,-1.1,0),(x,-1.1,1.2)],.05,'steelD',6); b.sph(x,-1.1,1.3,.15,'mk_lit',ico=2)
    else:
        b.box(.3,.2,1.7,.3,2.5,.26,T,.03,rot=0,tilt=None); [b.box(.48,0,z,.08,2.1,.24,T,.01,tilt=None) for z in(.25,.75,1.25)]; b.tube([(.55,-.95,.1),(.55,.95,1.7)],.09,T,5); b.tube([(.58,.95,.1),(.58,-.95,1.7)],.09,T,5)
        for i in range(9): b.sph(1.0+R.uniform(-.3,1.6),R.uniform(-1.3,1.3),.1,R.uniform(.22,.5),'rock',ico=2,jit=.16,seed=i+30)
        b.box(3.6,.3,.1,.95,.66,.42,'mk_grey',.04,rot=.6); [b.sph(x,y,.1,.24,'mk_moss',(1.2,1,.7),ico=2,jit=.2,seed=i) for i,(x,y) in enumerate(((.7,-1.6),(1.7,1.5),(3.0,-.9),(.8,1.8)))]
RAD=dict(mill=2.4,mill2=2.4,light=3.0,view=2.6,mine=1.2)
def rect(k,hz): # 要裁的範圍
    x,y,s=SPOT[k]; z=hz(x,y); u,v=(x+y+41)*32,(x-y)*16-z*39.2; a,t,c,d={'mill':(-86,-150,86,64),'mill2':(-86,-150,86,64),'light':(-84,-236,96,72),'view':(-150,-165,150,170),'mine':(-120,-150,230,140)}[k]; return u+a,v+t,u+c,v+d
def build(k,on,hz):
    mats(); x,y,s=SPOT[k]; clear(x,y,RAD[k]); b=B(); {'mill':mill,'mill2':mill,'light':light,'view':view,'mine':mine}[k](b,on); z=hz(x+2,y) if k=='mine' else hz(x-1.2,y) if k=='view' else hz(x,y); put(b.mesh('mk'),x,y,z,0,s)
if __name__=='__main__': # 風車葉片：正面、透明背景
    out=sys.argv[1]; reset(); make_mats(); mats(); b=B()
    for i in range(4): a=i*PI/2; u,v=math.cos(a),math.sin(a); b.tube([(0,-.86,0),(u*1.4,-.86,v*1.4)],.036,'mk_timber',6); blade(b,u,v,1.38)
    b.sph(0,-.9,0,.11,'must'); put(b.mesh('rt'),0,0); setup(384,384,3.2,(0,0,0),48,transparent=True,elev=0); c=bpy.context.scene.camera; c.location=(0,-20,0); c.rotation_euler=(PI/2,0,0); render(out)
