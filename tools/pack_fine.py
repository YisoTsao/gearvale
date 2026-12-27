"""把精緻版樣本整理成自己的圖集：public/a/x*.webp（白天）、xl*.webp（夜間燈光，解析度減半）和 src/data/fine.json。不動原本的圖集"""
import json,os,glob,numpy as np
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; T=R+'art-raw/fine/'; A=R+'public/a/'; P=2048; mt={}
for f in sorted(glob.glob(T+'meta_*.json'),key=os.path.getmtime): mt.update(json.load(open(f)))
def pack(night,pre):
    L=[]
    for n,(w,h,ax,ay,k) in mt.items():
        if n.endswith('^')!=night: continue
        im=Image.open(T+n+'.png').convert('RGBA')
        if night: # 半解析度：先乘上透明度再縮，邊緣才不會變色
            im=im.convert('RGBa').resize(((w+1)//2,(h+1)//2),Image.BOX).convert('RGBA'); ax/=2; ay/=2; k/=2; n=n[:-1]
        bb=im.getchannel('A').point(lambda v:255*(v>4)).getbbox(); L.append((n,im.crop(bb),ax-bb[0],ay-bb[1],k))
    L.sort(key=lambda t:-t[1].height); pages=[]; fr={}
    for n,im,ax,ay,k in L:
        w,h=im.width+4,im.height+4
        for pi,p in enumerate(pages):
            sh=next((s for s in p['s'] if s[2]+w<=P and h<=s[1]),None)
            if not sh and p['y']+h<=P: sh=[p['y'],h,0]; p['s'].append(sh); p['y']+=h
            if sh: break
        else: sh=[0,h,0]; pages.append(dict(im=Image.new('RGBA',(P,P)),s=[sh],y=h)); pi=len(pages)-1
        pages[pi]['im'].paste(im,(sh[2]+2,sh[0]+2)); fr[n]=[pi,sh[2]+2,sh[0]+2,im.width,im.height,round(ax,1),round(ay,1),k]; sh[2]+=w
    b=m=0
    for i,p in enumerate(pages): q=p['im'].crop((0,0,P,p['y'])); q=q.crop((0,0,q.getbbox()[2]+2,p['y'])); f=f'{A}{pre}{i}.webp'; q.save(f,quality=90 if not night else 86,method=6); b+=os.path.getsize(f); m+=q.width*q.height*4; print(f,q.size)
    print(pre,'下載 KB',b//1024,'解壓 MB',round(m/1e6,1)); return len(pages),fr
for f in glob.glob(A+'x*.webp'): os.remove(f)
n,fr=pack(False,'x'); k,gl=pack(True,'xl'); json.dump(dict(pages=n,lights=k,frames=fr,glow=gl),open(R+'src/data/fine.json','w'),separators=(',',':'))
