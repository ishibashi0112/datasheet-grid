import re, sys, gzip, urllib.request, os
BASE='http://localhost:3682'
APP='/tmp/claude-0/-home-user/6561e27f-9830-449d-a82e-859386122c36/scratchpad/dogfood-pg/PG2/app/.next'
def chunks(path):
    html=urllib.request.urlopen(BASE+path).read().decode()
    srcs=re.findall(r'<script[^>]+src="([^"]+\.js)"', html)
    return sorted(set(srcs))
def gz(url):
    data=urllib.request.urlopen(BASE+url).read()
    return len(gzip.compress(data, 9)), len(data)
res={}
for p in ['/size/none','/size/standard','/size/standard-pg','/size/standard-en','/size/standard-pg-en','/nopart','/']:
    cs=chunks(p)
    res[p]={c:gz(c) for c in cs}
base=set(res['/size/none'])
for p,m in res.items():
    tot=sum(v[0] for v in m.values())
    extra=sum(v[0] for c,v in m.items() if c not in base)
    print(f"{p:24s} total gzip {tot/1024:7.2f}KB  beyond-no-grid {extra/1024:7.2f}KB  chunks {len(m)}")
def diff(a,b):
    A=set(res[a]);B=set(res[b])
    plus=sum(res[b][c][0] for c in B-A); minus=sum(res[a][c][0] for c in A-B)
    print(f"{a} -> {b}: +{plus/1024:.2f}KB -{minus/1024:.2f}KB net {(plus-minus)/1024:+.2f}KB", [c.split('/')[-1] for c in B-A])
diff('/size/standard','/size/standard-pg')
diff('/size/standard-en','/size/standard-pg-en')
diff('/size/standard','/size/standard-en')
