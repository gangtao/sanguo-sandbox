# 审片用：把一批截图拼成联系表 python3 tools/tile.py <dir> [cols rows w]
import sys,glob,os
from PIL import Image,ImageDraw
d=sys.argv[1]; cols=int(sys.argv[2]) if len(sys.argv)>2 else 2; rows=int(sys.argv[3]) if len(sys.argv)>3 else 3; w=int(sys.argv[4]) if len(sys.argv)>4 else 640
fs=sorted(f for f in glob.glob(d+'/t*.jpg'))
h=w*9//16; n=cols*rows
for k in range(0,len(fs),n):
    im=Image.new('RGB',(cols*w,rows*h),'white'); dr=ImageDraw.Draw(im)
    for j,f in enumerate(fs[k:k+n]):
        a=Image.open(f).resize((w,h),Image.LANCZOS); x,y=(j%cols)*w,(j//cols)*h; im.paste(a,(x,y))
        dr.rectangle([x,y,x+70,y+16],fill='black'); dr.text((x+3,y+2),os.path.basename(f)[1:-4],fill='yellow')
    im.save(f'{d}/sheet{k//n:02d}.jpg',quality=80)
print(len(fs))
