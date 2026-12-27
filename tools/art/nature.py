"""細緻的花草樹木、岩石和沙灘小物。由 town_ground.py（底圖）、town_sprites.py（樹）和 flora_sprites.py（花叢）共用"""
from lib import *
def mats():
    for n,c,r,z in(('trunk','#8A5C3A',.9,.14),('trunkD','#6B442B',.9,.12),('birch','#EFE6D6',.8,.06),('stem','#5C9A45',.85,.08),('stemL','#86BD5A',.85,.08),('blade1','#5FA548',.85,.1),('blade2','#83C158',.85,.1),('blade3','#B2D870',.85,.08),('frond','#3F8F4E',.85,.1),('ptW','#FFFDF4',.7,0),('ptR','#E8483C',.65,.06),('ptP','#F58FB0',.7,.05),('ptY','#FFC93A',.65,.05),('ptV','#8F6BD0',.7,.06),('ptB','#5C86E0',.7,.06),('ptO','#FF8F3C',.65,.05),('eye','#F0A81E',.8,0),('eyeD','#6A4326',.9,0),('cap','#DB4A3C',.55,.04),('reedB','#7B4F2E',.9,.05),('needle1','#2F7F5E',.88,.1),('needle2','#3F9A6C',.88,.1),('needle3','#66B783',.88,.08),('needleD','#1F5F49',.9,.1),
        ('sand','#F4DDA6',.95,.04),('sandD','#DDBF86',.95,.05),('palm','#5DAE4C',.75,.1),('palmL','#8CCB5E',.75,.08),('cloth1','#E8604C',.8,0),('cloth2','#FFF8E8',.8,0),('cloth3','#2F9C95',.8,0),('cloth4','#F3B540',.8,0),('shell','#FBD9C4',.5,0),('star','#F08A4C',.7,0),('moss','#6E9E4C',.95,.12),('rkA','#A9917A',.9,.12),('rkB','#C7AE92',.9,.12),('rkG','#A6A49C',.9,.1),('rkW','#7F776C',.55,.1)): n in MATS or M(n,c,r,noise=z)
    for k,l,d in(('leaf1','#9BD165','#4F8F3B'),('leaf2','#78BD69','#3A7743'),('leaf3','#BFE07E','#79A846'),('pink','#FFD6DD','#E08BA3')): M(k+'L',l,.75,noise=.08); M(k+'D',d,.85,noise=.1)
def poly(b,F,m):
    """一批小面片：F 是一串頂點座標"""
    bm=bmesh.new(); [bm.faces.new([bm.verts.new(v) for v in f]) for f in F]; b.add(bm,m)
def frame(n):
    n=n.normalized(); t=n.cross(Vector((0,0,1)) if abs(n.z)<.95 else Vector((1,0,0))).normalized(); return n,t,n.cross(t)
def leaf(p,n,s,R,long=1.5):
    """一片對摺的葉子，沿著法線往外翹"""
    n,t,u=frame(Vector(n)); a=R.uniform(0,2*PI); d=(t*math.cos(a)+u*math.sin(a)); w=n.cross(d); d=(d+n*R.uniform(.1,.75)).normalized(); p=Vector(p); q=p+d*s*long; mid=p+d*s*long*.5+n*s*.16
    return [(p,mid+w*s*.5,q),(p,q,mid-w*s*.5)]
def canopy(b,blobs,kind,R,dens=1.0,size=.085):
    """樹冠：每一叢是深色的底加上一層葉片，朝上的葉子亮、朝下的暗"""
    G={'':[],'L':[],'D':[]}
    for x,y,z,r in blobs:
        b.sph(x,y,z,r*.86,kind+'D',ico=2,jit=.05,seed=int(r*999))
        for _ in range(int(170*dens*(r/.25)**2)):
            v=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,1))).normalized()
            if v.z<-.75: continue
            p=Vector((x,y,z))+v*r*R.uniform(.9,1.05)
            if any((p-Vector(o[:3])).length<o[3]*.8 for o in blobs): continue
            q=v.z*.65+(p.z-1.05)*.75+R.uniform(-.38,.38); G['L' if q>.42 else 'D' if q<-.28 else '']+=leaf(p,v+Vector((0,0,.25)),size*R.uniform(.75,1.25),R)
    for k,F in G.items(): F and poly(b,F,kind+k)
def trunk(b,R,h=.72,r=.075,m='trunk',lean=.05):
    a=R.uniform(0,6.3); P=[(0,0,-.03),(lean*.3*math.cos(a),lean*.3*math.sin(a),h*.4),(lean*math.cos(a),lean*math.sin(a),h)]; b.cyl(0,0,-.02,r*1.75,.13,m,r2=r*1.05,bev=0,seg=10); b.tube(P,r,m,9)
    [b.tube([(r*.7*math.cos(q),r*.7*math.sin(q),.09),(r*2.0*math.cos(q),r*2.0*math.sin(q),.0)],r*.42,m,6) for q in [a+i*2*PI/5+R.uniform(-.3,.3) for i in range(5)]]
    for i in range(4): q=a+i*1.7; b.tube([(P[2][0],P[2][1],h*.72),(.15*math.cos(q),.15*math.sin(q),h+.06),(.27*math.cos(q),.27*math.sin(q),h+.24)],r*.42,m if i%2 else 'trunkD',6)
def tree(kind,seed=0):
    b=B(); R=random.Random(seed*7+3)
    if kind in('pine','snowpine'):
        snow=kind=='snowpine'; b.cyl(0,0,-.02,.11,.12,'trunkD',r2=.07,bev=0,seg=9); b.cyl(0,0,.05,.065,1.5,'trunkD',r2=.02,bev=0,seg=8); G={'needle1':[],'needle2':[],'needle3':[],'needleD':[],'pineS':[]}; n=9
        for i in range(n):
            t=i/(n-1); rr=.60*(1-t)**.85+.09; z=.36+t*1.22; k=max(5,int(14-8*t)); b.cyl(0,0,z-.02,rr*.62,.26-.06*t,'needleD',r2=.03,bev=0,seg=10,rot=i)
            for j in range(k): # 一根根下垂的枝條，兩側長針葉
                a=j*2*PI/k+i*.77+R.uniform(-.12,.12); L=rr*R.uniform(.88,1.1); D=Vector((math.cos(a),math.sin(a),0)); S=Vector((-D.y,D.x,0)); base=Vector((0,0,z+.12)); pt=lambda u: base+D*L*u+Vector((0,0,-.05*u-.17*u*u+(.06*max(0,u-.75)*4*.25)))
                for q in range(6):
                    u=(q+.6)/6; p=pt(u); e=pt(min(1.08,u+.24)); w=(.125*(1-t*.45))*(1-.45*u)
                    for s in(-1,1): tip=p+(e-p)*.75+S*s*w+Vector((0,0,-.035)); col='pineS' if snow and (q%3 or t>.6) and R.random()<.78 else ('needle3' if q>3 and R.random()<.55 else 'needle2' if R.random()<.5 else 'needle1'); G[col]+=[(p,p+(e-p)*.55+S*s*w*.35,tip)]; G[col]+=[(p,e,p+(e-p)*.5+S*s*w*.55+Vector((0,0,.012)))]
        [F and poly(b,F,m) for m,F in G.items()]; b.cyl(0,0,1.52,.05,.22,'pineS' if snow else 'needle2',r2=.004,bev=0,seg=7); return b.mesh('tree_'+kind)
    m='birch' if kind=='leaf3' and seed%2 else 'trunk'; trunk(b,R,.74,.07 if kind!='pink' else .062,m,.07); L=[(0,0,1.03,.35)]; n={'leaf1':14,'leaf2':15,'leaf3':12,'pink':15}.get(kind,14); tall=1.18 if kind=='leaf2' else .88 if kind=='pink' else 1.0; wide=1.22 if kind=='pink' else .92 if kind=='leaf2' else 1.05
    for i in range(n): u=i/(n-1); a=i*2.4+seed; rad=.35*wide*math.sin(PI*(.2+.72*u)); L.append((rad*math.cos(a),rad*math.sin(a),.76+.72*u*tall,R.uniform(.17,.26)*(1.08-.32*u)))
    canopy(b,L,kind,R,1.05,.078 if kind!='pink' else .066)
    if m=='birch': [b.box(.066*math.cos(a),.066*math.sin(a),z,.05,.05,.022,'trunkD',.004,rot=a) for a,z in((.2,.2),(-1.0,.33),(-.4,.46),(-1.7,.24),(.6,.56))]
    if kind=='pink': poly(b,[f for _ in range(26) for f in leaf((R.uniform(-.62,.62),R.uniform(-.62,.62),.008),(0,0,1),.035,R,1.3)],'pinkL') # 落在地上的花瓣
    if kind=='leaf2': [b.sph(.36*math.cos(a),.36*math.sin(a),z,.04,'ptR',ico=2) for a,z in((-.6,.88),(-1.3,1.1),(.1,1.16),(-.2,.74),(-1.9,.86),(.7,.96))] # 果樹
    return b.mesh('tree_'+kind)
def bush(seed=0,fl=None):
    b=B(); R=random.Random(seed); L=[(R.uniform(-.16,.16),R.uniform(-.14,.14),R.uniform(.09,.2),R.uniform(.11,.17)) for _ in range(5)]
    for x,y,z,r in L: b.sph(x,y,z,r*.88,'leaf1D',ico=2)
    G={'leaf1':[],'leaf1L':[],'leaf1D':[]}
    for x,y,z,r in L:
        for _ in range(48): v=Vector((R.gauss(0,1),R.gauss(0,1),abs(R.gauss(0,1)))).normalized(); q=v.z+R.uniform(-.4,.4); G['leaf1L' if q>.7 else 'leaf1D' if q<.1 else 'leaf1']+=leaf(Vector((x,y,z))+v*r,v,.055*R.uniform(.8,1.2),R)
    [F and poly(b,F,m) for m,F in G.items()]
    if fl:
        for x,y,z,r in L: [bloom(b,*(Vector((x,y,z))+Vector((math.cos(a)*.6,math.sin(a)*.6,.75)).normalized()*r*1.1),.038,fl,R,5) for a in(R.uniform(0,6),R.uniform(0,6),R.uniform(0,6))]
    return b.mesh('bush')
def blade(b,x,y,h,a,m,w=.018,bend=.5):
    """一根彎下來的草"""
    D=Vector((math.cos(a),math.sin(a),0)); S=Vector((-D.y,D.x,0)); P=[Vector((x,y,0))+D*h*bend*u*u+Vector((0,0,h*(u-.22*bend*u*u))) for u in(0,.4,.75,1)]; W=(w,w*.9,w*.55,0); F=[]
    for i in range(3): A=[P[i]+S*W[i],P[i]-S*W[i],P[i+1]-S*W[i+1],P[i+1]+S*W[i+1]]; F.append(A if i<2 else [A[0],A[1],P[3]])
    poly(b,F,m)
def grass(seed,n=13,h=.2,ms=('blade1','blade2','blade3'),spread=.13):
    b=B(); R=random.Random(seed)
    for i in range(n): a=R.uniform(0,2*PI); d=spread*R.random()**.6; blade(b,d*math.cos(a),d*math.sin(a),h*R.uniform(.6,1.15),a+R.uniform(-.7,.7),ms[i%len(ms)],.015,R.uniform(.35,.85))
    return b.mesh('gr')
def bloom(b,x,y,z,r,m,R,n=6,eye='eye',tilt=.35,cup=.25):
    """一朵有花瓣和花心的花"""
    N=Vector((R.uniform(-.2,.5),R.uniform(-.6,.1),1)).normalized() if tilt else Vector((0,0,1)); N,t,u=frame(N); C_=Vector((x,y,z)); a0=R.uniform(0,6); F=[]
    for i in range(n): a=a0+i*2*PI/n; d=t*math.cos(a)+u*math.sin(a); w=N.cross(d); A=C_+d*r*.2; F.append((A,C_+d*r*.68+w*r*.42+N*r*cup*.6,C_+d*r*1.05+w*r*.16+N*r*cup,C_+d*r*1.05-w*r*.16+N*r*cup,C_+d*r*.68-w*r*.42+N*r*cup*.6))
    poly(b,F,m); b.sph(*(C_+N*r*.1),r*.3,eye,ico=1)
def stalk(b,x,y,h,R,lv=2,m='stem',r=.008):
    k=(x+R.uniform(-.03,.03),y+R.uniform(-.03,.03),h); b.tube([(x,y,0),((x+k[0])/2+R.uniform(-.01,.01),(y+k[1])/2,h*.5),k],r,m,5)
    for _ in range(lv): blade(b,x,y,h*R.uniform(.45,.75),R.uniform(0,6.3),'stemL' if R.random()<.5 else m,.022,.9)
    return k
FL=('daisy','poppy','tulip','lavender','cosmos','bluebell','buttercup','mix','fern','mushroom','clover','hydrangea')
def flowers(kind,seed=0,n=None,sp=.26):
    b=B(); R=random.Random(seed+len(kind)*13); P=[]; n=n or dict(lavender=9,tulip=7,fern=1,mushroom=4,clover=1,hydrangea=1).get(kind,8)
    while len(P)<n:
        q=(R.uniform(-sp,sp),R.uniform(-sp,sp)); 
        if q[0]**2+q[1]**2<sp*sp*1.05 and all((q[0]-p[0])**2+(q[1]-p[1])**2>.006 for p in P) or n==1: P.append(q)
    if kind not in('fern','clover','hydrangea'): [blade(b,R.uniform(-sp,sp),R.uniform(-sp,sp),R.uniform(.08,.16),R.uniform(0,6.3),('blade1','blade2','blade3')[i%3],.014,.7) for i in range(16)]
    for i,(x,y) in enumerate(P):
        if kind=='daisy': k=stalk(b,x,y,R.uniform(.14,.24),R); bloom(b,*k,.055,'ptW',R,9)
        elif kind=='buttercup': k=stalk(b,x,y,R.uniform(.11,.2),R); bloom(b,*k,.045,'ptY',R,5,'ptO',cup=.6)
        elif kind=='cosmos': k=stalk(b,x,y,R.uniform(.2,.32),R,3); bloom(b,*k,.066,('ptP','ptW','ptP','ptV')[i%4],R,8)
        elif kind=='poppy': k=stalk(b,x,y,R.uniform(.17,.28),R); bloom(b,*k,.062,'ptR',R,5,'eyeD',cup=.75)
        elif kind=='mix': k=stalk(b,x,y,R.uniform(.12,.28),R); bloom(b,*k,.052,('ptR','ptY','ptW','ptV','ptP','ptB')[i%6],R,6)
        elif kind=='tulip':
            k=stalk(b,x,y,R.uniform(.19,.27),R,2); m=('ptR','ptY','ptP')[(seed+i//3)%3]; b.sph(k[0],k[1],k[2]+.03,.036,m,(1,1,1.35),ico=2); [b.sph(k[0]+.02*math.cos(a),k[1]+.02*math.sin(a),k[2]+.05,.026,m,(.8,.8,1.6),ico=1) for a in(0,2.1,4.2)]
        elif kind in('lavender','bluebell'):
            h=R.uniform(.22,.34); k=stalk(b,x,y,h,R,2); m='ptV' if kind=='lavender' else 'ptB'
            for j in range(7): u=.5+.5*j/6; a=j*2.4; rr=.026*(1.15-.7*(j/6)); b.sph(x+(k[0]-x)*u+rr*.7*math.cos(a),y+(k[1]-y)*u+rr*.7*math.sin(a),h*u+.02,rr,m if j%3 else ('ptP' if kind=='lavender' else 'ptV'),(1,1,1.2),ico=1)
        elif kind=='mushroom': h=R.uniform(.06,.14); r=h*.62; b.cyl(x,y,0,r*.32,h,'ptW',r2=r*.25,seg=9,bev=0); b.sph(x,y,h*.92,r,'cap',(1,1,.75),cut=0); [b.sph(x+r*.62*math.cos(a),y+r*.62*math.sin(a),h*.92+r*.55,r*.15,'ptW',ico=1) for a in(-.4,-1.6,1.2,2.9)]
    if kind=='fern':
        for i in range(9): # 羽狀的葉
            a=i*2*PI/9+R.uniform(-.2,.2); L=R.uniform(.34,.44); D=Vector((math.cos(a),math.sin(a),0)); S=Vector((-D.y,D.x,0)); F=[]; pt=lambda u: D*L*u+Vector((0,0,L*(1.15*u-.9*u*u)))
            for q in range(8): u=(q+1)/9; p=pt(u); w=.13*math.sin(PI*min(1,u*.85+.16)); [F.append((pt(u-.05),pt(u+.06),p+D*.05+S*s*w)) for s in(-1,1)]; F.append((p,pt(u+.12)+S*.006,pt(u+.12)-S*.006))
            poly(b,F,'frond' if i%2 else 'blade2')
    if kind=='clover':
        for i in range(26): x,y=R.gauss(0,.13),R.gauss(0,.13); [b.sph(x+.024*math.cos(a),y+.024*math.sin(a),R.uniform(.02,.05),.024,'blade1' if i%3 else 'blade2',(1,1,.3),ico=1) for a in(0,2.1,4.2)]
        [b.sph(R.gauss(0,.11),R.gauss(0,.11),.09,.026,'ptW' if i%2 else 'ptP',ico=2,jit=.12,seed=i) for i in range(6)]
    if kind=='hydrangea':
        L=[(-.1,.05,.16,.15),(.12,-.04,.15,.14),(.02,.14,.17,.13),(-.02,-.12,.13,.13)]; F=[]
        for x,y,z,r in L: b.sph(x,y,z,r*.9,'leaf2D',ico=2); F+=[f for _ in range(40) for v in [Vector((R.gauss(0,1),R.gauss(0,1),abs(R.gauss(0,1)))).normalized()] for f in leaf(Vector((x,y,z))+v*r,v,.06,R)]
        poly(b,F,'leaf2')
        for i,(x,y,z,r) in enumerate(L*2): v=Vector((R.uniform(-.6,1),R.uniform(-1,.6),1.1)).normalized(); c=Vector((x,y,z))+v*r*1.05; [b.sph(*(c+Vector((R.gauss(0,.022),R.gauss(0,.022),R.gauss(0,.016)))),.02,('ptB','ptV','ptP')[(i+seed)%3] if j%4 else 'ptW',ico=1) for j in range(12)]
    return b.mesh('fl')
def reed(seed,n=14,h=.62):
    b=B(); R=random.Random(seed)
    for i in range(n): a=R.uniform(0,6.3); d=R.uniform(0,.14); blade(b,d*math.cos(a),d*math.sin(a),h*R.uniform(.65,1.1),a,'reed' if i%3 else 'blade2',.016,R.uniform(.15,.45))
    for i in range(3): a=R.uniform(0,6.3); x,y=.08*math.cos(a),.08*math.sin(a); q=h*R.uniform(.85,1.1); b.tube([(x,y,0),(x*1.3,y*1.3,q)],.008,'stem',5); b.cyl(x*1.3,y*1.3,q-.04,.022,.13,'reedB',seg=8,bev=.008)
    return b.mesh('rd')
def lily(seed=0):
    b=B(); R=random.Random(seed)
    for u,v,q in((0,0,.2),(.31,.12,.15),(.08,.34,.14),(-.2,.24,.11)):
        a0=R.uniform(0,6); F=[[(u+q*math.cos(a0+.3+i*.36)*1.0,v+q*math.sin(a0+.3+i*.36),.012+.012*(i%2)) for i in range(16)]+[(u,v,.008)]]; poly(b,F,'blade1' if q<.18 else 'frond'); b.tube([(u+q*math.cos(a0+.3+i*.36),v+q*math.sin(a0+.3+i*.36),.018) for i in range(16)],.007,'blade2',4)
    for r,n,z,m in((.1,8,.35,'ptP'),(.07,7,.75,'pinkL'),(.04,5,1.3,'ptW')): bloom(b,.02,.02,.03,r,m,R,n,'eye',0,z)
    return b.mesh('ly')
def crag(sd,wet=False):
    b=B(); q=random.Random(sd); A,B_,G=('rkA','rkB','rkG') if not wet else('rkA','rkG','rkW')
    def stone(x,y,z,r,m,s):
        bm=bmesh.new(); K=random.Random(s) # 隨機點的凸包：稜角分明的石塊
        for _ in range(17): bm.verts.new(Vector((K.gauss(0,1),K.gauss(0,1),K.gauss(0,1))).normalized()*r*K.uniform(.86,1.04))
        h=bmesh.ops.convex_hull(bm,input=bm.verts[:]); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS'); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=r*.05,segments=1,affect='EDGES',clamp_overlap=True)
        b.add(bm,m,Matrix.Translation((x,y,z))@Matrix.Diagonal((1.12,.92,.98,1)))
    stone(0,0,.15,.6,B_,sd); [stone(q.uniform(-.5,.5),q.uniform(-.4,.4),q.uniform(-.1,.15),q.uniform(.22,.4),(A,B_,G)[i%3],sd*7+i) for i in range(4)]
    if not wet: [b.sph(q.uniform(-.25,.25),q.uniform(-.2,.25),.5-.1*i,.15,'moss',(1.4,1.2,.5),ico=2,jit=.15,seed=i) for i in range(2)]
    return b.mesh('cg')
def palm(seed=0):
    b=B(); R=random.Random(seed); a=R.uniform(-.9,.5); H=R.uniform(1.35,1.7); P=[(.42*u*u*math.cos(a),.42*u*u*math.sin(a),H*u) for u in [i/9 for i in range(10)]]
    for i in range(9): b.tube([P[i],P[i+1]],.07-.003*i,'trunk' if i%2 else 'reedB',9); b.torus(*P[i+1],.066-.003*i,.012,'trunkD',seg=12)
    T=Vector(P[-1])
    for i in range(11):
        q=i*2*PI/11+R.uniform(-.15,.15); L=R.uniform(.62,.82); D=Vector((math.cos(q),math.sin(q),0)); S=Vector((-D.y,D.x,0)); up=R.uniform(.35,.8); pt=lambda u: T+D*L*u+Vector((0,0,L*(up*u-1.15*u*u))); F=[]
        for k in range(14): u=(k+.6)/14; p=pt(u); w=.17*math.sin(PI*min(1,.2+u*.78)); [F.append((pt(max(0,u-.03)),pt(min(1,u+.045)),p+D*.1+S*s*w+Vector((0,0,-.05-.05*u)))) for s in(-1,1)]
        poly(b,F,'palm' if i%2 else 'palmL'); b.tube([pt(u/6) for u in range(7)],.011,'palmL',4)
    [b.sph(*(T+Vector((.07*math.cos(i*2.1),.07*math.sin(i*2.1),-.05))),.055,'trunkD',ico=2) for i in range(3)]; return b.mesh('palm')
def parasol(c='cloth1'):
    b=B(); X=Matrix.Rotation(.14,4,'Y'); b.X=X; b.cyl(0,0,-.05,.018,1.0,'cloth2',seg=8,bev=0); n=16; bm={c:[],'cloth2':[]}
    for i in range(n):
        A=lambda r,k: (r*math.cos((i+k)*2*PI/n),r*math.sin((i+k)*2*PI/n)); m=c if i//2%2 else 'cloth2'; R_=((0,.98),(.24,.93),(.44,.8),(.53,.69))
        for (r0,z0),(r1,z1) in zip(R_,R_[1:]): f=[(*A(r0,0),z0),(*A(r1,0),z1),(*A(r1,1),z1),(*A(r0,1),z0)]; bm[m].append(f if r0 else f[1:])
    [poly(b,F,m) for m,F in bm.items()]; b.sph(0,0,1.0,.03,c); b.X=Matrix(); return b.mesh('ps')
def deckchair(c='cloth3'):
    b=B(); [b.tube([(-.3,s*.16,.02),(.3,s*.16,.34)],.013,'wood',6) for s in(-1,1)]; [b.tube([(.22,s*.17,.0),(-.16,s*.17,.24)],.013,'wood',6) for s in(-1,1)]; b.tube([(.3,-.17,.34),(.3,.17,.34)],.013,'wood',6)
    for i in range(6): u=i/6; f=lambda u:(-.27+.57*u,.05+.29*u-.11*math.sin(PI*u)); (x0,z0),(x1,z1)=f(u),f(u+1/6); poly(b,[[(x0,-.14,z0),(x1,-.14,z1),(x1,.14,z1),(x0,.14,z0)]],c if i%2 else 'cloth2')
    return b.mesh('dc')
def towel(c): b=B(); [b.box(-.35+.1*i,0,0,.1,.34,.014,c if i%2 else 'cloth2',.004) for i in range(8)]; b.cyl(-.38,0,.05,.05,.3,'cloth2','Y',seg=12); return b.mesh('tw')
def beachbits(k,sd=0):
    b=B(); R=random.Random(sd)
    if k=='castle': b.cyl(0,0,-.02,.3,.08,'sandD',r2=.26,seg=20); [ (b.cyl(x,y,.04,.075,.2,'sand',r2=.062,seg=12), b.cyl(x,y,.24,.08,.1,'sand',r2=.01,seg=12)) for x,y in((-.13,-.13),(.13,-.13),(.13,.13),(-.13,.13))]; b.box(0,0,.04,.24,.24,.15,'sand',.01); b.cyl(0,0,.18,.07,.15,'sand',seg=12); b.tube([(0,0,.3),(0,0,.5)],.006,'wood',4); poly(b,[[(0,0,.5),(.11,0,.46),(0,0,.41)]],'cloth1'); b.cyl(.38,-.1,0,.06,.1,'cloth3',r2=.075,seg=14)
    if k=='ball': b.sph(0,0,.11,.11,'cloth2'); [b.sph(.012*math.cos(a),.012*math.sin(a),.11,.108,('cloth1','cloth3','cloth4')[i],(1,.35,1)) for i,a in enumerate((0,2.1,4.2))]
    if k=='star': [b.tube([(0,0,.015),(.09*math.cos(a),.09*math.sin(a),.01)],.02,'star',6) for a in [i*2*PI/5 for i in range(5)]]
    if k=='shell': b.sph(0,0,.02,.05,'shell',(1,.8,.6),ico=2); [b.tube([(-.045,0,.02),(.045*math.cos(a),.045*math.sin(a),.035)],.006,'ptP',4) for a in(-.9,-.45,0,.45,.9)]
    if k=='drift': b.tube([(-.4,0,.05),(-.1,.05,.07),(.2,.0,.06),(.42,.08,.09)],.045,'birch',8); b.tube([(.05,.02,.07),(.16,-.14,.13)],.022,'birch',6)
    if k=='hut':
        b.box(0,0,.12,1.3,1.0,.06,'wood',.01); [b.box(x,y,-.3,.08,.08,.45,'trunk',.01) for x in(-.58,.58) for y in(-.42,.42)]; b.box(0,.1,.18,1.1,.7,.36,'cloth2',.02); [b.box(-.5+.125*i,-.26,.18,.115,.03,.36,'cloth3' if i%2 else 'cloth2',.006) for i in range(9)]; b.box(0,-.27,.54,1.2,.16,.04,'wood',.01); [b.cyl(x,y,.18,.03,.95,'wood',seg=8,bev=0) for x in(-.55,.55) for y in(-.25,.45)]
        for s in(-1,1): # 一層層的茅草
            for i in range(5): u=i/5; b.box(0,.1+s*(.62-.6*u),1.0+.42*u,1.56,.2,.05,'cloth4' if i%2 else 'sandD',.015,tilt=('X',-s*.6))
        poly(b,[[(x,-.42,1.02),(x,.62,1.02),(x,.1,1.42)] for x in(-.7,.7)],'cloth2'); b.tube([(-.8,.1,1.46),(.8,.1,1.46)],.04,'reedB',7)
        [b.cyl(-.3+.3*i,-.27,.58,.04,.1,m,seg=10) for i,m in enumerate(('cloth1','ptO','palm'))]; [b.box(.78+.02*i,.2+.22*i,.0,.045,.18,.95,m,.02,tilt=('Y',-.16)) for i,m in enumerate(('cloth1','cloth3'))]
    return b.mesh('bb')
def rowboat(c='cloth1'):
    b=B(); n=10
    for s in(-1,1):
        F=[]
        for i in range(n): f=lambda u:(-.62+1.24*u,.27*math.sin(PI*min(1,max(0,.12+.8*u)))**.6*(1 if u<.99 else 0)); (x0,y0),(x1,y1)=f(i/n),f((i+1)/n); k=lambda u:.2+.12*(2*u-1)**2; F+=[[(x0,s*y0*.55,.0),(x1,s*y1*.55,.0),(x1,s*y1,k((i+1)/n)),(x0,s*y0,k(i/n))]]
        poly(b,F,c); b.tube([(f(i/n)[0],s*f(i/n)[1],k(i/n)+.01) for i in range(n+1)],.018,'cloth2',6)
    b.box(0,0,.02,1.05,.28,.02,'wood',.004); [b.box(x,0,.13,.12,.44,.025,'wood',.006) for x in(-.25,.2)]; [b.tube([(.05,s*.2,.2),(-.3,s*.55,.1)],.012,'wood',5) for s in(-1,1)]; return b.mesh('rb')
