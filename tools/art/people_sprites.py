"""人物、送貨員、騎車的鎮民。用法 people_sprites.py 名稱開頭 [--p 只算一張預覽]，例如 people_sprites.py peep0。圖比其他精靈大 1.5 倍，拉近也清楚"""
import sys
ARG=sys.argv[1] if len(sys.argv)>1 else ''; sys.argv=[sys.argv[0],'x','']
from town_sprites import *
import town_sprites as TS, people as PP
PP.mats(); TS.only=''; meta.clear(); K=1.5
def cart(i,f):
    b=B(); X=-.36; r=f if f<8 else 0; PP.walker(b,PP.CREW[i],f if f<8 else 8,X,((.075,-.075),(.175,-.115)),.2 if f<8 else .1)
    b.box(.22,0,.17,.56,.44,.05,'timber',.01); [b.box(.22,t*.225,.215+.075*k,.6,.028,.064,'wood',.008) for t in(-1,1) for k in(0,1)]; [b.box(.22+t*.285,0,.215+.075*k,.028,.44,.064,'wood',.008) for t in(-1,1) for k in(0,1)]; [b.box(.22+u*.29,v*.23,.16,.035,.035,.24,'timber',.006) for u in(-1,1) for v in(-1,1)]; [b.sph(.22+u*.31,v*.235,.33,.012,'metalY',ico=1) for u in(-1,1) for v in(-1,1)]
    for t in(-1,1):
        b.torus(.22,t*.275,.165,.145,.021,'dark','Y'); b.torus(.22,t*.275,.165,.127,.009,('red','blue','teal','must')[i],'Y'); b.cyl(.22,t*.275+.03,.165,.036,.06,'must','Y',seg=12,bev=.006); [b.tube([(.22+math.cos(k*PI/4+r*PI/16)*.135,t*.275,.165-math.sin(k*PI/4+r*PI/16)*.135),(.22-math.cos(k*PI/4+r*PI/16)*.135,t*.275,.165+math.sin(k*PI/4+r*PI/16)*.135)],.009,'wood',5) for k in range(4)]
        b.tube([(-.02,t*.17,.23),(-.13,t*.14,.36),(-.2,t*.12,.4)],.016,'timber',7); b.sph(-.2,t*.12,.4,.021,'dark',ico=2)
    return b.mesh('ca')
def frame(b,x0,x1,m,f):
    r=f if f<8 else 0
    for x in(x0,x1): b.torus(x,0,.175,.152,.018,'dark','Y'); b.torus(x,0,.175,.134,.006,'steel','Y'); b.cyl(x,.022,.175,.024,.044,'steel','Y',seg=10,bev=.004); [b.tube([(x+math.cos(k*PI/6+r*.2)*.134,0,.175-math.sin(k*PI/6+r*.2)*.134),(x-math.cos(k*PI/6+r*.2)*.134,0,.175+math.sin(k*PI/6+r*.2)*.134)],.0042,'steel',4) for k in range(6)]; b.torus(x,0,.175,.176,.012,m,'Y',.35,2.5,14)
    h=(x0*.55+x1*.45,.17); s=(h[0]-.09,.4); t=(x1-.1,.42); [b.tube(P,.0165,m,8) for P in([(x0,0,.175),(h[0],0,h[1])],[(h[0],0,h[1]),(t[0],0,t[1])],[(t[0],0,t[1]),(s[0],0,s[1])],[(s[0],0,s[1]),(x0,0,.175)],[(h[0],0,h[1]),(s[0],0,s[1]+.02)])]; b.tube([(x1,0,.175),(x1-.09,0,.52)],.0165,m,8); g=(x1-.1,.55); b.tube([(g[0]-.05,-.13,g[1]),(g[0]+.02,-.09,g[1]),(g[0]+.02,.09,g[1]),(g[0]-.05,.13,g[1])],.013,'steel',7); [b.tube([(g[0]-.065,v*.137,g[1]),(g[0]-.015,v*.11,g[1])],.018,'dark',7) for v in(-1,1)]
    b.cyl(h[0],.03,h[1],.046,.016,'must','Y',seg=16,bev=0); a=-r/8*2*PI; [b.tube([(h[0],v*.045,h[1]),(h[0]+.062*math.cos(a+o),v*.05,h[1]+.062*math.sin(a+o))],.01,'steel',5) for v,o in((-1,0),(1,PI))]; b.box(s[0]-.01,0,.425,.15,.085,.03,'tBrown',.014); b.cyl(x1-.03,0,.47,.028,.045,'glassW','X',seg=12,bev=.004); b.sph(x0-.17,0,.27,.016,'red',ico=1); return h,s,g
def bike(i,f):
    b=B(); h,s,g=frame(b,-.16,.38,('red','blue','teal','must')[i],f); PP.rider(b,s[0]+.0,dict(PP.CREW[i],hat=('helmet',('tRed','tBlue','tTeal','tMust')[i])),f,h,g); X=-.47; b.box(X,0,.2,.42,.42,.04,'timber',.01)
    [b.box(X,t*.205,.24+.07*k,.44,.026,.06,'wood',.008) for t in(-1,1) for k in(0,1)]; [b.box(X+t*.205,0,.24+.07*k,.026,.42,.06,'wood',.008) for t in(-1,1) for k in(0,1)]; [b.torus(X,t*.25,.13,.11,.017,'dark','Y') for t in(-1,1)]; [b.cyl(X,t*.25+.02,.13,.028,.04,'must','Y',seg=10,bev=.004) for t in(-1,1)]; [b.tube([(X+math.cos(k*PI/3-f*.3)*.1,t*.25,.13+math.sin(k*PI/3-f*.3)*.1),(X-math.cos(k*PI/3-f*.3)*.1,t*.25,.13-math.sin(k*PI/3-f*.3)*.1)],.006,'steel',4) for t in(-1,1) for k in range(3)]; b.tube([(X+.2,0,.22),(-.16,0,.2)],.016,'steelD',6); return b.mesh('bi')
def ride(i,f): b=B(); h,s,g=frame(b,-.24,.3,('teal','red','must','blue')[i],f); PP.rider(b,s[0],PP.FOLK[(3,4,7,9)[i]],f,h,g); b.box(.37,0,.37,.15,.19,.1,'wood',.02); [b.sph(.37+.04*math.cos(a),.05*math.sin(a),.48,.03,('red','lf2','white','must')[k],ico=2) for k,a in enumerate((0,1.6,3.1,4.7))]; return b.mesh('rd')
def peep(i,f): b=B(); PP.walker(b,PP.FOLK[i],f) if i<10 else PP.walker(b,PP.KID[i-10],f,s=.74); return b.mesh('pp')
JOB=dict(peep=(peep,12,range(10),132,132,.32),cart=(cart,4,range(9),190,156,.3),cyc=(bike,4,range(9),196,164,.36),ride=(ride,4,range(9),156,160,.38))
if __name__=='__main__':
    if '--p' in sys.orig_argv: # 預覽
        go.hide_render=False; L=[]; [L.append(put(peep(i,(0,2,4,8,9)[i%5]),(i%6-2.5)*.62+(i//6)*.5-.3,(i%6-2.5)*.62-(i//6)*.5+.3,0,-.5)) for i in range(12)]; [L.append(put(fn(i,f),x-.1+1.05,x-1.05+.1,0,-.3)) for fn,i,f,x in((cart,0,1,-1.5),(cart,3,8,-.4),(bike,1,2,.8),(ride,1,5,1.9))]; shot(L,'../../../tmp/people_prev',1500,1000,0,.2,300); sys.exit()
    for n,(fn,cnt,F,w,h,up) in JOB.items():
        for i in range(cnt):
            if not f'{n}{i}_'.startswith(ARG): continue
            for f in F:
                me=fn(i,f)
                for d in range(4): go.hide_render=False; shot([put(me,0,0,0,d*PI/2)],f'{n}{i}_{d}{f}',int(w*K),int(h*K),.12,up,PPU*K)
    json.dump({k:v+[K] if k[:2] in('pe','ca','cy','ri','fl') else v for k,v in meta.items()},open(OUT+f'meta_pz{ARG}.json','w')); print('people done',len(meta))
