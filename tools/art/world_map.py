"""Phase 7 的世界地圖：把整個世界做成一座沙盤。輸出 art-raw/town/worldmap.png 和 src/data/sites.json（各城市在圖上的位置）"""
import sys
sys.argv=[sys.argv[0],'x','']
from town_sprites import *
from mathutils import noise as NZ
bpy.data.objects.remove(go); sc.render.film_transparent=False
M('sea','#4FBFDC',.25,coat=.3); M('sea2','#7AD3E2',.3); M('gA','#8CC460',.9,noise=.06); M('gB','#6FAE50',.9,noise=.06); M('sandB','#EBD59B',.9); M('ochre','#D9A25C',.9,noise=.06); M('fall','#C98A4A',.9,noise=.06); M('snowG','#EDF4F5',.8); M('mtn','#9A8C7C',.9,noise=.08); M('road','#EFE3C2',.8); M('trk','#5D6E74',.6)
SX,SY=22,15
# 名稱: (x, y, 地貌)。城市與外國港口
SITE=dict(home=(-3.6,-.7,'g'),delta=(-6.2,-4.5,'g'),ridge=(.6,2.2,'f'),dune=(3.9,-2.3,'d'),frost=(-4.6,4.9,'s'),isle=(8.2,-5.0,'g'),bell=(-8.9,1.6,'g'),amber=(8.9,1.3,'d'),aurora=(6.0,5.5,'s'))
def height(x,y):
    v=NZ.noise(Vector((x*.23,y*.23,3.1)))*1.1+NZ.noise(Vector((x*.6,y*.6,9.7)))*.35
    d=min(math.hypot((x-a)*.95,(y-b)*1.1) for a,b,_ in SITE.values()); main=max(0,1-math.hypot((x-.1)/7.2,(y+.1)/5.6)); g=max(0,1-d/2.9)
    return v*.55+main*1.1+g*1.25-.5
def biome(x,y):
    s=sum(1/(.2+(x-a)**2+(y-b)**2)**1.6*(k=='s') for a,b,k in SITE.values()); d=sum(1/(.2+(x-a)**2+(y-b)**2)**1.6*(k=='d') for a,b,k in SITE.values()); f=sum(1/(.2+(x-a)**2+(y-b)**2)**1.6*(k=='f') for a,b,k in SITE.values()); g=sum(1/(.2+(x-a)**2+(y-b)**2)**1.6*(k=='g') for a,b,k in SITE.values()); return max((s,'s'),(d,'d'),(f,'f'),(g,'g'))[1]
def near(x,y): return min(math.hypot(x-a,y-b) for a,b,_ in SITE.values())
def Z(x,y):
    h=height(x,y)
    if h<0: return max(-.5,h)
    z=.16+min(h,.12)*.6; m=max(0,h-.75); return z+ (m*1.0+max(0,NZ.noise(Vector((x*1.3,y*1.3,1.))))*m*1.6 if near(x,y)>1.25 else 0)
# 頂點顏色：海岸、地貌交界都用漸層，不會有鋸齒
def rgb(h): return [((int(h[i:i+2],16)/255)+.055)**2.4/1.055**2.4 if int(h[i:i+2],16)>10 else 0 for i in(0,2,4)]
C={k:rgb(v) for k,v in dict(sand='F0DDA6',g='93CC63',g2='74B552',d='E3B26C',d2='D49C55',f='CF9150',f2='B67A41',s='F1F6F6',s2='D9E6EA',mt='9A8F80',cap='F4F8F8',deep='38A9D2',mid='4FC0DE',shal='9BE3E4',foam='EAF8F4').items()}
mix=lambda a,b,t:[p+(q-p)*t for p,q in zip(a,b)]; st=lambda a,b,v:(lambda t:t*t*(3-2*t))(max(0,min(1,(v-a)/(b-a))))
def land_c(x,y,h,z):
    w={k:0 for k in'gdfs'}
    qx,qy=x+NZ.noise(Vector((x*.9,y*.9,2)))*.9,y+NZ.noise(Vector((x*.9,y*.9,7)))*.9
    for a,b_,k in SITE.values(): w[k]+=1/(.15+(qx-a)**2+(qy-b_)**2)**3
    t=sum(w.values()); n=st(-.25,.25,NZ.noise(Vector((x*.9,y*.9,5)))); c=[0,0,0]
    for k in w: c=[p+q*w[k]/t for p,q in zip(c,mix(C[k],C[k+'2'],n))]
    c=mix(C['sand'],c,st(.03,.10,h)); c=mix(c,C['mt'],st(.5,.72,z)); return mix(c,C['cap'],st(1.0,1.2,z))
def sea_c(h): return mix(mix(C['deep'],C['mid'],st(-1.1,-.45,h)),mix(C['shal'],C['foam'],st(-.055,-.012,h)),st(-.42,-.05,h))
def vmat(n,rough):
    m=bpy.data.materials.new(n); m.use_nodes=True; t=m.node_tree; p=next(q for q in t.nodes if q.type=='BSDF_PRINCIPLED'); a=t.nodes.new('ShaderNodeVertexColor'); a.layer_name='c'; t.links.new(a.outputs[0],p.inputs['Base Color']); p.inputs['Roughness'].default_value=rough; return m
def sheet(n,nx,ny,zf,cf,rough):
    V=[]; K=[]
    for j in range(ny+1):
        for i in range(nx+1): x,y=(i/nx-.5)*SX*1.2,(j/ny-.5)*SY*1.45; h=height(x,y); z=zf(x,y,h); V.append((x,y,z)); K+=[*cf(x,y,h,z),1]
    F=[(j*(nx+1)+i,j*(nx+1)+i+1,(j+1)*(nx+1)+i+1,(j+1)*(nx+1)+i) for j in range(ny) for i in range(nx)]; me=bpy.data.meshes.new(n); me.from_pydata(V,[],F); at=me.color_attributes.new('c','FLOAT_COLOR','POINT'); at.data.foreach_set('color',K); me.materials.append(vmat(n,rough)); me.polygons.foreach_set('use_smooth',[True]*len(F)); put(me,0,0)
sheet('land',620,480,lambda x,y,h:Z(x,y),lambda x,y,h,z:land_c(x,y,h,z),.9)
sheet('sea',440,340,lambda x,y,h:.07,lambda x,y,h,z:sea_c(h),.35)
r=random.Random(4)
def tr(kind,sd):
    b=B()
    if kind=='p': b.cyl(0,0,0,.03,.1,'timber',seg=6,bev=0); [b.cyl(0,0,.07+.1*i,.13-.03*i,.17,'pine',r2=.02,seg=9,bev=0) for i in range(3)]
    elif kind=='sp': b.cyl(0,0,0,.03,.1,'timber',seg=6,bev=0); [b.cyl(0,0,.07+.1*i,.13-.03*i,.17,'pineS' if i else 'pine',r2=.02,seg=9,bev=0) for i in range(3)]
    elif kind=='c': b.cyl(0,0,0,.035,.24,'cactus',seg=8); b.tube([(0,0,.1),(.08,0,.1),(.08,0,.18)],.022,'cactus',6)
    else: b.cyl(0,0,0,.025,.13,'timber',seg=6,bev=0); b.sph(0,0,.2,.13,{'a':'autumn','l':'leaf1','l2':'leaf2','k':'pink'}[kind],ico=2,jit=.08,seed=sd)
    return b.mesh('t')
TR={k:tr(k,1) for k in('p','sp','c','a','l','l2','k')}
for _ in range(5200):
    x,y=r.uniform(-SX*.6,SX*.6),r.uniform(-SY*.68,SY*.68); z=Z(x,y)
    if height(x,y)<.12 or z>.75 or near(x,y)<.95 or NZ.noise(Vector((x*.7,y*.7,21)))<(-.02 if biome(x,y)!='d' else .22): continue
    put(TR[r.choice({'g':('l','l2','l','p','k'),'d':('c',),'f':('a','a','l','p'),'s':('sp','sp','p')}[biome(x,y)])],x,y,z-.02,r.uniform(0,6),r.uniform(.8,1.35))
def town(n,big,cols):
    b=B(); q=random.Random(n)
    b.cyl(0,0,-.02,.62 if big else .5,.05,'road',seg=28)
    P=[(0,0)]+[(.36*math.cos(a),.36*math.sin(a)) for a in [i*PI/3.5+.3 for i in range(7)]][:7 if big else 5]
    for i,(x,y) in enumerate(P):
        w,h=(.2,.34) if i==0 else (.15,q.uniform(.12,.2)); m=cols[i%len(cols)]; b.box(x,y,.02,w,w,h,'wA' if i%2 else 'wB',.008); b.prism(x,y,.02+h,w,w,.12,m,'X' if i%2 else 'Y',.03)
        if i==0: b.cyl(x,y,.4,.05,.18,'wA',seg=8,bev=0); b.cyl(x,y,.57,.08,.14,m,r2=.01,seg=8,bev=0)
    return b.mesh('tw')
for i,(k,(x,y,bk)) in enumerate(SITE.items()): put(town(i,k=='home',(('roofT','roofB','roofY'),('roofG','roofT'),('roofB','roofP'))[i%3]),x,y,max(.22,Z(x,y)))
e=52; W_,H_=2400,1500; [bpy.data.objects.remove(o) for o in list(bpy.context.scene.collection.objects) if o.type in('CAMERA','LIGHT')]
cam=setup(W_,H_,23.5,(0,0,0),40,transparent=False,sun=4.0,elev=e); bpy.context.view_layer.update()
a=0; d=Vector((0,-math.cos(math.radians(e)),math.sin(math.radians(e)))); cam.location=d*120; cam.rotation_euler=(PI/2-math.radians(e),0,0); bpy.context.view_layer.update(); render(OUT+'worldmap.png')
inv=cam.matrix_world.inverted(); S=23.5; P={}
for k,(x,y,bk) in SITE.items(): v=inv@Vector((x,y,.3)); P[k]=[round((v.x/S+.5)*100,2),round((.5-v.y/(S*H_/W_))*100,2)]
json.dump(P,open(H+'/../../src/data/sites.json','w')); print(P)
