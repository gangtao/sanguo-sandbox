"""把 sheet.js 的截图拼成联系表：python3 yiling/tools/tile.py [列数=3] [每张宽=640]"""
import json, sys
from PIL import Image, ImageDraw
cols = int(sys.argv[1]) if len(sys.argv) > 1 else 3; w = int(sys.argv[2]) if len(sys.argv) > 2 else 640
L = json.load(open('out/frames/list.json')); per = cols * 3; n = 0
for k in range(0, len(L), per):
    part = L[k:k + per]; h = w * 9 // 16; im = Image.new('RGB', (cols * w, ((len(part) + cols - 1) // cols) * h), 'white'); d = ImageDraw.Draw(im)
    for j, it in enumerate(part):
        f = Image.open(it['fn']).resize((w, h)); im.paste(f, ((j % cols) * w, (j // cols) * h)); d.rectangle([(j % cols) * w, (j // cols) * h, (j % cols) * w + 150, (j // cols) * h + 16], fill='black'); d.text(((j % cols) * w + 3, (j // cols) * h + 2), f"{it['a']} #{it['i']} t={it['t']}", fill='white')
    n += 1; im.save(f'out/sheet-{n:02d}.jpg', quality=80); print(f'out/sheet-{n:02d}.jpg', part[0]['a'], part[0]['i'], '->', part[-1]['a'], part[-1]['i'])
