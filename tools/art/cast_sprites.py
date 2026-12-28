"""有名字的鎮民的圖。用法 cast_sprites.py face|hero|map|story [名稱] [--q 快速預覽]。結果在 art-raw/cast，再用 tools/pack_cast.py 整理成 public/a/"""
import sys
ARGS=sys.argv[1:]; WHAT=ARGS[0] if ARGS else 'all'; ONE=ARGS[1] if len(ARGS)>1 and ARGS[1][0]!='-' else ''; Q='--q' in ARGS; sys.argv=[sys.argv[0],'x','']
from town_sprites import *
import town_sprites as TS, people as PP, people_sprites as PS, cast as C, nature as NT
PP.mats(); NT.mats(); C.mats(); TS.only=''; meta.clear(); OUTC=os.path.normpath(H+'/../../art-raw/cast')+'/'; os.makedirs(OUTC,exist_ok=True); TS.OUT=OUTC; K=1.5
SUN=next(o for o in bpy.data.objects if o.type=='LIGHT'); BG=next(n for n in sc.world.node_tree.nodes if n.type=='BACKGROUND')
def aim(at,az,el,dist,lens=60,shift=0):
    """透視鏡頭：看著 at，az 方位、el 仰角（度）"""
    a,e=math.radians(az),math.radians(el); d=Vector((math.cos(e)*math.cos(a),math.cos(e)*math.sin(a),math.sin(e))); co.data.type='PERSP'; co.data.lens=lens; co.data.shift_y=shift; co.location=Vector(at)+d*dist; co.rotation_euler=d.to_track_quat('Z','Y').to_euler()
def pic(objs,name,w,h,samples=96):
    s=.5 if Q else 1; sc.cycles.samples=24 if Q else samples; sc.render.resolution_x=int(w*s); sc.render.resolution_y=int(h*s); render(OUTC+name+'.png'); [bpy.data.objects.remove(o) for o in objs]
def lamp_(loc,e,size,col,at=(0,0,.7)):
    L=bpy.data.lights.new('a','AREA'); L.energy=e; L.size=size; L.color=col; o=bpy.data.objects.new('a',L); o.location=loc; o.rotation_euler=(Vector(loc)-Vector(at)).to_track_quat('Z','Y').to_euler(); sc.collection.objects.link(o); return o
def light(rot,e,col,sky,sk): SUN.rotation_euler=Vector(rot).to_track_quat('Z','Y').to_euler(); SUN.data.energy=e; SUN.data.color=col; BG.inputs[0].default_value=(*sky,1); BG.inputs[1].default_value=sk
# 手的位置（手肘、手掌）
POSE=dict(wen=(((-.0,-.105),(.085,-.13,.075)),((.035,-.085),(.12,.0,.14))),di=(((.02,-.1),(.11,-.05,.06)),((.0,-.1),(.05,-.19))),shi=(((-.03,-.095),(.02,-.17,.09)),((-.03,-.095),(.02,-.17,.09))),ling=(((.0,-.1),(.05,-.18)),((.02,.03),(.03,.17,.2))),shang=(((-.0,-.105),(.085,-.13,.075)),((.0,-.1),(.05,-.19))))
def body(b,n,f=8,look=0,arms=None,x=0):
    """站著的角色，兩手各有姿勢"""
    p=C.CAST[n]; L,_,up=PP.gait(f); z=.335+up; PP.leg(b,x,-1,z,*L[0],p); PP.leg(b,x,1,z,*L[1],p); PP.torso(b,x,z,p,0); H_=[PP.arm(b,x,z,v,a,p,0) for v,a in zip((-1,1),arms or POSE[n])]; C.head(b,(x,0,z+.352),p,look); return H_
def tools(b,n,hand):
    a,c=hand
    if n=='wen': b.box(a.x+.03,a.y+.02,a.z-.02,.012,.13,.09,'paper',.003,rot=.2); b.sph(a.x+.04,a.y+.02,a.z+.025,.014,'wax',(.5,1,1),ico=2); b.tube([(.1,.05,.45),(.11,.0,.42),(.1,-.05,.45)],.004,'brass',5)
    if n=='shang': b.box(a.x+.03,a.y+.02,a.z+.0,.11,.12,.09,'wood',.008); [b.sph(a.x+.03+u,a.y+.02+v,a.z+.055,.028,m,ico=2) for u,v,m in((-.025,-.03,'red'),(.025,.0,'must'),(-.02,.035,'mint'))]
    if n=='di': b.cyl(a.x+.035,a.y+.015,a.z+.02,.05,.028,'brass','X',seg=26,bev=.005); b.cyl(a.x+.052,a.y+.015,a.z+.02,.041,.006,'white','X',seg=26,bev=0); [b.box(a.x+.057,a.y+.015+u,a.z+.02+w,.003,.006+abs(u)*2,.006+w*2,'ink',0) for u,w in((0,.008),(.01,.0))]
    if n=='shi': X0=b.X.copy(); b.X=X0@Matrix.Translation((c.x+.0,c.y+.03,c.z-.05))@Matrix.Rotation(-.2,4,'X'); b.tube([(0,0,-.17),(0,0,.42)],.014,'timber',8); b.tube([(-.13,0,.36),(-.05,0,.41),(.05,0,.41),(.13,0,.36)],.016,'steelD',7); b.X=X0
def face(n):
    b=B(); h=body(b,n,8,0); tools(b,n,h); return b.mesh('f')
def do_face():
    for n in C.CAST:
        if ONE and n!=ONE: continue
        go.hide_render=True; sc.render.film_transparent=True; light((.75,-.8,1.1),3.2,(1,.94,.84),(.66,.8,1),.7); k=lamp_((.6,1.4,1.2),16,.8,(1,.86,.66)); o=put(face(n),0,0); z=.73 if n=='wen' else .69; aim((.03,.02 if n in('wen','ling') else 0,z),(-16 if n!='shi' else 16),6,(1.72 if n=='wen' else 1.55),85); pic([o,k],n,640,640)
def bike(p,f=2,kind=1):
    b=B(); h,s,g=PS.frame(b,-.16,.38,'red',f); PP.rider(b,s[0],p,f,h,g); X=-.47; b.box(X,0,.2,.42,.42,.04,'timber',.01); [b.box(X,t*.205,.24+.07*k,.44,.026,.06,'wood',.008) for t in(-1,1) for k in(0,1)]; [b.box(X+t*.205,0,.24+.07*k,.026,.42,.06,'wood',.008) for t in(-1,1) for k in(0,1)]
    [b.torus(X,t*.25,.13,.11,.017,'dark','Y') for t in(-1,1)]; [b.cyl(X,t*.25+.02,.13,.028,.04,'must','Y',seg=10,bev=.004) for t in(-1,1)]; [b.tube([(X+math.cos(k*PI/3-f*.3)*.1,t*.25,.13+math.sin(k*PI/3-f*.3)*.1),(X-math.cos(k*PI/3-f*.3)*.1,t*.25,.13-math.sin(k*PI/3-f*.3)*.1)],.006,'steel',4) for t in(-1,1) for k in range(3)]; b.tube([(X+.2,0,.22),(-.16,0,.2)],.016,'steelD',6); return b
def wave(b,x,z,p): # 圍巾在後面飄
    PP.limb(b,[(x-.02,.03,z),(x-.16,.05,z+.03),(x-.27,.03,z-.01),(x-.38,.06,z+.04)],(.035,.04,.035,.022),'tRed')
def lcart(f):
    b=PSB(); X=-.36; r=f if f<8 else 0; PP.walker(b,C.CAST['ling'],f if f<8 else 8,X,((.075,-.075),(.175,-.115)),.2 if f<8 else .1); b.box(.22,0,.17,.56,.44,.05,'timber',.01); [b.box(.22,t*.225,.215+.075*k,.6,.028,.064,'red',.008) for t in(-1,1) for k in(0,1)]; [b.box(.22+t*.285,0,.215+.075*k,.028,.44,.064,'red',.008) for t in(-1,1) for k in(0,1)]; [b.box(.22+u*.29,v*.23,.16,.035,.035,.24,'timber',.006) for u in(-1,1) for v in(-1,1)]
    for t in(-1,1):
        b.torus(.22,t*.275,.165,.145,.021,'dark','Y'); b.torus(.22,t*.275,.165,.127,.009,'must','Y'); b.cyl(.22,t*.275+.03,.165,.036,.06,'must','Y',seg=12,bev=.006); [b.tube([(.22+math.cos(k*PI/4+r*PI/16)*.135,t*.275,.165-math.sin(k*PI/4+r*PI/16)*.135),(.22-math.cos(k*PI/4+r*PI/16)*.135,t*.275,.165+math.sin(k*PI/4+r*PI/16)*.135)],.009,'wood',5) for k in range(4)]; b.tube([(-.02,t*.17,.23),(-.13,t*.14,.36),(-.2,t*.12,.4)],.016,'timber',7); b.sph(-.2,t*.12,.4,.021,'dark',ico=2)
    return b.mesh('lc')
PSB=B
def lbike(f): b=bike(C.CAST['ling'],f if f<8 else 8); wave(b,.02,.72,None); return b.mesh('lb')
def stand(n,f):
    b=B(); A=None if f==8 else (POSE[n][0],((.03,.0),(.05,.13,.2))); h=body(b,n,8,0,A); n=='shi' and f==9 or tools(b,n,h); return b.mesh('sd')
def do_map():
    go.hide_render=False; sc.render.film_transparent=True; sc.cycles.samples=20
    for nm,fn,w,h,up in(('lcart',lcart,190,156,.3),('lcyc',lbike,204,172,.4)):
        for f in range(9):
            if ONE and not nm.startswith(ONE): continue
            me=fn(f); [shot([put(me,0,0,0,d*PI/2)],f'{nm}_{d}{f}',int(w*K),int(h*K),.12,up,PPU*K) for d in range(4)]
    for n in('wen','di','shi','shang'):
        if ONE and n!=ONE: continue
        for f in(8,9): shot([put(stand(n,f),0,0,0,-PI/4+(.35 if n!='shi' else -.35),1.1)],f's_{n}{f}',int(150*K),int(150*K),.12,.36,PPU*K)
    json.dump({k:v+[K] for k,v in meta.items()},open(OUTC+f'meta{ONE}.json','w'))
def do_hero(): # 鈴鈴騎車：載入畫面、開始畫面、封面用
    go.hide_render=True; sc.render.film_transparent=True; light((.75,-.8,1.1),3.4,(1,.94,.84),(.66,.8,1),.75); b=bike(C.CAST['ling'],1); wave(b,.02,.72,None); r=random.Random(3)
    b.box(-.47,-.06,.25,.2,.2,.18,'wood',.012); b.box(-.4,.1,.25,.2,.16,.13,'must',.012); b.gear(-.5,.02,.5,.1,.05,'brass','Y',9); b.cyl(-.55,.12,.25,.03,.34,'mint',seg=12); b.cyl(-.5,.14,.25,.03,.3,'mint',seg=12)
    o=put(b.mesh('h'),0,0); k=lamp_((-.4,1.6,1.3),20,.9,(1,.86,.66)); aim((-.05,0,.49),-52,9,3.6,85); pic([o,k],'hero',960,960,128)
exec(open(H+'/cast_story.py').read())
if __name__=='__main__':
    for k,f in dict(face=do_face,hero=do_hero,map=do_map,story=do_story).items(): WHAT in(k,'all') and f()
    print('cast done')
