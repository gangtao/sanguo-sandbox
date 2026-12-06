"""把 out/review 里的截图按段拼成联系表：python3 chibi/tools/sheet.py <前缀> [列数] [单张宽]"""
import sys, glob, os
from PIL import Image
pre = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 3; w = int(sys.argv[3]) if len(sys.argv) > 3 else 640
fs = sorted(glob.glob(f'out/review/{pre}*.jpg'))
ims = [Image.open(f) for f in fs]; h = int(w * ims[0].height / ims[0].width); rows = (len(ims) + cols - 1) // cols
sh = Image.new('RGB', (cols * w, rows * h), 'white')
for i, im in enumerate(ims): sh.paste(im.resize((w, h), Image.LANCZOS), ((i % cols) * w, (i // cols) * h))
out = f'out/sheet-{pre}.jpg'; sh.save(out, quality=80); print(out, len(ims), sh.size)
