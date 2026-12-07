// 2 つの runs ディレクトリを段ごとに比べる(画素・DOM・通知・フォーカス・aria・コンソール)
const fs = require('fs')
const path = require('path')
const { PNG } = require('/tmp/dogfood-hf/HF6/tools/node_modules/pngjs')
const pixelmatch = require('/tmp/dogfood-hf/HF6/tools/node_modules/pixelmatch')
const [a, b, diffDir] = process.argv.slice(2)
fs.mkdirSync(diffDir, { recursive: true })
const norm = (s) => String(s).replace(/localhost:\d+/g, 'localhost:PORT')
const files = fs.readdirSync(a).filter((f) => f.endsWith('.json') && f !== 'errors.json').sort()
const summary = []
for (const f of files) {
  const id = f.replace('.json', '')
  const pa = path.join(a, f), pb = path.join(b, f)
  if (!fs.existsSync(pb)) { summary.push(`${id}: MISSING in b`); continue }
  const A = JSON.parse(fs.readFileSync(pa, 'utf8')), B = JSON.parse(fs.readFileSync(pb, 'utf8'))
  const out = []
  // 画素
  const ia = PNG.sync.read(fs.readFileSync(path.join(a, id + '.png')))
  const ib = PNG.sync.read(fs.readFileSync(path.join(b, id + '.png')))
  if (ia.width !== ib.width || ia.height !== ib.height) out.push(`size ${ia.width}x${ia.height} vs ${ib.width}x${ib.height}`)
  else {
    const d = new PNG({ width: ia.width, height: ia.height })
    const n = pixelmatch(ia.data, ib.data, d.data, ia.width, ia.height, { threshold: 0 })
    if (n) { out.push(`pixels ${n}`); fs.writeFileSync(path.join(diffDir, id + '.diff.png'), PNG.sync.write(d)) }
  }
  const dA = norm(A.dom), dB = norm(B.dom)
  if (dA !== dB) {
    let i = 0
    while (i < dA.length && dA[i] === dB[i]) i++
    out.push(`dom differs at ${i}: A=…${dA.slice(Math.max(0, i - 120), i + 160)}… | B=…${dB.slice(Math.max(0, i - 120), i + 160)}…`)
  }
  const lA = JSON.stringify(A.log), lB = JSON.stringify(B.log)
  if (lA !== lB) {
    const ta = A.log.map((e) => e.type).join(','), tb = B.log.map((e) => e.type).join(',')
    if (ta !== tb) out.push(`log types: A=[${ta}] B=[${tb}]`)
    else {
      A.log.forEach((e, k) => {
        const x = JSON.stringify(e.value), y = JSON.stringify(B.log[k].value)
        if (x !== y) out.push(`log[${k}] ${e.type}: A=${x.slice(0, 300)} B=${y.slice(0, 300)}`)
      })
    }
  }
  if (JSON.stringify(A.asks) !== JSON.stringify(B.asks)) out.push(`asks differ: A=${JSON.stringify(A.asks).slice(0, 400)} B=${JSON.stringify(B.asks).slice(0, 400)}`)
  if (JSON.stringify(A.focus) !== JSON.stringify(B.focus)) out.push(`focus: A=${JSON.stringify(A.focus)} B=${JSON.stringify(B.focus)}`)
  if (norm(A.bottom) !== norm(B.bottom)) out.push(`bottom: A=${A.bottom} B=${B.bottom}`)
  if (norm(A.aria) !== norm(B.aria)) {
    const la = A.aria.split('\n'), lb = B.aria.split('\n')
    const k = la.findIndex((l, i) => l !== lb[i])
    out.push(`aria line ${k}: A=${la[k]} | B=${lb[k]}`)
  }
  const cA = JSON.stringify(A.console.map((m) => norm(m.text))), cB = JSON.stringify(B.console.map((m) => norm(m.text)))
  if (cA !== cB) out.push(`console: A=${cA.slice(0, 600)} B=${cB.slice(0, 600)}`)
  summary.push(`${id}: ${out.length ? '\n   ' + out.join('\n   ') : 'same'}`)
}
console.log(summary.join('\n'))
