"""把 art-raw/home（tools/art/home_sprites.py）整理成 public/a/c_home.webp、工具列和物品的小圖，與 src/data/home.json。和其他圖集分開，重做那些圖集時不受影響"""
import json,os,numpy as np
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'; T=R+'art-raw/home/'; A=R+'public/a/'
def soft(im): # 影子調淡、偏藍綠，和 pack.py 相同
    a=np.asarray(im.convert('RGBA')).astype('f4')/255; al=a[...,3]; sh=(a[...,:3].max(-1)<.06)&(al<.97); o=a.copy(); o[...,3]=np.where(sh,np.clip(al-.07,0,1)*.62,al); o[sh,:3]=(.07,.20,.24); return Image.fromarray((o*255).round().astype('u1'))
def save(im,n,q=90): im.save(A+n,quality=q,method=6); print(n,im.size,os.path.getsize(A+n)//1024,'KB')
M=json.load(open(T+'meta.json')); L=[]
for n,(w,h,ax,ay) in M.items():
    im=soft(Image.open(T+n+'.png')); b=im.getchannel('A').point(lambda v:255*(v>4)).getbbox()
    if n.startswith('it_'): im=im.crop(b); s=max(im.size); q=Image.new('RGBA',(s,s)); q.paste(im,((s-im.width)//2,(s-im.height)//2)); q=q.resize((96,96),Image.LANCZOS); save(q,f'i_{n[3:]}.webp',92); L.append(('i_'+n[3:],q,48,48)); continue
    L.append((n,im.crop(b),ax-b[0],ay-b[1]))
    if '_' not in n: a=np.asarray(Image.open(T+n+'.png').convert('RGBA')).copy(); a[...,3][(a[...,:3].max(-1)<40)&(a[...,3]<200)]=0; u=Image.fromarray(a); u=u.crop(u.getchannel('A').point(lambda v:255*(v>90)).getbbox()); u.thumbnail((150,120),Image.LANCZOS); save(u,f'u_{n}.webp',92)
L.sort(key=lambda t:-t[1].height); W=1024; x=y=rh=0; P=[]; fr={}
for n,im,ax,ay in L:
    if x+im.width+4>W: x=0; y+=rh; rh=0
    rh=max(rh,im.height+4); P.append((im,x+2,y+2)); fr[n]=[x+2,y+2,im.width,im.height,round(ax,1),round(ay,1)]; x+=im.width+4
S=Image.new('RGBA',(W,y+rh)); [S.paste(im,(a,b)) for im,a,b in P]; save(S,'c_home.webp'); json.dump(fr,open(R+'src/data/home.json','w'),separators=(',',':')); S2=Image.new('RGB',S.size,'#8fc46a'); S2.paste(S,(0,0),S); S2.save('/tmp/home.png')
