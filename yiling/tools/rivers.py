"""沿真实高程找河道：锚点之间在高程网格上走“最低路径”（峡谷里就是江面），输出经纬度折线。"""
import heapq, math, json, pathlib, sys
import numpy as np
from PIL import Image, ImageDraw
from dem import LON0, LON1, LAT0, LAT1, CACHE
h = np.load(CACHE / 'yiling_dem.npy'); H, W = h.shape
def ij(lon, lat): return (int(round((LAT1 - lat) / (LAT1 - LAT0) * (H - 1))), int(round((lon - LON0) / (LON1 - LON0) * (W - 1))))
def ll(i, j): return (LON0 + j / (W - 1) * (LON1 - LON0), LAT1 - i / (H - 1) * (LAT1 - LAT0))
def path(a, b, pad=40):
    (i0, j0), (i1, j1) = ij(*a), ij(*b)
    lo_i, hi_i = max(0, min(i0, i1) - pad), min(H - 1, max(i0, i1) + pad); lo_j, hi_j = max(0, min(j0, j1) - pad), min(W - 1, max(j0, j1) + pad)
    base = min(h[i0, j0], h[i1, j1])
    dist = {(i0, j0): 0.0}; prev = {}; pq = [(0.0, i0, j0)]
    while pq:
        d, i, j = heapq.heappop(pq)
        if (i, j) == (i1, j1): break
        if d > dist.get((i, j), 1e18): continue
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                if not (di or dj): continue
                a_, b_ = i + di, j + dj
                if a_ < lo_i or a_ > hi_i or b_ < lo_j or b_ > hi_j: continue
                c = (1 + (max(0.0, h[a_, b_] - base + 5) / 12) ** 2) * math.hypot(di, dj)
                nd = d + c
                if nd < dist.get((a_, b_), 1e18): dist[(a_, b_)] = nd; prev[(a_, b_)] = (i, j); heapq.heappush(pq, (nd, a_, b_))
    out = [(i1, j1)]
    while out[-1] != (i0, j0): out.append(prev[out[-1]])
    return out[::-1]
def trace(anchors):
    cells = []
    for a, b in zip(anchors, anchors[1:]):
        p = path(a, b); cells += p if not cells else p[1:]
    pts = np.array([ll(i, j) for i, j in cells])
    # 平滑
    k = 4; pad = np.r_[np.repeat(pts[:1], k, 0), pts, np.repeat(pts[-1:], k, 0)]
    sm = np.array([pad[i:i + 2 * k + 1].mean(0) for i in range(len(pts))]); sm[0] = pts[0]; sm[-1] = pts[-1]
    return [[round(float(x), 5), round(float(y), 5)] for x, y in sm[::2]] + [[round(float(sm[-1][0]), 5), round(float(sm[-1][1]), 5)]]
R = {
  '江': dict(w=.02, a=[(109.2, 30.93), (109.52, 31.03), (109.88, 31.07), (110.34, 31.04), (110.7, 30.9), (111.0, 30.83), (111.27, 30.75), (111.3, 30.68), (111.42, 30.52), (111.46, 30.4), (111.5, 30.3), (111.62, 30.33), (111.76, 30.41), (111.9, 30.33), (112.05, 30.26), (112.2, 30.3), (112.3, 30.2), (112.25, 30.05), (112.4, 29.9), (112.42, 29.85)]),
  '夷水': dict(w=.008, a=[(109.9, 30.4), (110.3, 30.45), (110.7, 30.42), (111.0, 30.45), (111.2, 30.47), (111.46, 30.4)]),
  '沮漳水': dict(w=.006, a=[(111.55, 31.45), (111.65, 31.1), (111.82, 30.85), (111.95, 30.6), (112.1, 30.4), (112.12, 30.3)]),
  '大宁河': dict(w=.005, a=[(109.65, 31.45), (109.62, 31.3), (109.88, 31.07)]),
  '香溪': dict(w=.005, a=[(110.75, 31.35), (110.76, 31.1), (110.75, 30.96)]),
}
if __name__ == '__main__':
    out = []
    for name, r in R.items():
        try: out.append({'name': name, 'w': r['w'], 'pts': trace(r['a'])})
        except Exception as e: print('fail', name, e)
    json.dump(out, open(CACHE / 'yiling_rivers.json', 'w'))
    v = np.clip(h / 2200, 0, 1) ** .5; im = Image.fromarray((np.dstack([v, v, v]) * 255).astype(np.uint8)).resize((W * 2, H * 2)); d = ImageDraw.Draw(im)
    for r in out: d.line([tuple(c * 2 for c in ij(*p)[::-1]) for p in r["pts"]], fill=(60, 160, 255), width=2)
    for r in R.values():
        for a in r['a']: i, j = ij(*a); d.ellipse([j * 2 - 3, i * 2 - 3, j * 2 + 3, i * 2 + 3], outline=(255, 60, 60))
    im.save(CACHE / 'rivers_preview.png'); print('ok', [(r['name'], len(r['pts'])) for r in out])
