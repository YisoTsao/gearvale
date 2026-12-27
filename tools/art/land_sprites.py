"""Phase 5 的圖：貨運站和貨車（草地磚、岩塊、蘆葦在 flora_sprites.py）。用法 land_sprites.py all [名稱開頭]"""
import sys
ARG=sys.argv[2] if len(sys.argv)>2 else ''; sys.argv=[sys.argv[0],'x','']
from town_sprites import *
import town_sprites as TS
TS.only=ARG; meta.clear(); R=random.Random(12)
def depot(l=1): # 貨運站：紅磚倉庫、鋸齒天窗、裝卸月台、鐘樓
    b=B(); b.box(0,0,0,2.94,2.94,.1,'concD',.02); b.box(0,0,.08,2.86,2.86,.05,'stoneL',.01); cy=.42; W,D=2.6,1.86; F=cy-D/2
    b.box(0,cy,.1,W,D,1.05,'brick',.02); b.box(0,cy,.1,W+.08,D+.08,.2,'stoneL',.02); b.box(0,cy,1.1,W+.12,D+.12,.09,'white',.012)
    [b.box(x,F-.02,.1,.12,.08,1.0,'brickD',.01) for x in(-1.27,-.43,.43,1.27)]; [b.box(W/2+.02,y,.1,.08,.12,1.0,'brickD',.01) for y in(cy-.87,cy,cy+.87)]
    for x in(-.85,0,.85): b.box(x,F-.03,.32,.66,.06,.6,'white',.012); b.box(x,F-.07,.32,.56,.04,.54,'teal',.008); [b.box(x,F-.095,.38+.1*v,.56,.012,.018,'dark',0) for v in range(5)]; b.box(x,F-.26,1.0,.8,.5,.05,'must' if x else 'red',.012,tilt=('X',.16))
    for y in(cy-.45,cy+.45): win(b,W/2,y,.5,'x',.46,.42,'glassW','teal')
    b.box(0,F-.32,.1,2.6,.56,.2,'stoneL',.02); b.box(0,F-.6,.24,2.6,.03,.07,'must',.006); [b.box(x,F-.62,.12,.12,.04,.12,'dark',.01) for x in(-1.1,-.4,.4,1.1)]
    T4=Matrix.Translation
    for k in range(1,l): b.X=T4((0,0,.85*k)); b.box(0,cy,.3,W,D,.85,'brick',.02); b.box(0,cy,1.1,W+.12,D+.12,.09,'white',.012); [b.box(x,F-.02,.34,.12,.08,.78,'brickD',.01) for x in(-1.27,-.43,.43,1.27)]; [b.box(W/2+.02,y,.34,.08,.12,.78,'brickD',.01) for y in(cy-.87,cy,cy+.87)]; [win(b,x,F,.5,'y',.42,.42,'glassW','teal') for x in(-.85,0,.85)]; [win(b,W/2,y,.5,'x',.46,.42,'glassW','teal') for y in(cy-.45,cy+.45)]
    b.X=T4((0,0,.85*(l-1)))
    for i in range(3): x=-.86+i*.86; b.prism(x,cy,1.18,.84,D-.04,.42,'roofT','Y',.0) if 0 else b.prism(x,cy,1.18,.86,D+.02,.44,'roofG','Y',.03); b.box(x+.19,cy,1.36,.03,D-.4,.24,'glassW',.004,tilt=('Y',-.78))
    x,y=.95,1.0; b.box(x,y,1.1,.56,.56,.95,'wA',.02); b.box(x,y,2.02,.68,.68,.07,'white',.01); b.cyl(x,y-.29,1.66,.2,.05,'white','Y',seg=24); b.cyl(x,y-.31,1.66,.165,.04,'glassW','Y',seg=24); b.cyl(x+.29,y,1.66,.2,.05,'white','X',seg=24); b.cyl(x+.31,y,1.66,.165,.04,'glassW','X',seg=24); [b.box(x+q[0],y-.34,1.7+q[1],.025,.02,.13,'dark',0) for q in((0,0),)]; b.cyl(x,y,2.08,.48,.5,'roofT',r2=.03,seg=4,rot=PI/4,bev=.01); b.sph(x,y,2.62,.05,'must')
    b.X=Matrix(); [crate(b,x_,y_,.24,z) for x_,y_,z in((-1.12,F-.36,.3),(-.86,F-.42,.3),(-1.0,F-.38,.54),(.42,F-.4,.3))]; [b.cyl(x_,F-.42,.3,.09,.24,m,seg=14) for x_,m in((1.0,'red'),(1.2,'teal'))]
    b.box(-1.18,-1.22,.1,.06,.06,.7,'timber',.01); b.box(-1.18,-1.25,.62,.44,.04,.24,'must',.01); b.box(-1.18,-1.275,.67,.3,.02,.14,'white',.006)
    return b.mesh('dp')
def van(i,f): # 小貨車，朝 +X
    b=B(); m=('red','teal','must','blue')[i]; j=.008*(f%2)
    b.box(-.02,0,.12,1.02,.4,.07,'dark',.015); b.box(.34,0,.16+j,.32,.42,.2,m,.05); b.box(.29,0,.34+j,.24,.38,.2,m,.05); b.box(.4,0,.37+j,.05,.31,.13,'glassW',.01); [b.box(.29,t*.19,.38+j,.15,.02,.12,'glassW',.005) for t in(-1,1)]; [b.cyl(.51,t*.13,.25+j,.035,.03,'white','X',seg=12,bev=0) for t in(-1,1)]; b.box(.51,0,.17+j,.04,.42,.05,'steel',.01)
    b.box(-.2,0,.19+j,.64,.44,.05,'timber',.01); b.box(-.2,0,.24+j,.62,.42,.2,'wA',.02); b.cyl(-.2,0,.4+j,.21,.62,'white','X',seg=20,bev=0) ; [b.torus(-.2+q,0,.4+j,.213,.012,m,'X') for q in(-.29,0,.29)]
    for x in(-.34,.3): [ (b.cyl(x,t*.2,.11,.105,.07,'dark','Y',seg=16,bev=.01), b.cyl(x,t*.24,.11,.05,.02,'must','Y',seg=10,bev=0)) for t in(-1,1)]
    return b.mesh('vn')
go.hide_render=False
for l in(1,2,3): ms(depot(l),'depot' if l==1 else f'depot_{l}',3,2.8+.85*(l-1)) if l==1 or not ARG or ARG[:5]=='depot' else None
for i in range(4):
    for f in range(2):
        me=van(i,f)
        for d in range(4): go.hide_render=False; shot([put(me,0,0,0,d*PI/2)],f'van{i}_{d}{f}',200,160,.12,.28)
json.dump(meta,open(OUT+f'meta_bl{ARG}.json','w')); print('land done',len(meta))
