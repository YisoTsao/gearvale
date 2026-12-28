"""把精緻版的同一棟模型輸出成 GLB，拿來和 three.js 即時 3D 比較。用法 fine_glb.py x <樣本> <輸出.glb>"""
import sys; K,OUTF=sys.argv[2],sys.argv[3]; sys.argv=['x','x','none']
from fine_sprites import *
import random as RD
F=dict(h0=lambda:[(house('h0',1),0),(house('h0',0),.1+FH),(houseR('h0'),.1+2*FH)],smelt=lambda:[(smelt(1),0),(smelt(0),.1+FH),(smeltR(),.1+2*FH)],gear=lambda:[(gear(1),0),(gears(0),0),(gear(0),.1+FH),(gears(0),.1+FH),(gearR(),.1+2*FH)])
[bpy.data.objects.remove(o) for o in list(bpy.context.scene.objects)]; L=[put(m,0,0,z) for m,z in F[K]()]; tot=0
for m in bpy.data.materials: # 程序材質輸不出去，換成單色；每一片的顏色差異改寫進頂點色
    if not m.node_tree: continue
    b=next((n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None); r=next((n for n in m.node_tree.nodes if n.type=='VALTORGB'),None)
    if r: m['ramp']=[list(e.color) for e in r.color_ramp.elements]; c=m['ramp'][len(m['ramp'])//2]; [m.node_tree.links.remove(l) for l in list(b.inputs['Base Color'].links)+list(b.inputs['Normal'].links)]; b.inputs['Base Color'].default_value=c
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active=L[0]; bpy.ops.object.join(); o=bpy.context.view_layer.objects.active; me=o.data; me.calc_loop_triangles(); print('三角形',len(me.loop_triangles),'頂點',len(me.vertices),'材質',len(me.materials))
bpy.ops.export_scene.gltf(filepath=OUTF,export_format='GLB',use_selection=True,export_apply=True)
print('GLB KB',os.path.getsize(OUTF)//1024)
