"""把地標的小圖（tools/art/town_ground.py --mark）收成 public/a/m.webp 和 src/data/marks.json。
只留和底圖不一樣的地方，邊緣淡出，所以水面和旁邊的草地仍然是原本的底圖"""
import json,glob,os
from PIL import Image,ImageChops,ImageFilter
R=os.path.dirname(os.path.abspath(__file__))+'/../'; D=R+'art-raw/marks/'; A=json.load(open(R+'src/data/atlas.json')); J=json.load(open(D+'t.json')); K=A['gw']/5120
G=Image.new('RGBA',(A['gw'],A['gh']))
for f in glob.glob(R+'public/a/g?_?.webp'): x,y=f[-8:-5].split('_'); G.paste(Image.open(f).convert('RGBA'),(int(x)*A['gc'],int(y)*A['gc']))
CUT=dict(light=((0,0,.29,.6),(.7,0,1,.45)),view=((.7,.86,1,1),)) # 橋和水面的半透明影子，不要動到
L=[]; F={}
for k,(x0,y0,x1,y1) in J.items():
    X,Y=round((x0+1920)*K),round((y0+1800)*K)
    for on in(0,1):
        im=Image.open(D+f't_{k}{on}.png').convert('RGBA'); b=G.crop((X,Y,X+im.width,Y+im.height)); w=Image.new('RGBA',im.size,(70,150,190,255)); f=lambda q: Image.alpha_composite(w,q).convert('RGB').filter(ImageFilter.GaussianBlur(1.6))
        d=ImageChops.difference(f(im),f(b)); r,g,c=d.split(); m=ImageChops.lighter(ImageChops.lighter(r,g),c).point(lambda v: 255 if v>20 else 0).filter(ImageFilter.MinFilter(3 if k=='view' else 5)).filter(ImageFilter.MaxFilter(9 if k=='view' else 15)).filter(ImageFilter.GaussianBlur(2.5))
        e=Image.new('L',im.size,0); e.paste(255,(6,6,im.width-6,im.height-6)); [e.paste(0,tuple(int(v*(im.width,im.height)[i%2]) for i,v in enumerate(q))) for q in CUT.get(k,())]; m=ImageChops.multiply(m,e.filter(ImageFilter.GaussianBlur(3))); im.putalpha(ImageChops.multiply(im.getchannel('A'),m)); L.append((f'{k}{on}',im,X/K-1920,Y/K-1800))
r=Image.open(D+'rotor.png').convert('RGBA'); r=r.resize((288,288),Image.LANCZOS); L.append(('rotor',r,0,0)); L.sort(key=lambda q:-q[1].height)
W=1536; x=y=h=0; P=[]
for n,im,u,v in L:
    if x+im.width>W: x=0; y+=h+2; h=0
    P.append((im,x,y)); F[n]=[x,y,im.width,im.height,round(u,2),round(v,2)]; x+=im.width+2; h=max(h,im.height)
O=Image.new('RGBA',(W,y+h)); [O.paste(im,(a,b)) for im,a,b in P]; O.save(R+'public/a/m.webp',quality=88,method=6); json.dump(dict(k=K,w=O.width,h=O.height,f=F),open(R+'src/data/marks.json','w'),separators=(',',':')); print(O.size,os.path.getsize(R+'public/a/m.webp')//1024,'KB')
# 年表的插圖：整塊原圖，待修在上、修好在下
C=dict(mill=(.5,.36,.8),view=(.5,.42,.86),light=(.5,.3,.98),mine=(.5,.55,.8)); Q=Image.new('RGB',(4*224,448))
for i,(k,(cx,cy,q)) in enumerate(C.items()):
    for on in(0,1):
        im=Image.open(D+f't_{k}{on}.png').convert('RGBA'); a=Image.new('RGBA',im.size,(66,160,205,255)); a.alpha_composite(im)
        if k=='mill' and on: x0,y0=J[k][:2]; g=r.rotate(20,Image.BICUBIC); t=3.2*1.3/288; u,v=(396.2-x0)*K,(417.8-y0)*K; a0,b0,d0=32*t*K,16*t*K,39.2*t*K; g=g.transform(im.size,Image.AFFINE,(1/a0,0,144-u/a0,-b0/(a0*d0),1/d0,144-v/d0+b0*u/(a0*d0)),Image.BICUBIC); a.alpha_composite(g)
        z=min(min(im.size)*1.0,max(im.size)*q); x=min(max(0,im.width*cx-z/2),im.width-z); y=min(max(0,im.height*cy-z/2),im.height-z); Q.paste(a.convert('RGB').crop((int(x),int(y),int(x+z),int(y+z))).resize((224,224),Image.LANCZOS),(i*224,on*224))
Q.save(R+'public/a/m_pic.webp',quality=86,method=6); print('pic',os.path.getsize(R+'public/a/m_pic.webp')//1024,'KB'); Q.save('/tmp/m.png')
