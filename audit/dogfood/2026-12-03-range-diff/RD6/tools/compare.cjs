// 2 つの実行の結果(JSON とスクショ)を比べる
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch');
const [a, b] = process.argv.slice(2);
const dir = (l) => path.join(__dirname, '..', 'out', l);
const ra = JSON.parse(fs.readFileSync(path.join(dir(a), 'results.json')));
const rb = JSON.parse(fs.readFileSync(path.join(dir(b), 'results.json')));
const diffs = [];
const walk = (x, y, p) => {
  if (JSON.stringify(x) === JSON.stringify(y)) return;
  if (x && y && typeof x === 'object' && typeof y === 'object') {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], `${p}.${k}`);
    return;
  }
  diffs.push({ path: p, a: x, b: y });
};
for (const k of new Set([...Object.keys(ra), ...Object.keys(rb)])) if (k !== 'console') walk(ra[k], rb[k], k);
console.log('JSON の違い:', diffs.length);
for (const d of diffs.slice(0, 60)) console.log(' ', d.path, '|', JSON.stringify(d.a)?.slice(0, 200), '=>', JSON.stringify(d.b)?.slice(0, 200));
console.log('console', a, JSON.stringify(ra.console).slice(0, 400));
console.log('console', b, JSON.stringify(rb.console).slice(0, 400));
for (const f of fs.readdirSync(dir(a)).filter((f) => f.endsWith('.png'))) {
  const fb = path.join(dir(b), f);
  if (!fs.existsSync(fb)) { console.log('スクショ無し', f); continue; }
  const ia = PNG.sync.read(fs.readFileSync(path.join(dir(a), f)));
  const ib = PNG.sync.read(fs.readFileSync(fb));
  if (ia.width !== ib.width || ia.height !== ib.height) { console.log('大きさ違い', f); continue; }
  const out = new PNG({ width: ia.width, height: ia.height });
  const n = pixelmatch(ia.data, ib.data, out.data, ia.width, ia.height, { threshold: 0.1 });
  if (n > 0) fs.writeFileSync(path.join(dir(b), `diff-${f}`), PNG.sync.write(out));
  console.log('スクショ', f, n === 0 ? '同じ' : `${n} px 違う`);
}
