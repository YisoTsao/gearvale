"""精緻版的其他工坊：軋管坊、輪胎坊、銅線坊、車行、車廂坊，和三格寬的齒輪坊樓層。
用法 fine_works.py all [名稱開頭，可用逗號分開]，和 fine_sprites.py 一樣。沒改造型的招牌（輪胎、鋼管、單車、纜車車廂）沿用原本的零件，只換材質。"""
from fine_sprites import *
import fine_sprites as FS
OLD=dict(white='trim',timber='wd',wood='wl',woodD='wd',dark='irn',steel='stl',steelD='irn',stoneL='stn',conc='stnD',concD='stnD',copper='cop',must='brs',mustD='mst',teal='grn',glassW='glw',glass='gl',brick='bk',brickD='bkS',brickL='bkS',rubber='rub',coal='coalF',roofT='tR',roofG='tG',roofY='tY',roofB='tB',roofP='tP',slate='slt',wA='pA',wC='pC',wP='pP',wY='pY',terra='tR',lf='lvA',lf2='lvB',ivy='lvA',pink='flP',rock='stnD',trunk='wd',leaf1='lvB',leaf2='lvA',leaf1L='lvB',leaf2L='lvB',leaf1D='lvA',leaf2D='lvA')
def renew(me): # 舊零件的單色材質換成有紋理的
    for i,m in enumerate(me.materials):
        if m.name in OLD: me.materials[i]=MATS[OLD[m.name]]
    return me
# 牆、屋頂、木頭、百葉、遮陽棚、窗簾
CF=dict(gear=('pY','tY','wd','mst','clY','cloth'),tire=('pP','tP','plm','plm','clP','cloth'),wire=('pD','tR','wd','red',None,'cloth'),bike=('pA','tR','trim','red','clR','cloth'),cabin=('pA','tB','wd','blu',None,'clB'),tube=('pC','tG','grn','grn','clG',None))
FMat('clG',['#4FA08F'],.9,.2,40,.4,.05); FMat('bzz',['#3B8878'],.45,.2,30,.6,.08,metal=.3)
def awning(b,H,w,z,col):
    n=round(w/.2)//2*2+1
    for i in range(n): t=(i+.5)/n*w-w/2; m=col if i%2==0 else 'cloth'; b.box(t,-H-.19,z+.13,w/n,.42,.022,m,.004,tilt=('X',.42)); b.box(t,-H-.375,z,w/n,.018,.05,m,.003); b.cyl(t,-H-.3765,z+.001,w/n*.497,.018,m,'Y',seg=16,bev=0)
    [b.tube([(q*w*.48,-H,z-.05),(q*w*.48,-H-.36,z+.06)],.012,'irn',6) for q in(-1,1)]
def shopw(b,t,H,o,w,h,bar,goods,r): # 櫥窗：退進去的大玻璃、木框，窗台上擺商品
    y=-H+.075; b.box(t,y+.05,o,w,.02,h,'glw',0); n=max(2,round(w/.3)); [b.box(t+(j/n-.5)*(w-.028),y-.01,o,.028,.05,h,bar,.006) for j in range(n+1)]; b.box(t,y-.01,o+h*.7,w,.04,.022,bar,0); b.box(t,-H-.05,o-.06,w+.12,.16,.06,'wl',.012); b.box(t,-H-.02,o+h,w+.12,.08,.05,bar,.01); b.box(t,-H-.01,o-.16,w+.06,.05,.1,bar,.01)
    m=round(w/.2)
    for j in range(m):
        x=t+((j+.5)/m-.5)*w; R=r.uniform(.055,.075)
        if goods=='tire': b.torus(x,-H-.06,o+R+.01,R,.026,'rub','Y',seg=18)
        elif goods=='bike': b.torus(x,-H-.05,o+R+.02,R+.012,.012,'rub','Y',seg=18); [b.tube([(x-math.cos(a)*R,-H-.05,o+R+.02-math.sin(a)*R),(x+math.cos(a)*R,-H-.05,o+R+.02+math.sin(a)*R)],.004,'stl',4) for a in(0,PI/3,2*PI/3)]; b.sph(x,-H-.05,o+R+.02,.016,'red')
def grid(b,t,H,o,w,h,lit): # 鐵框大玻璃
    y=-H+.07; b.box(t,y+.03,o,w,.02,h,'glw' if lit else 'gl',0); [b.box(t+(j/3-.5)*(w-.03),y,o,.026 if j in(0,3) else .016,.05,h,'trim',.004) for j in range(4)]; [b.box(t,y,o+j*(h-.022)/3,w,.045,.024 if j in(0,3) else .016,'trim',.004) for j in range(4)]; b.box(t,-H-.025,o-.045,w+.08,.11,.045,'stn',.01)
def coil(b,H,y,z,R0): # 銅線捲，掛在右側牆面
    b.cyl(H+.05,y,z,.09,.26,'wd','X',bev=.01,seg=16); b.cyl(H+.04,y,z,R0+.06,.05,'wl','X',bev=.01,seg=28); [b.torus(H+.1+.045*v,y,z,R0*u,.024,'cop','X',seg=30) for v in range(4) for u in(.97,.8,.63)]; b.cyl(H+.25,y,z,R0*.5,.03,'wl','X',bev=.008,seg=20); b.cyl(H+.27,y,z,.05,.05,'irn','X',bev=.005,seg=10); [b.tube([(H+.27,y,z),(H+.27,y+math.cos(a)*R0*.46,z+math.sin(a)*R0*.46)],.012,'wd',5) for a in(.5,2.6,4.7)]
def shop(k,n,gnd):
    wm,rm,bm_,sh,aw,cu=CF[k]; b=B(); r=random.Random(len(k)*13+gnd+n); z=.1 if gnd else 0; H=n/2-(.125 if gnd else .07); zb=.27 if gnd else .02; top=z+FH; tim=bm_ in('wd','plm'); big=n==3
    if gnd: base(b,n,r)
    b.box(0,0,zb,2*H-.24,2*H-.24,top-zb,'wd',0); at(b,3)
    if k=='tube':
        for s in(3,0):
            at(b,s); w=2*H/3-.14; ops=[((i-1)*2*H/3,z+.24,w,.54) for i in range(3)]
            if s==0: ops=[ops[0],ops[2]]
            if gnd and s==3: ops[1]=(0,z+.06,w,.72)
            wall(b,H,zb if not gnd else .27,top-zb,ops,wm)
            for i,(t,o,w,h) in enumerate(ops):
                if h>.6: b.box(t,-H+.05,o,w,.04,h,'bzz',0); [b.box(t,-H+.025,o+.03+.075*j,w-.02,.02,.05,'bzz',.008) for j in range(9)]; b.box(t,-H+.02,o+.32,.16,.03,.03,'brs',.006); lantern(b,t+w/2+.05,-H-.05,.62); b.box(t,-H-.1,.0,w+.12,.2,.14,'stn',.02)
                else: grid(b,t,H,o,w,h,(i+s+gnd)%2==0)
            for t in(-1,-.333,.333,1):
                b.box(t*(H-.01),-H-.02,zb,.085,.08,top-zb,'grn',.01); [b.sph(t*(H-.01)+u*.022,-H-.062,zb+.1+.16*j,.009,'brs',ico=1) for u in(-1,1) for j in range(4)]; b.box(t*(H-.01),-H-.03,zb,.13,.11,.06,'irn',.01)
                [beamz(b,t*(H-.01)+u*.04,top-.26,t*(H-.01)+u*.17,top-.1,-H-.03,.025,.03,'grn') for u in(-1,1) if abs(t*H+u*.17)<H]
            b.box(0,-H-.03,top-.1,2*H+.1,.1,.085,'grn',.012); [b.box((j/12*2-1)*H,-H-.085,top-.075,.03,.02,.03,'brs',.004) for j in range(13)]
        if gnd: at(b,3); awning(b,H,2*H/3,z+.8,'clG')
        b.X=Matrix(); emblem(b,k,H,z+.02,1); b.box(H+.05,0,z+.78,.1,1.2,.06,'brs',.01)
    else:
        m=n+1
        if gnd: # 店面
            ops=dict(gear=[(-.53,.27,.38,.6),(.3,.36,.92,.42)],tire=[(-.53,.27,.38,.6),(.3,.36,.92,.42)],bike=[(-.72,.36,.98,.42),(.2,.27,.42,.62),(.93,.36,.64,.42)],wire=[(-.44,.27,.42,.62),(.44,.42,.34,.4)],cabin=[(-1.0,.42,.36,.4),(0,.27,1.06,.64),(1.0,.42,.36,.4)])[k]
        else: ops=[((i-(m-1)/2)*(2*H/m),.3,.3,.4) for i in range(m)]
        wall(b,H,zb,top-zb,ops,wm); tim and frame(b,H,zb-.01,top-zb,2 if gnd and not big else m,r,mat=bm_,mid=0 if gnd else .24)
        for i,(t,o,w,h) in enumerate(ops):
            if w>1: # 對開大門
                b.box(t,-H+.08,o,w,.03,h,'wd',0); [b.box(t+q*(w/4),-H+.05,o,w/2-.02,.04,h-.02,'grn',.008) for q in(-1,1)]; [b.box(t+q*w/4,-H+.02,o+h*.52,w/2-.14,.03,h*.34,'glw',0) for q in(-1,1)]; [b.box(t+q*w/4+v*.1,-H+.005,o+h*.52,.014,.012,h*.34,'trim',0) for q in(-1,1) for v in(-.6,.6)]; [b.box(t+q*w/4,-H+.02,o+h*u,w/2-.06,.02,.03,'irn',.004) for q in(-1,1) for u in(.12,.42,.92)]; [b.sph(t+q*.05,-H+.01,o+h*.36,.022,'brs') for q in(-1,1)]
                [b.box(t+q*(w/2+.045),-H-.02,o,.09,.12,h+.03,'wd',.012) for q in(-1,1)]; b.box(t,-H-.03,o+h,w+.26,.14,.08,'wd',.015); b.box(t,-H-.09,.05,w+.2,.18,.2,'stn',.02); [lantern(b,t+q*(w/2+.17),-H-.03,.66) for q in(-1,1)]
            elif h>.55: fdoor(b,t,H,o,w,h,{'gear':'mst','tire':'plm','bike':'red','wire':'grn'}[k],r); aw is None and lantern(b,t+.32,-H-.03,.68)
            elif w>.5: shopw(b,t,H,o,w,h,bm_ if tim else 'red',k,r)
            else: window(b,t,H,o,w,h,r,sh,not(k=='bike'),(i+gnd)%2==0,True,cu)
        if aw and gnd: awning(b,H,2*H+.1,.77,aw)
        if k=='cabin' and not gnd: [beamz(b,(i-1.5)*2*H/m+q*.3,zb+.07,(i-1.5)*2*H/m+q*.18,zb+.24,-H-.014,.04,.04) for i in range(4) for q in(-1,1)]
        if not gnd and k in('wire','cabin'): # 雕花木陽台
            b.box(0,-H-.17,.05,2*H*.97,.34,.05,'wl',.01); c=n*9; [b.box((j/c*2-1)*H*.95,-H-.32,.1,.042,.018,.22,'wl',.006) for j in range(c+1)]; b.box(0,-H-.32,.31,2*H*.97,.05,.04,'wd',.01); [b.box((j/n*2-1)*H*.95,-H-.32,.05,.06,.06,.33,'wd',.01) for j in range(n+1)]; [b.tube([((j/n*2-1)*H*.95,-H,-.17),((j/n*2-1)*H*.95,-H-.28,.05)],.028,'wd',6) for j in range(n+1)]; [bush(b,((j+.5)/n*2-1)*H*.95,-H-.34,.2,.44,r,('flR','flW','flY'),.07,.1) for j in range(n)]
        if not gnd and k=='bike': # 鍛鐵陽台
            b.box(0,-H-.17,.06,2*H*.97,.32,.05,'stn',.014); b.box(0,-H-.31,.36,2*H*.97,.03,.026,'irn',.006); b.box(0,-H-.31,.14,2*H*.97,.02,.018,'irn',0); [b.box((j/40*2-1)*H*.96,-H-.31,.1,.012,.012,.27,'irn',0) for j in range(41)]; [b.torus(((j+.5)/10*2-1)*H*.96,-H-.312,.26,.05,.007,'irn','Y',seg=14) for j in range(10)]; [b.box(q*H*.96,-H-.16,.36,.024,.3,.024,'irn',0) for q in(-1,1)]; [bush(b,(j-1)*.86,-H-.33,.16,.42,r,('flR','flW'),.08,.1) for j in range(3)]; [b.box(q*.9,-H-.09,-.06,.07,.18,.12,'stn',.02) for q in(-1,0,1)]
        at(b,0); wall(b,H,zb,top-zb,[],wm)
        if tim:
            frame(b,H,zb-.01,top-zb,n if k=='wire' else m,r,mid=0,mat=bm_); [beamz(b,q*H*.94,zb+.08,q*H*.5,top-.14,-H-.012,.05,.045,bm_) for q in(-1,1)]
        else: # 轉角石
            for s in(3,0):
                at(b,s)
                for q in(-1,1):
                    for j in range(6): w=.17 if j%2 else .11; b.box(q*(H-w/2+.012),-H-.004,zb+.01+j*(top-zb-.07)/6,w+.02,.05,(top-zb-.07)/6-.012,'stn',.014)
        if k=='gear': at(b,0); b.box(-.17,-H-.03,z+.4,.1,.06,.08,'irn',.01); b.box(.36,-H-.03,z+.56,.1,.06,.08,'irn',.01)
        b.X=Matrix(); s=1.3 if big else 1
        if k in('tire','bike'): emblem(b,k,H+.01,z+.06,s)
        if k=='wire': [coil(b,H,y,z+q,R0) for y,q,R0 in(((-.42,.44,.25),(.42,.5,.21)) if not big else ((-.82,.44,.27),(0,.5,.22),(.82,.44,.27)))]; b.tube([(H+.16,-.2,z+.36),(H+.2,0,z+.24),(H+.16,.24,z+.4)],.014,'cop',6)
        if k=='cabin': b.box(H+.3,0,z+.84,.62,.09,.07,'wd',.012); [gond(b,H+.34,q*.62,z+.1,m_,.72) for q,m_ in((-1,'mst'),(1,'red'))]; [b.tube([(H+.34,v*.62,z+.6),(H+.34,v*.62,z+.85),(H,v*.62,z+.85)],.026,'irn',6) for v in(-1,1)]; b.tube([(H,0,z+.5),(H+.55,0,z+.84)],.03,'wd',6)
    for s in(3,0):
        at(b,s); b.box(0,-H-.005,0,2*H+.04,.06,.05,bm_,.01) if not gnd else None
        if not gnd and k!='tube': c=round(n*4.5); [b.box(((j+.5)/c*2-1)*H,-H,-.055,.055,.11,.075,bm_ if tim else 'stn',.01) for j in range(c)]
    b.X=Matrix(); b.box(0,0,top-.06,2*H+.05,2*H+.05,.05,bm_,.01)
    if gnd and k in('wire','cabin'): at(b,0); b.box(-H+.25,-H-.08,.05,.3,.18,.17,'wl',.012); [b.torus(-H+.17+.08*j,-H-.08,.24,.05,.016,'cop',seg=16) for j in range(3)]; b.X=Matrix()
    return renew(b.mesh('w'))
def shopR(k):
    wm,rm,bm_,sh,aw,cu=CF[k]; n=3 if k in('bike','cabin') else 2; b=B(); r=random.Random(len(k)*7); w=n-.14
    if k=='tube': # 三道鋸齒屋頂，前坡開天窗
        b.box(0,0,-.05,w+.1,w+.1,.08,'trim',.014); D=w/3; h=.52; L=w/2
        for i in range(3):
            y0=(i-1)*D-D/2; y1=y0+D; yr=y0+D*.5; P=[(y0,.03),(yr,h),(y1,.03)]
            b.X=Matrix.Rotation(PI/2,4,'Z')@Matrix.Diagonal((1,-1,1,1)); poly(b,[(y,z) for y,z in P],-L+.02,L-.02,wm); b.X=Matrix()
            for q,d in((0,yr-y0),(PI,y1-yr)): b.X=Matrix.Translation((0,yr,0))@Matrix.Rotation(q,4,'Z'); FS.CU,CU0=1,FS.CU; slope(b,L+.05,d,h,rm,r,rows=5,tw=.135); FS.CU=CU0
            b.X=Matrix(); ridge(b,(-L-.05,yr,h+.03),(L+.05,yr,h+.03),rm,r,.04); q=math.atan2(h,yr-y0); d=yr-y0
            for j in(-1,0,1): # 天窗：鐵框、三片玻璃，順著屋面斜放
                b.X=Matrix.Translation((j*w/3,yr-d*.5,h*.5+.075))@Matrix.Rotation(q,4,'X'); g=math.hypot(d,h)*.62; b.box(0,0,-.03,.46,g,.05,'trim',.01); [b.box((v-1)*.138,0,.0,.122,g-.07,.028,'glw' if (i+j)%2 else 'gl',0) for v in range(3)]; b.box(0,0,.012,.42,.014,.024,'trim',0)
            b.X=Matrix()
            for e in(-1,1): [b.tube([(e*(L+.03),p[0],p[1]+.02),(e*(L+.03),q_[0],q_[1]+.02)],.024,'trim',6) for p,q_ in((P[0],P[1]),(P[1],P[2]))]
            b.cyl(L-.0,(y0+y1)/2-.06,.2,.07,.05,'trim','X',seg=18,bev=.008); b.cyl(L+.012,(y0+y1)/2-.06,.2,.05,.05,'glw','X',seg=18,bev=0)
        for x in(-.55,.55): b.cyl(x,.62,.12,.085,.62,'stl',seg=20,bev=.006); [b.torus(x,.62,q,.088,.012,'irn',seg=20) for q in(.4,.6)]; b.cyl(x,.62,.76,.15,.1,'irn',r2=.03,seg=20,bev=.004); [b.tube([(x+math.cos(a)*.08,.62+math.sin(a)*.08,.72),(x+math.cos(a)*.1,.62+math.sin(a)*.1,.79)],.008,'irn',4) for a in(.5,2.1,3.7,5.3)]
        b.X=Matrix(); return renew(b.mesh('r'))
    h=.9 if n==2 else 1.12; c=w/2+.15; tn=12 if n==2 else 16; b.box(0,0,-.05,w+.06,w+.06,.05,bm_,.01); b.X=Matrix.Rotation(PI/2,4,'Z'); poly(b,gableP(c-.02,h-.03)[::-1],-w/2+.12,w/2-.12,'wd')
    for s in(3,1): at(b,s); slope(b,w/2+.14,c,h,rm,r,rows=tn); gutter(b,w/2+.12,-c-.015,.03)
    at(b,0); gwall(b,w,c,h,wm,r,tim=k!='bike'); barge(b,-w/2-.12,c+.02,h,mat='trim'); b.box(0,-w/2-.1,h-.1,.05,.06,.22,'trim',.01)
    if k=='bike': b.box(0,-w/2-.01,-.02,w,.05,.075,'stn',.01); b.cyl(0,-w/2-.02,h*.5,.21,.05,'red','Y',seg=30,bev=.01); b.cyl(0,-w/2-.045,h*.5,.17,.04,'trim','Y',seg=30,bev=0); b.cyl(0,-w/2-.06,h*.5,.12,.04,'glw','Y',seg=30,bev=0); b.box(0,-w/2-.085,h*.5-.12,.016,.01,.24,'trim',0); b.box(0,-w/2-.085,h*.5-.008,.24,.01,.016,'trim',0)
    b.X=Matrix(); ridge(b,(-w/2-.14,0,h+.035),(w/2+.14,0,h+.035),rm,r); at(b,3)
    if k=='tire': # 屋頂平台上疊著一落輪胎
        dormer(b,-.45,c,.74,h,.44,rm,wm,r); x,y=.36,-.5; Z=prof(.5/c,h); b.box(x,y,Z-.25,.56,.5,.32,'plm',.012); b.box(x,y,Z+.06,.62,.56,.035,'wl',.01); b.X=b.X@Matrix.Translation((x,y,Z+.09)); [(b.torus(.015*(j%2),0,.075+.135*j,.2,.074,'rub',seg=26),[b.box(math.cos(a)*.27,math.sin(a)*.27,.05+.135*j,.03,.02,.05,'rub',.004,rot=a) for a in[v*PI/9 for v in range(18)]]) for j in range(3)]; b.X=Matrix(); chimney(b,-.57,.24,.4,.86)
    if k=='wire': dormer(b,.1,c,.72,h,.56,rm,wm,r,hh=.38); b.X=Matrix(); b.box(-.52,.2,.35,.28,.28,.85,'stn',.02); [b.box(-.52+u*.1,.2-.145,.45+.13*j,.13,.02,.1,'stnD',.01) for j in range(6) for u in((-.5,.7) if j%2 else (.1,))]; b.box(-.52,.2,1.18,.38,.38,.06,'stn',.014); [b.box(-.52+u*.12,.2+v*.12,1.24,.05,.05,.1,'stnD',.006) for u in(-1,1) for v in(-1,1)]; b.box(-.52,.2,1.33,.36,.36,.035,'stn',.01)
    if k=='bike': # 中央大山牆，掛一個真的會反光的大車輪
        [dormer(b,v*.98,c,.78,h,.46,rm,wm,r) for v in(-1,1)]; y=-c*.8; dormer(b,0,0,0,0,.82,rm,wm,r,pos=(y,prof(.8,h)),dep=.95,hh=.5,fl=False); X=b.X.copy(); b.X=X@Matrix.Translation((0,y-.07,prof(.8,h)+.32)); b.torus(0,0,0,.27,.034,'rub','Y',seg=32); b.torus(0,0,0,.235,.012,'stl','Y',seg=32); [b.tube([(0,.01,0),(math.cos(a)*.235,0,math.sin(a)*.235)],.006,'stl',4) for a in[v*PI/8 for v in range(16)]]; b.cyl(0,.0,0,.045,.08,'red','Y',seg=14,bev=.006); b.X=Matrix()
        chimney(b,-.9,.3,.5,.92); [(b.cyl(v*w*.44,0,h+.02,.014,.5,'trim',seg=6,bev=0),b.box(v*w*.44+.14,0,h+.33,.26,.014,.16,'clY' if v<0 else 'grn',.004),b.sph(v*w*.44,0,h+.53,.025,'brs')) for v in(-1,1)]
    if k=='cabin': # 兩扇大老虎窗和小鐘樓
        [dormer(b,v*.84,c,.74,h,.6,rm,wm,r,hh=.38) for v in(-1,1)]; b.X=Matrix(); T=.62; z=h*.72; b.box(0,0,z,.66,.66,T,wm,.006); e=.47
        for s in(3,0):
            at(b,s); q=.33; [b.box(v*q,-q,z,.075,.075,T,'wd',.01) for v in(-1,1)]; b.box(0,-q-.005,z+T-.08,.7,.05,.07,'wd',.01); b.box(0,-q-.005,z+.2,.66,.04,.05,'wd',.01); b.box(0,-q-.01,z+.26,.34,.03,.28,'trim',.008); b.box(0,-q-.02,z+.285,.28,.03,.23,'glw',0); b.box(0,-q-.04,z+.285,.016,.012,.23,'trim',0); b.box(0,-q-.04,z+.4,.28,.012,.014,'trim',0)
        for s in range(4): b.X=Matrix.Translation((0,0,z+T))@Matrix.Rotation((s+1)*PI/2,4,'Z'); slope(b,e,e,.58,rm,r,hipf=e-.02,rows=7,tw=.12)
        b.X=Matrix.Translation((0,0,z+T)); [b.box(0,0,prof(1-i/7,.58)-.05,2*e*(1-i/7)-.04,2*e*(1-i/7)-.04,.1,'wd',0) for i in range(7)]
        for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)): [ridge(b,(sx*e*(1-i/7),sy*e*(1-i/7),prof(1-i/7,.58)+.045),(sx*e*(1-(i+1)/7),sy*e*(1-(i+1)/7),prof(1-(i+1)/7,.58)+.045),rm,r,.034,1) for i in range(7)]
        b.sph(0,0,.62,.055,'brs'); b.cyl(0,0,.64,.012,.4,'irn',seg=6,bev=0); b.box(.14,0,.86,.26,.014,.15,'red',.005); b.X=Matrix(); b.box(-1.0,.5,.4,.28,.28,1.02,'stn',.02); [b.box(-1.0+u*.1,.5-.145,.5+.13*j,.13,.02,.1,'stnD',.01) for j in range(7) for u in((-.5,.7) if j%2 else (.1,))]; b.box(-1.0,.5,1.4,.38,.38,.06,'stn',.014); b.box(-1.0,.5,1.46,.22,.22,.05,'coalF',.01)
    b.X=Matrix(); return renew(b.mesh('r'))
W=[]
for k,n in(('tube',2),('tire',2),('wire',2),('bike',3),('cabin',3)): W+=[(f'g_{k}',n,FH+.1,lambda k=k,n=n:[put(shop(k,n,1),0,0),eave(n+.02,FH+.1)]),(f'u{n}_{k}',n,FH,lambda k=k,n=n:[put(shop(k,n,0),0,0),eave(n+.14)]),(f'r_{k}',n,1.5 if n==2 else 2.4,lambda k=k:[put(shopR(k),0,0)])]
for k in('gear','tube','tire','wire'): W+=[(f'u3_{k}',3,FH,lambda k=k:[put(shop(k,3,0),0,0),eave(3.0)])]
if __name__=='__main__': shoot(W,'w')
