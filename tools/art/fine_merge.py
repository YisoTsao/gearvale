"""精緻版的融合造型：雙拼、聯排、轉角、社區、街屋和融合工廠，以及疊在一樓牆上的門窗。
怎麼切塊、怎麼命名都和 merge_sprites.py 一樣，只換模型。用法 fine_merge.py all [名稱開頭，可用逗號分開]"""
import sys
A_=sys.argv[:]; sys.argv=[A_[0],'x','-']
import merge_sprites as MS
sys.argv=A_
from fine_sprites import *
import fine_sprites as FS
from fine_works import renew
from merge_sprites import SIDE,slab,edges,split,masks,fronts,mark,deco,IN
T=Matrix.Translation; Rz=lambda s:Matrix.Rotation((s+1)*PI/2,4,'Z')
# 屋頂用中性色，另外拍一張遮罩，遊戲再依整群的顏色染色
FMat('tN',['#A8A097','#FBF6EF','#D6CFC7'],.62,.25,30,.55,.1); FMat('mN',['#D9D3CB'],.4,.2,24,.5,.08,metal=.25); FMat('pE',['#DDE6EC'],.85,.35,22,.55,.05,low=.6)
FMat('bw',['#8F3F28','#C76A47'],.85,.35,40,.5,.06,'brick'); next(n for n in MATS['bw'].node_tree.nodes if n.type=='TEX_BRICK').inputs['Brick Width'].default_value=.2 # 一格剛好五塊磚，拼起來才接得上
FMat('lawn',['#6FAE4A'],.9,.8,30,.4,.14)
LOOK=dict(pair=('pA','grn','grn','wd'),row=('pA','grn','red','stn'),corner=('pE','grn','mst','stn'),square=('pY','grn','red','stn'),block=('pD','grn','red','stn')) # 牆、百葉、門、柱
def isles(me): # 每一片瓦、每一塊石頭的隨機色先存起來，切開之後兩邊才會同色
    bm=bmesh.new(); bm.from_mesh(me); L=bm.verts.layers.float.new('isl'); r=random.Random(3); seen=set()
    for v in bm.verts:
        if v in seen: continue
        q=[v]; seen.add(v); c=r.random()
        while q:
            u=q.pop(); u[L]=c
            for e in u.link_edges:
                o=e.other_vert(u)
                if o not in seen: seen.add(o); q.append(o)
    bm.to_mesh(me); bm.free(); return me
for m in MATS.values():
    nt=m.node_tree
    for l in list(nt.links):
        if l.from_socket.name=='Random Per Island': a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name='isl'; nt.links.new(a.outputs['Fac'],l.to_socket)
# ---------- 牆 ----------
def spans(S,U,I): # 每一段外牆：(格, 朝向, 左端, 右端, 左右是不是外角)；兩端遇到外角往內縮，遇到內凹的轉角往外接
    for i,j,s,lo,hi in edges(S,U):
        a,c=SIDE[s]; f=lambda v,out:-I if out else I if (i+a+SIDE[v][0],j+c+SIDE[v][1]) in S else 0
        yield i,j,s,U/2+f((s+3)%4,lo),U/2+f((s+1)%4,hi),lo,hi
def run(b,H,z,h,ops,mat,l,r_,d=.1): # 左右長度可以不一樣的牆
    m=(r_-l)/2; X=b.X.copy(); b.X=X@T((m,0,0)); wall(b,H,z,h,[(t-m,*o) for t,*o in ops],mat,(l+r_)/2,d); b.X=X
def face(b,i,j,s,U): b.X=T(((i+.5)*U,(j+.5)*U,s*.0011))@Rz(s)
def stones(b,S,U,r,d=.045,rows=2): # 石砌牆腳
    slab(b,S,U,.02,0,.07,'stnD'); slab(b,S,U,d+.03,.05,.2,'stnD'); slab(b,S,U,d,.235,.035,'stn')
    for i,j,s,l,h,lo,hi in spans(S,U,d):
        face(b,i,j,s,U); n=max(1,round((l+h)/.2)) if U>1 else 5
        for q in range(rows):
            w=(l+h)/n; E=[-l]+[-l+w*k+(r.uniform(-.045,.045) if U>1 else .02*((k*7+q*3)%3-1)) for k in range(1,n)]+[h]
            for x0,x1 in zip(E,E[1:]): b.box((x0+x1)/2,-U/2+d+.035,.06+q*.095,x1-x0-.01,.09,.09,'stn',.018)
    b.X=Matrix()
def walls(b,S,U,look,gnd,r,wm=None):
    w0,sh,dm,pm=LOOK[look]; z=.1 if gnd else 0; I=IN if gnd else IN-.025; zb=.27 if gnd else 0; top=z+FH; tim=pm=='wd'
    if gnd: stones(b,S,U,r)
    slab(b,S,U,I+.12,zb,top-zb,'wd')
    for i,j,s,l,h,lo,hi in spans(S,U,I):
        face(b,i,j,s,U); H=U/2-I; m=int(U); mat=wm(i,j) if wm else w0; ops=[] if gnd else [(v-(m-1)/2,.3,.32,.4) for v in range(m)]; run(b,H,zb,top-zb,ops,mat,l,h)
        for k,(t,o,w,hh) in enumerate(ops): window(b,t,H,o,w,hh,r,sh,True,(k+i+j+s)%2==0)
        mid,L=(h-l)/2,l+h
        if tim:
            b.box(mid,-H-.012,zb-.01,L+(.02 if lo or hi else 0),.055,.08,pm,.01); b.box(mid,-H-.006,z+.2 if gnd else z+.15,L,.04,.055,pm,.008)
            for t in([-l+.03] if lo else [])+[v-m/2 for v in range(1,m)]+([h-.03] if hi else [])+([-m/2] if not lo and l==U/2 else []): b.box(t,-H-.012,zb,.075,.05,top-zb-.06,pm,.01)
            if gnd: [beamz(b,v-(m-1)/2+q*.42,zb+.06,v-(m-1)/2+q*.28,zb+.24,-H-.01,.04,.04) for v in range(m) for q in(-1,1)]
        else:
            for q,on,e in((1,lo,-l),(-1,hi,h)):
                if on: [b.box(e+q*(w/2-.012),-H-.004,zb+.01+k*(top-zb-.1)/6,w+.02,.05,(top-zb-.1)/6-.012,'stn',.014) for k in range(6) for w in((.17 if (k+(s in(1,3)))%2 else .11),)]
        c=round(U*5); [b.box((k+.5)/c*U-U/2,-H+.0,top-.14,.05,.13,.07,'wd' if tim else 'trim',.01) for k in range(c) if -l<(k+.5)/c*U-U/2<h]
    b.X=Matrix(); slab(b,S,U,I-.045,top-.07,.05,'wd' if tim else 'trim'); slab(b,S,U,I-.02,top-.025,.025,'trim')
def iron(b,x,y,s,w): # 鍛鐵陽台
    b.X=T((x,y,0))@Rz(s); b.box(0,-.15,.05,w,.32,.05,'stn',.014); [b.box(q*w*.4,-.08,-.07,.07,.16,.12,'stn',.02) for q in(-1,1)]; b.box(0,-.29,.36,w,.03,.026,'irn',.006); b.box(0,-.29,.14,w,.02,.018,'irn',0); n=round(w/.07); [b.box((j/n-.5)*w*.985,-.29,.1,.012,.012,.27,'irn',0) for j in range(n+1)]; [b.box(q*w*.49,-.14,.36,.024,.3,.024,'irn',0) for q in(-1,1)]; r=random.Random(int(w*10)); k=max(2,round(w/.6)); [bush(b,((j+.5)/k-.5)*w*.9,-.31,.18,.3,r,('flR','flP','flW'),.08,.1) for j in range(k)]; b.X=Matrix()
# ---------- 屋頂 ----------
def roof(b,X,L,D,h,wm,r,ends=(1,1),tim=False,c=None,over=.14): # 雙坡屋頂，屋脊沿 X；ends 是左右兩端有沒有山牆
    c=c or D/2+.15; l,h_=(L/2+(over if e else 0) for e in ends); m=(h_-l)/2; b.X=X@T((m,0,0))@Rz(3); P=gableP(c-.02,h-.03); b.X=X@Matrix.Rotation(PI/2,4,'Z'); poly(b,P[::-1],-L/2+(.12 if ends[1] else 0),L/2-(.12 if ends[0] else 0),'wd')
    for s in(3,1): b.X=X@T((m,0,0))@Rz(s); slope(b,(l+h_)/2,c,h,'tN',r,rows=max(8,round(math.hypot(c,h)*8.6))); gutter(b,(l+h_)/2-.02,-c-.015,.03)
    for s,e,sg in((2,ends[0],-1),(0,ends[1],1)):
        if e: b.X=X@T((sg*(L/2-D/2),0,s*.0011))@Rz(s); gwall(b,D,c,h,wm,r,tim=tim); barge(b,-D/2-over+.02,c+.02,h); b.box(0,-D/2-over+.04,h-.1,.05,.06,.22,'trim',.01)
    b.X=X; ridge(b,(-l,0,h+.035),(h_,0,h+.035),'tN',r); b.X=Matrix()
def dorms(b,X,s,L,c,h,wm,r,w=.44,t=.74): # 一排老虎窗；L 是沿屋簷的位置
    b.X=X@Rz(s); [dormer(b,x,c,t,h,w,'tN',wm,r) for x in L]; b.X=Matrix()
def bigab(b,X,s,x,c,h,w,wm,r,sh=None): # 正面的大山牆
    b.X=X@Rz(s); dormer(b,x,0,0,0,w,'tN',wm,r,pos=(-c*.88,prof(.88,h)-.04),dep=.95,hh=.46); b.X=Matrix()
def finial(b,x,y,z,k=1): b.cyl(x,y,z-.02,.06*k,.05,'stn',seg=14); b.cyl(x,y,z,.013*k,.46*k,'irn',seg=6,bev=0); b.sph(x,y,z+.1*k,.045*k,'brs'); b.box(x+.13*k,y,z+.28*k,.24*k,.014,.14*k,'red',.004)
def pyra(b,x,y,z,e,h,r,n=4,rot=0,rows=7): # 尖頂：n 面都鋪瓦，有屋脊
    q=e*math.tan(PI/n)
    for s in range(n): b.X=T((x,y,z))@Matrix.Rotation(rot+s*2*PI/n,4,'Z'); slope(b,q,e,h,'tN',r,hipf=q-.02,rows=rows,tw=.12)
    b.X=T((x,y,z)); R=e/math.cos(PI/n); [b.cyl(0,0,prof(1-i/rows,h)-.05,R*(1-i/rows)*.96,.1,'wd',seg=n,rot=rot+PI/n+(PI/2),bev=0) for i in range(rows)]
    for s in range(n): a=rot+(s+.5)*2*PI/n-PI/2; [ridge(b,(math.cos(a)*R*(1-i/rows),math.sin(a)*R*(1-i/rows),prof(1-i/rows,h)+.045),(math.cos(a)*R*(1-(i+1)/rows),math.sin(a)*R*(1-(i+1)/rows),prof(1-(i+1)/rows,h)+.045),'tN',r,.032,1) for i in range(rows)]
    b.X=Matrix()
def steep(b,S,U,h,D,rows,mat,z=0,d0=IN-.09,tw=1/7): # 沿著整群外圍的陡屋頂：內凹、外凸的轉角都跟著收
    slab(b,S,U,d0-.05,z-.02,.05,'trim'); e=lambda t:(d0+(D-d0)*t**.8,z+.03+h*t); r=random.Random(9)
    for i in range(rows): slab(b,S,U,e((i+1)/rows)[0]+.03,e(i/rows)[1]-.02,h/rows+.01,'wd')
    for i,j,s,lo,hi in edges(S,U):
        face(b,i,j,s,U); a,c=SIDE[s]; k=[-1 if o else 1 if (i+a+SIDE[v][0],j+c+SIDE[v][1]) in S else 0 for v,o in(((s+3)%4,lo),((s+1)%4,hi))]
        for q in range(rows):
            (y0,z0),(y1,z1)=e(q/rows),e((q+1)/rows); y=(y0+y1)/2; x0,x1=-U/2-k[0]*y,U/2+k[1]*y; n=max(1,round((x1-x0)/tw)); w=(x1-x0)/n; off=.5*(q%2)
            for v in range(n+(q%2)): x=x0+(v+.5-off)*w; u=w; x,u=(x+w/4,w/2) if off and v==0 else (x-w/4,w/2) if off and v==n else (x,w); tile(b,x,-U/2+y,(z0+z1)/2+.01,u*.97,math.hypot(y1-y0,z1-z0)*1.3,0,math.atan2(z1-z0,y1-y0)-.07,mat,r)
        for x,o in((-1,k[0]),(1,k[1])): # 轉角的脊瓦
            if o and (x>0 or o<0): [ridge(b,(x*(U/2+o*e(q/rows)[0]),-U/2+e(q/rows)[0],e(q/rows)[1]+.03),(x*(U/2+o*e((q+1)/rows)[0]),-U/2+e((q+1)/rows)[0],e((q+1)/rows)[1]+.03),mat,r,.03,1) for q in range(rows)]
    b.X=Matrix(); slab(b,S,U,D-.05,z+h+.01,.06,'trim')
def tree(b,x,y,z,s,r): b.tube([(x,y,z),(x+.01,y,z+.3*s)],.03*s,'wd',6); leaves(b,[(x+q[0]*.24*s,y+q[1]*.24*s,z+.46*s+q[2]*.22*s) for q in(Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1))).normalized()*r.uniform(.6,1) for _ in range(300))],r,'lvA',.05*s); leaves(b,[(x+q[0]*.26*s,y+q[1]*.26*s,z+.5*s+q[2]*.22*s) for q in(Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(.4,1))).normalized() for _ in range(130))],r,'lvB',.045*s); b.sph(x,y,z+.46*s,.19*s,'lvA',ico=2)
def tri(): return B(),B(),B(),random.Random(5)
def pair(): # 雙拼：一條長屋脊，中間一座共用的大山牆
    S={(0,0),(1,0)}; g,u,k,r=tri(); walls(g,S,2,'pair',1,r); walls(u,S,2,'pair',0,r); [iron(u,2,y,s,1.6) for s,y in((3,.055),(1,1.945))]; h=.9; c=1.08; X=T((2,1,0)); roof(k,X,3.86,1.86,h,'pA',r,tim=True)
    for s in(3,1): bigab(k,X,s,0,c,h,1.05,'pA',r); dorms(k,X,s,(-1.22,1.22),c,h,'pA',r)
    [chimney(k,2+v*1.35,1.28,.4,.86) for v in(-1,1)]; finial(k,2,1,h+.08); g.X=T((1,1,0))@Rz(3); ivyP(g,-.8,-.95,.12,.95,r,380,.15); g.X=Matrix(); return S,g,u,k
def row(): # 聯排：三戶各有顏色，階梯山牆朝街
    C=('pD','pA','pC'); S={(0,0),(1,0),(2,0)}; g,u,k,r=tri(); f=lambda i,j:C[i]; walls(g,S,2,'row',1,r,f); walls(u,S,2,'row',0,r,f)
    for i in range(3):
        x=2*i+1; h=(1.0,1.28,1.0)[i]; X=T((x,1,0)); FS.CU,o=1.0,FS.CU; k.X=X; poly(k,[(.97,0),(-.97,0),(0,h-.04)],-.8,.8,'wd')
        for s in(0,2): k.X=X@Rz(s); slope(k,.86,.98,h,'tN',r,rows=11)
        FS.CU=o; k.X=X; ridge(k,(0,-.86,h+.035),(0,.86,h+.035),'tN',r)
        for s in(3,1):
            k.X=X@Rz(s); n=6; q=(h+.12)/n
            for v in range(n):
                a=.985*(1-v/n)+.03; z=v*q; ops=[(0,z+.1 if v==0 else z,.32,q-.1 if v==0 else min(q,.42-q))] if v<2 else []; wall(k,.96,z,q+.002,ops,C[i],a,.13)
                w=.985/n+.02; [k.box(t*(a-w/2+.01),-.96+.065,z+q-.0,w+.05,.2,.045,'stn',.012) for t in(-1,1)]
            window(k,0,.96,.1,.32,.42 -.1 if 0 else q-.1+min(q,.42-q),r,'grn' if i%2 else 'red',True,True); k.cyl(0,-.97,h*.7,.095,.05,'stn','Y',seg=20,bev=.008); k.cyl(0,-.985,h*.7,.066,.05,'glw','Y',seg=20,bev=0); k.box(0,-1.014,h*.7-.066,.012,.01,.132,'trim',0); k.box(0,-.96+.065,h+.12,.24,.2,.05,'stn',.012); k.sph(0,-.96+.065,h+.23,.065,'brs')
        u.X=T((x,1,0))@Rz(3)
        if i==1: # 中間那戶的凸窗
            u.box(0,-1.02,.12,.86,.24,.16,'trim',.02); u.box(0,-1.02,.28,.8,.2,.44,'glw',0); [u.box(q*.13,-1.12,.28,.05 if q%2 else .03,.05,.44,'trim',.006) for q in range(-3,4)]; [u.box(q*.41,-1.02,.28,.05,.22,.44,'trim',.006) for q in(-1,1)]; u.box(0,-1.125,.54,.8,.03,.025,'trim',.004); u.box(0,-1.03,.71,.94,.3,.05,'cop',.012); [u.box(q*.3,-1.0,.0,.09,.18,.13,'stn',.02) for q in(-1,1)]
        else: iron(u,x,.055,3,1.5)
        u.X=Matrix()
    k.X=Matrix()
    for x in(2,4): k.box(x,1,0,.15,1.74,.36,'bk',.004); k.box(x,1,.36,.22,1.8,.05,'stn',.014); chimney(k,x,1.2,.36,.95,s=.3)
    return S,g,u,k
def corner(): # 轉角：兩翼在街角的圓塔會合
    S={(0,0),(1,0),(0,1)}; g,u,k,r=tri(); walls(g,S,2,'corner',1,r); walls(u,S,2,'corner',0,r); h=.84; c=1.07; [iron(u,x,y,s,1.4) for x,y,s in((3,.055,3),(.055,3,2),(3,1.945,1),(1.945,3,0))]
    slab(k,{(0,0)},2,IN-.1,-.02,.07,'trim'); A,D=T((2.44,1,0)),T((1,2.44,0))@Matrix.Rotation(PI/2,4,'Z'); roof(k,A,2.98,1.86,h,'pE',r,(0,1)); roof(k,D,2.98,1.86,h,'pE',r,(0,1))
    dorms(k,A,3,(.62,),c,h,'pE',r,.5); dorms(k,A,1,(-.75,),c,h,'pE',r,.5); dorms(k,D,3,(.75,),c,h,'pE',r,.5); dorms(k,D,1,(-.62,),c,h,'pE',r,.5); chimney(k,3.4,1.28,.4,.86); chimney(k,.7,3.4,.4,.86)
    x=y=.88; e=.8; q=e*math.tan(PI/8); k.cyl(x,y,.0,.8,1.0,'wd',seg=8,rot=PI/8,bev=0); k.cyl(x,y,-.02,.95,.11,'stn',seg=8,rot=PI/8,bev=.02); k.cyl(x,y,1.0,.98,.08,'trim',seg=8,rot=PI/8,bev=.02)
    for s in range(8): # 八面的塔：每面一扇窗，轉角有石柱
        k.X=T((x,y,s*.0007))@Matrix.Rotation(s*PI/4,4,'Z'); wall(k,e,.05,.97,[(0,.34,.32,.46)],'pE',q); window(k,0,e,.34,.32,.46,r,None,True,s%2==0); k.box(0,-e-.01,.92,2*q,.05,.05,'trim',.01); k.X=T((x,y,0))@Matrix.Rotation((s+.5)*PI/4,4,'Z'); k.box(0,-e/math.cos(PI/8)+.015,.08,.1,.09,.94,'stn',.014)
    k.X=Matrix(); pyra(k,x,y,1.07,1.02,1.2,r,8,0,9); finial(k,x,y,2.25); return S,g,u,k
def square(): # 社區住宅：四角塔樓，中間是屋頂花園
    S={(0,0),(1,0),(0,1),(1,1)}; g,u,k,r=tri(); walls(g,S,2,'square',1,r); walls(u,S,2,'square',0,r); [iron(u,x,y,s,1.8) for s,(x,y) in enumerate(((3.945,2),(2,3.945),(.055,2),(2,.055)))]; steep(k,S,2,.62,.56,6,'tN',tw=.135); Z=.66
    for s in range(4): k.X=T((2,2,0))@Rz(s); dormer(k,0,0,0,0,1.0,'tN','pY',r,pos=(-1.9,.08),dep=.7,hh=.46)
    for q in(-1,1):
        for w in(-1,1): # 塔樓
            x,y=2+q*1.5,2+w*1.5; k.X=Matrix(); k.box(x,y,.0,.62,.62,.9,'wd',0)
            for s in range(4): k.X=T((x,y,0))@Rz(s); wall(k,.41,.03,.88,[(0,.4,.28,.38)],'pY',.41,.08); window(k,0,.41,.4,.28,.38,r,None,True,(s+q)%2==0); [k.box(v*.39,-.415,.03,.07,.05,.86,'stn',.012) for v in(-1,1)]
            k.X=Matrix(); k.box(x,y,.88,.94,.94,.07,'trim',.014); pyra(k,x,y,.94,.55,.7,r,4,0,6); k.sph(x,y,1.68,.05,'brs')
    slab(k,S,2,.66,Z,.05,'lawn'); k.box(2,2,Z+.02,.44,2.6,.045,'stn',.01); k.box(2,2,Z+.02,2.6,.44,.046,'stn',.01); k.cyl(2,2,Z+.05,.46,.12,'stn',seg=30); k.cyl(2,2,Z+.1,.38,.08,'aqua',seg=30,bev=0); k.cyl(2,2,Z+.1,.06,.3,'stn',seg=14); k.cyl(2,2,Z+.36,.08,.07,'stn',r2=.24,seg=20); k.cyl(2,2,Z+.4,.2,.04,'aqua',seg=20,bev=0)
    for q in(-1,1):
        for w in(-1,1): tree(k,2+q*.74,2+w*.74,Z+.03,1,r); k.box(2+q*.4,2+w*1.02,Z+.06,.12,.34,.09,'wl',.01); bush(k,2+q*1.0,2+w*.34,Z+.06,.5,r,('flR','flW','flY','flP'),.1,.1)
    return S,g,u,k
def brickw(b,S,gnd,r): # 工廠外牆：磚柱、大鐵窗、石牆腳
    z=.1 if gnd else 0; I=IN if gnd else IN-.02; zb=.27 if gnd else 0; top=z+FH
    if gnd: stones(b,S,1,r)
    slab(b,S,1,I+.13,zb,top-zb,'coalF')
    for i,j,s,l,h,lo,hi in spans(S,1,I):
        face(b,i,j,s,1); H=.5-I; run(b,H,zb,top-zb,[] if gnd else [(0,.2,.6,.48)],'bw',l,h); gnd or iwin(b,H,.2,.6,.48,(i+j)%2==0)
        for q in((-1,1) if lo or l!=.5 else (1,)): b.box(q*.5,-H-.025,zb,.13,.12,top-zb-.1,'bw',.005); b.box(q*.5,-H-.035,top-.25,.18,.15,.05,'stn',.012); b.box(q*.5,-H-.035,zb,.17,.15,.1,'stn',.014)
        [b.box((v+.5)/8-.5,-H-.03,top-.15,.06,.08,.065,'bkS',.006) for v in range(8)]
    b.X=Matrix(); slab(b,S,1,I-.05,top-.09,.05,'bkS'); slab(b,S,1,I-.075,top-.045,.045,'stn')
def iwin(b,H,o,w,h,lit): # 工廠鐵窗：退進去的玻璃、細鐵格
    y=-H+.08; b.box(0,y+.02,o,w,.02,h,'glw' if lit else 'gl',0); [b.box((j/4-.5)*(w-.02),y,o,.024 if j in(0,4) else .012,.04,h,'irn',0) for j in range(5)]; [b.box(0,y,o+j*(h-.02)/3,w,.04,.022 if j in(0,3) else .012,'irn',0) for j in range(4)]; b.box(0,-H-.03,o-.05,w+.12,.13,.05,'stn',.012); n=7; [b.box(((j+.5)/n-.5)*(w+.1),-H-.012,o+h,(w+.1)/n-.008,.05,.09,'stn' if j==3 else 'bkS',.008) for j in range(n)]
# ---------- 切塊與拍攝 ----------
MASK={}
def masked(L,name,*a): # 只有中性色屋頂是白的
    if not MASK: MASK.update({0:MS.MASK[0],1:MS.MASK[1]})
    sp=os.environ.get('SPP'); os.environ['SPP']='8'; Q=[]
    for o in L[:1]:
        c=o.data.copy(); [c.materials.__setitem__(i,MASK[m.name in('tN','mN')]) for i,m in enumerate(c.materials)]; Q.append(put(c,*o.location))
    keep=[o for o in L if o.is_holdout]; [bpy.data.objects.remove(o) for o in L if not o.is_holdout] # 留著會和遮罩疊在一起
    snap(Q+keep,name+'_m',*a,nights=(0,)); os.environ['SPP']=sp or '96'
def piece(me,S,c,U,name,top,roof_=False,dark=False): # 和原本一樣切；接縫往前面那一塊多留一點
    if not want(name): return
    x,y=(c[0]+.5)*U,(c[1]+.5)*U; me=me.copy(); rest=[]
    for s,(a,d) in enumerate(SIDE):
        if (c[0]+a,c[1]+d) in S: k=U/2+(.03 if s in(0,3) else 0); me,o=split(me,(x+a*k,y+d*k,0),(a,d,0)); rest.append(o)
    if not len(me.polygons): return
    mk=lambda:[put(me,0,0)]+[(o:=put(q,0,0),setattr(o,'visible_camera',False))[0] for q in rest if len(q.polygons)]
    if roof_: masked(mk(),name,U,top,(x,y,0))
    snap(mk(),name,U,top,(x,y,0),nights=(0,) if dark else (0,1))
def build(name,fn):
    if not any(name.startswith(a[:len(name)]) for a in ARG.split(',')): return
    S,*L=fn(); L=[isles(renew(b.mesh('m'))) for b in L]; seen=set()
    for r in range(4):
        P={c:c for c in S}
        for _ in range(r): P={c:(-q[1],q[0]) for c,q in P.items()}
        mx,my=min(q[0] for q in P.values()),min(q[1] for q in P.values()); C={(q[0]-mx,q[1]-my) for q in P.values()}; key=tuple(sorted(C))
        if key in seen: continue
        seen.add(key); X=T(((0,2,2,0)[r],(0,0,2,2)[r],0))@T((-2*mx,-2*my,0))@Matrix.Rotation(r*PI/2,4,'Z')
        for me,lv,top in zip(L,'gur',(FH+.1,FH,2.7)):
            m=me.copy(); m.transform(X); [piece(m,C,c,2,f'{name}{r}_{c[0]}{c[1]}{lv}',top,lv=='r') for c in sorted(C)]
def tiled(f): # 沿用的舊零件：屋頂改成一排排瓦片
    old=B.prism; B.prism=lambda b,x,y,z,sx,sy,h,mat,axis='X',over=0:TS.tiled(b,x,y,z,sx,sy,h,'roofG' if mat=='teal' else mat,axis,over)
    try: return isles(renew(f()))
    finally: B.prism=old
def one(b): return isles(renew(b.mesh('k')))
def over(b,H,o,w,h,name,mask): # 疊在牆上的門窗：牆挖好洞當成鏤空，只留洞裡面和凸出來的東西
    if not want(name): return
    me=one(b); w_=B(); w_.X=T((0,0,OV*.0011))@Rz(OV); wall(w_,H,.0,1.1,[(0,o,w,h)],'pA',.6,.1); hole=w_.mesh('h')
    def mk(): q=put(hole,0,0); q.is_holdout=True; return [put(me,0,0),q]
    if mask: masked(mk(),name,1,1.0)
    snap(mk(),name,1,1.0)
OV=3
if __name__=='__main__':
    for n,f in(('pair',pair),('row',row),('corner',corner),('square',square)): build(n,f)
    has=lambda p:any(a.startswith(p) or p.startswith(a) for a in ARG.split(','))
    for p in 'kj':
        if not has(p): continue
        for m,S in masks():
            n=f'{p}_r{m}'
            if not want(n): continue
            b=B()
            if p=='k': steep(b,S,1,.5,.32,5,'tN'); slab(b,S,1,.36,.44,.16,'slt')
            else: # 工廠：低矮的鐵皮斜屋簷和女兒牆
                steep(b,S,1,.17,.26,2,'mN',d0=IN-.07,tw=.2); slab(b,S,1,.31,.16,.13,'slt'); slab(b,S,1,.24,.2,.06,'stn')
            piece(one(b),S,(0,0),1,n,.75,True,True)
        for gnd in(1,0):
            for m,S in fronts():
                n=f'{p}_{"ug"[gnd]}{m}'
                if want(n): b=B(); r=random.Random(4); (walls(b,S,1,'block',gnd,r) if p=='k' else brickw(b,S,gnd,r)); piece(one(b),S,(0,0),1,n,FH+.1)
    for i in range(8):
        if want(f'k_d{i}'): snap([put(tiled(lambda:deco(i)),0,0)],f'k_d{i}',1,.7)
    for k,n in(('smelt',3),('mine',3),('gear',2),('rubber',3),('tire',2),('bike',3)):
        if want(f'jm_{k}'): snap([put(tiled(lambda:mark(k)),0,0)],f'jm_{k}',n,2.9)
    for k,(wm,sh,dm,pm) in list(LOOK.items())+[('works',('bw','grn','grn','bw'))]:
        for s in(0,3):
            for d in(0,1):
                n=f'o_{k}{s}{"wd"[d]}'
                if not want(n): continue
                OV=s; b=B(); b.X=T((0,0,s*.0011))@Rz(s); H=.5-IN; r=random.Random(s+d); X=b.X.copy()
                if k=='works':
                    if d: o,w,h=.12,.62,.66; b.box(0,-H+.05,o,w,.04,h,'grn',0); [b.box(0,-H+.02,o+.03+.09*v,w-.02,.02,.06,'grn',.008) for v in range(7)]; b.box(0,-H+.01,o+.3,.16,.03,.03,'brs',.006); [b.box(q*(w/2+.045),-H-.02,o-.02,.09,.12,h+.03,'stn',.014) for q in(-1,1)]; b.box(0,-H-.02,o+h,w+.24,.13,.07,'stn',.014); b.box(0,-H-.2,.84,w+.24,.4,.03,'cop',.008,tilt=('X',.2)); [b.tube([(q*.38,-H,.74),(q*.38,-H-.34,.8)],.011,'irn',6) for q in(-1,1)]; b.box(0,-H-.1,.0,w+.14,.2,.13,'stn',.02); lantern(b,.43,-H-.06,.62)
                    else: o,w,h=.34,.6,.44; iwin(b,H,o,w,h,s==3)
                elif d: o,w,h=.27,.36,.6; fdoor(b,0,H,o,w,h,dm,r); b.X=X@T((0,-H,.93)); [b.tube([(q*.24,-.02,-.17),(q*.24,-.24,.0)],.018,'wd',6) for q in(-1,1)]; slope(b,.31,.34,.17,'tN',r,rows=3,tw=.13); b.box(0,-.33,-.03,.64,.03,.04,'trim',.006); b.X=X; lantern(b,.34,-H-.03,.68)
                else: o,w,h=.42,.32,.4; window(b,0,H,o,w,h,r,sh,True,s==3)
                b.X=Matrix(); over(b,H,o,w,h,n,d and k!='works')
    shoot([],'m')
