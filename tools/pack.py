"""把 art-raw 的原圖整理成遊戲用圖集：public/a/*.webp 與 src/data/atlas.json。加 --sprites 只重做精靈圖，不動底圖"""
import json,os,glob,sys,numpy as np
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; T=R+'art-raw/town/'; A=R+'public/a/'; os.makedirs(A,exist_ok=True); ONLY='--sprites' in sys.argv; [os.remove(f) for f in glob.glob(A+('s[0-9]*' if ONLY else '*')) if os.path.basename(f)[0] not in 'xu' and os.path.basename(f)[:2]!='c_' and os.path.basename(f) not in('m.webp','m_pic.webp','i_goods.webp') and os.path.basename(f)!='water.webp'] # x 開頭和部分縮圖來自 tools/pack_fine.py
mt={}; [mt.update(json.load(open(f))) for f in sorted(glob.glob(T+'meta_[bp]*.json'),key=os.path.getmtime)]; SC={n:v[4] for n,v in mt.items() if len(v)>4}; mt={n:v[:4] for n,v in mt.items() if not(n[:4] in('peep','cart','ride') or n[:3]=='cyc') or n in SC} # 第五個數字是放大倍率；舊的人物圖不要了
def soft(im):  # 影子調淡、偏藍綠
    a=np.asarray(im.convert('RGBA')).astype('f4')/255; al=a[...,3]; sh=(a[...,:3].max(-1)<.06)&(al<.97); o=a.copy(); o[...,3]=np.where(sh,np.clip(al-.07,0,1)*.62,al); o[sh,:3]=(.07,.20,.24); return Image.fromarray((o*255).round().astype('u1'))
def save(im,n,q=90): im.save(A+n,quality=q,method=4); print(n,im.size,os.path.getsize(A+n)//1024,'KB')
X=set(json.load(open(R+'src/data/fine.json'))['frames']) # 已經換成精緻版的圖，由 tools/pack_fine.py 打包，這裡不收
L=[]
def add(n,im,ax,ay):
    if n in X: return
    bb=im.getchannel('A').point(lambda v:255*(v>4)).getbbox(); L.append((n,im.crop(bb),ax-bb[0],ay-bb[1]))
def roof(n): # 屋頂染色層：中性色的屋頂，透明度取自遮罩；遊戲用 名稱~ 疊上去染色
    a=np.asarray(Image.open(T+n+'.png').convert('RGBA')).copy(); m=np.asarray(Image.open(T+n+'_m.png').convert('RGBA')).astype('f4'); a[...,3]=(np.clip(m[...,0]/249,0,1)*(m[...,3]/255)*a[...,3]).round(); return Image.fromarray(a)
for n,(w,h,ax,ay) in mt.items():
    if n=='tufts': im=soft(Image.open(T+n+'.png')); im.save(A+'tufts.webp',quality=82,method=4); continue # 草叢地磚自己一張，才能重複鋪
    if n.endswith('_m'): im=roof(n[:-2]); im.getchannel('A').point(lambda v:255*(v>4)).getbbox() and add(n[:-2]+'~',im,ax,ay)
    else: add(n,soft(Image.open(T+n+'.png')),ax,ay)
def fall(im,h): # 秋天的樹：把綠葉的色相轉到橘紅，樹幹和影子不動
    a=np.asarray(im.convert('RGBA')).copy(); q=np.asarray(Image.fromarray(a[...,:3]).convert('HSV')).copy(); g=(q[...,0]>42)&(q[...,0]<120)&(q[...,1]>50); q[...,0]=np.where(g,np.clip(h+(q[...,0].astype(int)-75)*.25,0,60),q[...,0]).astype('u1'); q[...,2]=np.where(g,np.clip(q[...,2]*1.18,0,255),q[...,2]).astype('u1'); a[...,:3]=np.asarray(Image.fromarray(q,'HSV').convert('RGB')); return Image.fromarray(a)
for src,out,h in(('t_leaf1','t_fall1',16),('t_leaf2','t_fall2',26),('t_leaf3','t_fall3',9)):
    for v in range(3): n=f'{src}_{v}'; w,h_,ax,ay=mt[n]; add(f'{out}_{v}',soft(fall(Image.open(T+n+'.png'),h)),ax,ay)
IT=['ore','ingot','tube','gear','rubber','tire','bike','copper','wire','cabin','food','post','chip']
for n in IT:
    im=Image.open(f'{T}it_{n}.png').convert('RGBA'); bb=im.getbbox(); s=max(bb[2]-bb[0],bb[3]-bb[1]); q=Image.new('RGBA',(s,s)); q.paste(im.crop(bb),((s-bb[2]+bb[0])//2,(s-bb[3]+bb[1])//2)); q=q.resize((96,96),Image.LANCZOS); q.save(A+f'i_{n}.webp',quality=92); add('i_'+n,q,48,48)
# 工具列縮圖：把樓層和屋頂疊起來
def comp(p,name):
    B=Image.new('RGBA',(900,900)); 
    for n,z in p: w,h,ax,ay=mt[n]; im=Image.open(T+n+'.png').convert('RGBA'); a=np.asarray(im).copy(); a[...,3][(a[...,:3].max(-1)<40)&(a[...,3]<200)]=0; B.alpha_composite(Image.fromarray(a),(int(450-ax),int(600-ay-z*78.4)))
    B=B.crop(B.getchannel('A').point(lambda v:255*(v>90)).getbbox()); B.thumbnail((150,120),Image.LANCZOS); B.save(A+f'u_{name}.webp',quality=92)
# 民宅和工坊的縮圖由 tools/pack_fine.py 產生
comp([('mine_1',0)],'mine'); comp([('rubber_1',0)],'rubber'); comp([('copper_1',0)],'copper'); comp([('station',0),('stationT',0)],'station'); comp([('hall',0)],'hall'); comp([('depot',0)],'depot')
for k in('farm','inn','lab','park','market','power','mill','ware','tower','dome','harbor','rail','air','coach'): comp([(k,0)],k)
comp([('wonder_2',0)],'wonder')
for k,n in(('harbor','ship0_0'),('rail','train0_0'),('air','plane0_0'),('coach','van0_00')): comp([(n,0)],'v_'+k)
if os.path.exists(T+'worldmap.png'): save(Image.open(T+'worldmap.png').convert('RGB').resize((1600,1000),Image.LANCZOS),'worldmap.webp',84)
L.sort(key=lambda t:-t[1].height); P=2048; pages=[]; fr={}
for n,im,ax,ay in L:
    w,h=im.width+4,im.height+4
    for pi,p in enumerate(pages):
        sh=next((s for s in p['s'] if s[2]+w<=P and h<=s[1]),None)
        if not sh and p['y']+h<=P: sh=[p['y'],h,0]; p['s'].append(sh); p['y']+=h
        if sh: break
    else: sh=[0,h,0]; pages.append(dict(im=Image.new('RGBA',(P,P)),s=[sh],y=h)); pi=len(pages)-1
    pages[pi]['im'].paste(im,(sh[2]+2,sh[0]+2)); fr[n]=[pi,sh[2]+2,sh[0]+2,im.width,im.height,round(ax,1),round(ay,1)]+([SC[n]] if n in SC else []); sh[2]+=w
for i,p in enumerate(pages): save(p['im'].crop((0,0,P,p['y'])),f's{i}.webp',90)
GW,GH,C=7680,4320,1080
if not ONLY:
    Image.MAX_IMAGE_PIXELS=None; G=Image.new('RGBA',(GW,GH)); e=.006 # 水面是透明的，樹影留在透明度裡
    for u in(0,1): # 四塊底圖拼回一張
        for v in(0,1): q=Image.open(T+f'ground_q{u}{v}.png').convert('RGBA'); G.paste(q,(0 if u==0 else GW-q.width,GH-q.height if v==0 else 0))
    tot=0; m=Image.open(T+'fallmask.png').convert('L'); m.resize((m.width//2,m.height//2),Image.BOX).convert('RGB').save(A+'fall.webp',quality=88)
    import numpy as np
    from scipy.ndimage import gaussian_filter as gf,binary_opening as bo
    a=np.asarray(G).copy(); m=a[...,3]<250; q=a[m].astype('float32'); o=np.maximum(q[:,3:],1); n=o*(1-.48*(1-np.clip(q[:,:3].max(1,keepdims=True)*o/255/100,0,1))); a[m]=np.concatenate([np.clip(q[:,:3]*o/n,0,255),np.where(q[:,3:]<1,0,n)],1).astype('uint8'); G=Image.fromarray(a) # 水面上的影子調淡，才看得到水在流
    bx=(886,212,2686,1112); q=a[int((bx[1]+1800)*1.5):int((bx[3]+1800)*1.5),int((bx[0]+1920)*1.5):int((bx[2]+1920)*1.5)].astype('float32'); r,g_,b_=[q[...,i]+1 for i in range(3)] # 沙灘上哪裡是沙：浪只打在沙上，不蓋過陽傘和小船
    sand=(g_/r>.76)&(g_/r<.97)&(b_/r>.45)&(b_/r<.82)&(r>60)|(q[...,3]<200); sand=gf(bo(sand,iterations=2).astype('float32'),1.6); Image.fromarray((np.clip(sand*1.6-.6,0,1)*255).astype('uint8')).resize((900,450),Image.BOX).convert('RGB').save(A+'sand.webp',quality=86)
    wj=json.load(open(R+'src/data/water.json')); wj['sand']=list(bx); json.dump(wj,open(R+'src/data/water.json','w'),separators=(',',':'))
    G.resize((1920,1080),Image.LANCZOS).save(A+'g.webp',quality=82,alpha_quality=80)
    for y in range(0,GH,C):
        for x in range(0,GW,C): f=A+f'g{x//C}_{y//C}.webp'; G.crop((max(0,x-1),max(0,y-1),min(GW,x+C+1),min(GH,y+C+1))).save(f,quality=84,alpha_quality=80,method=4); tot+=os.path.getsize(f)
json.dump(dict(pages=len(pages),frames=fr,gw=GW,gh=GH,gc=C),open(R+'src/data/atlas.json','w'),separators=(',',':'))
print('total MB',sum(os.path.getsize(f) for f in glob.glob(A+'*'))/1e6)
