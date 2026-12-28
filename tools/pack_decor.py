"""自由沙盒工具列的裝飾小圖：從打包好的圖集裁出來。用法：python3 tools/pack_decor.py（改過圖集之後要重跑）"""
import json, os
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); A = json.load(open(f'{R}/src/data/atlas.json'))
for k, n in dict(leaf='t_leaf1_0', pine='t_pine_0', pink='t_pink_0', bloom='fl_hydrangea0', tulip='fl_tulip0', bench='bench', lamp='lamp').items():
    p, x, y, w, h = A['frames'][n][:5]; page = Image.open(f"{R}/public/a/{A['pages'][p] if isinstance(A['pages'], list) else f's{p}.webp'}").convert('RGBA'); q = page.crop((x, y, x + w, y + h)); q = q.crop(q.getbbox()); q.thumbnail((144, 118), Image.LANCZOS); q.save(f'{R}/public/a/u_d_{k}.webp', quality=88); print(k, q.size)
