import sys, json
from PIL import Image, ImageChops
names = ['initial','up-from-first','altdown','popover-amount','after-filter','sorted','tab-out','shift-tab-back','vscroll','toolpanel']
for n in names:
    a = Image.open(f'shots/cmp-base-{n}.png').convert('RGB'); b = Image.open(f'shots/cmp-cand-{n}.png').convert('RGB')
    d = ImageChops.difference(a, b); bbox = d.getbbox()
    cnt = sum(1 for p in d.getdata() if p != (0,0,0)) if bbox else 0
    print(n, 'same' if not bbox else f'diff px={cnt} bbox={bbox}')
A = json.load(open('cmp-base.json'))['out']; B = json.load(open('cmp-cand.json'))['out']
for n in names:
    for k in ['dom','focus','filters','log']:
        if A[n][k] != B[n][k]:
            if k == 'dom':
                a, b = A[n][k], B[n][k]
                i = next((i for i in range(min(len(a),len(b))) if a[i]!=b[i]), min(len(a),len(b)))
                print(n, 'DOM differs at', i, 'len', len(a), len(b), '\n  base:', a[max(0,i-150):i+200], '\n  cand:', b[max(0,i-150):i+200])
            else:
                print(n, k, 'base=', A[n][k][:300], '\n   cand=', B[n][k][:300])
