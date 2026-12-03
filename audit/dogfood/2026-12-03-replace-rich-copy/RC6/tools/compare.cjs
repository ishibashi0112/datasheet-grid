// node compare.cjs <dirA> <dirB>
const fs = require('fs'), path = require('path')
const { PNG } = require('pngjs')
const pixelmatch = require('pixelmatch').default ?? require('pixelmatch')
const [a, b] = process.argv.slice(2)
const strip = (v) => JSON.parse(JSON.stringify(v, (k, x) => (k === 'at' ? undefined : x)))
const ra = strip(JSON.parse(fs.readFileSync(path.join(a, 'result.json'))))
const rb = strip(JSON.parse(fs.readFileSync(path.join(b, 'result.json'))))
function diff(x, y, p, out) {
  if (JSON.stringify(x) === JSON.stringify(y)) return
  if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) diff(x[k], y[k], p + '.' + k, out)
    return
  }
  if (Array.isArray(x) && Array.isArray(y) && x.length === y.length) {
    x.forEach((_, i) => diff(x[i], y[i], p + '[' + i + ']', out))
    return
  }
  out.push(p + '\n    A: ' + JSON.stringify(x)?.slice(0, 500) + '\n    B: ' + JSON.stringify(y)?.slice(0, 500))
}
const out = []
diff(ra.initial, rb.initial, 'initial', out)
const names = new Set([...ra.steps.map((s) => s.name), ...rb.steps.map((s) => s.name)])
for (const n of names) diff(ra.steps.find((s) => s.name === n), rb.steps.find((s) => s.name === n), n, out)
const filt = (c) => c.filter((m) => !/vite|DevTools/.test(m.text))
diff(filt(ra.console), filt(rb.console), 'console', out)
diff(ra.pageErrors, rb.pageErrors, 'pageErrors', out)
console.log(out.length ? out.join('\n') : 'JSON: no differences')
for (const f of fs.readdirSync(a).filter((f) => f.endsWith('.png'))) {
  if (!fs.existsSync(path.join(b, f))) { console.log('missing png', f); continue }
  const ia = PNG.sync.read(fs.readFileSync(path.join(a, f)))
  const ib = PNG.sync.read(fs.readFileSync(path.join(b, f)))
  if (ia.width !== ib.width || ia.height !== ib.height) { console.log(f, 'size differs'); continue }
  const d = new PNG({ width: ia.width, height: ia.height })
  const n = pixelmatch(ia.data, ib.data, d.data, ia.width, ia.height, { threshold: 0.1 })
  if (n > 0) fs.writeFileSync(path.join(b, 'diff-' + f), PNG.sync.write(d))
  console.log('png', f, 'diff pixels', n)
}
