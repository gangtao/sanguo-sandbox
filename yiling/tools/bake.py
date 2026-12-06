"""烘焙夷陵之战舆图：python3 dem.py && python3 rivers.py && python3 bake.py
输出 ../map/height.png（16 位高程，R 高字节 G 低字节，偏移 100）、rivers.json（长江等河道沿真实高程的谷底走）、meta.json。"""
import json, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from dem import LON0, LON1, LAT0, LAT1, CACHE
OUT = pathlib.Path(__file__).resolve().parent.parent / 'map'; OUT.mkdir(exist_ok=True)
h = np.load(CACHE / 'yiling_dem.npy'); H, W = h.shape
rivers = json.load(open(CACHE / 'yiling_rivers.json'))
S = 2; mask = Image.new('L', (W * S, H * S)); md = ImageDraw.Draw(mask)
P = lambda lon, lat: ((lon - LON0) / (LON1 - LON0) * W * S, (LAT1 - lat) / (LAT1 - LAT0) * H * S)
for r in rivers:
    wpx = max(2, int(r['w'] / (LON1 - LON0) * W * S)); md.line([P(*p) for p in r['pts']], fill=255, width=wpx)
wm = np.asarray(mask.filter(ImageFilter.GaussianBlur(1.5)).resize((W, H), Image.BILINEAR)).astype(np.float32) / 255
h = h - wm * 6
hi = np.clip(h + 100, 0, 65535).astype(np.uint16)
Image.fromarray(np.dstack([(hi >> 8).astype(np.uint8), (hi & 255).astype(np.uint8), np.zeros_like(hi, np.uint8)])).save(OUT / 'height.png')
json.dump({'rivers': rivers, 'lakes': []}, open(OUT / 'rivers.json', 'w'), ensure_ascii=False)
json.dump({'lon': [LON0, LON1], 'lat': [LAT0, LAT1], 'w': W, 'h': H, 'offset': 100}, open(OUT / 'meta.json', 'w'))
print('done', W, H)
