# 一覧画像: python3 trailer/sheet.py <dir> <out.jpg> [id 前方一致…] （1 ショット 1 行）
import glob,os,sys
from PIL import Image,ImageDraw
root,out,*ids=sys.argv[1:]
C=6;W=330;H=138
ds=[d for d in sorted(os.listdir(root)) if os.path.isdir(f'{root}/{d}') and (not ids or any(d.startswith(i) for i in ids))]
im=Image.new('RGB',(C*(W+3),len(ds)*(H+3)));dr=ImageDraw.Draw(im)
for y,n in enumerate(ds):
    f=sorted(glob.glob(f'{root}/{n}/*.jpg'))
    if len(f)>C: f=[f[round(i*(len(f)-1)/(C-1))] for i in range(C)]
    for x,p in enumerate(f): im.paste(Image.open(p).resize((W,H)),(x*(W+3),y*(H+3)))
    dr.text((4,y*(H+3)+H-14),n,fill=(255,255,0))
im.save(out,quality=88)
