import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
const require = createRequire(path.resolve('app110/package.json'))
const { PNG } = require('pngjs')
const pixelmatch = require('pixelmatch').default ?? require('pixelmatch')
const [a, b, out] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
for (const f of fs.readdirSync(a).filter((f) => f.endsWith('.png'))) {
  if (!fs.existsSync(path.join(b, f))) { console.log(f, 'missing in B'); continue }
  const ia = PNG.sync.read(fs.readFileSync(path.join(a, f)))
  const ib = PNG.sync.read(fs.readFileSync(path.join(b, f)))
  if (ia.width !== ib.width || ia.height !== ib.height) { console.log(f, 'size differs'); continue }
  const d = new PNG({ width: ia.width, height: ia.height })
  const n = pixelmatch(ia.data, ib.data, d.data, ia.width, ia.height, { threshold: 0.1 })
  if (n > 0) fs.writeFileSync(path.join(out, f), PNG.sync.write(d))
  console.log(f.padEnd(32), n)
}
