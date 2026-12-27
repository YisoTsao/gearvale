"""花草樹木的精靈圖。用法 flora_sprites.py 名稱開頭：t_（樹）、fl_（花叢）、tufts（新大陸的草地磚）、sap、crag、reed"""
import sys
ARG=sys.argv[1] if len(sys.argv)>1 else ''; sys.argv=[sys.argv[0],'x','']
from town_sprites import *
import town_sprites as TS, nature as NT
NT.mats(); 'reed' in MATS or M('reed','#7E9A4A',.9); TS.only=ARG; meta.clear(); R=random.Random(12); K=1.5; go.hide_render=False
if 'tufts'==ARG: # 左右、上下都能接起來，1024 個世界像素見方
    G=[NT.grass(i,12+i%3*3,.17+.03*(i%3)) for i in range(7)]; F=[NT.flowers(k,i) for k in('daisy','buttercup','clover','mix','clover','bluebell') for i in range(2)]; L=[]; N=[(R.uniform(0,32),R.uniform(0,64),R.random(),R.uniform(0,6),R.uniform(.75,1.2)) for _ in range(330)]
    for u,v,q,a,s in N:
        for du in(-32,0,32):
            for dv in(-64,0,64):
                U,V=u+du-16,v+dv-32
                if abs(U)<17 and abs(V)<34: L.append(put(G[int(q*1000)%7] if q<.86 else F[int(q*1000)%12],(U+V)/2,(U-V)/2,0,a,s if q<.86 else s*.9))
    shot(L,'tufts',2048,2048)
else:
    for k in('leaf1','leaf2','leaf3','pink','pine','snowpine'):
        for s in range(3): f't_{k}_{s}'.startswith(ARG) and ms(NT.tree(k,s*5+1),f't_{k}_{s}',2,2.7,True,0,(1.3,1.14,1.0)[s])
    for k in NT.FL:
        for s in range(2):
            n=f'fl_{k}{s}'
            if n.startswith(ARG): shot([put(NT.flowers(k,s+3),0,0,0,0,1.15)],n,int(118*K),int(100*K),.12,.1,PPU*K)
    for s in range(3):
        if f'sap_{s}'.startswith(ARG): # 膠樹苗：細樹幹、一圈白色割膠痕、小樹冠
            b=B(); r=random.Random(s); b.X=Matrix.Diagonal((.6+.1*s,)*3+(1,)); NT.trunk(b,r,.66,.05,'birch',.06); NT.canopy(b,[(.0,0,.98,.24),(.13,.05,.88,.17),(-.12,.06,.9,.17),(.02,-.14,.88,.17),(.0,.02,1.16,.17)],('leaf1','leaf3','leaf2')[s],r,1.0,.085); b.X=Matrix(); ms(b.mesh('sp'),f'sap_{s}',.8,1.0)
        f'crag_{s}'.startswith(ARG) and ms(NT.crag(s+1),f'crag_{s}',1.1,.7)
    for s in range(2): f'reed_{s}'.startswith(ARG) and ms(NT.reed(9+s),f'reed_{s}',.6,.66)
json.dump({k:v+[K] if k[:2] in('pe','ca','cy','ri','fl') else v for k,v in meta.items()},open(OUT+f'meta_pzf{ARG}.json','w')); print('flora done',len(meta))
