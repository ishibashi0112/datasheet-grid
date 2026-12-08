import json, sys, os, difflib, re
a, b = sys.argv[1], sys.argv[2]
A=json.load(open(f'rec/{a}/steps.json')); B=json.load(open(f'rec/{b}/steps.json'))
print('console A', A['console']); print('console B', B['console'])
nd=0
for i,(x,y) in enumerate(zip(A['steps'],B['steps'])):
  diffs=[]
  for k in sorted(set(x)|set(y)):
    if x.get(k)!=y.get(k): diffs.append(k)
  idx=str(i).zfill(2)
  ha=open(f'rec/{a}/{idx}-{x["name"]}.html').read() if os.path.exists(f'rec/{a}/{idx}-{x["name"]}.html') else ''
  hb=open(f'rec/{b}/{idx}-{y["name"]}.html').read() if os.path.exists(f'rec/{b}/{idx}-{y["name"]}.html') else ''
  norm=lambda h:[l for l in h.splitlines() if '<script' not in l and not re.search(r'class="ssg-tooltip ssg-motion-off" aria-hidden', l)]
  hd = [l for l in difflib.unified_diff(norm(ha), norm(hb), lineterm='', n=0) if not l.startswith(('---','+++','@@'))]
  if diffs or hd:
    nd+=1
    print(f'== {idx} {x["name"]}: fields {diffs}, html lines {len(hd)}')
    for k in diffs:
      print('   ', k, 'A=', json.dumps(x.get(k), ensure_ascii=False)[:600])
      print('   ', k, 'B=', json.dumps(y.get(k), ensure_ascii=False)[:600])
    for l in hd[:int(os.environ.get('HD','12'))]: print('     ', l[:300])
print('steps with differences:', nd, 'of', len(A['steps']), len(B['steps']))
