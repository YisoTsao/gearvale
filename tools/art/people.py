"""細緻的人物：五官、髮型、衣服、會彎的手腳。臉朝 +X，走路一輪 8 格（0-7），8 是站著，9 是打招呼。people_sprites.py 負責算圖"""
from lib import *
SKIN={'a':'#F6CDA6','b':'#E8B083','c':'#B97A50','d':'#FADCC2'}
def mats():
    for k,c in SKIN.items(): M('sk_'+k,c,.65); M('sh_'+k,'#%02X%02X%02X'%tuple(int(int(c[i:i+2],16)*.86) for i in(1,3,5)),.7)
    for n,c in dict(hBrown='#6B4226',hBlack='#2B2623',hBlond='#E9B44C',hRed='#B8502A',hGrey='#CFCAC2',hChest='#8E5A34',tRed='#D9483B',tBlue='#4B86C6',tNavy='#2F4A72',tTeal='#2E8C82',tMust='#EBAA38',tCream='#FBF0DA',tPurple='#8364B8',tPink='#F09AAE',tGreen='#5E9A4C',tDenim='#4A6A9C',tBrown='#7A5236',tKhaki='#C2A878',tGrey='#7F8B93',bootB='#5A3A26',bootK='#33363B',bootR='#A8402F',straw='#EAC46A',strawD='#C99A44',lip='#C95F50',blush='#F2A08C',ink='#2A2320',shine='#FFFFFF',metalY='#F2C14A').items(): n in MATS or M(n,c,.45 if n=='shine' else .75,noise=.03 if n[0] in 'ht' and n!='shine' else 0)
def loft(b,R,m,seg=16,cap=True):
    """一圈圈的截面接成的身體：每圈 (x, y, z, 前後半徑, 左右半徑)"""
    bm=bmesh.new(); L=[[bm.verts.new((x+rx*math.cos(i*2*PI/seg),y+ry*math.sin(i*2*PI/seg),z)) for i in range(seg)] for x,y,z,rx,ry in R]
    for A,C in zip(L,L[1:]): [bm.faces.new((A[i],A[(i+1)%seg],C[(i+1)%seg],C[i])) for i in range(seg)]
    if cap: bm.faces.new(L[0][::-1]); bm.faces.new(L[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); b.add(bm,m)
def limb(b,P,r,m,seg=9):
    """越來越細的手腳：P 是關節，r 是每個關節的粗細"""
    bm=bmesh.new(); V=[Vector(p) for p in P]; L=[]
    Q=[]; [Q.append((V[i].lerp(V[i+1],t),r[i]+(r[i+1]-r[i])*t)) for i in range(len(V)-1) for t in(0,.25,.5,.75)]; Q.append((V[-1],r[-1]))
    for i,(p,q) in enumerate(Q):
        d=(Q[min(i+1,len(Q)-1)][0]-Q[max(i-1,0)][0]).normalized(); u=d.cross(Vector((0,1,0))); u=(u if u.length>.05 else d.cross(Vector((1,0,0)))).normalized(); w=d.cross(u); L.append([bm.verts.new(p+(u*math.cos(k*2*PI/seg)+w*math.sin(k*2*PI/seg))*q) for k in range(seg)])
    for A,C in zip(L,L[1:]): [bm.faces.new((A[k],A[(k+1)%seg],C[(k+1)%seg],C[k])) for k in range(seg)]
    bm.faces.new(L[0]); bm.faces.new(L[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); b.add(bm,m); b.sph(*V[0],r[0]*1.0,m,ico=2)
def lock(b,P,r,m): b.tube(P,r,m,7); b.sph(*P[-1],r*.98,m,ico=2)
def head(b,o,p,look=0):
    """o 頭的中心；p 角色設定；look 轉頭角度"""
    X0=b.X.copy(); b.X=X0@Matrix.Translation(o)@Matrix.Rotation(look,4,'Z'); s,sd,h='sk_'+p['skin'],'sh_'+p['skin'],p['hc']; R=.118
    b.sph(0,0,0,R,s,(1,.98,1.02)); b.sph(.03,0,-.045,R*.78,s,(1,.98,.85)); b.sph(R*1.0,0,-.018,.019,sd,(1,.9,.95),ico=2) # 臉、下巴、鼻子
    for v in(-1,1):
        b.sph(0,v*R*.97,-.012,.027,s,(.8,.55,1.1),ico=2); b.sph(.006,v*R*1.06,-.012,.013,sd,(.8,.5,1.1),ico=1); b.sph(R*.91,v*.046,.012,.0185,'ink',(.6,.85,1.25),ico=2); b.sph(R*.985,v*.046-.005,.02,.0062,'shine',ico=1)
        b.tube([(R*.93,v*.026,.047),(R*.905,v*.048,.053),(R*.85,v*.068,.046)],.0058,h if h!='hGrey' else 'tGrey',5); b.sph(R*.83,v*.073,-.034,.019,'blush',(.45,1,.72),ico=2)
    b.tube([(R*.92,-.024,-.05),(R*.965,0,-.057),(R*.92,.024,-.05)],.0055,'lip',5)
    k=p.get('hair','short'); hat=p.get('hat',(None,))[0] not in(None,'bow')
    if k!='bald':
        b.sph(-.014,0,.018,R*(1.1 if not hat else 1.04),h,(1,1.03,1.0),cut=.012); b.sph(-.034,0,-.012,R*1.03,h,(.93,1.05,1.0)) # 頭頂和後腦
        if k in('short','cap'): [lock(b,[(.05,v*.03-.01,.115),(.098,v*.036,.092),(.114,v*.038+.008,.068)] if not hat else [(.094,v*.032,.064),(.108,v*.033+.006,.052)],.02 if not hat else .013,h) for v in(-2,-1,0,1,2)]; [b.sph(.012,v*.108,-.002,.03,h,(.8,.5,1.3),ico=2) for v in(-1,1)]
        if k in('bob','long','tail','braid','bun'):
            [lock(b,[(.03,v*.035,.122),(.09,v*.05,.095),(.105,v*.066,.058)] if not hat else [(.092,v*.052,.064),(.103,v*.062,.05)],.022 if not hat else .014,h) for v in(-1.4,-.7,0,.7,1.4)]; [lock(b,[(.02,v*.105,.05),(.035,v*.121,-.01),(.03,v*.112,-.07 if k!='bun' else -.03)],.025,h) for v in(-1,1)]
        if k=='bob': b.sph(-.035,0,-.045,.118,h,(.9,1.08,.85))
        if k=='long': loft(b,[(-.055,0,.04,.07,.118),(-.075,0,-.06,.066,.122),(-.085,0,-.16,.05,.105),(-.088,0,-.215,.02,.06)],h)
        if k=='tail': b.sph(-.125,0,.055,.03,'tRed',ico=2); lock(b,[(-.12,0,.055),(-.19,0,.03),(-.2,0,-.05),(-.18,0,-.12)],.04,h)
        if k=='braid': [[b.sph(.0-.012*i,v*(.115+.006*i),-.06-.037*i,.027-.002*i,h,ico=2) for i in range(5)]+[b.sph(-.055,v*.142,-.245,.017,'tRed',ico=2)] for v in(-1,1)]
        if k=='bun': b.sph(-.07,0,.125,.052,h,ico=3); b.torus(-.055,0,.09,.034,.009,'tMust',seg=14)
        if k=='curly': r=random.Random(5); [b.sph(*(q*.106+Vector((-.012,0,.02))),.036,h,ico=2) for q in [Vector((r.gauss(-.4,1),r.gauss(0,1),r.gauss(.4,.8))).normalized() for _ in range(48)] if (q.x<.15 or q.z>.72) and not(hat and q.z>.35)]
    if p.get('beard'): b.sph(.052,0,-.068,.07,h,(.95,1.05,.85)); [lock(b,[(.118,v*.004,-.033),(.112,v*.03,-.043),(.095,v*.05,-.04)],.012,h) for v in(-1,1)]
    if p.get('glasses'): [b.torus(R*.985,v*.046,.012,.027,.0045,'ink','X',seg=14) for v in(-1,1)]; b.tube([(R*1.02,-.02,.014),(R*1.02,.02,.014)],.004,'ink',4); [b.tube([(R*.97,v*.07,.014),(.0,v*.12,.012)],.004,'ink',4) for v in(-1,1)]
    t,c=p.get('hat',(None,None))
    if t=='straw': b.cyl(-.01,0,.066,.2,.012,'straw',seg=30,bev=.004); b.torus(-.01,0,.072,.197,.007,'strawD',seg=30); loft(b,[(-.01,0,.07,.122,.124),(-.01,0,.13,.112,.112),(-.01,0,.158,.085,.085)],'straw'); loft(b,[(-.01,0,.076,.126,.128),(-.01,0,.1,.122,.124)],c)
    if t=='cap': b.sph(-.008,0,.035,.133,c,(1,1,.86),cut=.02); b.box(.135,0,.045,.13,.17,.014,c,.007,tilt=('Y',.16)); b.sph(-.008,0,.15,.013,'tCream',ico=1)
    if t=='flat': b.sph(-.0,0,.062,.142,c,(1.08,1.02,.5)); b.box(.128,0,.05,.075,.16,.016,c,.007,tilt=('Y',.2))
    if t=='bowler': b.cyl(-.01,0,.068,.172,.014,c,seg=26,bev=.006); b.sph(-.01,0,.075,.118,c,(1,1,.86),cut=0); b.cyl(-.01,0,.078,.121,.024,'tCream',seg=22,bev=0)
    if t=='scarf': b.sph(-.016,0,.022,.134,c,(1,1.02,1.0),cut=.0); b.sph(-.03,0,-.01,.128,c,(.92,1.03,1)); b.sph(-.15,0,-.03,.03,c,ico=2); [b.sph(.075,v*.07,.105,.012,'tCream',ico=1) for v in(-1,0,1)]
    if t=='helmet': b.sph(-.008,0,.035,.138,c,(1.04,1,.9),cut=.01); b.cyl(.0,0,.035,.158,.014,c,seg=26,bev=.006); b.cyl(.13,0,.085,.028,.03,'metalY','X',seg=12); b.sph(.148,0,.085,.02,'glassW',ico=2)
    if t=='bow': [b.sph(-.02,v*.035,.14,.03,c,(.6,1.1,.8),ico=2) for v in(-1,1)]; b.sph(-.02,0,.14,.014,c,ico=1)
    if t=='chef': loft(b,[(-.01,0,.07,.112,.112),(-.01,0,.13,.108,.108)],'tCream'); [b.sph(-.01+.055*math.cos(a),.055*math.sin(a),.165,.062,'tCream',ico=2) for a in(0,1.26,2.5,3.8,5.0)]
    b.X=X0
def leg(b,x,v,z,a,kn,p,foot=None):
    """a 大腿往前擺的角度，kn 膝蓋彎多少"""
    L=.135; y=v*.052; m=p['leg']; bare=p.get('low') in('skirt','dress','shorts'); K=(x+math.sin(a)*L,y,z-math.cos(a)*L); q=a-kn; F=foot or (K[0]+math.sin(q)*L,y,K[2]-math.cos(q)*L); mm='sk_'+p['skin'] if bare else m
    if p.get('low')=='shorts': limb(b,[(x,y,z),tuple(Vector((x,y,z)).lerp(Vector(K),.85))],(.056,.055),m); limb(b,[K,F],(.035,.03),mm)
    else: limb(b,[(x,y,z),K,F],(.054 if not bare else .042,.043 if not bare else .036,.041 if not bare else .03),mm)
    X0=b.X.copy(); b.X=X0@Matrix.Translation(F)@Matrix.Rotation(-(q*.55 if foot is None else 0),4,'Y'); s=p['shoe']
    if p.get('boots'): b.cyl(0,0,-.012,.044,.085,s,r2=.047,seg=12,bev=.008); b.torus(0,0,.07,.046,.008,'tCream',seg=14)
    elif bare: b.cyl(0,0,-.012,.034,.05,'tCream',seg=10,bev=.006)
    b.sph(.03,0,-.022,.047,s,(1.45,.88,.74)); b.box(.028,0,-.057,.135,.078,.016,'bootK' if s!='bootK' else 'tBrown',.007); b.X=X0
def arm(b,x,z,v,A,p,lean):
    """A＝(手肘, 手掌) 相對肩膀的 (前後, 上下)"""
    S=(x+lean*.2,v*.098,z+.2); E=(S[0]+A[0][0],v*.138,S[2]+A[0][1]); H=(S[0]+A[1][0],v*(A[1][2] if len(A[1])>2 else .125),S[2]+A[1][1]); s='sk_'+p['skin']; m=p['top']
    if p.get('sleeve')=='short': limb(b,[S,tuple(Vector(S).lerp(Vector(E),.75))],(.043,.045),m); limb(b,[E,H],(.028,.024),s); b.sph(*E,.029,s,ico=2); limb(b,[tuple(Vector(S).lerp(Vector(E),.7)),E],(.029,.028),s)
    else: limb(b,[S,E,H],(.043,.036,.032),m); q=(Vector(H)-Vector(E)).normalized(); b.sph(*(Vector(H)-q*.004),.036,p.get('cuff','tCream'),(.9,.9,.7),ico=2)
    q=(Vector(H)-Vector(E)).normalized(); c=Vector(H)+q*.024; b.sph(*c,.031,s,(1,.8,1),ico=2); b.sph(c.x+.018,c.y-v*.017,c.z+.01,.013,s,ico=1); return c
def torso(b,x,z,p,lean=0):
    T=lambda w: x+lean*w; t=p['top']; low=p.get('low','pants'); f=p.get('fat',1.0)
    if low in('skirt','dress'): m=p['leg'] if low=='skirt' else t; loft(b,[(x-.005,0,z-.125,.128,.138),(x,0,z-.06,.112,.12),(T(.04),0,z+.045,.076,.086)],m,20); loft(b,[(x-.005,0,z-.128,.131,.141),(x-.004,0,z-.108,.127,.137)],p.get('trim','tCream'),20)
    else: loft(b,[(x,0,z-.055,.072*f,.088*f),(T(.03),0,z+.03,.082*f,.094*f)],p['leg'])
    loft(b,[(T(.0),0,z+.005,.084*f,.096*f),(T(.05),0,z+.055,.088*f,.098*f),(T(.13),0,z+.13,.086*f,.102),(T(.19),0,z+.195,.07,.092),(T(.225),0,z+.225,.045,.052)],t,18); X=lambda w,r: T(w)+r
    b.cyl(T(.23),0,z+.2,.036,.06,'sk_'+p['skin'],seg=12,bev=0); [b.box(T(.21)+.05,v*.026,z+.198,.03,.045,.014,p.get('collar','tCream'),.005,rot=v*.5) for v in(-1,1)]
    if low!='dress': loft(b,[(x,0,z+.0,.088*f,.1*f),(T(.02),0,z+.022,.089*f,.101*f)],p.get('belt','tBrown')); b.box(x+.088*f,0,z+.001,.012,.03,.022,'metalY',.004)
    e=p.get('extra')
    if e=='buttons': [b.sph(X(w,.087*f if w<.15 else .078),0,z+w,.0085,'metalY',ico=1) for w in(.05,.1,.15)]
    if e=='vest': loft(b,[(T(.0),0,z+.025,.092*f,.104*f),(T(.1),0,z+.1,.095*f,.108*f),(T(.17),0,z+.178,.082,.103)],p['vest'],18,False); b.box(X(.1,.09*f),0,z+.03,.02,.03,.15,t,.004); [b.sph(X(w,.096*f),-.022,z+w,.008,'metalY',ico=1) for w in(.05,.095,.14)]
    if e in('overall','apron'):
        m=p['leg'] if e=='overall' else p.get('apron','tCream'); b.box(X(.09,.084*f),0,z+.02,.022,.125,.125,m,.008); [b.tube([(X(.14,.084*f),v*.05,z+.145),(T(.215)+.03,v*.062,z+.21),(T(.21)-.03,v*.062,z+.213),(T(.1)-.09*f,v*.035,z+.06)],.011,m,6) for v in(-1,1)]; [b.sph(X(.14,.094*f),v*.048,z+.138,.01,'metalY',ico=1) for v in(-1,1)]; b.box(X(.06,.098*f),0,z+.05,.01,.06,.045,m,.004)
        if e=='apron': loft(b,[(x+.022,0,z-.13,.12,.11),(x+.02,0,z-.05,.104,.1),(T(.02)+.012,0,z+.03,.082*f,.085)],m,20,False)
    if e=='scarf': loft(b,[(T(.22),0,z+.205,.066,.07),(T(.23),0,z+.225,.07,.074),(T(.24),0,z+.245,.056,.06)],p['vest'],16); b.box(T(.18)+.078,.03,z+.09,.016,.042,.13,p['vest'],.005)
    if e=='tie': b.box(X(.12,.088),0,z+.075,.012,.026,.115,p['vest'],.005); b.sph(X(.2,.07),0,z+.195,.016,p['vest'],ico=1)
    if e=='bag': b.tube([(T(.2)+.03,.07,z+.215),(X(.12,.09),-.01,z+.12),(x+.04,-.1,z+.01)],.0095,'tBrown',6); b.tube([(T(.2)-.03,.07,z+.215),(X(.12,-.09),-.01,z+.12),(x-.04,-.1,z+.01)],.0095,'tBrown',6); b.box(x,-.125,z-.085,.13,.045,.105,'tBrown',.012); b.box(x,-.15,z-.03,.12,.012,.05,'hChest',.005); b.sph(x,-.158,z-.03,.009,'metalY',ico=1)
    if e=='pack': b.box(T(.1)-.125*f,0,z+.03,.085,.15,.17,'tGreen',.03); b.box(T(.1)-.175*f,0,z+.045,.03,.1,.08,'tKhaki',.012); b.cyl(T(.1)-.125*f,0,z+.215,.032,.17,'tMust','Y',seg=12); [b.tube([(T(.14)-.07,v*.06,z+.2),(T(.2)+.03,v*.066,z+.212),(X(.1,.082*f),v*.066,z+.11),(T(.04)-.06,v*.085,z+.05)],.011,'tBrown',6) for v in(-1,1)]
FOLK=[ # 十位鎮民
 dict(skin='a',hc='hBrown',hair='short',hat=('straw','tRed'),top='tRed',leg='tDenim',shoe='bootB',boots=1,extra='overall'),
 dict(skin='b',hc='hBlack',hair='bun',top='tBlue',low='skirt',leg='tCream',trim='tBlue',shoe='bootR',sleeve='short',extra='apron',apron='tMust'),
 dict(skin='a',hc='hBlond',hair='braid',hat=('bow','tRed'),top='tMust',low='dress',leg='tMust',shoe='bootR',sleeve='short',extra='bag'),
 dict(skin='c',hc='hBlack',hair='curly',top='tTeal',leg='tKhaki',shoe='bootK',extra='scarf',vest='tMust'),
 dict(skin='d',hc='hRed',hair='tail',top='tCream',leg='tNavy',shoe='bootB',collar='tRed',extra='pack'),
 dict(skin='a',hc='hGrey',hair='short',hat=('bowler','tNavy'),top='tCream',leg='tGrey',shoe='bootK',extra='vest',vest='tPurple',beard=1,fat=1.1),
 dict(skin='b',hc='hChest',hair='long',top='tPink',low='skirt',leg='tPurple',shoe='bootB',extra='buttons',hat=('straw','tPurple')),
 dict(skin='c',hc='hBlack',hair='cap',hat=('flat','tBrown'),top='tGreen',leg='tBrown',shoe='bootK',extra='overall',boots=1),
 dict(skin='d',hc='hBrown',hair='bob',hat=('scarf','tTeal'),top='tTeal',low='dress',leg='tTeal',shoe='bootB',extra='apron',apron='tCream'),
 dict(skin='a',hc='hBlack',hair='short',top='tCream',leg='tBrown',shoe='bootK',extra='tie',vest='tRed',glasses=1)]
KID=[dict(FOLK[2],hair='tail',hat=(None,None),top='tPink',leg='tPink',extra='bag'),dict(FOLK[0],hair='short',hat=('cap','tBlue'),top='tMust',low='shorts',leg='tNavy',sleeve='short',extra='pack',boots=0)]
CREW=[dict(skin='a',hc='hBrown',hair='short',hat=('cap','tRed'),top='tRed',leg='tDenim',shoe='bootB',extra='overall'),dict(skin='b',hc='hBlack',hair='tail',hat=('cap','tBlue'),top='tBlue',leg='tKhaki',shoe='bootB',extra='bag'),dict(skin='c',hc='hBlack',hair='curly',hat=('flat','tTeal'),top='tTeal',leg='tBrown',shoe='bootK',extra='vest',vest='tMust'),dict(skin='d',hc='hRed',hair='bun',top='tMust',leg='tNavy',shoe='bootR',extra='scarf',vest='tTeal')]
def gait(f):
    """第 f 格的步伐：每條腿 (大腿角度, 膝蓋彎)、手臂擺幅、身體高低"""
    if f>7: return [(.03,.04),(-.03,.04)],0,0
    w=f/8*2*PI; L=[]
    for o in(0,PI): q=w+o; a=.56*math.cos(q); L.append((a+(.24*max(0,-math.sin(q))),.12+1.0*max(0,-math.sin(q))**1.3)) # 往前跨時膝蓋抬起來
    return L,math.cos(w),-.012+.016*abs(math.sin(w))
def walker(b,p,f,x=0,arms=None,lean=0,s=1):
    X0=b.X.copy(); b.X=X0@Matrix.Diagonal((s,s,s,1)); x/=s; L,sw,up=gait(f); z=.335+up
    leg(b,x,-1,z,*L[0],p); leg(b,x,1,z,*L[1],p); torso(b,x,z,p,lean)
    if arms: A=[arms,arms]
    elif f==9: A=[((.035,-.10),(.075,-.19)),((.03,.0),(.05,.13,.2))]
    else: q=-sw*.5; A=[((v*q*.11-.01,-.105),(v*q*.24+.045+.02*abs(q),-.2+.03*abs(q))) for v in(-1,1)]; A=[A[0],A[1]] if f<8 else [((-.01,-.105),(.03,-.205))]*2; A=[((-q*.11-.01,-.105),(-q*.24+.045,-.2+.04*max(0,-q))),((q*.11-.01,-.105),(q*.24+.045,-.2+.04*max(0,q)))] if f<8 else A
    [arm(b,x,z,v,a,p,lean) for v,a in zip((-1,1),A)]; head(b,(x+lean*.36,0,z+.352),p,(0,0,0,0,0,0,0,0,-.25,-.35)[f]); b.X=X0
def rider(b,x,p,f,hub,grip,s=.95):
    """騎車：腳跟著踏板轉，手抓龍頭；grip＝龍頭的位置"""
    z=.455; w=f/8*2*PI if f<8 else 0
    for v,o in((-1,0),(1,PI)):
        a=-w+o; F=(hub[0]+.062*math.cos(a)-.012,v*.06,hub[1]+.062*math.sin(a)+.055); H=Vector((x+.01,v*.048,z)); D=Vector(F)-H; q=min(D.length,.275)/2; h=math.sqrt(max(.0001,.1395**2-q*q)); n=Vector((-D.z,0,D.x)).normalized(); n=n if n.x>0 else -n; K=H+D*.5+n*h; m='sk_'+p['skin'] if p.get('low') in('skirt','dress') else p['leg']; limb(b,[tuple(H),tuple(K),F],(.054,.044,.04),m); b.sph(F[0]+.03,F[1],F[2]-.022,.045,p['shoe'],(1.45,.88,.74)); b.box(F[0]+.026,F[1],F[2]-.055,.125,.075,.014,'bootK',.006)
    lean=.42; torso(b,x,z,dict(p,low='pants'),lean); S=(x+lean*.2,z+.2); [arm(b,x,z,v,((( grip[0]-S[0])*.45,(grip[1]-S[1])*.45-.045),(grip[0]-S[0]-.02,grip[1]-S[1]+.02,.115)),p,lean) for v in(-1,1)]; head(b,(x+lean*.34,0,z+.348),p)
