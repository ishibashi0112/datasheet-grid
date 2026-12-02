const path = require('path')
const a = require(path.resolve(process.argv[2]))
const b = require(path.resolve(process.argv[3]))
const ignore = new Set((process.argv[4] || '').split(',').filter(Boolean))
const stable = (v) => JSON.stringify(v)
const byName = new Map(b.snaps.map((s) => [s.name, s]))
let diffs = 0
for (const sa of a.snaps) {
  const sb = byName.get(sa.name)
  if (!sb) { console.log(`!! ${sa.name} missing in B`); diffs++; continue }
  for (const k of Object.keys({ ...sa, ...sb })) {
    if (ignore.has(k)) continue
    const va = sa[k], vb = sb[k]
    if (stable(va) === stable(vb)) continue
    diffs++
    if (k === 'rows' && Array.isArray(va) && Array.isArray(vb)) {
      const n = Math.max(va.length, vb.length)
      const out = []
      for (let i = 0; i < n; i++) if (stable(va[i]) !== stable(vb[i])) out.push(`[${i}] A=${stable(va[i])}\n        B=${stable(vb[i])}`)
      console.log(`-- ${sa.name}.rows (len A=${va.length} B=${vb.length})\n     ${out.slice(0, 6).join('\n     ')}`)
    } else if (k === 'rowClasses') {
      const keys = new Set([...Object.keys(va || {}), ...Object.keys(vb || {})])
      const out = []
      for (const key of keys) if ((va || {})[key] !== (vb || {})[key]) out.push(`${key}: A=${(va || {})[key]} | B=${(vb || {})[key]}`)
      console.log(`-- ${sa.name}.rowClasses\n     ${out.slice(0, 8).join('\n     ')}`)
    } else {
      console.log(`-- ${sa.name}.${k}\n     A=${stable(va).slice(0, 700)}\n     B=${stable(vb).slice(0, 700)}`)
    }
  }
}
console.log(`console A=${a.console.length} B=${b.console.length}`)
for (const c of b.console) if (!a.console.includes(c)) console.log('  B only:', c.slice(0, 300))
for (const c of a.console) if (!b.console.includes(c)) console.log('  A only:', c.slice(0, 300))
console.log('diffs', diffs)
