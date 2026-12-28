"""把 art-raw/cast 的圖整理成 public/a/c_*.webp 與 src/data/cast.json。和 pack.py 的圖集分開，重做建築圖集時不受影響"""
import json,os
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; T=R+'art-raw/cast/'; A=R+'public/a/'
import numpy as np
def soft(im): # 影子調淡、偏藍綠，和 pack.py 相同
    a=np.asarray(im.convert('RGBA')).astype('f4')/255; al=a[...,3]; sh=(a[...,:3].max(-1)<.06)&(al<.97); o=a.copy(); o[...,3]=np.where(sh,np.clip(al-.07,0,1)*.62,al); o[sh,:3]=(.07,.20,.24); return Image.fromarray((o*255).round().astype('u1'))
def save(im,n,q=88): im.save(A+n,quality=q,method=6); print(n,im.size,os.path.getsize(A+n)//1024,'KB')
for n in('wen','di','shi','ling','shang'): save(Image.open(T+n+'.png').convert('RGBA').resize((320,320),Image.LANCZOS),f'c_{n}.webp')
h=Image.open(T+'hero.png').convert('RGBA'); h=h.crop(h.getchannel('A').point(lambda v:255*(v>4)).getbbox()); h.thumbnail((640,640),Image.LANCZOS); save(h,'c_hero.webp')
for i in(1,2,3): save(Image.open(T+f'story{i}.png').convert('RGB').resize((880,660),Image.LANCZOS),f'c_story{i}.webp',80)
L=[]; W=1024
M={}; [M.update(json.load(open(T+f))) for f in('meta.json','metashang.json')] # 行商是後來加的，單獨算圖
for n,(w,h,ax,ay,k) in M.items(): im=soft(Image.open(T+n+'.png')); b=im.getchannel('A').point(lambda v:255*(v>4)).getbbox(); L.append((n,im.crop(b),ax-b[0],ay-b[1],k))
L.sort(key=lambda t:-t[1].height); x=y=rh=0; P=[]; fr={}
for n,im,ax,ay,k in L:
    if x+im.width+4>W: x=0; y+=rh; rh=0
    rh=max(rh,im.height+4); P.append((im,x+2,y+2)); fr[n]=[x+2,y+2,im.width,im.height,round(ax,1),round(ay,1),k]; x+=im.width+4
S=Image.new('RGBA',(W,y+rh)); [S.paste(im,(a,b)) for im,a,b in P]; save(S,'c_map.webp',90); json.dump(fr,open(R+'src/data/cast.json','w'),separators=(',',':'))
