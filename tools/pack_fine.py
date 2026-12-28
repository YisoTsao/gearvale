"""把精緻版建築整理成圖集，寫進 public/a 和 src/data/fine.json：
  x0…      所有圖的小圖（遊戲座標一比一），一開始就載入
  xl0…     夜間燈光，和小圖一樣大，一開始就載入
  x_<組>.webp  大圖（三倍），畫面上用到才載入；一組通常就是一種建築
也順便重做工具列的縮圖。跑完要再跑 tools/pack.py --sprites，把同名的舊圖從原本的圖集拿掉。"""
import json,os,glob,re,numpy as np
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; T=R+'art-raw/fine/'; A=R+'public/a/'; P=2048; mt={}
for f in sorted(glob.glob(T+'meta_*.json'),key=os.path.getmtime): mt.update(json.load(open(f)))
def group(n): # 哪些圖要一起載入
    n=n.rstrip('~'); m=re.match(r'(pair|row|corner|square)(\d)_',n)
    if m: return m[1]+m[2]
    if n[:2]=='o_': return 'works' if n.startswith('o_works') else 'doors'
    if n[:2]=='k_': return 'block'
    if n[:2]=='j_' or n[:3]=='jm_': return 'works'
    if n[:3]=='gr_': return 'gear'
    m=re.match(r'(?:g|r|u\d)_(h\d|[a-z]+)(r?)',n); return m[1]+m[2]
def small(im): return im.convert('RGBa').resize(((im.width+2)//3,(im.height+2)//3),Image.BOX,box=(0,0,(im.width+2)//3*3,(im.height+2)//3*3)).convert('RGBA') if im.width%3==0==im.height%3 else small(pad(im))
def pad(im): q=Image.new('RGBA',((im.width+2)//3*3,(im.height+2)//3*3)); q.paste(im,(0,0)); return q # 先乘上透明度再縮，邊緣才不會變色
def roof(n): # 屋頂染色層，和 tools/pack.py 的做法一樣
    a=np.asarray(Image.open(T+n+'.png').convert('RGBA')).copy(); m=np.asarray(Image.open(T+n+'_m.png').convert('RGBA')).astype('f4'); a[...,3]=(np.clip(m[...,0]/249,0,1)*(m[...,3]/255)*a[...,3]).round(); return Image.fromarray(a)
def trim(L,n,im,ax,ay,k,lit=False):
    bb=im.getchannel('A').point(lambda v:255*(v>4)).getbbox()
    if lit: # 沒有亮的地方不用存，直接裁掉
        g=np.asarray(im)[...,:3].max(-1)>14; ys,xs=np.where(g); bb=None if g.sum()<12 else (int(xs.min()),int(ys.min()),int(xs.max())+1,int(ys.max())+1)
    if bb: L.append((n,im.crop(bb),ax-bb[0],ay-bb[1],k))
def pack(L):
    L=sorted(L,key=lambda t:-t[1].height); pages=[]; fr={}
    for n,im,ax,ay,k in L:
        w,h=im.width+4,im.height+4
        for pi,p in enumerate(pages):
            sh=next((s for s in p['s'] if s[2]+w<=P and h<=s[1]),None)
            if not sh and p['y']+h<=P: sh=[p['y'],h,0]; p['s'].append(sh); p['y']+=h
            if sh: break
        else: sh=[0,h,0]; pages.append(dict(im=Image.new('RGBA',(P,P)),s=[sh],y=h)); pi=len(pages)-1
        pages[pi]['im'].paste(im,(sh[2]+2,sh[0]+2)); fr[n]=[pi,sh[2]+2,sh[0]+2,im.width,im.height,round(ax,1),round(ay,1),k]; sh[2]+=w
    return [p['im'].crop((0,0,max(s[2] for s in p['s']),p['y'])) for p in pages],fr
tot={}
def save(im,f,q,tag): im.save(A+f,quality=q,method=4); a=tot.setdefault(tag,[0,0]); a[0]+=os.path.getsize(A+f); a[1]+=im.width*im.height*4
lo,li,hi=[],[],{}
for n,(w,h,ax,ay,k) in mt.items():
    if n.endswith('_m'): im,m=roof(n[:-2]),n[:-2]+'~'
    else: im,m=Image.open(T+n+'.png').convert('RGBA'),n
    if n.endswith('^'):
        t=1 if k<.6 else 3; trim(li,n[:-1],im if t==1 else small(im),ax/t,ay/t,k/t,True); continue # 新的燈光圖算圖時就是小的
    if n.endswith('_m') and not im.getchannel('A').point(lambda v:255*(v>4)).getbbox(): continue
    trim(hi.setdefault(group(m),[]),m,im,ax,ay,k); trim(lo,m,small(im),ax/3,ay/3,k/3)
for f in glob.glob(A+'x*.webp'): os.remove(f)
pl,fl=pack(lo); [save(p,f'x{i}.webp',90,'小圖') for i,p in enumerate(pl)]; pn,fn=pack(li); [save(p,f'xl{i}.webp',86,'燈光') for i,p in enumerate(pn)]; G={}
for g,L in sorted(hi.items()):
    p,fr=pack(L); [save(q,f'x_{g}{i or ""}.webp',88,'大圖') for i,q in enumerate(p)]; G[g]=dict(size=[[q.width,q.height] for q in p],frames=fr); print(g,len(L),[q.size for q in p],round(sum(q.width*q.height*4 for q in p)/1e6,1),'MB')
json.dump(dict(pages=len(pl),lights=len(pn),frames=fl,glow=fn,packs=G),open(R+'src/data/fine.json','w'),separators=(',',':'))
def thumb(p,name): # 工具列縮圖
    B=Image.new('RGBA',(1400,1400))
    for n,z in p: w,h,ax,ay,k=mt[n]; B.alpha_composite(Image.open(T+n+'.png').convert('RGBA'),(int(700-ax),int(950-ay-z*78.4*k)))
    B=B.crop(B.getchannel('A').point(lambda v:255*(v>90)).getbbox()); B.thumbnail((150,120),Image.LANCZOS); B.save(A+f'u_{name}.webp',quality=92)
for k in('smelt','tube','gear','tire','bike','wire','cabin'): thumb([(f'g_{k}',0)]+([('gr_0',0)] if k=='gear' else [])+[(f'r_{k}',1.02)],k)
thumb([('g_h1',0),('r_h1',1.02)],'house')
for t,(b,m) in tot.items(): print(t,'下載 KB',b//1024,'解壓 MB',round(m/1e6,1))
