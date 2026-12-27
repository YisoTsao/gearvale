# 開場三格漫畫的場景；由 cast_sprites.py 執行，共用那邊的工具
def mount(x,y,r,h,sd,m='rock',snow=.45):
    b=B(); rr=random.Random(sd); n=11; bm=bmesh.new(); rings=[]
    for k in range(7): t=k/6; rings.append([bm.verts.new((math.cos(a:=i*2*PI/n)*r*(1-t)**.85*rr.uniform(.84,1.16),math.sin(a)*r*(1-t)**.85*rr.uniform(.84,1.16),h*t+rr.uniform(-.05,.05)*h*(0<k<6))) for i in range(n)])
    for A,C_ in zip(rings,rings[1:]): [bm.faces.new((A[i],A[(i+1)%n],C_[(i+1)%n],C_[i])) for i in range(n)]
    bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); i0,i1=b.mi(m),b.mi('snow'); me=bpy.data.meshes.new('t')
    for f in bm.faces: f.material_index=i1 if f.calc_center_median().z>h*(1-snow)+rr.uniform(-.08,.08)*h else i0
    bm.to_mesh(me); bm.free(); b.bm.from_mesh(me); return put(b.mesh('mt'),x,y,-.02)
def ground(m,z=0): b=B(); b.box(0,0,-.1+z,90,90,.1,m,0); return put(b.mesh('gd'),0,0)
def who(d,f,x,y,rot,arms=None,s=1): b=B(); PP.walker(b,d,f,0,arms); return put(b.mesh('w'),x,y,0,rot,s)
def cast_(n,x,y,rot,look=0,arms=None,f=8,t=1,s=1): b=B(); h=body(b,n,f,look,arms); t and tools(b,n,h); return put(b.mesh('c'),x,y,0,rot,s)
def lit(on): # 窗戶的燈
    for n,e in(('glassW',.7),): q=next(k for k in MATS[n].node_tree.nodes if k.type=='BSDF_PRINCIPLED'); q.inputs['Emission Strength'].default_value=e if on else 0; q.inputs['Base Color'].default_value=srgb('#FFCF70' if on else '#5E7480')
def house(k,x,y,fl=1,rot=0): n=3 if k in('smelt','bike') else 2; L=[put(floor(n,k,1),x,y,0,rot)]+[put(floor(n,k,0),x,y,.1+FH*i,rot) for i in range(1,fl)]; return L+[put(roof(n,k),x,y,.1+FH*fl,rot)]
def shot3(L,n): sc.render.film_transparent=False; pic(L,n,1200,900,110)
def panel1(): # 纜車斷了
    go.hide_render=True; lit(0); light((-.9,-.5,.62),2.6,(1,.74,.6),(.44,.52,.74),.85); r=random.Random(8); L=[ground('snow')]
    L+=[mount(-20,9,7,6.4,3),mount(-24,19,8,8.2,5),mount(-14,20,6,5.4,9),mount(-27,4,8,7.4,12),mount(-8,25,7,6.2,14)]
    L+=[put(pylon(3.6),-2.6,1.7,0,.5)]
    L+=[put(NT.tree('snowpine',i*5+1),x,y,0,i,s) for i,(x,y,s) in enumerate(((-4.4,-1.6,1.3),(-6.4,.4,1.5),(-5.4,4.6,1.4),(-4.2,4.4,1.2),(-8,3.4,1.6),(-1.6,3.9,1.1),(-6.6,-2.8,1.5)))]
    b=B(); b.tube([(-2.6+.1,1.3,3.74),(-5.4,3.4,3.7),(-9,6.4,4.0),(-15,11,5.2)],.024,'dark',6); b.tube([(-2.6,1.28,3.74),(-2.3,1.0,3.3),(-2.12,.85,2.5),(-2.05,.8,1.5),(-1.9,.74,.7),(-1.62,.62,.2),(-1.2,.5,.06),(-.9,.62,.05)],.024,'dark',6); [b.tube([(-.92,.62,.05),(-.8+.03*k,.62+.05*(k-1),.1+.03*k)],.008,'steelD',4) for k in range(3)]; L.append(put(b.mesh('cb'),0,0))
    b=B(); b.X=Matrix.Translation((.05,.15,-.1))@Matrix.Rotation(.42,4,'Z')@Matrix.Rotation(.3,4,'X')@Matrix.Rotation(-.16,4,'Y'); gond(b,0,0,0,'red',1.2); b.tube([(0,0,.76),(.05,0,.95),(.18,.02,1.02)],.036,'dark',8); b.box(0,0,.76,.7,.5,.07,'snow',.03); b.X=Matrix(); [b.sph(.05+math.cos(a)*r.uniform(.5,.7),.15+math.sin(a)*r.uniform(.45,.6),-.02,r.uniform(.12,.22),'snow',(1.3,1.1,.6),ico=2) for a in[i*.55 for i in range(12)]]; L.append(put(b.mesh('gn'),0,0))
    b=B(); [b.sph(r.uniform(-4,2.5),r.uniform(-2.6,3),-.03,r.uniform(.1,.24),'snow' if i%3 else 'rock',(1.4,1.1,.55),ico=1 if i%3==0 else 2,jit=.1 if i%3==0 else 0,seed=i) for i in range(26)]; L.append(put(b.mesh('s'),0,0))
    L.append(cast_('shi',1.12,-.5,2.9,.5,(((-.03,-.095),(.02,-.17,.09)),((-.03,-.095),(.02,-.17,.09)))))
    aim((-1.0,.75,1.42),-42,7,8.2,48); shot3(L,'story1')
def panel2(): # 年輕人離開
    go.hide_render=True; lit(0); light((-.95,.25,.42),2.5,(1,.68,.46),(.62,.6,.68),.75); L=[ground('leaf1D')]
    b=B(); b.box(0,0,0,26,1.5,.03,'dirt',.01); b.box(-2.2,2.6,0,1.2,3.9,.025,'dirt',.01); L.append(put(b.mesh('rd'),0,0))
    L+=house('h0',-4.1,2.2)+house('h2',-.3,2.4,2)+house('tube',2.6,2.5)+house('h1',-6.6,2.4,2)+house('gear',5.4,2.6)
    L+=[put(lamp(),x,.98,0) for x in(-2.9,1.3,4.1)]+[put(NT.tree(k,i*3+1),x,y,0,i,s) for i,(k,x,y,s) in enumerate((('leaf2',-2.3,4.6,1.2),('leaf1',1.2,4.9,1.3),('leaf3',4.2,5,1.2),('leaf2',7.4,3.4,1.3),('leaf1',-9,4,1.3),('leaf1',-5.5,5,1.2)))]
    d=PP.FOLK; bag=lambda x,y,m: (lambda b:(b.box(0,0,.03,.1,.26,.2,m,.02),b.box(0,0,.03,.105,.03,.2,'tKhaki',.004),b.tube([(0,-.05,.23),(0,-.04,.27),(0,.04,.27),(0,.05,.23)],.009,'dark',5),L.append(put(b.mesh('bg'),x,y,.0,PI/2)))[0])(B())
    L+=[who(d[4],1,2.0,-.1,0,None,1.12),who(d[3],4,1.2,.25,0,None,1.12),who(d[9],5,.45,-.2,0,None,1.12),who(PP.KID[1],2,2.75,.2,0,None,1.12)]; bag(2.02,-.32,'tBrown'); bag(.47,-.42,'tRed'); bag(1.22,.02,'tNavy')
    L.append(cast_('di',-1.25,.35,-.12,0,(((.0,-.1),(.05,-.19)),((.03,.0),(.05,.13,.2))),t=0,s=1.1)); L.append(cast_('ling',-1.75,-.1,0,.1,(((.0,-.1),(.05,-.19)),((.0,-.1),(.05,-.19))),t=0,s=1.1))
    b=B(); b.box(-2.55,.85,0,.05,.05,.62,'timber',.01); b.box(-2.55,.82,.42,.5,.03,.24,'wood',.01); L.append(put(b.mesh('sg'),0,0))
    aim((.25,.75,.98),-70,10,7.4,46); shot3(L,'story2')
def panel3(): # 溫伯請你來
    go.hide_render=True; lit(1); light((.55,-.95,1.05),3.9,(1,.93,.8),(.56,.78,1),.85); L=[ground('leaf1')]
    b=B(); b.box(0,1.2,0,9,7.4,.04,'stoneL',.01); r=random.Random(2); [b.box(-4.2+.62*i+(j%2)*.3,-2.2+.52*j,.035,.56,.46,.012,'conc' if r.random()<.6 else 'white' if r.random()<.2 else 'stoneL',.01) for i in range(14) for j in range(14)]; L.append(put(b.mesh('pz'),0,0))
    L+=[put(hall(1),-.4,4.3,0)]+house('h0',-4.4,4.4,2)+house('h3',3.4,4.6)+house('h2',5.9,4.6,2); L+=[put(fount(),2.35,1.75,.03,0,.9),put(geart(0),2.35,1.75,.03,0,.9)]
    L+=[put(lamp(),x,y,.04) for x,y in((-2.6,1.6),(.9,2.2))]+[put(NT.tree(k,i*3+1),x,y,0,i,s) for i,(k,x,y,s) in enumerate((('pink',-2.7,5.6,1.2),('leaf1',2.0,6.6,1.4),('leaf2',-6.6,3.2,1.3),('leaf3',4.6,7.2,1.4),('leaf1',-4.6,7.4,1.5),('pink',4.6,2.9,1.0)))]
    L.append(cast_('wen',-.36,-1.2,-1.45,.0,(((.03,-.08),(.15,-.05,.05)),((.035,-.085),(.12,.0,.16))),s=1.12)); L.append(cast_('ling',.5,-1.05,-1.75,0,s=1.12)); L.append(cast_('di',1.2,-.45,-1.9,0,s=1.1)); L.append(cast_('shi',-1.2,-.5,-1.2,0,s=1.12))
    aim((.02,-.55,.72),-88,7,4.7,48); shot3(L,'story3')
def do_story(): [f() for i,f in enumerate((panel1,panel2,panel3)) if not ONE or ONE==str(i+1)]
