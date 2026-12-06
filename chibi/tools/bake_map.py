"""烘焙赤壁战区地图：真实高程（AWS Terrain Tiles，Terrarium 编码）+ 河道。
长江、汉水取 Natural Earth 今河道（汉代河道与今不尽相同，属近似）；沮水、云梦泽、洞庭、彭蠡为推测的示意范围。
输出 chibi/map/height.png（16 位高程拆成 R 高字节 G 低字节）、rivers.json、meta.json。
用法：python3 chibi/tools/bake_map.py   （需要 numpy、pillow、scipy；NE_RIVERS 指向 ne_10m_rivers_lake_centerlines.geojson）"""
import math, json, os, urllib.request, pathlib
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'map'; OUT.mkdir(parents=True, exist_ok=True)
CACHE = pathlib.Path(os.environ.get('GEO_CACHE', '/tmp/geo')); CACHE.mkdir(parents=True, exist_ok=True)
NE = os.environ.get('NE_RIVERS', '/tmp/ne.json')
LON0, LON1, LAT0, LAT1 = 111.05, 116.1, 29.15, 32.35
Z = 9
def tx(lon): return (lon + 180) / 360 * 2 ** Z
def ty(lat): r = math.radians(lat); return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** Z
x0, x1 = int(tx(LON0)), int(tx(LON1)); y0, y1 = int(ty(LAT1)), int(ty(LAT0))
mos = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
for X in range(x0, x1 + 1):
    for Y in range(y0, y1 + 1):
        f = CACHE / f't{Z}_{X}_{Y}.png'
        if not f.exists():
            f.write_bytes(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{X}/{Y}.png', timeout=60).read())
        a = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
        mos[(Y - y0) * 256:(Y - y0 + 1) * 256, (X - x0) * 256:(X - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
W = 1024; H = int(W * (LAT1 - LAT0) / ((LON1 - LON0) * math.cos(math.radians((LAT0 + LAT1) / 2))))
lons = np.linspace(LON0, LON1, W); lats = np.linspace(LAT1, LAT0, H)
px_ = (np.array([tx(l) for l in lons]) - x0) * 256; py_ = (np.array([ty(l) for l in lats]) - y0) * 256
yy, xx = np.meshgrid(py_, px_, indexing='ij')
h = map_coordinates(mos, [yy, xx], order=1).clip(-10, 3000)
h = gaussian_filter(h, 1.0)
print('grid', W, H, 'elev', h.min(), h.max())
def crm(pts, n=6):
    P0 = np.array(pts, float); out = []
    for i in range(len(P0) - 1):
        a, b, c, d = P0[max(i - 1, 0)], P0[i], P0[i + 1], P0[min(i + 2, len(P0) - 1)]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    out.append(P0[-1]); return [[round(float(a), 4), round(float(b), 4)] for a, b in out]
def simplify(pts, eps):
    out = [pts[0]]
    for p in pts[1:]:
        if math.hypot(p[0] - out[-1][0], p[1] - out[-1][1]) >= eps: out.append(p)
    if out[-1] != pts[-1]: out.append(pts[-1])
    return out
ne = json.load(open(NE)); segs = {'jiang': [], 'han': []}
for f in ne['features']:
    n = f['properties'].get('name'); g = f['geometry']
    if not g or n not in ('Chang Jiang', 'Yangtze', 'Han'): continue
    for l in (g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]):
        pts = [[c[0], c[1]] for c in l if LON0 - .4 < c[0] < LON1 + .4 and LAT0 - .3 < c[1] < LAT1 + .6]
        if len(pts) > 20: segs['han' if n == 'Han' else 'jiang'].append(pts)
# 长江：三段首尾相接，自西向东
J = sorted(segs['jiang'], key=lambda s: min(p[0] for p in s)); jiang = []
for s in J:
    if s[0][0] > s[-1][0]: s = s[::-1]
    jiang += s
han = max(segs['han'], key=len)
rivers = [
    {'id': 'jiang', 'name': '江', 'w': .020, 'pts': crm(simplify(jiang, .02), 4)},
    {'id': 'han', 'name': '汉水', 'w': .010, 'pts': crm(simplify(han, .02), 4)},
    {'id': 'ju', 'name': '沮水', 'w': .004, 'pts': crm([[111.62, 31.32], [111.7, 31.12], [111.8, 30.96], [111.86, 30.84], [111.93, 30.68], [112.02, 30.52], [112.07, 30.4], [112.1, 30.3]], 8)},
]
lakes = [
    {'name': '洞庭', 'pts': [[112.72, 29.15], [112.76, 29.3], [112.9, 29.4], [113.04, 29.4], [113.1, 29.3], [113.08, 29.15]]},
    {'name': '彭蠡泽', 'pts': [[115.98, 29.15], [116.0, 29.45], [116.06, 29.66], [116.1, 29.66], [116.1, 29.15]]},
]
marsh = [{'name': '云梦泽', 'pts': [[112.5, 30.22], [112.62, 30.42], [112.95, 30.44], [113.3, 30.34], [113.52, 30.2], [113.5, 30.02], [113.3, 29.9], [112.95, 29.9], [112.68, 29.98]]}]
hi = np.clip(h + 100, 0, 65535).astype(np.uint16)
Image.fromarray(np.dstack([(hi >> 8).astype(np.uint8), (hi & 255).astype(np.uint8), np.zeros_like(hi, np.uint8)])).save(OUT / 'height.png')
json.dump({'rivers': rivers, 'lakes': lakes, 'marsh': marsh}, open(OUT / 'rivers.json', 'w'), ensure_ascii=False)
json.dump({'lon': [LON0, LON1], 'lat': [LAT0, LAT1], 'w': W, 'h': H, 'offset': 100}, open(OUT / 'meta.json', 'w'))
print('done', OUT, [len(r['pts']) for r in rivers])
