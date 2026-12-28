"""融合住宅的精靈圖：雙拼、聯排、轉角、社區、模組化街屋，以及轉向後的單棟民宅。
用法 merge_sprites.py all [名稱開頭]，輸出到 art-raw/town，再跑 tools/pack.py。

每一種造型先蓋出「整棟」，再沿著格線切開，一塊一張圖。切開後每一塊都能照原本的前後順序排，
送貨員走進 L 型或 U 型的缺口時才不會被整棟蓋住；沒拍到的部分仍留在場景裡投影子。
"""
import sys
ARG=sys.argv[2] if len(sys.argv)>2 else ''; sys.argv=[sys.argv[0],'x','']
from town_sprites import *
import town_sprites as TS
TS.only=ARG; meta.clear(); go.hide_render=True
IN=.08 # 外牆退縮，和單棟民宅一樣
# 牆、屋頂、百葉窗、門、柱子、門廊屋頂
# 屋頂用中性色，另外拍一張只有屋頂的遮罩；遊戲再依整群的顏色染色，所以四種顏色共用同一組圖
M('roofN','#D6D2CC',.68,noise=.08)
def flat(n,v):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); e=t.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(v,v,v,1); t.links.new(e.outputs[0],t.nodes.new('ShaderNodeOutputMaterial').inputs[0]); return m
MASK=(flat('maskOff',0),flat('maskOn',1))
def masked(L,*a): # 正常拍一張，再把材質換成黑白拍一張 名稱_m
    M2=[]
    for o in L:
        if not o.visible_camera: continue
        c=o.data.copy(); q=o.copy(); q.data=c
        for i,m in enumerate(c.materials): c.materials[i]=MASK[m.name.startswith('roofN')]
        M2.append(q)
    n,*k=a; shot(L,n,*k); [bpy.context.scene.collection.objects.link(q) for q in M2]; sm=sc.cycles.samples; sc.cycles.samples=16; shot(M2,n+'_m',*k); sc.cycles.samples=sm
ST=dict(pair=('wA','roofN','teal','teal','timber','roofN'),row=('wA','roofN','teal','red','white','roofN'),corner=('wE','roofN','teal','mustD','white','roofN'),square=('wY','roofN','teal','red','white','roofN'),block=('wD','roofN','teal','red','white','roofN'))
SIDE=[(1,0),(0,1),(-1,0),(0,-1)] # 和遊戲的 DX、DY 同順序
def face(b,cx,cy,s): b.X=Matrix.Translation((cx,cy,0))@Matrix.Rotation((s+1)*PI/2,4,'Z') # 之後都當成朝 -Y 的牆來畫
def slab(b,S,U,d,z,h,mat):
    # 整群格子往內縮 d（負值是外挑）的平板；內凹的轉角也會跟著退
    for i,j in S:
        n=lambda a,c:(i+a,j+c) in S; x0,x1=i*U+(0 if n(-1,0) else d),(i+1)*U-(0 if n(1,0) else d); y0,y1=j*U+(0 if n(0,-1) else d),(j+1)*U-(0 if n(0,1) else d)
        k=lambda a,c:d>0 and n(a,0) and n(0,c) and not n(a,c); L=k(-1,-1) or k(-1,1); R=k(1,-1) or k(1,1); P=[(x0+(d if L else 0),x1-(d if R else 0),y0,y1)]
        if L: P.append((x0,x0+d,y0+(d if k(-1,-1) else 0),y1-(d if k(-1,1) else 0)))
        if R: P.append((x1-d,x1,y0+(d if k(1,-1) else 0),y1-(d if k(1,1) else 0)))
        for a,c,e,f in P: b.box((a+c)/2,(e+f)/2,z,c-a,f-e,h,mat(i,j) if callable(mat) else mat,0)
def edges(S,U): # 每一段外牆：所在格、朝向、左右兩端是不是外角
    for i,j in S:
        for s,(a,c) in enumerate(SIDE):
            if (i+a,j+c) in S: continue
            l,r=SIDE[(s+3)%4],SIDE[(s+1)%4]; yield i,j,s,(i+l[0],j+l[1]) not in S,(i+r[0],j+r[1]) not in S
def walls(b,S,U,k,gnd,wall=None):
    wm,rm,sh,dm,pm,_=ST[k]; z=.1 if gnd else 0; I=IN if gnd else IN-.025; wall=wall or wm
    if gnd: slab(b,S,U,.02,0,.1,'concD'); slab(b,S,U,.045,.08,.2,'stoneL')
    slab(b,S,U,I,z,FH,wall); slab(b,S,U,I-.05,z+FH-.1,.06,'white'); slab(b,S,U,I-.1,z+FH-.05,.05,'white')
    for i,j,s,lo,hi in edges(S,U):
        face(b,(i+.5)*U,(j+.5)*U,s); H=U/2-I; m=int(U) # 每一格一個開間
        for q,on in((-1,lo),(1,hi)):
            if not on: continue
            if pm=='timber': b.box(q*(H-.04),-H-.005,z,.09,.06,FH-.08,pm,.01)
            else: [b.box(q*(H-(.1 if v%2 else .06)+.012),-H-.004,z+v*.133+.01,.2 if v%2 else .12,.05,.118,pm,.01) for v in range(6)]
        if gnd: [b.box((v+.5)/(U*5)*U-U/2,-H-.04,.11+.09*(v%2),.17,.03,.07,'concD' if v%3 else 'white',.01) for v in range(int(U*5))]
        [b.box((v+.5)/(U*5)*2*H-H,-H-.055,z+FH-.15,.075,.07,.05,pm if pm=='timber' else 'white',.006) for v in range(int(U*5))]
        if pm=='timber': b.box(0,-H-.005,z+.2,U-(I if lo else 0)-(I if hi else 0),.04,.05,pm,.008); [b.box(v-(m/2-1),-H-.005,z,.06,.045,FH-.08,pm,.008) for v in range(m-1)]
        for v in range(m):
            t=v-(m-1)/2
            if not gnd: win(b,t,-H,z+.27,'y',.3,.4,'glassW' if (v+i+j+s)%2 else 'glass',sh); flowers(b,t,-H-.13,z+.17,.46)
    b.X=Matrix()
def shared_balcony(b,x,y,s,w,m='dark'): face(b,x,y,s); rail(b,w,0,.04,.32,m); b.X=Matrix()
def gable(b,x,y,s,w,h,wm,rm,z=0,dep=.9,w2=.34):
    # 朝外的小山牆：牆面、圓窗或方窗、雙坡小屋頂
    face(b,x,y,s); b.box(0,dep/2-.02,z,w,dep,.44,wm,.012); b.prism(0,dep/2-.02,z+.44,w,dep+.04,h,rm,'Y',.09); b.prism(0,-.03,z+.42,w*.92,.05,h*.9,wm,'Y',0); win(b,0,-.02,z+.1,'y',w2,.34,'glassW',None); flowers(b,0,-.13,z+.02,w*.66)
    [b.tube([(v*(w/2+.09),-.12,z+.42),(0,-.12,z+.46+h)],.03,'white',6) for v in(-1,1)]; b.X=Matrix()
def pair(k): # 雙拼：一條長屋脊，中間一座共用的大山牆
    wm,rm,sh,*_=ST[k]; S={(0,0),(1,0)}; g,u,r=B(),B(),B(); walls(g,S,2,k,1); walls(u,S,2,k,0)
    for s,y in((3,.055),(1,1.945)): shared_balcony(u,2,y,s,1.7)
    if k=='pair': face(g,1,1,3); ivy(g,-.62,-.92,.15,.8,'y',5); g.X=Matrix(); ivy(u,.42,.05,0,.6,'y',6)
    h=.9; r.prism(2,1,0,3.88,1.88,h,rm,'X',.15)
    for v in(-1,1):
        x=2+v*2.1; r.prism(x,1,0,.05,1.8,h*.84,wm,'X',0); face(r,x,1,0 if v>0 else 2); win(r,0,-.03,.16,'y',.26,.28,'glassW',None); [beam(r,(q*.62,-.04,.03),(0,-.04,h*.68),.05,'timber' if k=='pair' else 'white') for q in(-1,1)]; r.X=Matrix(); chim(r,2+v*1.35,1.28,h*.45,h*.85)
    for s,y in((3,.1),(1,1.9)): gable(r,2,y,s,1.12,.52,wm,rm,.0)
    for v in(-1,1): dorm(r,2+v*1.22,.36,.16,.42,rm,wm)
    b=r; b.cyl(2,1,h+.28,.02,.34,'must',seg=6,bev=0); b.sph(2,1,h+.64,.05,'must'); b.box(2.13,1,h+.5,.22,.02,.13,'red',.004)
    return S,g,u,r
def row(): # 聯排：三戶各有顏色，山牆朝街，戶與戶之間有防火牆
    W=('wD','wA','wC'); R=('roofN',)*3; S={(0,0),(1,0),(2,0)}; g,u,r=B(),B(),B(); f=lambda i,j:W[i]; walls(g,S,2,'row',1,f); walls(u,S,2,'row',0,f)
    for i in range(3):
        x=2*i+1; h=(1.0,1.28,1.0)[i]; r.prism(x,1,0,1.96,1.86,h,R[i],'Y',.0); r.box(x,1,-.02,2.0,2.04,.06,'white',.01)
        for s,y,q in((3,.075,-1),(1,1.925,1)):
            r.prism(x,y,0,1.84,.1,h*.95,W[i],'Y',0); face(r,x,y,s); win(r,0,-.04,h*.2,'y',.32,.34,'glassW','teal' if i%2 else 'red'); flowers(r,0,-.16,h*.2-.09,.46); r.cyl(0,-.03,h*.72,.09,.05,'white','Y',seg=16,bev=0); r.X=Matrix()
            for v in range(5): t=(v+.5)/5; [r.box(x+w*(1-t)*.98,y,h*t-.02,.26,.16,.2,'white',.012) for w in(-1,1)] # 階梯山牆
            r.box(x,y,h-.04,.3,.17,.24,'white',.012); r.sph(x,y,h+.26,.06,'must')
        face(u,x,1,3)
        if i==1: u.box(0,-1.02,.1,.9,.3,.7,'white',.03); [u.box((v-1)*.28,-1.18,.24,.23,.03,.44,'glassW',.01) for v in range(3)]; u.box(0,-1.03,.8,1.0,.38,.07,'teal',.02); u.box(0,-1.02,.02,.7,.22,.1,'white',.02)
        else: rail(u,1.5,.945,.02,.3)
        u.X=Matrix()
    for x in(2,4): r.box(x,1,0,.14,1.9,.42,'white',.012); r.box(x,1,.4,.2,1.96,.06,'stoneL',.01); chim(r,x,1.2,.4,.95,s=.3)
    return S,g,u,r
def corner(): # 轉角：兩翼在街角的圓塔會合
    k='corner'; wm,rm,*_=ST[k]; S={(0,0),(1,0),(0,1)}; g,u,r=B(),B(),B(); walls(g,S,2,k,1); walls(u,S,2,k,0); h=.84
    shared_balcony(u,3,.055,3,1.5); shared_balcony(u,.055,3,2,1.5); shared_balcony(u,3,1.945,1,1.5); shared_balcony(u,1.945,3,0,1.5)
    r.prism(2.5,1,0,2.88,1.86,h,rm,'X',.14); r.prism(1,2.5,0,1.86,2.88,h,rm,'Y',.14); slab(r,{(0,0)},2,IN-.12,0,.08,'white')
    for x,y,s in((4.09,1,0),(1,4.09,1)): face(r,x,y,s); r.prism(0,0,0,1.76,.05,h*.83,wm,'Y',0); win(r,0,-.03,.14,'y',.3,.32,'glassW',None); flowers(r,0,-.14,.06,.44); r.X=Matrix()
    for x,y,s in((3,.2,3),(3,1.8,1),(.2,3,2),(1.8,3,0)): gable(r,x,y,s,.56,.32,wm,rm,.12,.6,.26)
    chim(r,3.45,1.3,h*.4,h*.9); chim(r,.7,3.45,h*.4,h*.9)
    x=y=.88; r.cyl(x,y,.0,.86,1.02,wm,seg=8,rot=PI/8,bev=.02); r.cyl(x,y,.0,.92,.1,'stoneL',seg=8,rot=PI/8,bev=.02); r.cyl(x,y,.96,.98,.09,'white',seg=8,rot=PI/8,bev=.02)
    for q in range(8): r.X=Matrix.Translation((x,y,0))@Matrix.Rotation(q*PI/4,4,'Z'); win(r,0,-.79,.28,'y',.3,.46,'glassW' if q%2 else 'glass',None); r.X=Matrix(); a=(q+.5)*PI/4; r.box(x+math.sin(a)*.85,y-math.cos(a)*.85,.08,.09,.09,.9,'white',.012,rot=a)
    for q in range(7): t=q/7; R0=1.06*(1-t)**.92+.03; R1=1.06*(1-(q+1)/7)**.92+.03; r.cyl(x,y,1.04+q*.165,R0,.19,rm,r2=R1+.035,seg=8,rot=PI/8,bev=.012)
    r.cyl(x,y,2.18,.022,.42,'must',seg=6,bev=0); r.sph(x,y,2.26,.075,'must'); r.box(x+.15,y,2.44,.26,.02,.16,'red',.004)
    return S,g,u,r
def courses(b,S,U,rm,z=0,h=.62,D=.36,n=6): # 曼薩爾屋頂：一圈圈往內收的瓦
    slab(b,S,U,IN-.14,z,.05,'white')
    for i in range(n): slab(b,S,U,IN-.09+(D+.09-IN)*(i/n)**.85,z+.04+i*h/n,h/n+.012,rm)
    slab(b,S,U,D-.045,z+h+.03,.06,'white')
def square(): # 社區住宅：四角塔樓，中間是屋頂花園
    k='square'; wm,rm,*_=ST[k]; S={(0,0),(1,0),(0,1),(1,1)}; g,u,r=B(),B(),B(); walls(g,S,2,k,1); walls(u,S,2,k,0)
    for s,(x,y) in enumerate(((3.945,2),(2,3.945),(.055,2),(2,.055))): shared_balcony(u,x,y,s,1.9,'teal'); gable(r,*((3.86,2),(2,3.86),(.14,2),(2,.14))[s],s,1.2,.5,wm,rm,.0,.8,.4)
    courses(r,S,2,rm,h=.6,D=.5); Z=.66
    for q in(-1,1):
        for w in(-1,1):
            x,y=2+q*1.5,2+w*1.5; r.box(x,y,.05,.82,.82,.86,wm,.015); r.box(x,y,.88,.96,.96,.07,'white',.012)
            for s in range(4): face(r,x,y,s); win(r,0,-.41,.42,'y',.26,.34,'glassW',None); r.X=Matrix()
            for i in range(5): a=1.0*(1-i/5*.92); r.box(x,y,.94+i*.13,a,a,.15,rm,.012,taper=.86)
            r.sph(x,y,1.63,.055,'must')
    slab(r,S,2,.62,Z,.05,'lf2'); r.box(2,2,Z+.02,.5,2.7,.05,'stoneL',.01); r.box(2,2,Z+.02,2.7,.5,.05,'stoneL',.01); r.cyl(2,2,Z+.05,.46,.12,'white',seg=26); r.cyl(2,2,Z+.1,.38,.09,'aqua',seg=26,bev=0); r.cyl(2,2,Z+.1,.07,.3,'white',seg=12); r.cyl(2,2,Z+.36,.1,.07,'white',r2=.24,seg=18); r.cyl(2,2,Z+.4,.2,.04,'aqua',seg=18,bev=0)
    for q in(-1,1):
        for w in(-1,1): rtree(r,2+q*.72,2+w*.72,Z+.03,.86,'lf' if q*w>0 else 'lf2'); r.box(2+q*.42,2+w*1.05,Z+.05,.12,.34,.1,'wood',.01); [r.sph(2+q*(1.02),2+w*(.42+.12*v),Z+.09,.06,('red','white','must','pink')[v],ico=1,jit=.1,seed=v) for v in range(4)]
    return S,g,u,r
# ---- 切塊與拍攝 ----
def split(me,co_,no): # 沿平面切成兩半
    out=[]
    for sgn in(1,-1):
        bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co_,plane_no=[sgn*v for v in no],clear_outer=True); m=me.copy(); bm.to_mesh(m); bm.free(); out.append(m)
    return out
def piece(me,S,c,U,name,top,roof=False):
    # 接縫往前面那一塊多留一點，疊起來才不會露出細縫
    if not name.startswith(ARG): return
    x,y=(c[0]+.5)*U,(c[1]+.5)*U; me=me.copy(); me.transform(Matrix.Translation((-x,-y,0))); rest=[]
    for s,(a,d) in enumerate(SIDE):
        if (c[0]+a,c[1]+d) in S: k=U/2+(.03 if s in(0,3) else 0); me,o=split(me,(a*k,d*k,0),(a,d,0)); rest.append(o)
    if not len(me.polygons): return
    L=[put(me,0,0)]
    for o in rest:
        if len(o.polygons): q=put(o,0,0); q.visible_camera=False; L.append(q)
    T=top*.866; ex=.7; w=int((U*1.4142+ex)*PPU); h=int((U*.7071+.75+T)*PPU); (masked if roof else shot)(L,name,w,h,0,T/2)
def build(name,fn):
    if not (name.startswith(ARG) or ARG.startswith(name)): return
    S,*L=fn(); L=[b.mesh('m') for b in L]; seen=set()
    for r in range(4):
        P={c:c for c in S}
        for _ in range(r): P={c:(-q[1],q[0]) for c,q in P.items()}
        mx,my=min(q[0] for q in P.values()),min(q[1] for q in P.values()); T={(q[0]-mx,q[1]-my) for q in P.values()}; key=tuple(sorted(T))
        if key in seen: continue
        seen.add(key)
        X=Matrix.Translation(((0,2,2,0)[r],(0,0,2,2)[r],0))@Matrix.Translation((-2*mx,-2*my,0))@Matrix.Rotation(r*PI/2,4,'Z') # 轉過之後格子的左下角換了一個，補一格回來
        for me,lv,top in zip(L,'gur',(FH+.1,FH,2.7)):
            m=me.copy(); m.transform(X)
            for c in sorted(T): piece(m,T,c,2,f'{name}{r}_{c[0]}{c[1]}{lv}',top,lv=='r')
def deco(i): # 街屋平屋頂上的東西
    b=B()
    if i==0: b.box(0,0,0,.44,.3,.12,'timber',.01); [b.sph((v-2)*.09,(v%2-.5)*.12,.15,.075,('lf','red','lf2','white','must')[v],ico=1,jit=.1,seed=v) for v in range(5)]
    if i==1: [b.cyl(v*.24,0,0,.014,.36,'white',seg=6,bev=0) for v in(-1,1)]; b.tube([(-.24,0,.34),(0,0,.31),(.24,0,.34)],.008,'dark',4); [b.box((v-1)*.14,0,.12,.11,.012,.19,('red','white','teal')[v],.003) for v in range(3)]
    if i==2: b.cyl(0,0,.1,.15,.24,'timber',seg=16); [b.cyl(0,0,q,.157,.02,'steelD',seg=16,bev=0) for q in(.15,.27)]; b.cyl(0,0,.34,.18,.14,'roofT',r2=.02,seg=16,bev=0); [b.box(u*.1,v*.1,0,.03,.03,.12,'timber',0) for u in(-1,1) for v in(-1,1)]
    if i==3: b.box(0,0,0,.4,.36,.08,'white',.01); b.prism(0,0,.08,.36,.34,.16,'glass','X',0)
    if i==4: chim(b,0,0,0,.42,s=.2)
    if i==5: b.cyl(0,0,0,.02,.42,'white',seg=6,bev=0); b.cyl(0,0,.32,.24,.12,'must',r2=.02,seg=10,bev=0); b.cyl(-.16,.12,.0,.05,.14,'wood',seg=10); b.cyl(.15,-.1,0,.05,.14,'wood',seg=10)
    if i in(6,7): # 大屋頂中間的草坪
        b.box(0,0,0,1.0,1.0,.05,'lf2',0); b.box(0,0,.03,.26,1.0,.035,'stoneL',0)
        if i==6: rtree(b,.3,.24,.05,.62); rtree(b,-.32,-.2,.05,.54,'lf2'); b.box(-.26,.26,.05,.1,.3,.09,'wood',.01)
        else: [b.sph(q*(.24+.1*(v%2)),(v-3)*.13,.09,.06,('red','lf','white','must','pink','lf','white')[v],ico=1,jit=.1,seed=v) for q in(-1,1) for v in range(7)]
    return b.mesh('dc')
build('pair',lambda:pair('pair'))
build('row',row); build('corner',corner); build('square',square)
# 模組化街屋：以一格為單位，八個鄰格決定造型
for k in ('',) if 'k'.startswith(ARG[:1]) else ():
    ALL=[(a,c) for a in(-1,0,1) for c in(-1,0,1) if (a,c)!=(0,0)]; bits=[(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]
    for m in range(256): # 角落只有在兩邊都相連時才算
        N={c for i,c in enumerate(bits) if m>>i&1}
        if any(a and c and (a,c) in N and not((a,0) in N and (0,c) in N) for a,c in N): continue
        S=N|{(0,0)}; b=B(); courses(b,S,1,ST['block'+k][1],h=.5,D=.3,n=5); slab(b,S,1,.33,.45,.17,'slate'); piece(b.mesh('k'),S,(0,0),1,f'k{k}_r{m}',.62,True)
    for gnd in(1,0): # 牆：看得到的只有 +X（1）和 -Y（2）；4、8 是左端與後端的外角
        for m in range(16):
            x,y,l,n=m&1,m&2,m&4,m&8
            if not(x or y) or (l and not y) or (n and not x): continue
            S={(a,c) for a in(-1,0,1) for c in(-1,0,1)}
            if x: S-={(1,-1),(1,0),(1,1)}
            if y: S-={(-1,-1),(0,-1),(1,-1)}
            if l: S-={(-1,-1),(-1,0),(-1,1)}
            if n: S-={(-1,1),(0,1),(1,1)}
            b=B(); walls(b,S,1,'block'+k,gnd); piece(b.mesh('k'),S,(0,0),1,f'k{k}_{"ug"[gnd]}{m}',FH+.1)
if 'k'.startswith(ARG[:1]):
    for i in range(8): shot([put(deco(i),0,0)],f'k_d{i}',140,130,0,.2)
# ---- 工廠：不同種類的工坊融合後的外殼，一樣以一格為單位，再把各工坊的地標放上屋頂 ----
def masks():
    bits=[(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]
    for m in range(256):
        N={c for i,c in enumerate(bits) if m>>i&1}
        if not any(a and c and (a,c) in N and not((a,0) in N and (0,c) in N) for a,c in N): yield m,N|{(0,0)}
def fronts():
    for m in range(16):
        x,y,l,n=m&1,m&2,m&4,m&8
        if not(x or y) or (l and not y) or (n and not x): continue
        S={(a,c) for a in(-1,0,1) for c in(-1,0,1)}
        if x: S-={(1,-1),(1,0),(1,1)}
        if y: S-={(-1,-1),(0,-1),(1,-1)}
        if l: S-={(-1,-1),(-1,0),(-1,1)}
        if n: S-={(-1,1),(0,1),(1,1)}
        yield m,S
def glazed(b,x,y,z,w,h): # 鐵窗：白框、三乘三格
    b.box(x,y-.02,z,w+.1,.07,h+.08,'stoneL',.012); b.box(x,y-.05,z+.04,w,.05,h,'glassW',.008); [b.box(x+(v-1)*w/3+w/6*0,y-.08,z+.04,.016,.02,h,'dark',0) for v in(.5,1.5)]; b.box(x,y-.08,z+.04+h*.5,w,.02,.018,'dark',0); b.box(x,y-.05,z+h+.07,w+.16,.1,.05,'white',.01)
def works(b,S,gnd):
    z=.1 if gnd else 0; I=IN if gnd else IN-.02
    if gnd: slab(b,S,1,.02,0,.1,'concD'); slab(b,S,1,.05,.08,.16,'stoneL')
    slab(b,S,1,I,z,FH,'brick'); slab(b,S,1,I-.05,z+FH-.12,.07,'white'); slab(b,S,1,I-.09,z+FH-.06,.06,'teal')
    for i,j,s,lo,hi in edges(S,1):
        face(b,i+.5,j+.5,s); H=.5-I
        for q in(-1,1): b.box(q*.47,-H-.02,z,.1,.08,FH-.1,'brickD',.01); b.box(q*.47,-H-.03,z+FH-.24,.14,.1,.08,'stoneL',.01)
        for v in range(9): b.box(((v*37)%80-40)/100,-H-.004,z+.1+((v*29)%70)/100,.11,.015,.045,'brickL' if v%2 else 'brickD',.003)
        if not gnd: glazed(b,0,-H,z+.2,.56,.44)
    b.X=Matrix()
if 'j'.startswith(ARG[:1]):
    for m,S in masks():
        if not f'j_r{m}'.startswith(ARG): continue
        b=B(); slab(b,S,1,IN-.12,0,.05,'white'); [slab(b,S,1,IN-.07+.075*i,.05+.07*i,.09,'roofN') for i in range(3)]; slab(b,S,1,.24,.24,.07,'white'); slab(b,S,1,.3,.2,.13,'slate'); piece(b.mesh('j'),S,(0,0),1,f'j_r{m}',.4,True)
    for gnd in(1,0):
        for m,S in fronts(): b=B(); works(b,S,gnd); piece(b.mesh('j'),S,(0,0),1,f'j_{"ug"[gnd]}{m}',FH+.1)
def stack(b,x,y,R0,h):
    b.box(x,y,0,R0*2.6,R0*2.6,.26,'stoneL',.03); b.cyl(x,y,.26,R0,h-.26,'brick',r2=R0*.68,seg=24); [b.torus(x,y,.3+q*(h-.3),R0*(1-.32*q)+.012,.022,'steelD',seg=24) for q in(.15,.4,.65)]; b.cyl(x,y,h-.14,R0*.86,.12,'white',seg=24); b.cyl(x,y,h,R0*.76,.09,'brickD',seg=24); b.cyl(x,y,h+.05,R0*.56,.05,'coal',bev=0)
def mark(k): # 每一種工坊在工廠屋頂上的地標
    b=B()
    if k=='smelt':
        stack(b,-.72,.55,.27,2.3); stack(b,.02,.55,.23,1.8); b.box(-.35,.55,1.0,.8,.16,.08,'steelD',.01); [b.tube([(v,.47,1.08),(v,.47,1.3)],.012,'steelD',5) for v in(-.6,-.35,-.1)]; b.tube([(-.65,.47,1.3),(-.05,.47,1.3)],.014,'must',5)
        b.cyl(.72,.45,0,.42,.5,'steel',seg=28); b.sph(.72,.45,.5,.41,'teal'); [b.torus(.72,.45,q,.43,.024,'steelD') for q in(.14,.38)]; b.pipe([(.72,.45,.85),(.72,.45,1.1),(.1,.45,1.1)],.07,'copper')
        for v in range(3): y=-.95+v*.42; b.prism(-.1,y,0,1.7,.42,.34,'teal','X',0); b.box(-.1,y-.13,.05,1.56,.03,.2,'glassW',.004,tilt=('X',-.7))
    if k=='mine':
        for x in(-.62,.62):
            for y in(-.5,.5): b.tube([(x,y,0),(x*.32,y*.45,1.95)],.05,'red',8)
        for q in(.25,.5,.75):
            t=1-q*.68; u=1-q*.55; z=1.95*q; P=[(-.62*t,-.5*u,z),(.62*t,-.5*u,z),(.62*t,.5*u,z),(-.62*t,.5*u,z)]; [b.tube([P[i],P[(i+1)%4]],.028,'red',6) for i in range(4)]
        b.box(0,0,1.92,.62,.62,.08,'timber',.01); b.torus(0,-.1,2.3,.34,.045,'must','Y' ) if 0 else b.gear(0,-.1,2.3,.36,.09,'must','Y',18,hole='white'); [b.box(q*.2,-.1,1.98,.06,.14,.36,'steelD',.01) for q in(-1,1)]; b.prism(0,0,2.68,.8,.7,.3,'teal','Y',.06)
        b.box(.95,-.15,.1,.5,1.5,.4,'white',.02); b.prism(.95,-.15,.5,.5,1.56,.24,'teal','Y',.05); [win(b,1.2,v,.2,'x',.26,.2) for v in(-.6,-.15,.3)]
        for v in range(12): a=v*2.4; b.sph(-.95+math.cos(a)*.03*v,-.9+math.sin(a)*.03*v,.06,.15-.004*v,('rock','stoneL','steelD')[v%3],ico=1,jit=.2,seed=v) if 0 else b.box(-.9+math.cos(a)*.026*v,-.88+math.sin(a)*.026*v,.0,.2,.17,.12+.02*(v%4),('stoneL','steelD','slate')[v%3],.03,rot=a)
    if k=='gear':
        b.box(0,.1,0,1.0,.7,.42,'white',.02); b.box(0,.1,.42,1.12,.82,.07,'teal',.012); [b.box(q*.34,.1,.48,.12,.2,.5,'timber',.015) for q in(-1,1)]; b.gear(0,.02,1.05,.56,.14,'copper','Y',16,hole='white'); b.cyl(0,-.1,1.05,.16,.06,'must','Y',seg=20); b.gear(.62,-.42,.36,.27,.1,'must','Y',11,hole='white'); win(b,-.22,-.26,.1,'y',.3,.22); win(b,.5,.1,.1,'x',.3,.22)
    if k=='rubber':
        b.box(0,0,0,2.3,2.0,.12,'stoneL',.02)
        for q in(-1,1):
            y=q*.52; [rtree(b,(v-1)*.72,y,.1,.62,('lf','lf2')[(v+(q>0))%2]) for v in range(3)]
            b.box(0,y-.47,.12,2.2,.03,.4,'glass',.004); b.box(1.1,y,.12,.03,.94,.4,'glass',.004)
            for v in range(6): x=-1.1+v*.44; b.tube([(x,y-.48,.1),(x,y-.48,.54),(x,y,.98),(x,y+.48,.54),(x,y+.48,.1)],.022,'white',5)
            for z,o in((.54,-.48),(.76,-.24),(.98,0)): b.tube([(-1.1,y+o,z),(1.1,y+o,z)],.02,'white',5)
        b.cyl(-.9,0,.1,.18,.95,'steel',seg=18); b.cyl(-.9,0,1.05,.2,.12,'teal',r2=.04,seg=18)
    if k=='tire':
        for j in range(4): b.torus(-.25,.12,.13+.2*j,.34-.02*j,.115,'rubber')
        b.box(-.25,.12,.0,.3,.3,.9,'white',.02); b.sph(-.25,.12,.98,.1,'must'); b.torus(.42,-.3,.42,.32,.12,'rubber','Y'); b.cyl(.42,-.3,.42,.2,.08,'must','Y',seg=20); b.box(.42,-.3,0,.34,.3,.12,'timber',.01); b.cyl(.5,.45,0,.16,.6,'steel',seg=16); b.cyl(.5,.45,.6,.18,.1,'roofP',r2=.03,seg=16)
    if k=='bike':
        b.box(0,.3,0,1.7,.9,.62,'wA',.02); b.box(0,.3,.62,1.86,1.06,.08,'teal',.012); [win(b,(v-1)*.5,-.15,.14,'y',.34,.34,'glassW','red') for v in range(3)]; [win(b,.85,y,.14,'x',.3,.34) for y in(.1,.5)]
        b.torus(0,.2,1.28,.5,.05,'dark','Y'); b.torus(0,.2,1.28,.44,.02,'white','Y'); [b.tube([(0,.2,1.28),(math.cos(a*PI/6)*.46,.2,1.28+math.sin(a*PI/6)*.46)],.01,'white',4) for a in range(12)]; b.cyl(0,.2,1.28,.09,.12,'red','Y',seg=16); b.box(0,.2,.68,.12,.16,.14,'steelD',.01)
        for q in(-1,1): b.cyl(q*1.0,-.85,0,.018,1.0,'white',seg=6,bev=0); b.box(q*1.0+.17,-.85,.78,.32,.02,.2,('must','red')[q>0],.004)
        b.box(0,-.72,.0,1.3,.4,.05,'timber',.01); [b.cyl((v-1)*.45,-.72,.05,.2,.22,'must' if v%2 else 'red',r2=.02,seg=10,bev=0) for v in range(3)]
    return b.mesh('mk')
for k,n in(('smelt',3),('mine',3),('gear',2),('rubber',3),('tire',2),('bike',3)):
    if f'jm_{k}'.startswith(ARG): shot([put(mark(k),0,0)],f'jm_{k}',int((n*1.4142+.3)*PPU),int((n*.7071+.7+2.9*.866)*PPU),0,2.9*.866/2)
if 'o_works'.startswith(ARG[:7]): # 一樓：鐵窗或裝卸大門
    for s in(0,3):
        for d in(0,1):
            b=B(); face(b,0,0,s); H=.5-IN
            if d: b.box(0,-H-.03,.1,.74,.08,.68,'white',.015); b.box(0,-H-.07,.1,.62,.05,.6,'teal',.01); [b.box(0,-H-.1,.16+.1*v,.62,.015,.02,'dark',0) for v in range(5)]; b.box(0,-H-.2,.8,.9,.42,.05,'must',.012,tilt=('X',.18)); b.box(0,-H-.12,.02,.8,.2,.07,'concD',.01); lampw(b,.44,-H-.03,.66)
            else: glazed(b,0,-H,.3,.56,.42)
            b.X=Matrix(); w=B(); w.box(0,0,.1,1-2*IN,1-2*IN,FH,'brick',0); q=put(w.mesh('w'),0,0); q.visible_camera=False; shot([put(b.mesh('o'),0,0),q],f'o_works{s}{"wd"[d]}',150,170,0,.45)
# 一樓的窗與門：疊在牆上，哪一格臨街就在哪一格開門
for k,(wm,rm,sh,dm,pm,pr) in ST.items():
    for s in(0,3):
        for d in(0,1):
            if not f'o_{k}{s}{"wd"[d]}'.startswith(ARG): continue
            b=B(); face(b,0,0,s); H=.5-IN
            if d: door(b,0,H,dm,.4,pr); lampw(b,.34,-H,.72)
            else: win(b,0,-H,.37,'y',.32,.4,'glassW',sh); flowers(b,0,-H-.13,.27,.48)
            b.X=Matrix(); w=B(); w.box(0,0,.1,1-2*IN,1-2*IN,FH,wm,0); q=put(w.mesh('w'),0,0); q.visible_camera=False; (masked if d else shot)([put(b.mesh('o'),0,0),q],f'o_{k}{s}{"wd"[d]}',150,170,0,.45)
# 單棟民宅轉向（0 是原本的圖）
for k in('h0','h1','h2','h3'):
    for r in(1,2,3):
        T=lambda me,name,H: name.startswith(ARG) and ms(me,name,2,H,False,r*PI/2)
        for gnd,p in((1,'g'),(0,'u2')):
            nm=f'{p}_{k}r{r}'
            if not nm.startswith(ARG): continue
            H=FH+.1*gnd; ex=.3; w=int((2*1.4142+.6+ex)*PPU); top=H*.866; h=int((2*.7071+.7+top)*PPU); a=r*PI/2
            shot([put(fine(2,k,gnd),0,0,0,a),put(fine(2,k,gnd,False),0,0,0,a+PI,.998)],nm,w,h,0,top/2)
        T(fineroof(2,k),f'r_{k}r{r}',1.2)
if meta: json.dump(meta,open(OUT+f'meta_bm{ARG}.json','w')); print('merge done',len(meta))
