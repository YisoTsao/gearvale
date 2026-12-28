"""精緻版建築：四種民宅（含轉向）、齒輪坊、熔鐵坊；共用的材質和零件也在這裡。每張圖另外算一張夜間的燈光圖（名稱^）。
其他工坊在 fine_works.py，融合後的住宅和工廠在 fine_merge.py。
用法 fine_sprites.py all [名稱開頭，可用逗號分開]，輸出到 art-raw/fine，再跑 tools/pack_fine.py。

和 town_sprites.py 的差別：窗戶真的往牆裡凹、屋瓦一片一片鋪、牆面和木頭有材質紋理、縫隙會積灰、屋簷會在牆上投影。
"""
import sys,os
ARG=sys.argv[2] if len(sys.argv)>2 else ''; sys.argv=[sys.argv[0],'x','']
from town_sprites import *
import town_sprites as TS
base_loc=TS.base; S_=float(os.environ.get('FINE',1.5)); PP=PPU*S_; DRAFT=os.environ.get('DRAFT'); OUT=os.path.normpath(H+'/../../art-raw/fine'+('-draft' if DRAFT else ''))+'/'; os.makedirs(OUT,exist_ok=True); go.hide_render=True; FM={} # DRAFT=1：打草稿，只拍白天、另外放
TS.B.prism=TS._prism; VIS=[3,0]; EMIT=[] # (材質節點, 白天強度, 晚上強度)
# ---------- 材質 ----------
def FMat(name,cols,rough=.7,bump=.0,scale=14,dirt=.55,vary=.12,tex=None,metal=0,coat=0,low=0):
    """cols：一到三個顏色，每一片各自隨機挑；dirt：縫隙的髒汙；low：牆腳受潮的深淺"""
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; N=lambda t:nt.nodes.new('ShaderNode'+t); K=nt.links.new; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED')
    g=N('NewGeometry'); cr=N('ValToRGB'); cr.color_ramp.interpolation='LINEAR'; E=cr.color_ramp.elements; cols=[cols] if isinstance(cols,str) else cols
    for i,c in enumerate(cols):
        e=E[i] if i<2 else E.new(i/(len(cols)-1)); e.position=i/max(1,len(cols)-1); e.color=srgb(c)
    if len(cols)==1: E[1].color=srgb(cols[0])
    K(g.outputs['Random Per Island'],cr.inputs[0]); col=cr.outputs[0]; hgt=None
    if tex=='brick':
        s=N('SeparateXYZ'); K(g.outputs['Position'],s.inputs[0]); a=N('Math'); K(s.outputs[0],a.inputs[0]); K(s.outputs[1],a.inputs[1]); c=N('CombineXYZ'); K(a.outputs[0],c.inputs[0]); K(s.outputs[2],c.inputs[1])
        t=N('TexBrick'); K(c.outputs[0],t.inputs['Vector']); t.inputs['Scale'].default_value=1; t.inputs['Brick Width'].default_value=.19; t.inputs['Row Height'].default_value=.072; t.inputs['Mortar Size'].default_value=.008; t.inputs['Mortar Smooth'].default_value=.3; t.inputs['Color1'].default_value=srgb(cols[0]); t.inputs['Color2'].default_value=srgb(cols[-1]); t.inputs['Mortar'].default_value=srgb('#C9A487'); t.inputs['Bias'].default_value=-.1; col=t.outputs['Color']; hgt=t.outputs['Fac']
    n=N('TexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=4; mp=N('Mapping'); K(g.outputs['Position'],mp.inputs[0]); K(mp.outputs[0],n.inputs['Vector'])
    if tex=='wood': tc=N('TexCoord'); K(tc.outputs['Object'],mp.inputs[0]); mp.inputs['Scale'].default_value=(1,1,.22)
    big=N('TexNoise'); big.inputs['Scale'].default_value=2.1; K(g.outputs['Position'],big.inputs['Vector']); ad=N('Math'); ad.operation='ADD'; K(n.outputs[0],ad.inputs[0]); K(big.outputs[0],ad.inputs[1])
    mr=N('MapRange'); mr.inputs['From Min'].default_value=.7; mr.inputs['From Max'].default_value=1.3; mr.inputs['To Min'].default_value=1-vary; mr.inputs['To Max'].default_value=1+vary; K(ad.outputs[0],mr.inputs[0]); h=N('HueSaturation'); K(col,h.inputs['Color']); K(mr.outputs[0],h.inputs['Value']); col=h.outputs[0]
    if dirt:
        ao=N('AmbientOcclusion'); ao.inputs['Distance'].default_value=.13; ao.samples=8; r=N('MapRange'); r.inputs['From Min'].default_value=.25; r.inputs['From Max'].default_value=.85; r.inputs['To Min'].default_value=dirt; r.inputs['To Max'].default_value=0; K(ao.outputs['AO'],r.inputs[0]); x=N('Mix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; K(r.outputs[0],x.inputs[0]); K(col,x.inputs[6]); x.inputs[7].default_value=srgb('#8A5F45'); col=x.outputs[2]
    if low:
        s=N('SeparateXYZ'); K(g.outputs['Position'],s.inputs[0]); r=N('MapRange'); r.inputs['From Min'].default_value=.12; r.inputs['From Max'].default_value=.55; r.inputs['To Min'].default_value=low; r.inputs['To Max'].default_value=0; w=N('Math'); w.operation='MULTIPLY'; K(s.outputs[2],r.inputs[0]); K(r.outputs[0],w.inputs[0]); K(big.outputs[0],w.inputs[1]); x=N('Mix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; K(w.outputs[0],x.inputs[0]); K(col,x.inputs[6]); x.inputs[7].default_value=srgb('#9C8A5E'); col=x.outputs[2]
    K(col,b.inputs['Base Color']); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat
    if bump:
        u=N('Bump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.02; K(n.outputs[0],u.inputs['Height'])
        if hgt: v=N('Bump'); v.invert=True; v.inputs['Strength'].default_value=.9; v.inputs['Distance'].default_value=.012; K(hgt,v.inputs['Height']); K(u.outputs[0],v.inputs['Normal']); u=v
        K(u.outputs[0],b.inputs['Normal'])
    MATS[name]=m; return m
def Glow(name,col,day,night,base=None,rough=.12,grad=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=next(n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=srgb(base or col); b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=.5; b.inputs['Emission Color'].default_value=srgb(col); b.inputs['Emission Strength'].default_value=day; EMIT.append((b,day,night)); MATS[name]=m
FMat('pA',['#FBF0DA'],.85,.35,22,.6,.05,low=.7); FMat('pB',['#DCE8EE'],.85,.35,22,.55,.05,low=.6); FMat('pY',['#F4D796'],.85,.35,22,.6,.06,low=.7); FMat('pD',['#EBCFA0'],.85,.35,22,.5,.05)
FMat('pC',['#CFE6DA','#DDF0E6'],.8,.3,22,.55,.05,low=.6); FMat('pP',['#E4CBD6'],.85,.35,22,.55,.05,low=.6); FMat('tG',['#1F5F54','#5DB09C','#3B8878'],.6,.25,30,.7,.1); FMat('tP',['#5E3448','#B07C92','#875468'],.6,.25,30,.7,.1); FMat('plm',['#6B3F54','#7F4F66'],.7,.4,34,.5,.12,'wood'); FMat('clP',['#A4708A'],.9,.2,40,.4,.05); FMat('rub',['#1E2226','#2B3036'],.75,.4,40,.35,.1)
FMat('tR',['#9E3A25','#EC7A55','#CB5236'],.62,.25,30,.7,.1); FMat('tB',['#2C527A','#6CA3D1','#437299'],.55,.25,30,.7,.1); FMat('tY',['#B06C18','#F5BE55','#D98F29'],.6,.25,30,.7,.1)
FMat('wd',['#6B4227','#8A5834','#7A4C2D'],.75,.5,34,.5,.16,'wood'); FMat('wl',['#A8713F','#BE8850'],.7,.5,34,.5,.14,'wood'); FMat('trim',['#FBF4E3'],.6,.15,30,.5,.03); FMat('stn',['#B9AE97','#D8CDB5','#A59A84','#CBBFA6'],.9,.6,18,.65,.1); FMat('stnD',['#8E8776','#A69D89'],.9,.6,18,.6,.1)
FMat('bk',['#8F3F28','#C76A47'],.85,.35,40,.55,.1,'brick'); FMat('bkS',['#9A4A30','#C46C49','#B2583A'],.85,.4,30,.6,.1); FMat('irn',['#2F3B40'],.42,.2,40,.2,.12,metal=.7); FMat('stl',['#8FA0A6','#A9B7BC'],.34,.12,24,.5,.08,metal=.75); FMat('cop',['#C06A38','#D9804B'],.32,.15,20,.5,.12,metal=.8); FMat('brs',['#D9982C','#F0B544'],.3,.12,20,.5,.08,metal=.75)
FMat('grn',['#2F7168'],.5,.2,30,.45,.08,coat=.25); FMat('red',['#BE3F31'],.5,.2,30,.45,.08,coat=.25); FMat('blu',['#3E6E9B'],.5,.2,30,.45,.08,coat=.25); FMat('mst',['#D8942B'],.5,.2,30,.45,.08,coat=.25)
FMat('lvA',['#3F7F3B','#7DB552','#5B9A45'],.6,0,20,.5,.1); FMat('lvB',['#86BF56','#A9D66C'],.6,0,20,.4,.1); FMat('flR',['#E4483B','#F27C63'],.6,0,20,.3,.05); FMat('flW',['#FFFDF2','#FFE9EF'],.6,0,20,.2,.03); FMat('flY',['#F9C53F','#FFDD74'],.6,0,20,.3,.05); FMat('flP',['#C77BD0','#EE9FC0'],.6,0,20,.3,.05)
FMat('cloth',['#FFF6E4'],.9,.2,40,.4,.03); FMat('clR',['#D8604B'],.9,.2,40,.4,.05); FMat('clY',['#EDAE3B'],.9,.2,40,.4,.05); FMat('clB',['#6E9CC4'],.9,.2,40,.4,.05); FMat('coalF',['#1F1D24','#3A3742'],.5,.6,20,.3,.1); FMat('slt',['#4C5D68','#61747F'],.7,.4,20,.5,.1)
Glow('gl','#FFB44F',.0,1.5,'#4E8FAE',.06); Glow('glw','#FFC468',.32,1.9,'#E9A54B',.1); Glow('lan','#FFC25A',.8,9,'#FFD78A',.3); Glow('fir','#FF7A1C',1.7,3.4,'#FF7A1C',.6); Glow('firH','#FFD25A',2.6,6,'#FFD25A',.6); Glow('skl','#FFB44F',.0,.9,'#4F88A0',.05)
# ---------- 零件 ----------
def at(b,s): b.X=Matrix.Translation((0,0,s*.0011))@Matrix.Rotation((s+1)*PI/2,4,'Z') # 之後都當成朝 -Y 的牆來畫；s=3 正面、0 右側
def poly(b,P,y0,y1,mat): # XZ 平面的多邊形往 Y 方向拉出厚度
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y0,z)) for x,z in P]); g=bmesh.ops.extrude_face_region(bm,geom=[f]); [setattr(v.co,'y',y1) for v in g['geom'] if isinstance(v,bmesh.types.BMVert)]; bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bmesh.ops.triangulate(bm,faces=[q for q in bm.faces if len(q.verts)>4]); b.add(bm,mat)
def wall(b,H,z,h,ops,mat,a=None,d=.1): # 有開口的牆：ops=(中心,底,寬,高,拱)
    a=a or H; ops=sorted(ops); x=-a; bx=lambda x0,x1,z0,z1:x1-x0>.001 and z1-z0>.001 and b.box((x0+x1)/2,-H+d/2,z0,x1-x0,d,z1-z0,mat,0)
    for t,o,w,k,*arc in ops:
        bx(x,t-w/2,z,z+h); bx(t-w/2,t+w/2,z,o); r=w/2 if arc and arc[0] else 0; top=o+k
        if r:
            for i in range(12): p,q=[(t-math.cos(v*PI/12)*r,top-r*arc[0]+math.sin(v*PI/12)*r*arc[0]) for v in(i,i+1)]; poly(b,[p,q,(q[0],z+h),(p[0],z+h)],-H,-H+d,mat)
        else: bx(t-w/2,t+w/2,top,z+h)
        x=t+w/2
    bx(x,a,z,z+h)
def leaves(b,P,r,mat='lvA',sz=.05,out=(0,-1,0)): # 一片片葉子：對折的菱形
    bm=bmesh.new()
    for p in P:
        d=(Vector(out)+Vector((r.uniform(-.9,.9),r.uniform(-.7,.7),r.uniform(-.5,.9)))).normalized(); u=d.cross(Vector((r.uniform(-1,1),r.uniform(-1,1),r.uniform(-1,1)))).normalized(); v=d.cross(u); s=sz*r.uniform(.7,1.3); p=Vector(p); a,c,e,f=[bm.verts.new(q) for q in(p-v*s,p+u*s*.6+d*s*.25,p+v*s,p-u*s*.6+d*s*.25)]; bm.faces.new((a,c,e)); bm.faces.new((a,e,f))
    b.add(bm,mat)
def bush(b,x,y,z,L,r,fl=('flR','flW','flY'),d=.07,h=.1): # 花叢
    n=int(L*150); leaves(b,[(x+r.uniform(-.5,.5)*L,y+r.uniform(-.5,.5)*d,z+r.uniform(-.03,h)) for _ in range(n)],r,'lvA',.034); leaves(b,[(x+r.uniform(-.5,.5)*L,y-r.uniform(.2,.6)*d,z+r.uniform(-.06,h)) for _ in range(n//2)],r,'lvB',.03)
    for i in range(int(L*30)): b.sph(x+r.uniform(-.48,.48)*L,y+r.uniform(-.7,.3)*d,z+h*r.uniform(.45,1.15),r.uniform(.02,.032),fl[i%len(fl)],ico=1,jit=.2,seed=i)
def window(b,t,H,z,w,h,r,sh=None,box=True,lit=False,sill=True,curt='cloth',arc=0): # 開口裡的窗：退進去的玻璃、窗簾、窗櫺；外面有窗套、窗台、百葉、花台
    y=-H+.075; b.box(t,y+.02,z,w,.02,h,'glw' if lit else 'gl',0); s=.032
    for q in(-1,1): b.box(t+q*(w/2-s/2),y-.01,z,s,.05,h,'trim',.006); [b.box(t+q*(w/2-s-.028-j*.036),y+.004+.006*(j%2),z+.02,.034,.012,h-.04,curt,.005) for j in range(2)] if curt else None
    b.box(t,y-.01,z,w,.05,s,'trim',.006); b.box(t,y-.01,z+h-s,w,.05,s,'trim',.006); b.box(t,y-.012,z,.024,.04,h,'trim',.004); [b.box(t,y-.012,z+h*q,w,.036,.018,'trim',.003) for q in((.36,.68) if h>.38 else(.55,))]
    if sill: b.box(t,-H-.03,z-.045,w+.14,.13,.045,'stn',.01); b.box(t,-H-.015,z+h,w+.12,.07,.055,'wd',.012); b.box(t,-H-.025,z+h+.05,w+.17,.1,.022,'trim',.006)
    if sh:
        for q in(-1,1): # 百葉窗微微打開
            c=t+q*(w/2+.07); X=b.X.copy(); b.X=X@Matrix.Translation((c-q*.06,-H-.012,z))@Matrix.Rotation(q*-.32,4,'Z')@Matrix.Translation((q*.06,0,0)); b.box(0,0,0,.12,.022,h,sh,.006); [b.box(0,-.012,.035+j*(h-.07)/8,.085,.02,.02,sh,.003,tilt=('X',.5)) for j in range(9)]; b.X=X
    if box: b.box(t,-H-.115,z-.1,w+.1,.11,.085,'wl',.01); [b.box(t+q*w*.36,-H-.06,z-.16,.03,.1,.07,'wd',.005) for q in(-1,1)]; bush(b,t,-H-.115,z-.02,w+.06,r)
def lantern(b,x,y,z): # 鑄鐵壁燈
    b.tube([(x,y+.02,z+.1),(x,y-.07,z+.13),(x,y-.11,z+.1)],.011,'irn',6); b.box(x,y,z+.05,.05,.02,.11,'irn',.006); b.cyl(x,y-.11,z-.055,.036,.1,'lan',seg=8,bev=.004); b.cyl(x,y-.11,z+.045,.058,.045,'irn',r2=.012,seg=8,bev=0); b.cyl(x,y-.11,z-.07,.044,.018,'irn',seg=8,bev=0); [b.box(x+math.cos(a)*.038,y-.11+math.sin(a)*.038,z-.055,.009,.009,.1,'irn',0) for a in(.8,2.36,3.93,5.5)]
def fdoor(b,t,H,z,w,h,mat,r,step=True): # 木板門
    y=-H+.06; b.box(t,y+.02,z,w,.03,h,'wd',0); n=4
    for i in range(n): b.box(t+(i+.5)/n*w-w/2,y,z,w/n-.008,.03,h-.02,mat,.006)
    b.box(t,y-.012,z+h*.62,w*.5,.03,h*.24,'trim',.006); b.box(t,y-.02,z+h*.645,w*.42,.03,h*.19,'glw',0); b.box(t,y-.036,z+h*.645,.014,.012,h*.19,'trim',0); [b.box(t,y-.018,z+h*q,w*.9,.012,.026,'irn',.003) for q in(.14,.5)]; b.sph(t+w*.36,y-.04,z+h*.42,.02,'brs')
    [b.box(t+q*(w/2+.035),-H-.02,z,.07,.12,h+.03,'wd',.012) for q in(-1,1)]; b.box(t,-H-.03,z+h,w+.2,.14,.075,'wd',.015)
    if step: b.box(t,-H-.12,0,w+.26,.2,z*.62,'stn',.02); b.box(t,-H-.05,0,w+.16,.12,z,'stn',.015)
def tile(b,x,y,z,w,L,yaw,pitch,mat,r): # 一片弧形屋瓦，下緣朝 -Y
    bm=bmesh.new(); k=4; R=[]
    for e,(py,lift) in enumerate(((-L/2,.0),(L/2,0))):
        for th in(0,.016): R.append([bm.verts.new(((i/k-.5)*w*(1 if e==0 else .94),py,lift-th+math.sin(i/k*PI)*w*.17)) for i in range(k+1)])
    a,c,d,f=R
    for i in range(k): bm.faces.new((a[i],a[i+1],d[i+1],d[i])); bm.faces.new((c[i],a[i],a[i+1],c[i+1])[::-1])
    bm.faces.new((a[0],d[0],f[0],c[0])); bm.faces.new((a[k],c[k],f[k],d[k])); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    X=b.X.copy(); b.X=X@Matrix.Translation((x,y,z))@Matrix.Rotation(yaw+r.uniform(-.03,.03),4,'Z')@Matrix.Rotation(pitch+r.uniform(-.02,.03),4,'X'); b.add(bm,mat); b.X=X
CU=1.22
prof=lambda s,h:h*(1-s)**CU # 微微外翹的屋簷；s=0 屋脊、1 屋簷
def slope(b,a,c,h,mat,r,hipf=0,rows=11,tw=.135,skip=None): # 朝 -Y 的一面屋頂：a 半寬、c 屋脊到屋簷的水平距離；hipf 往屋脊收多少
    L=math.hypot(c,h); 
    for i in range(rows):
        s0,s1=1-i/rows,1-(i+1)/rows; y0,y1=-c*s0,-c*s1; z0,z1=prof(s0,h),prof(s1,h); hw=a-hipf*(1-(s0+s1)/2); n=max(1,round(2*hw/tw)); ln=math.hypot(y1-y0,z1-z0)*1.3; p=math.atan2(z1-z0,y1-y0)-.09
        off=.5 if i%2 else 0
        for j in range(n+(1 if off else 0)):
            x=(j+.5-off)/n*2*hw-hw; w=2*hw/n
            if off and j==0: x+=w/4;w/=2
            elif off and j==n: x-=w/4;w/=2
            if skip and skip(x,(y0+y1)/2): continue
            tile(b,x,(y0+y1)/2,(z0+z1)/2+.035,w*.97,ln,0,p,mat,r)
def mans(b,a,h,I,mat,r,rows=7,tw=.135): # 四面陡屋頂：a 屋簷半寬、I 往內收多少
    e=lambda t:(a-I*t**.8,h*t)
    for s in range(4):
        X=b.X.copy(); b.X=X@Matrix.Rotation((s+1)*PI/2,4,'Z')
        for i in range(rows):
            (y0,z0),(y1,z1)=e(i/rows),e((i+1)/rows); hw=(y0+y1)/2; n=round(2*hw/tw); off=.5*(i%2)
            for j in range(n+(i%2)): x=(j+.5-off)/n*2*hw-hw; w=2*hw/n; x,w=(x+w/4,w/2) if off and j==0 else (x-w/4,w/2) if off and j==n else (x,w); tile(b,x,-(y0+y1)/2,(z0+z1)/2+.01,w*.97,math.hypot(y0-y1,z1-z0)*1.3,0,math.atan2(z1-z0,y0-y1)-.07,mat,r)
        [ridge(b,(e(i/rows)[0],-e(i/rows)[0],e(i/rows)[1]+.03),(e((i+1)/rows)[0],-e((i+1)/rows)[0],e((i+1)/rows)[1]+.03),mat,r,.036,1) for i in range(rows)]; b.X=X
    [b.box(0,0,e(i/rows)[1]-.03,2*e((i+1)/rows)[0]-.05,2*e((i+1)/rows)[0]-.05,h/rows+.01,'wd',0) for i in range(rows)]
def ridge(b,p,q,mat,r,rad=.055,n=None): # 屋脊瓦
    p,q=Vector(p),Vector(q); d=q-p; n=n or max(2,round(d.length/.16))
    for i in range(n): A=p+d*(i/n)-d*(.03/n); C=p+d*((i+1)/n)+d*(.12/n); up=Vector((0,0,.012*(i%2)+r.uniform(0,.006))); b.tube([A+up,C+up*.3],rad*r.uniform(.96,1.05),mat,8)
def barge(b,x,c,h,mat='trim',w=.085,seg=8): # 封簷板，沿著屋頂的弧線
    for sg in(-1,1):
        for i in range(seg): s0,s1=i/seg,(i+1)/seg; p=[(sg*c*s0,prof(s0,h)+.03),(sg*c*s1,prof(s1,h)+.03),(sg*c*s1,prof(s1,h)+.03-w),(sg*c*s0,prof(s0,h)+.03-w)]; poly(b,p,x-.03,x,mat)
def gableP(c,h,seg=8): return [(-c*(1-i/seg),prof(1-i/seg,h)) for i in range(seg+1)]+[(c*(i+1)/seg,prof((i+1)/seg,h)) for i in range(seg)]
def beamz(b,x0,z0,x1,z1,y,w=.06,d=.05,mat='wd'): # 牆面上的木樑
    L=math.hypot(x1-x0,z1-z0); X=b.X.copy(); b.X=X@Matrix.Translation(((x0+x1)/2,y,(z0+z1)/2))@Matrix.Rotation(-math.atan2(z1-z0,x1-x0),4,'Y'); b.box(0,0,-w/2,L,d,w,mat,.008); b.X=X
def gwall(b,w,c,h,wm,r,tim=True,win_=True): # 朝 -Y 的山牆面
    k=(w/2)/c; P=[(x,z) for x,z in gableP(c,h) if abs(x)<w/2]; P=[(-w/2,prof(k,h)-.03)]+[(x,z-.02) for x,z in P]+[(w/2,prof(k,h)-.03)]; P=[(w/2,-.03),(-w/2,-.03)]+P; poly(b,P,-w/2+.0,-w/2+.1,wm); y=-w/2-.01
    if tim:
        b.box(0,y,-.02,w,.05,.075,'wd',.01); beamz(b,0,.0,0,h*.84,y); q=w*.27; beamz(b,-q,h*.42,q,h*.42,y); [beamz(b,v*w*.4,.05,v*.03,h*.44,y-.004,.05) for v in(-1,1)]; [beamz(b,v*q*.98,0,v*q*.98,h*.42,y,.05) for v in(-1,1)]
    if win_: b.cyl(0,y-.01,h*.5,.125,.07,'trim','Y',seg=24,bev=.01); b.cyl(0,y-.025,h*.5,.092,.07,'glw','Y',seg=24,bev=0); b.box(0,y-.065,h*.5-.092,.016,.012,.184,'trim',0); b.box(0,y-.065,h*.5-.008,.184,.012,.016,'trim',0)
def chimney(b,x,y,z,h,s=.25):
    b.box(x,y,z,s,s,h,'bk',.008); [b.box(x,y,z+h-.13+.045*i,s+.05+.045*i,s+.05+.045*i,.046,'bkS',.008) for i in range(2)]; b.box(x,y,z+h-.03,s+.12,s+.12,.045,'stn',.012); [(b.cyl(x+q*s*.25,y,z+h+.01,.05,.14,'tR',r2=.04,seg=14,bev=0),b.cyl(x+q*s*.25,y,z+h+.13,.05,.025,'tR',seg=14,bev=.006),b.cyl(x+q*s*.25,y,z+h+.15,.032,.008,'coalF',seg=12,bev=0)) for q in(-1,1)]
def dormer(b,x,c,s,h,w,mat,wm,r,sh=None,fl=True,pos=None,dep=.62,hh=.34,tl=.13): # 老虎窗：立在朝 -Y 屋頂的 s 位置，或直接給 (y,z)
    y,z=pos or (-c*s,prof(s,h)); dh=w*.62; [b.box(x+v*(w/2-.031),y+dep/2+.012,z-.05,.06,dep,hh+.049,wm,0) for v in(-1,1)]; b.box(x,y+dep/2+.1,z-.05,w-.13,dep-.1,hh+.04,'wd',0); X=b.X.copy()
    b.X=X@Matrix.Translation((x,y,z)); ww=min(.34,w*.56); wall(b,0,-.05,hh+.05,[(0,.05,ww,hh-.07)],wm,w/2,.08); window(b,0,0,.05,ww,hh-.07,r,None,False,True,False); b.box(0,-.03,.015,w+.03,.1,.035,'trim',.008); 
    if fl: bush(b,0,-.07,.05,w*.8,r,h=.06)
    P=gableP(w/2+.1,dh); q=[(px,pz+hh) for px,pz in P if abs(px)<w/2]; poly(b,[(w/2,hh-.02),(-w/2,hh-.02)]+q,0,.08,wm); [beamz(b,v*(w/2),hh+.02,0,hh+dh*.9,-.012,.035,.03) for v in(-1,1)]; b.X=X@Matrix.Translation((x,y,z+hh)); barge(b,-.07,w/2+.1,dh,w=.055,seg=5) if 0 else None
    for sg in(-1,1): # 兩片小屋頂
        b.X=X@Matrix.Translation((x,y+dep/2-.06,z+hh-.02))@Matrix.Rotation(sg*PI/2,4,'Z'); slope(b,dep/2+.06,w/2+.1,dh,mat,r,rows=max(4,round(w*8)),tw=tl)
    b.X=X@Matrix.Translation((x,y,z+hh-.02)); [poly(b,[(sg*(w/2+.11)*(i/5),prof(i/5,dh)+.045),(sg*(w/2+.11)*((i+1)/5),prof((i+1)/5,dh)+.045),(sg*(w/2+.11)*((i+1)/5),prof((i+1)/5,dh)-.015),(sg*(w/2+.11)*(i/5),prof(i/5,dh)-.015)],-.13,-.1,'trim') for sg in(-1,1) for i in range(5)]; ridge(b,(0,-.13,dh+.03),(0,dep,dh+.03),mat,r,.036); b.X=X
def ivyP(b,x,y,z,h,r,n=300,wd=.2): leaves(b,[(x+max(-1.3*wd,min(1.3*wd,r.gauss(0,wd)*(1.25-q))),y-r.uniform(.0,.05),z+q*h) for q in(r.random()**1.1 for _ in range(n))],r,'lvA',.042); leaves(b,[(x+r.gauss(0,wd*.8)*(1.2-q),y-r.uniform(.04,.08),z+q*h) for q in(r.random() for _ in range(n//3))],r,'lvB',.036)
def base(b,n,r): # 石砌牆腳和鋪面
    b.box(0,0,0,n-.04,n-.04,.07,'stnD',.02); Hh=n/2-.045
    for s in VIS: # 一塊塊大小不一的石頭
        at(b,s)
        for row in range(2):
            x=-Hh
            while x<Hh-.02: w=min(r.uniform(.12,.27),Hh-x); w=Hh-x if Hh-x-w<.07 else w; b.box(x+w/2,-Hh+.035,.06+row*.095,w-.01,.09+r.uniform(0,.02),.09,'stn',.018); x+=w
    b.X=Matrix(); b.box(0,0,.05,2*Hh-.06,2*Hh-.06,.2,'stnD',0); b.box(0,0,.235,2*Hh+.0,2*Hh+.0,.035,'stn',.012)
def frame(b,H,z,h,m,r,brace=True,mid=.24,mat='wd'): # 半木構架：柱、橫樑、斜撐
    y=-H-.012; b.box(0,y,z,2*H+.03,.055,.08,mat,.01); b.box(0,y,z+h-.1,2*H+.03,.055,.09,mat,.01)
    for i in range(m+1): b.box(i/m*2*H-H,y,z+.05,.085 if i in(0,m) else .065,.05,h-.1,mat,.01)
    if mid: b.box(0,y+.006,z+mid-.09,2*H,.04,.055,mat,.008)
def eave(o,z=FH+.0): # 只投影、不入鏡的屋簷
    e=B(); e.box(0,0,z,o,o,.05,'trim',0); q=put(e.mesh('e'),0,0); q.visible_camera=False; return q
def gutter(b,a,y,z): b.tube([(-a,y,z),(a,y,z)],.03,'cop',8)
# ---------- 民宅 ----------
HS=dict(h0=('pA','tR','red','grn','cloth'),h1=('pD','tB','blu','red','clB'),h2=('pC','tY','mst','blu','cloth'),h3=('pB','tG','grn','mst','clY'))
def clap(b,H,z,h,ops,mat): # 一條條橫釘的雨淋板，遇到窗戶就斷開
    n=round(h/.083)
    for i in range(n):
        q=z+i*h/n; x=-H; O=[o for o in ops if o[1]-.03<q+.05 and q<o[1]+o[3]+.02]
        for t,o,w,k,*_ in O+[(H+.0,0,0,0)]: (t-w/2-x>.02) and b.box((x+t-w/2)/2,-H-.004,q,t-w/2-x,.02,h/n+.006,mat,.003,tilt=('X',-.12)); x=t+w/2
def house(k,gnd):
    wm,rm,sh,dm,cu=HS[k]; b=B(); r=random.Random(7+gnd*3+int(k[1])*11); ev=k in('h0','h2'); z=.1 if gnd else 0; H=.875 if gnd else .93; m=2 if gnd else 3; zb=.27 if gnd else z+.02; top=z+FH; tim=k=='h0'
    if gnd: base(b,2,r)
    b.box(0,0,zb,2*H-.24,2*H-.24,top-zb,'wd',0);
    for s in VIS:
        at(b,s); ops=[]; wz=z+.33 if gnd else z+.3; wh=.4
        for i in range(m):
            t=((i+.5)/m*2-1)*H
            if gnd and s==3 and i==(0 if ev else 1): ops.append((t,z+.17,.36,.63))
            else: ops.append((t,wz,.34 if gnd else .28,wh))
        wall(b,H,zb,top-zb,ops,wm)
        if s==0: b.box(H-.001,0,zb,.002,.002,.002,wm,0)
        if tim: frame(b,H,zb-.01,top-zb,m,r)
        elif k=='h2': clap(b,H,zb,top-zb,ops,wm); [b.box(q*(H-.035),-H-.012,zb,.09,.06,top-zb-.05,'trim',.01) for q in(-1,1)]
        else: # 轉角石和腰線
            for q in(-1,1):
                for j in range(6): w=.17 if j%2 else .11; b.box(q*(H-w/2+.012),-H-.004,zb+.01+j*(top-zb-.07)/6,w+.02,.05,(top-zb-.07)/6-.012,'stn',.014)
        for i,(t,o,w,h) in enumerate(ops):
            if h>.6: fdoor(b,t,H,o,w,h,dm,r)
            else:
                window(b,t,H,o,w,h,r,sh,(s==3 or not gnd) and not(k in('h1','h2') and not gnd and s==3) and not(k=='h3' and not gnd and s==0 and i==1),(i+s+gnd)%2==0,True,cu)
                if tim and not gnd: [beamz(b,t+q*.27,zb+.06,t+q*.12,zb+.21,-H-.014,.04,.04) for q in(-1,1)] if s==0 else None
        if gnd and s==3: # 門上的小雨遮和壁燈
            t=ops[0 if ev else 1][0]; X=b.X.copy(); b.X=X@Matrix.Translation((t,-H+.0,.9)); [b.tube([(q*.24,-.02,-.17),(q*.24,-.24,.0)],.018,'wd',6) for q in(-1,1)]; slope(b,.31,.34,.17,rm,r,rows=3,tw=.13); b.box(0,-.33,-.03,.64,.03,.04,'trim',.006); b.X=X; lantern(b,t+(.36 if ev else -.36),-H-.03,.68)
        if not gnd: # 樓板外挑，露出一根根托樑
            [b.box(((j+.5)/9*2-1)*H,-H+.0,-.055,.055,.11,.075,'wd',.01) for j in range(9)]; b.box(0,-H-.005,z-.0,2*H+.04,.06,.05,'wd' if tim else 'trim',.01)
        if k=='h2' and not gnd and s==3: # 木陽台
            b.box(0,-H-.16,.08,1.72,.32,.05,'wl',.01); [b.tube([(q*.72,-H,-.16),(q*.72,-H-.26,.08)],.028,'wd',6) for q in(-1,0,1)]; b.box(0,-H-.3,.37,1.76,.045,.04,'trim',.01); b.box(0,-H-.3,.16,1.72,.03,.03,'trim',.006); [b.box((j/20*2-1)*.84,-H-.3,.12,.036,.018,.27,'trim',.005) for j in range(21)]; [b.box(q*.85,-H-.3,.1,.06,.06,.33,'trim',.01) for q in(-1,1)]; [b.box(q*.85,-H-.15,.37,.035,.28,.035,'trim',.008) for q in(-1,1)]; [bush(b,(j-1)*.54,-H-.32,.2,.34,r,('flY','flR','flW'),.08,.1) for j in range(3)]
        if k=='h3' and not gnd and s==0: # 凸窗：下面有石托，上面有小瓦頂
            b.box(0,-H-.1,.1,.56,.24,.14,'trim',.02); b.box(0,-H-.07,.03,.4,.16,.09,'stn',.02); b.box(0,-H-.1,.24,.5,.2,.44,'glw',0); [b.box(q*.235,-H-.2,.24,.05,.05,.44,'trim',.006) for q in(-1,0,1)]; [b.box(q*.255,-H-.1,.44,.03,.22,.025,'trim',.004) for q in(-1,1)]; b.box(0,-H-.205,.5,.5,.03,.025,'trim',.004); b.box(0,-H-.11,.67,.6,.28,.045,'trim',.01)
            X=b.X.copy(); b.X=X@Matrix.Translation((0,-H,.71)); slope(b,.31,.3,.14,rm,r,rows=2,tw=.13); b.X=X
        if k=='h1' and not gnd and s==3: # 鍛鐵陽台
            b.box(0,-H-.17,.1,1.5,.32,.05,'stn',.014); [b.box(q*.6,-H-.09,-.03,.07,.18,.14,'stn',.02) for q in(-1,1)]; b.box(0,-H-.31,.42,1.5,.03,.026,'irn',.006); b.box(0,-H-.31,.19,1.5,.02,.018,'irn',0); [b.box((j/22*2-1)*.74,-H-.31,.14,.012,.012,.29,'irn',0) for j in range(23)]; [b.box(q*.74,-H-.16,.42,.024,.3,.024,'irn',0) for q in(-1,1)]; [b.box(q*.74,-H-.05-.08*j,.14,.012,.012,.29,'irn',0) for q in(-1,1) for j in range(4)]; [b.torus((j-2.5)*.25,-H-.312,.31,.055,.007,'irn','Y',seg=14) for j in range(6)]; [bush(b,(j-1)*.46,-H-.33,.2,.3,r,('flR','flP','flW'),.08,.12) for j in range(3)]
    b.X=Matrix(); b.box(0,0,top-.06,2*H+.05,2*H+.05,.05,'wd' if tim else 'trim',.01)
    if k=='h0':
        at(b,3); ivyP(b,H*.93,-H-.03,.12 if gnd else 0,.95 if gnd else .62,r,420 if gnd else 200,.15); at(b,0); ivyP(b,-H*.95,-H-.03,.12 if gnd else 0,.9 if gnd else .4,r,300 if gnd else 110,.13)
    if k=='h3': at(b,0); ivyP(b,H*.93,-H-.03,.12 if gnd else 0,.9 if gnd else .7,r,360 if gnd else 220,.14)
    if gnd: # 門口的盆栽和木桶
        at(b,3); x=.08 if ev else -.9; b.cyl(x,-.93,.06,.07,.13,'tR',r2=.085,seg=16); bush(b,x,-.93,.21,.15,r,('flP','flW'),.14,.12); at(b,0)
        for q in(-.12,): b.cyl(q,-.95,.04,.075,.2,'wl',seg=16,bev=.01); [b.cyl(q,-.95,.04+v,.08,.02,'irn',seg=16,bev=0) for v in(.03,.14)]
    b.X=Matrix(); return b.mesh('f')
def houseR(k):
    wm,rm,sh,dm,cu=HS[k]; b=B(); r=random.Random(31); w=1.86
    if k in('h0','h2'):
        h=.9; c=w/2+.15; o=0 if k=='h0' else 1; b.box(0,0,-.05,w+.06,w+.06,.05,'wd' if k=='h0' else 'trim',.01) # o：屋脊轉九十度
        P=gableP(c-.02,h-.03); b.X=Matrix.Rotation(PI/2*(1+o),4,'Z'); poly(b,P[::-1],-w/2+.12,w/2-.12,'wd')
        for s in(3,1): at(b,(s+o)%4); slope(b,w/2+.14,c,h,rm,r,rows=12); gutter(b,w/2+.12,-c-.015,.03)
        for s in(0,2): at(b,(s+o)%4); gwall(b,w,c,h,wm,r); barge(b,-w/2-.12,c+.02,h); b.box(0,-w/2-.1,h-.1,.05,.06,.22,'trim',.01)
        b.X=Matrix.Rotation(o*PI/2,4,'Z'); ridge(b,(-w/2-.14,0,h+.035),(w/2+.14,0,h+.035),rm,r)
        for s in(3,1): at(b,(s+o)%4); dormer(b,.18,c,.72,h,.46,rm,wm,r) # 兩面都有老虎窗，轉向後才不會空一面
        b.X=Matrix(); x,y=(-.57,.22) if k=='h0' else (.42,.35); chimney(b,x,y,.4,.86); k=='h0' and leaves(b,[(-.57+r.gauss(0,.12),.04-r.uniform(0,.12),prof(.1,h)-r.uniform(-.06,.05)) for _ in range(40)],r,'lvB',.03)
    elif k=='h3': # 曼薩爾屋頂：很陡的瓦面，上面是有欄杆的屋頂露台
        h=.62; a=w/2+.1; I=.36; b.box(0,0,-.05,w+.14,w+.14,.06,'trim',.012); mans(b,a,h,I,rm,r); t=a-I; b.box(0,0,h-.02,2*t+.12,2*t+.12,.07,'trim',.014); b.box(0,0,h+.03,2*t-.04,2*t-.04,.04,'slt',.004)
        for s in range(4):
            at(b,s); gutter(b,a,-a-.02,.03); [dormer(b,v*.4,0,0,0,.42,rm,wm,r,pos=(-a+.1,.1),dep=.42) for v in((-1,1) if s in(3,1) else (0,))]
            q=t-.1; b.box(0,-q,h+.29,2*q,.025,.025,'irn',.004); [b.box((j/12*2-1)*q,-q,h+.06,.013 if j%4 else .03,.013 if j%4 else .03,.24,'irn',0) for j in range(13)]
        b.X=Matrix(); chimney(b,-.33,.33,h,.5); b.box(-.1,-.42,h+.07,.5,.13,.1,'wl',.01); bush(b,-.1,-.42,h+.17,.5,r); b.cyl(.3,.05,h+.07,.02,.3,'trim',seg=8,bev=0); b.cyl(.3,.05,h+.3,.22,.1,'clR',r2=.02,seg=12,bev=0); b.cyl(.3,.05,h+.2,.11,.02,'wl',seg=14,bev=0)
    else:
        h=.88; c=w/2+.15; b.box(0,0,-.05,w+.08,w+.08,.06,'trim',.012); T=.12
        for i in range(12): s0=1-i/12; q=2*(c*s0*(1-T)+T*c)-.06; b.box(0,0,prof(s0,h)-.16,q-.1,q-.1,.1,'wd',0)
        for s in range(4): at(b,s); slope(b,c,c*(1-T) if 0 else c,h,rm,r,hipf=c-.02,rows=12); gutter(b,c-.02,-c-.015,.03)
        b.X=Matrix()
        for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)):
            for i in range(10): s0,s1=1-i/10,1-(i+1)/10; e=lambda s:(sx*max(.05,c*s),sy*max(.05,c*s),prof(s,h)+.05); ridge(b,e(s0),e(s1),rm,r,.045,1)
        b.cyl(0,0,h-.02,.1,.07,'stn',seg=16); b.cyl(0,0,h+.05,.014,.34,'irn',seg=6,bev=0); b.sph(0,0,h+.12,.045,'brs'); b.box(.07,0,h+.27,.2,.012,.09,'brs',.004); b.box(-.05,0,h+.3,.08,.012,.02,'brs',.003)
        [(at(b,s),dormer(b,.12 if s in(3,1) else -.05,c,.74,h,.46 if s in(3,1) else .42,rm,wm,r)) for s in range(4)]; b.X=Matrix(); chimney(b,-.42,.3,.2,.95)
    return b.mesh('r')
# ---------- 齒輪坊 ----------
def gwheel(b,x,y,z,R,teeth,mat,rot,d=.07,sp=5): # 朝 +X 的齒輪：輪圈、輪輻、軸心
    bm=bmesh.new(); N=teeth*6; pt=lambda a,q:(q*math.cos(a),q*math.sin(a)); o=[]; 
    for i in range(N): j=i%6; q=R if j in(1,2,3) else R*.84; o.append(pt(2*PI*(i-2)/N+rot,q))
    I=[pt(2*PI*(i-2)/N+rot,R*.62) for i in range(N)]; V=[[bm.verts.new((s*d/2,p[0],p[1])) for p in L] for s in(1,-1) for L in(o,I)]
    for i in range(N): j=(i+1)%N; bm.faces.new((V[0][i],V[0][j],V[1][j],V[1][i])); bm.faces.new((V[0][i],V[2][i],V[2][j],V[0][j])); bm.faces.new((V[1][i],V[1][j],V[3][j],V[3][i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); X=b.X.copy(); b.X=X@Matrix.Translation((x,y,z)); b.add(bm,mat); b.torus(0,0,0,R*.62,.016,mat,'X',seg=32)
    for i in range(sp): a=rot+i*2*PI/sp; b.tube([(0,math.cos(a)*R*.12,math.sin(a)*R*.12),(0,math.cos(a)*R*.66,math.sin(a)*R*.66)],R*.075,mat,6)
    b.cyl(0,0,0,R*.2,d*1.5,mat,'X',seg=20,bev=.01); b.cyl(d*.8,0,0,R*.09,d*.6,'irn','X',seg=12,bev=0); b.X=X
def gears(i,n=6): # 兩個咬合的齒輪，轉 1/n 個齒
    b=B(); q=i/n; gwheel(b,1.02,-.17,.44,.335,12,'brs',q*2*PI/12); gwheel(b,1.02,.36,.6,.223,8,'cop',-q*2*PI/8+PI/8+.0,sp=4); return b.mesh('gr')
def gear(gnd):
    b=B(); r=random.Random(17+gnd); z=.1 if gnd else 0; H=.875 if gnd else .93; zb=.27 if gnd else .02; top=z+FH
    if gnd: base(b,2,r)
    b.box(0,0,zb,2*H-.24,2*H-.24,top-zb,'wd',0); at(b,3)
    if gnd:
        ops=[(-.53,.27,.38,.6),(.3,.36,.92,.42)]; wall(b,H,zb,top-zb,ops,'pY'); fdoor(b,-.53,H,.27,.38,.6,'mst',r); y=-H+.075 # 櫥窗
        b.box(.3,y+.05,.36,.92,.02,.42,'glw',0); [b.box(.3+v,y-.01,.36,.028,.05,.42,'wd',.006) for v in(-.446,-.15,.15,.446)]; b.box(.3,y-.01,.66,.92,.04,.022,'wd',0); b.box(.3,-H-.05,.3,1.04,.16,.06,'wl',.012); b.box(.3,-H-.02,.78,1.04,.08,.05,'wd',.01); b.box(.3,-H-.01,.2,.98,.05,.1,'mst',.01)
        for j,(x,R,m) in enumerate(((.02,.075,'brs'),(.2,.055,'cop'),(.36,.08,'stl'),(.56,.06,'brs'))): X=b.X.copy(); b.X=X@Matrix.Translation((x,-H-.06,.36+R))@Matrix.Rotation(-PI/2,4,'Z'); gwheel(b,0,0,0,R,9,m,.2*j,.025,4); b.X=X
        n=9; w=1.86 # 條紋遮陽棚，前緣有波浪垂邊
        for i in range(n):
            t=(i+.5)/n*w-w/2; m='clY' if i%2==0 else 'cloth'; b.box(t,-H-.19,.9,w/n,.42,.022,m,.004,tilt=('X',.42)); b.box(t,-H-.375,.77,w/n,.018,.05,m,.003); b.cyl(t,-H-.3765,.771,w/n*.497,.018,m,'Y',seg=16,bev=0)
        [b.tube([(q*.9,-H,.72),(q*.9,-H-.36,.83)],.012,'irn',6) for q in(-1,1)]; lantern(b,-.21,-H-.03,.62) if 0 else None
        for i,(x,m) in enumerate(((.82,'brs'),(.0,'cop'))): pass
    else:
        ops=[((i-1)*.6,.3,.3,.4) for i in range(3)]; wall(b,H,zb,top-zb,ops,'pY'); frame(b,H,zb-.01,top-zb,3,r); [window(b,t,H,o,w,h,r,'mst',True,i!=1) for i,(t,o,w,h) in enumerate(ops)]
    at(b,0); wall(b,H,zb,top-zb,[(.74,z+.34,.22,.4)] if 0 else [],'pY'); frame(b,H,zb-.01,top-zb,3,r,mid=0); [beamz(b,q*H*.94,zb+.08,q*H*.42,top-.14,-H-.012,.05,.045) for q in(-1,1)]
    b.box(-.17,-H-.03,z+.4,.1,.06,.08,'irn',.01); b.box(.36,-H-.03,z+.56,.1,.06,.08,'irn',.01) # 齒輪軸座；齒輪另外畫，才能轉
    for s in(3,0):
        if not gnd: at(b,s); [b.box(((j+.5)/9*2-1)*H,-H,-.055,.055,.11,.075,'wd',.01) for j in range(9)]; b.box(0,-H-.005,0,2*H+.04,.06,.05,'wd',.01)
    b.X=Matrix(); b.box(0,0,top-.06,2*H+.05,2*H+.05,.05,'wd',.01)
    if gnd: at(b,0); b.box(-.68,-.94,.05,.24,.16,.15,'wl',.012); [b.cyl(-.74+.06*j,-.94,.2+.012*(j%2),.035,.03,('brs','cop','stl')[j],seg=10,bev=.004) for j in range(3)]; b.X=Matrix()
    return b.mesh('g')
def gearR():
    b=B(); r=random.Random(5); w=1.86; h=.88; c=w/2+.15; rm='tY'; b.box(0,0,-.05,w+.06,w+.06,.05,'wd',.01); b.X=Matrix.Rotation(PI/2,4,'Z'); poly(b,gableP(c-.02,h-.03)[::-1],-w/2+.12,w/2-.12,'wd')
    tx,ty,tw=.3,-.12,.56; hid=lambda x,y:abs(x-tx)<tw/2-.06 and y>ty-tw/2+.05
    at(b,3); slope(b,w/2+.14,c,h,rm,r,rows=12,skip=hid); gutter(b,w/2+.12,-c-.015,.03); at(b,1); slope(b,w/2+.14,c,h,rm,r,rows=12); at(b,0); gwall(b,w,c,h,'pY',r); barge(b,-w/2-.12,c+.02,h); b.X=Matrix(); ridge(b,(-w/2-.14,0,h+.035),(tx-tw/2,0,h+.035),rm,r); ridge(b,(tx+tw/2,0,h+.035),(w/2+.14,0,h+.035),rm,r)
    z=h*.5; T=.76; b.box(tx,ty,z,tw-.04,tw-.04,T,'pA',.006) # 鐘塔
    for s in(3,0):
        b.X=Matrix.Translation((tx,ty,0))@Matrix.Rotation((s+1)*PI/2,4,'Z'); q=tw/2-.02; [b.box(v*q,-q,z,.07,.07,T,'wd',.01) for v in(-1,1)]; b.box(0,-q-.005,z+T-.09,tw+.02,.05,.07,'wd',.01); b.box(0,-q-.005,z+.02 if s==0 else z+.1,tw,.04,.06,'wd',.01); [b.box((j-2)*.12,-q-.05,z+T-.03,.04,.1,.05,'wd',.006) for j in range(5)]
        y=-q-.02; Z=z+.42; b.cyl(0,y,Z,.215,.06,'wd','Y',seg=36,bev=.01); b.cyl(0,y-.02,Z,.185,.05,'trim','Y',seg=36,bev=0); [b.box(math.sin(a*PI/6)*.155,y-.05,Z+math.cos(a*PI/6)*.155-.013,.014,.01,.026,'irn',0) for a in range(12)]; b.tube([(0,y-.055,Z),(.0,y-.055,Z+.12)],.011,'irn',5); b.tube([(0,y-.055,Z),(.085,y-.055,Z+.03)],.013,'irn',5); b.sph(0,y-.055,Z,.022,'brs')
    e=tw/2+.12
    for s in range(4): b.X=Matrix.Translation((tx,ty,z+T))@Matrix.Rotation((s+1)*PI/2,4,'Z'); slope(b,e,e,.56,rm,r,hipf=e-.02,rows=7,tw=.12)
    b.X=Matrix.Translation((tx,ty,z+T)); [b.box(0,0,prof(1-i/7,.56)-.05,2*e*(1-i/7)-.04,2*e*(1-i/7)-.04,.1,'wd',0) for i in range(7)]
    for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1)): [ridge(b,(sx*e*(1-i/7),sy*e*(1-i/7),prof(1-i/7,.56)+.045),(sx*e*(1-(i+1)/7),sy*e*(1-(i+1)/7),prof(1-(i+1)/7,.56)+.045),rm,r,.034,1) for i in range(7)]
    b.cyl(0,0,.56,.018,.16,'irn',seg=8,bev=0); X=b.X.copy(); b.X=X@Matrix.Translation((0,0,.77))@Matrix.Rotation(-PI/4,4,'Z'); gwheel(b,0,0,0,.11,9,'brs',0,.035,4); b.X=Matrix()
    at(b,3); dormer(b,-.45,c,.74,h,.42,rm,'pY',r); b.X=Matrix(); chimney(b,-.57,.22,.4,.86); return b.mesh('r')
# ---------- 熔鐵坊 ----------
def arch(b,t,H,z,w,h,depth=.16): # 爐口：石拱圈、火光、鐵柵
    r=w/2; y=-H; zc=z+h-r; n=9
    for i in range(n): a0,a1=[PI*(i+q)/n for q in(.04,.96)]; poly(b,[(t-math.cos(a)*q,zc+math.sin(a)*q) for a,q in((a0,r),(a1,r),(a1,r+(.13 if i==n//2 else .095)),(a0,r+(.13 if i==n//2 else .095)))],y-.045,y+.06,'stn')
    for q in(-1,1): [b.box(t+q*(r+.05),y,z+j*(h-r)/3,.1 if j%2 else .13,.1,(h-r)/3-.012,'stn',.014) for j in range(3)]
    b.box(t,y-.04,z-.07,w+.26,.17,.07,'stn',.015); b.box(t,y+depth,z,w,.02,h,'fir',0)
    [b.sph(t+(j-2)*w*.2,y+depth-.05,z+.03,.075,'coalF' if j%2 else 'firH',ico=2,jit=.2,seed=j) for j in range(5)]; [b.sph(t+(j-1.5)*w*.2,y+depth-.02,z+.1+.05*(j%2),.075,'firH',sc=(.6,.3,1.5),ico=2) for j in range(4)]
    [b.box(t+v*w*.25,y+.02,z,.02,.02,h-(.02 if v==0 else .06),'irn',0) for v in(-1,0,1)]; b.box(t,y+.015,z+h*.42,w,.024,.028,'irn',0); b.box(t,y+.01,z+.0,w,.05,.045,'irn',.006)
def smelt(gnd):
    b=B(); r=random.Random(3+gnd); z=.1 if gnd else 0; H=1.4 if gnd else 1.42; zb=.27 if gnd else 0; top=z+FH
    if gnd: base(b,3,r)
    b.box(0,0,zb,2*H-.4,2*H-.4,top-zb,'coalF',0)
    for s in(3,0):
        at(b,s); ops=[(t,z+.24,.5,.5,1) for t in(-.72,.72)]
        if gnd and s==3: ops[1]=(.72,.27,.66,.58)
        wall(b,H,zb,top-zb,ops,'bk',d=.12)
        for t,o,w,h,*a in ops:
            if a: arch(b,t,H,o,w,h)
            else: # 鐵皮捲門開一半，看得到裡面的爐火
                b.box(t,-H+.3,o,w,.02,h,'fir',0); b.box(t,-H+.05,o+.27,w,.04,h-.27,'slt',0); [b.box(t,-H+.028,o+.28+.05*j,w,.02,.02,'stl',.004) for j in range(6)]; [b.box(t+q*(w/2+.05),-H-.01,o,.1,.13,h+.02,'stn',.015) for q in(-1,1)]; b.box(t,-H-.02,o+h,w+.28,.16,.11,'irn',.012); [b.cyl(t+(j-2)*.17,-H-.11,o+h+.055,.018,.02,'brs','Y',seg=8,bev=0) for j in range(5)]; b.box(t,-H-.1,0,w+.2,.2,.13,'stn',.02); lantern(b,t+.5,-H-.03,.66)
                b.cyl(t-.12,-H+.2,o+.02,.12,.17,'irn',r2=.15,seg=18); b.cyl(t-.12,-H+.2,o+.17,.125,.02,'firH',seg=18,bev=0)
        for t in(-1.33,0,1.33): # 磚柱：石座、石帽
            b.box(t,-H-.03,zb if gnd else 0,.23,.15,top-(zb if gnd else 0)-.05,'bk',.006); b.box(t,-H-.045,zb,.29,.2,.12,'stn',.018); b.box(t,-H-.045,top-.2,.28,.19,.055,'stn',.014)
        for j in range(17): b.box((j-8)*.165,-H-.045,top-.16,.075,.09,.075,'bkS',.006) # 磚砌托飾
        b.box(0,-H-.06,top-.085,2*H+.12,.15,.045,'bkS',.008); b.box(0,-H-.07,top-.045,2*H+.16,.18,.045,'stn',.012)
        [b.cyl(0,-H-.12,z+.5,.075,.03,'irn','Y',seg=6,bev=.006),b.cyl(0,-H-.14,z+.5,.03,.03,'irn','Y',seg=6,bev=0)] # 拉桿的鐵墊片
    at(b,0); b.pipe([(-1.17,-H-.1,z),(-1.17,-H-.1,top)],.045,'cop'); [b.box(-1.17,-H-.08,z+q,.13,.09,.035,'irn',.006) for q in(.2,.62)]
    if gnd: at(b,3); b.X=Matrix(); at(b,0); [b.sph(.1+r.uniform(-.2,.2),-H-.06-r.uniform(0,.03),.1+r.uniform(0,.08),.05,'coalF',ico=1,jit=.25,seed=j) for j in range(18)]
    b.X=Matrix(); return b.mesh('s')
def stackF(b,x,y,R0,h):
    b.box(x,y,.05,R0*2.7,R0*2.7,.26,'bk',.01); b.box(x,y,.3,R0*2.9,R0*2.9,.06,'stn',.014); n=24
    b.cyl(x,y,.34,R0,h-.4,'bkC',r2=R0*.7,seg=28,bev=0); [(b.torus(x,y,.36+q*(h-.4),R0*(1-.3*q)+.008,.017,'irn',seg=28),b.box(x+R0*(1-.3*q)*.72,y-R0*(1-.3*q)*.72,.34+q*(h-.4),.045,.045,.045,'irn',.006)) for q in(.18,.42,.66)]
    [b.cyl(x,y,h-.2+.05*i,R0*(.76+.07*i),.052,'bkS',seg=28,bev=.006) for i in range(3)]; b.cyl(x,y,h-.05,R0*.96,.05,'stn',seg=28,bev=.01); b.cyl(x,y,h,R0*.8,.1,'bkS',r2=R0*.76,seg=28,bev=.01); b.cyl(x,y,h+.08,R0*.6,.025,'coalF',seg=24,bev=0)
    a=-.35; rr=lambda z:R0*(1-.3*(z-.34)/(h-.4))+.05; [b.tube([(x+math.cos(a+q)*rr(.4),y+math.sin(a+q)*rr(.4),.4),(x+math.cos(a+q)*rr(h-.2),y+math.sin(a+q)*rr(h-.2),h-.2)],.009,'irn',5) for q in(-.2,.2)]; [b.tube([(x+math.cos(a-.2)*rr(z),y+math.sin(a-.2)*rr(z),z),(x+math.cos(a+.2)*rr(z),y+math.sin(a+.2)*rr(z),z)],.007,'irn',4) for z in[.46+.085*i for i in range(int((h-.7)/.085))]]
def bkc(): # 圓柱用的磚紋：沿著圓周繞
    m=MATS['bk'].copy(); m.name='bkC'; nt=m.node_tree; t=next(n for n in nt.nodes if n.type=='TEX_BRICK'); g=next(n for n in nt.nodes if n.type=='NEW_GEOMETRY'); N=lambda k:nt.nodes.new('ShaderNode'+k); s=N('SeparateXYZ'); nt.links.new(g.outputs['Normal'],s.inputs[0]); a=N('Math'); a.operation='ARCTAN2'; nt.links.new(s.outputs[1],a.inputs[0]); nt.links.new(s.outputs[0],a.inputs[1]); k=N('Math'); k.operation='MULTIPLY'; k.inputs[1].default_value=.32; nt.links.new(a.outputs[0],k.inputs[0]); p=N('SeparateXYZ'); nt.links.new(g.outputs['Position'],p.inputs[0]); c=N('CombineXYZ'); nt.links.new(k.outputs[0],c.inputs[0]); nt.links.new(p.outputs[2],c.inputs[1]); nt.links.new(c.outputs[0],t.inputs['Vector']); MATS['bkC']=m
bkc()
def smeltR():
    b=B(); r=random.Random(9); w=2.9; q=w/2-.02; b.box(0,0,-.03,w-.02,w-.02,.08,'stnD',.01); b.box(0,0,.04,w-.24,w-.24,.03,'slt',0)
    for i in range(9): b.box((i-4)*.3,0,.066,.012,w-.3,.012,'irn',0) # 屋面接縫
    for s in range(4): # 女兒牆：磚身、石壓頂、矮柱
        at(b,s); b.box(0,-q+.06,.04,2*q,.13,.2,'bk',.004); b.box(0,-q+.06,.235,2*q+.05,.2,.05,'stn',.014)
        for t in(-1,-.33,.33,1): b.box(t*(q-.08),-q+.06,.04,.25,.23,.33,'bk',.006); b.box(t*(q-.08),-q+.06,.36,.31,.26,.055,'stn',.016); b.box(t*(q-.08),-q+.06,.41,.17,.15,.04,'stn',.016)
    b.X=Matrix(); stackF(b,-.8,.68,.27,2.1); stackF(b,.05,.68,.23,1.65)
    x,y=.86,.62; b.cyl(x,y,.08,.36,.66,'stl',seg=30,bev=.01); [b.torus(x,y,z,.365,.014,'irn',seg=30) for z in(.2,.46,.7)]; [b.sph(x+math.cos(a*PI/10)*.366,y+math.sin(a*PI/10)*.366,z,.012,'stl',ico=1) for a in range(-14,6) for z in(.14,.4,.52)]; [b.cyl(x,y,.74+.055*i,.38*(1-i/5)**.7+.02,.06,'cop',r2=.38*(1-(i+1)/5)**.7+.02 if i<4 else .02,seg=30,bev=0) for i in range(5)]; b.cyl(x,y,1.0,.04,.08,'irn',seg=10)
    # 氣樓：磚身、整排玻璃、瓦屋頂
    X=Matrix.Translation((.5,-.58,.06)); b.X=X; L,W,hh,rh=1.36,.94,.42,.4; b.box(0,0,0,L-.1,W-.1,hh+.05,'coalF',0)
    for s,(aa,HH) in((3,(L/2,W/2)),(0,(W/2,L/2))):
        b.X=X@Matrix.Rotation((s+1)*PI/2,4,'Z'); n=5 if s==3 else 3; ops=[((i+.5)/n*2*aa*.9-aa*.9,.12,.2,.24) for i in range(n)]; wall(b,HH,0,hh,ops,'bk',aa,.06)
        for t,o,ww,h in ops: b.box(t,-HH+.045,o,ww,.015,h,'glw',0); b.box(t,-HH+.03,o,.012,.02,h,'irn',0); b.box(t,-HH+.03,o+h*.55,ww,.02,.012,'irn',0); b.box(t,-HH-.01,o-.03,ww+.05,.06,.03,'stn',.006)
    c=W/2+.1; b.X=X@Matrix.Translation((0,0,hh)); XX=b.X.copy()
    b.X=XX@Matrix.Rotation(PI/2,4,'Z'); k=(W/2)/c; poly(b,[(W/2,-.03),(-W/2,-.03),(-W/2,prof(k,rh))]+[(px,pz) for px,pz in gableP(c,rh) if abs(px)<W/2]+[(W/2,prof(k,rh))],-L/2,L/2,'bk'); 
    for s in(3,1): b.X=XX@Matrix.Rotation((s+1)*PI/2,4,'Z'); slope(b,L/2+.09,c,rh,'tR',r,rows=6,tw=.13)
    b.X=XX@Matrix.Rotation(PI/2,4,'Z'); barge(b,-L/2-.07,c+.01,rh,w=.06); b.cyl(0,-L/2-.01,rh*.42,.09,.05,'stn','Y',seg=18); b.cyl(0,-L/2-.03,rh*.42,.06,.04,'glw','Y',seg=18,bev=0); b.X=XX; ridge(b,(-L/2-.09,0,rh+.03),(L/2+.09,0,rh+.03),'tR',r,.045); b.X=Matrix()
    b.X=Matrix.Translation((-.82,-.72,.06)); b.box(0,0,0,.78,.72,.12,'stn',.012) # 天窗
    for v in(-1,1): b.box(v*.19,0,.13,.36,.66,.03,'skl',0); [b.box(v*.19,(j-1.5)*.22,.15,.36,.018,.03,'trim',.003) for j in range(4)]
    [b.box(v*.375,0,.12,.03,.7,.06,'trim',.004) for v in(-1,0,1)]; b.X=Matrix()
    b.pipe([(-.95,.25,.1),(-.95,.25,.34),(-.95,-.16,.34),(-.35,-.16,.34),(-.35,.4,.34)],.055,'cop'); b.pipe([(.05,.42,.62),(.05,.2,.62),(.48,.2,.62),(.62,.42,.62)],.05,'cop'); [b.cyl(px,py,pz,.075,.03,'irn',ax,seg=14,bev=.004) for px,py,pz,ax in((-.95,.05,.34,'Y'),(-.6,-.16,.34,'X'),(.28,.2,.62,'X'))]
    [b.sph(-.3+r.uniform(-.13,.13),-1.05+r.uniform(-.1,.1),.11+r.uniform(0,.07),.06,'coalF',ico=1,jit=.25,seed=j) for j in range(22)]; return b.mesh('r')
# ---------- 拍攝：白天一張、晚上一張 ----------
sun=next(o for o in bpy.context.scene.objects if o.type=='LIGHT'); sky=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND'); D0=(sun.data.energy,sky.inputs[1].default_value,tuple(sky.inputs[0].default_value))
fill=bpy.data.lights.new('f','SUN'); fill.energy=.75; fill.angle=.6; fill.color=(1,.93,.84); fo=bpy.data.objects.new('f',fill); fo.rotation_euler=Vector((.95,-.2,.55)).to_track_quat('Z','Y').to_euler(); sc.collection.objects.link(fo) # 右側牆面補一點天光，暗面才看得到細節
want=lambda p:any(p==a or p.startswith(a) and not a.endswith('!') or p+'!'==a for a in ARG.split(',')) # 結尾加 ! 表示名稱要完全一樣
def snap(L,name,n,H_,off=(0,0,0),nights=(0,1)):
    if not want(name): [bpy.data.objects.remove(o) for o in L]; return
    top=H_*.866; w=int((n*1.4142+.9)*PP); h=int((n*.7071+1.0+top)*PP); up=top/2; w,h=[(v+2)//3*3 for v in(w,h)]; co.data.ortho_scale=max(w,h)/PP; co.location=base_loc+Vector(off)+q@Vector((0,up,0)); m=[w,h,round(w/2,1),round(h/2+up*PP,1),S_]
    for night in(nights[:1] if DRAFT else nights): # 燈光圖只要三分之一大，遊戲裡本來就縮小用
        t=3 if night else 1; sc.render.resolution_x=w//t; sc.render.resolution_y=h//t; sun.data.energy=0 if night else D0[0]; fill.energy=0 if night else .75; sky.inputs[1].default_value=.07 if night else D0[1]; sky.inputs[0].default_value=(.35,.5,1,1) if night else D0[2]; [setattr(e.inputs['Emission Strength'],'default_value',c if night else d) for e,d,c in EMIT]; sc.cycles.samples=int(os.environ.get('SPP',96))*(2 if night else 1); render(OUT+name+('^' if night else '')+'.png'); FM[name+('^' if night else '')]=[w//t,h//t,m[2]/t,m[3]/t,S_/t]
    for o in L: bpy.data.objects.remove(o)
JOB=[(f'g_{k}',2,FH+.1,lambda k=k:[put(house(k,1),0,0),eave(2.02,FH+.1)]) for k in HS]+[(f'u2_{k}',2,FH,lambda k=k:[put(house(k,0),0,0),eave(2.14)]) for k in HS]+[(f'r_{k}',2,1.5,lambda k=k:[put(houseR(k),0,0)]) for k in HS]
def turned(part,k,r): # 轉向的民宅：只做轉過來之後看得到的兩面
    VIS[:]=[(3-r)%4,(4-r)%4]; me=houseR(k) if part=='r' else house(k,part=='g'); VIS[:]=[3,0]; return put(me,0,0,0,r*PI/2)
for k in HS: JOB+=[x for r in(1,2,3) for x in((f'g_{k}r{r}',2,FH+.1,lambda k=k,r=r:[turned('g',k,r),eave(2.02,FH+.1)]),(f'u2_{k}r{r}',2,FH,lambda k=k,r=r:[turned('u',k,r),eave(2.14)]),(f'r_{k}r{r}',2,1.5,lambda k=k,r=r:[turned('r',k,r)]))]
JOB+=[('g_gear',2,FH+.1,lambda:[put(gear(1),0,0),eave(2.02,FH+.1)]),('u2_gear',2,FH,lambda:[put(gear(0),0,0),eave(2.14)]),('r_gear',2,2.1,lambda:[put(gearR(),0,0)])]+[(f'gr_{i}',2,FH,lambda i=i:[put(gears(i),0,0)]) for i in range(6)]
JOB+=[('g_smelt',3,FH+.1,lambda:[put(smelt(1),0,0),eave(2.9,FH+.1)]),('u3_smelt',3,FH,lambda:[put(smelt(0),0,0),eave(2.9)]),('r_smelt',3,2.3,lambda:[put(smeltR(),0,0)])]
def shoot(J,tag):
    for n,k,h,f in J:
        if want(n): L=f(); snap(L,n,k,h)
    json.dump(FM,open(OUT+f'meta_b{tag}{ARG.replace(",","-")}.json','w')); print('fine done',len(FM))
if __name__=='__main__': shoot(JOB,'')
