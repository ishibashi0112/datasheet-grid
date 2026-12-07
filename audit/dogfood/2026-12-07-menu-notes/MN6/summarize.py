import json, sys
d=json.load(open(sys.argv[1]))
for i,s in enumerate(d['steps']):
  if 'error' in s: print(i,'ERROR',s['name'],s['error'][:80]); continue
  a=s['active']
  print(i,s['name'],'| log:',[l['type'] for l in s['log']],'| menus:',[(m['label'],len(m['items'])) for m in s['menus']],'| active:',a and (a['tag'],a['role'],a['label'] or a['text'][:12]),'| clip:',repr(s['clipboard'])[:30],'| ctx:',[c['defaultPrevented'] for c in s['ctx']], '| rows', s['rowsLen'], s['changes'], 'tip', s['tooltip'])
print('console', d['console'])
