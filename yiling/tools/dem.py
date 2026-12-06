"""取真实高程（AWS Terrain Tiles，Terrarium 编码），重采样到等经纬度网格，存成 /tmp/geo/yiling_dem.npy。"""
import math, os, urllib.request, pathlib
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
CACHE = pathlib.Path(os.environ.get('GEO_CACHE', '/tmp/geo')); CACHE.mkdir(parents=True, exist_ok=True)
LON0, LON1, LAT0, LAT1 = 109.2, 112.5, 29.85, 31.45
Z = 10
def tx(lon): return (lon + 180) / 360 * 2 ** Z
def ty(lat): r = math.radians(lat); return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** Z
def grid():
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
    return map_coordinates(mos, [yy, xx], order=1).clip(-10, 3200)
if __name__ == '__main__':
    h = grid(); np.save(CACHE / 'yiling_dem.npy', h); print(h.shape, h.min(), h.max())
    v = np.clip(h / 2200, 0, 1); Image.fromarray((v ** .5 * 255).astype(np.uint8)).save(CACHE / 'dem_preview.png')
