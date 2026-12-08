import sys, os, glob
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]
out = f'rec/imgdiff-{a}-vs-{b}'
os.makedirs(out, exist_ok=True)
n = 0
for fa in sorted(glob.glob(f'rec/{a}/*.png')):
    name = os.path.basename(fa)
    fb = f'rec/{b}/{name}'
    if not os.path.exists(fb):
        print('missing', name); continue
    ia, ib = Image.open(fa).convert('RGB'), Image.open(fb).convert('RGB')
    if ia.size != ib.size:
        print('size', name, ia.size, ib.size); n += 1; continue
    d = ImageChops.difference(ia, ib)
    bbox = d.getbbox()
    if bbox:
        px = sum(1 for p in d.getdata() if p != (0, 0, 0))
        print('DIFF', name, bbox, px, 'px')
        d.point(lambda v: 255 if v else 0).save(f'{out}/{name}')
        n += 1
print('images with differences:', n)
