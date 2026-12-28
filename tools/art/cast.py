"""四位有名字的鎮民：溫伯（鎮長）、小滴（鐘錶匠）、石叔（老礦工）、鈴鈴（送貨員，吉祥物）。cast_sprites.py 負責算圖"""
from lib import *
import people as PP
PP.limb.__defaults__=(16,) # 大圖看得到手臂的稜角，切細一點
CAST=dict(
 wen=dict(skin='a',hc='hWhite',hair='short',hat=('cast',None),who='wen',top='tTeal',leg='tNavy',shoe='bootK',extra='vest',vest='tMust',collar='tCream',fat=1.16),
 di=dict(skin='d',hc='hRed',hair='bob',who='di',top='tCream',low='skirt',leg='tPurple',trim='tMust',shoe='bootR',boots=1,extra='apron',apron='tBrown',sleeve='short',collar='tPurple'),
 shi=dict(skin='b',hc='hGrey',hair='short',hat=('cast',None),who='shi',top='tRed',leg='tDenim',shoe='bootB',boots=1,extra='overall',beard=1,fat=1.14,collar='tRed'),
 shang=dict(skin='c',hc='hBlack',hair='short',hat=('straw','tPurple'),top='tPurple',leg='tKhaki',shoe='bootB',boots=1,extra='pack',collar='tMust'), # 來訪的行商，沒有名字
 ling=dict(skin='a',hc='hChest',hair='braid',hat=('cast',None),who='ling',top='tMust',leg='tNavy',shoe='bootR',boots=1,extra='scarf',vest='tRed',collar='tCream'))
def mats():
    M('smile','#A34A3A',.6); M('hWhite','#F1EDE4',.75,noise=.03); M('brass','#E9B13A',.28,.55); M('lens','#7FD3E8',.08,coat=.8); M('paper','#FFF6DF',.8); M('wax','#C6402F',.4)
_head=PP.head
def bell(b,x,y,z,s=1):
    """黃銅鈴鐺：鈴鈴的記號"""
    PP.loft(b,[(x,y,z-.034*s,.044*s,.044*s),(x,y,z-.026*s,.04*s,.04*s),(x,y,z-.004*s,.031*s,.031*s),(x,y,z+.018*s,.024*s,.024*s),(x,y,z+.03*s,.01*s,.01*s)],'brass',18); b.torus(x,y,z-.032*s,.043*s,.006*s,'brass',seg=18); b.sph(x,y,z-.042*s,.013*s,'ink',ico=2); b.torus(x,y,z+.036*s,.011*s,.004*s,'brass','X',seg=10)
def head(b,o,p,look=0):
    w=p.get('who'); R=.118
    if not w: return _head(b,o,p,look)
    X0=b.X.copy(); b.X=X0@Matrix.Translation((o[0],o[1],o[2]+.018))@Matrix.Rotation(look,4,'Z')@Matrix.Diagonal((1.16,1.16,1.16,1)); _head(b,(0,0,0),p) # 頭大一點，縮小也認得出來
    if w in('di','ling'): PP.limb(b,[(R*.9,-.04,-.043),(R*.95,-.022,-.059),(R*.97,0,-.065),(R*.95,.022,-.059),(R*.9,.04,-.043)],(.004,.006,.0065,.006,.004),'smile') # 笑開的嘴
    if w=='wen': # 高禮帽、大白鬍子、單邊眼鏡
        b.cyl(-.01,0,.066,.178,.015,'tTeal',seg=30,bev=.006); PP.loft(b,[(-.01,0,.07,.12,.122),(-.01,0,.15,.112,.114),(-.01,0,.235,.124,.126)],'tTeal',26); PP.loft(b,[(-.01,0,.08,.123,.125),(-.01,0,.112,.119,.121)],'tMust',26,False); b.gear(.112,0,.097,.028,.014,'brass','X',8)
        for v in(-1,1): PP.limb(b,[(.112,v*.006,-.036),(.112,v*.045,-.05),(.088,v*.085,-.036),(.078,v*.103,-.012)],(.018,.023,.014,.004),'hWhite'); PP.limb(b,[(R*.92,v*.022,.05),(R*.9,v*.048,.06),(R*.82,v*.072,.05)],(.008,.011,.006),'hWhite')
        b.torus(R*1.0,.046,.012,.029,.005,'brass','X',seg=20); b.tube([(R*.98,.074,.0),(.09,.1,-.07),(.07,.09,-.13)],.0028,'brass',5)
    if w=='di': # 推到額頭上的護目鏡，頭髮上插著一把小螺絲起子
        b.tube([(math.cos(a)*.129-.012,math.sin(a)*.133,.075) for a in[i*2*PI/28 for i in range(29)]],.012,'tBrown',6,closed=True)
        for v in(-1,1): b.cyl(.118,v*.044,.086,.037,.036,'brass','X',seg=20,bev=.006); b.cyl(.136,v*.044,.086,.028,.012,'lens','X',seg=20,bev=.003)
        b.tube([(-.05,-.13,.02),(-.02,-.13,.11)],.006,'steel',6); b.tube([(-.02,-.13,.105),(.0,-.13,.165)],.013,'tRed',8)
    if w=='shi': # 黃色安全帽、頭燈、大鬍子
        b.sph(-.008,0,.036,.14,'must',(1.06,1.02,.94),cut=.01); b.cyl(.004,0,.036,.168,.015,'must',seg=30,bev=.006); PP.limb(b,[(.135,0,.075),(.06,0,.158),(-.05,0,.168),(-.14,0,.09)],(.014,.017,.017,.012),'mustD'); b.cyl(.14,0,.094,.036,.036,'dark','X',seg=18,bev=.005); b.cyl(.16,0,.094,.029,.012,'glassW','X',seg=18,bev=.003)
        PP.loft(b,[(.07,0,-.03,.05,.09),(.078,0,-.075,.06,.098),(.076,0,-.12,.05,.078),(.07,0,-.17,.02,.03)],'hGrey',18); [PP.limb(b,[(.114,v*.004,-.034),(.116,v*.035,-.046),(.1,v*.064,-.046)],(.016,.018,.007),'hGrey') for v in(-1,1)]; [PP.limb(b,[(R*.93,v*.022,.044),(R*.88,v*.066,.044)],(.01,.008),'hGrey') for v in(-1,1)]
    if w=='ling': # 紅色大盤帽，帽子前面一顆大鈴鐺
        b.sph(-.02,0,.096,.158,'tRed',(1.04,1.08,.6)); PP.loft(b,[(-.006,0,.062,.128,.13),(-.006,0,.095,.13,.132)],'tCream',26,False); b.box(.13,0,.066,.085,.17,.016,'tRed',.008,tilt=('Y',.16)); b.sph(-.02,0,.19,.016,'tCream',ico=2); bell(b,.15,0,.112,1.15)
    b.X=X0
PP.head=head
