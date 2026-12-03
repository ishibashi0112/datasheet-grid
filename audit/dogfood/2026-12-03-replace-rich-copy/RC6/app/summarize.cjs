const r = require(require('path').resolve(process.argv[2], 'result.json'))
const only = process.argv[3]
for (const s of r.steps) {
  if (only && !s.name.includes(only)) continue
  console.log('##', s.name, s.error ? 'ERROR ' + s.error.slice(0, 300) : '')
  if (s.error) continue
  const ex = JSON.stringify(s.extra)
  console.log('  extra:', ex && ex.slice(0, 900))
  if (s.clip.length) console.log('  clip:', JSON.stringify(s.clip).slice(0, 400))
  if (s.keys.length) console.log('  keys:', JSON.stringify(s.keys))
  if (s.log.length) console.log('  log:', s.log.map((l) => l.grid + ':' + l.event + ':' + JSON.stringify(l.data).slice(0, 120)).join(' | ').slice(0, 700))
  if (s.server.length) console.log('  server:', JSON.stringify(s.server).slice(0, 600))
}
console.log('console(non-vite):', JSON.stringify(r.console.filter((c) => !/vite|DevTools/.test(c.text))).slice(0, 2000))
console.log('pageErrors', r.pageErrors)
