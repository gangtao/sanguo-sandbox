"""烘焙沙盘地图：真实高程（AWS Terrain Tiles，Terrarium 编码，源自 SRTM 等公开数据）
+ 河道（汉代黄河、济水、官渡水等为学界推测的近似走向，漳水、沁水取 Natural Earth 今河道）。
输出 play/map/height.png（16 位高程拆成 R 高字节 G 低字节）、normal.png、color.jpg。
用法：python3 tools/bake_map.py"""
import math, io, json, os, urllib.request, pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'play/map'; OUT.mkdir(parents=True, exist_ok=True)
CACHE = pathlib.Path(os.environ.get('GEO_CACHE', '/tmp/claude-0/geo')); CACHE.mkdir(parents=True, exist_ok=True)
LON0, LON1, LAT0, LAT1 = 112.9, 115.3, 33.85, 36.5
Z = 10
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
# 重采样到等经纬度网格（沙盘按经纬度线性铺）
W, H = 1024, int(1024 * (LAT1 - LAT0) / ((LON1 - LON0) * math.cos(math.radians(35.1))))
lons = np.linspace(LON0, LON1, W); lats = np.linspace(LAT1, LAT0, H)
px_ = (np.array([tx(l) for l in lons]) - x0) * 256; py_ = (np.array([ty(l) for l in lats]) - y0) * 256
from scipy.ndimage import map_coordinates
yy, xx = np.meshgrid(py_, px_, indexing='ij')
h = map_coordinates(mos, [yy, xx], order=1).clip(-10, 3000)
print('grid', W, H, 'elev', h.min(), h.max())
def P(lon, lat): return ((lon - LON0) / (LON1 - LON0) * W, (LAT1 - lat) / (LAT1 - LAT0) * H)
# 河道
han = json.load(open(ROOT / 'data/geo.json'))
rivers = han['rivers']
ne = json.load(open(CACHE / 'rivers.geojson')) if (CACHE / 'rivers.geojson').exists() else None
if ne:
    for f in ne['features']:
        if f['properties'].get('name') in ('Zhang', 'Qin'):
            g = f['geometry']; ls = g['coordinates'] if g['type'] == 'MultiLineString' else [g['coordinates']]
            for l in ls: rivers.append({'name': f['properties']['name'], 'w': .006, 'pts': l, 'src': 'ne'})
S = 2  # 颜色图是高程网格的 2 倍分辨率
def smooth(pts, w, seed):
    # Catmull-Rom 加密，再叠两层正弦蛇曲，河道不再是折线
    P0 = np.array(pts, float); out = []
    for i in range(len(P0) - 1):
        a, b, c, d = P0[max(i - 1, 0)], P0[i], P0[i + 1], P0[min(i + 2, len(P0) - 1)]
        for t in np.linspace(0, 1, 40, endpoint=False):
            out.append(.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    out.append(P0[-1]); out = np.array(out)
    tang = np.gradient(out, axis=0); nrm = np.stack([-tang[:, 1], tang[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    s_ = np.cumsum(np.r_[0, np.linalg.norm(np.diff(out, axis=0), axis=1)])
    amp = w * .35 + .004
    off = amp * (np.sin(s_ * 13 + seed) + .45 * np.sin(s_ * 31 + seed * 2.3) + .18 * np.sin(s_ * 77 + seed * .7))
    return out + nrm * off[:, None]
mask = Image.new('L', (W * S, H * S)); md = ImageDraw.Draw(mask)
RJ = []
for k, r in enumerate(rivers):
    sp = r['pts'] if r.get('src') == 'ne' else smooth(r['pts'], r['w'], k * 1.7)
    RJ.append({'name': r['name'], 'w': r['w'], 'pts': [[round(float(a), 5), round(float(b), 5)] for a, b in sp][::2]})
    pts = [tuple(c * S for c in P(*p)) for p in sp]
    for i in range(len(pts) - 1):
        wv = r['w'] * (.85 + .3 * math.sin(i * .07 + k))
        wpx = max(2, int(wv / (LON1 - LON0) * W * S))
        md.line([pts[i], pts[i + 1]], fill=255, width=wpx)
        md.ellipse([pts[i][0] - wpx / 2, pts[i][1] - wpx / 2, pts[i][0] + wpx / 2, pts[i][1] + wpx / 2], fill=255)
lm = Image.new('L', mask.size); ld = ImageDraw.Draw(lm)
for lk in han['lakes']:
    pts = [tuple(c * S for c in P(*p)) for p in lk['pts']]; ld.polygon(pts, fill=255)
lm = lm.filter(ImageFilter.GaussianBlur(14)).point(lambda v: 255 if v > 110 else 0)
mask = Image.fromarray(np.maximum(np.asarray(mask), np.asarray(lm)))
mask = mask.filter(ImageFilter.GaussianBlur(1.2))
wm = np.asarray(mask.resize((W, H), Image.BILINEAR)).astype(np.float32) / 255
# 河槽压低一点，平原上也看得出河谷
h = h - wm * 6
hi = np.clip(h + 100, 0, 65535).astype(np.uint16)
Image.fromarray(np.dstack([(hi >> 8).astype(np.uint8), (hi & 255).astype(np.uint8), np.zeros_like(hi, np.uint8)])).save(OUT / 'height.png')
# 法线（细节高于网格）
hb = np.asarray(Image.fromarray(h).resize((W * S, H * S), Image.BICUBIC))
cell = (LON1 - LON0) * 111000 * math.cos(math.radians(35.1)) / (W * S)
ex = 6.0  # 法线用的竖向夸张
gx = np.gradient(hb, axis=1) / cell * ex; gz = np.gradient(hb, axis=0) / cell * ex
n = np.dstack([-gx, np.ones_like(gx), -gz]); n /= np.linalg.norm(n, axis=2, keepdims=True)
Image.fromarray(((np.dstack([n[..., 0], -n[..., 2], n[..., 1]]) * .5 + .5) * 255).astype(np.uint8)).save(OUT / 'normal.png')
# 颜色：沙盘涂色（平原黄土、丘陵土褐、山地灰绿、高山岩色），田畦细纹，河湖水色，坡面明暗
rng = np.random.default_rng(3)
def ramp(e):
    stops = [(-10, (172, 150, 108)), (60, (178, 156, 112)), (110, (160, 146, 102)), (250, (128, 120, 84)), (600, (104, 100, 74)), (1100, (118, 108, 92)), (1800, (150, 142, 130))]
    out = np.zeros(e.shape + (3,), np.float32)
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        t = np.clip((e - a) / (b - a), 0, 1)[..., None]; m = ((e >= a) & (e < b))[..., None]
        out = np.where(m, np.array(ca) * (1 - t) + np.array(cb) * t, out)
    out = np.where((e >= stops[-1][0])[..., None], np.array(stops[-1][1], np.float32), out)
    return out
col = ramp(hb)
yy2, xx2 = np.mgrid[0:H * S, 0:W * S]
fieldpat = (np.sin(xx2 * .9 + np.sin(yy2 * .05) * 3) * np.sin(yy2 * .7 + np.sin(xx2 * .04) * 2) > .3).astype(np.float32)
plain = np.clip(1 - (hb - 80) / 60, 0, 1)
col *= (1 - .05 * fieldpat * plain)[..., None]
col *= (.94 + .08 * rng.random(col.shape[:2]))[..., None]
from scipy.ndimage import gaussian_filter
lf = gaussian_filter(rng.random(col.shape[:2]), 40); lf = (lf - lf.mean()) / (lf.std() + 1e-9)
col *= (1 + .05 * lf * plain)[..., None]
wet = np.asarray(Image.fromarray((np.asarray(mask.filter(ImageFilter.GaussianBlur(25)))).astype(np.uint8))).astype(np.float32)[..., None] / 255
col = col * (1 - wet * plain[..., None] * .5) + np.array([128, 132, 92]) * wet * plain[..., None] * .5
shade = np.clip(n[..., 0] * -.6 + n[..., 1] * .8 + n[..., 2] * -.3, .4, 1.1)
col *= (.75 + .3 * shade)[..., None]
wmb = np.asarray(mask).astype(np.float32)[..., None] / 255
bank = np.asarray(mask.filter(ImageFilter.GaussianBlur(5))).astype(np.float32)[..., None] / 255
col = col * (1 - bank * .25) + np.array([196, 180, 140]) * bank * .25
col = col * (1 - wmb) + np.array([70, 88, 92]) * wmb
Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(OUT / 'color.jpg', quality=88)
json.dump({'rivers': RJ, 'lakes': han['lakes']}, open(OUT / 'rivers.json', 'w'))
json.dump({'lon': [LON0, LON1], 'lat': [LAT0, LAT1], 'w': W, 'h': H, 'offset': 100}, open(OUT / 'meta.json', 'w'))
print('done', OUT)
