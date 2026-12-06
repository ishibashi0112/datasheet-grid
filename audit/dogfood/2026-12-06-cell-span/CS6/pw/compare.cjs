// 2 つの版の控えを比べる: node compare.cjs <dirA> <dirB> [--verbose]
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch');
const Diff = require('diff');
const [a, b] = process.argv.slice(2);
const verbose = process.argv.includes('--verbose');
const files = fs.readdirSync(a).filter((f) => f.endsWith('.json') && /^[a-z]+-\d\d-/.test(f)).sort();
const tokens = (html) => html.split(/(?=<)/);
let total = 0;
const report = [];
for (const f of files) {
  const pa = path.join(a, f);
  const pb = path.join(b, f);
  if (!fs.existsSync(pb)) {
    report.push(`${f}: B に無い`);
    continue;
  }
  const A = JSON.parse(fs.readFileSync(pa));
  const B = JSON.parse(fs.readFileSync(pb));
  for (const X of [A, B]) if (Array.isArray(X.log)) X.log = X.log.map(({ seq, ...rest }) => rest);
  const diffs = [];
  for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const sa = typeof A[key] === 'string' ? A[key] : JSON.stringify(A[key]);
    const sb = typeof B[key] === 'string' ? B[key] : JSON.stringify(B[key]);
    if (sa === sb) continue;
    if (key === 'dom' || key === 'portals') {
      const ta = key === 'dom' ? tokens(A[key]) : tokens(A[key].join('\n'));
      const tb = key === 'dom' ? tokens(B[key]) : tokens(B[key].join('\n'));
      const d = Diff.diffArrays(ta, tb);
      const changes = [];
      for (const part of d) {
        if (part.added || part.removed) changes.push(`${part.added ? '+' : '-'} ${part.value.join('').slice(0, verbose ? 2000 : 400)}`);
      }
      diffs.push(`${key}: ${changes.length} 箇所\n      ${changes.slice(0, verbose ? 40 : 6).join('\n      ')}`);
    } else {
      diffs.push(`${key}:\n      A ${sa?.slice(0, verbose ? 3000 : 600)}\n      B ${sb?.slice(0, verbose ? 3000 : 600)}`);
    }
  }
  const png = f.replace(/\.json$/, '.png');
  let px = 0;
  if (fs.existsSync(path.join(a, png)) && fs.existsSync(path.join(b, png))) {
    const ia = PNG.sync.read(fs.readFileSync(path.join(a, png)));
    const ib = PNG.sync.read(fs.readFileSync(path.join(b, png)));
    if (ia.width !== ib.width || ia.height !== ib.height) px = -1;
    else {
      const out = new PNG({ width: ia.width, height: ia.height });
      px = pixelmatch(ia.data, ib.data, out.data, ia.width, ia.height, { threshold: 0 });
      if (px > 0) {
        fs.mkdirSync(path.join(b, '_diff'), { recursive: true });
        fs.writeFileSync(path.join(b, '_diff', png), PNG.sync.write(out));
      }
    }
  }
  if (px !== 0) diffs.push(`png: ${px} px`);
  if (diffs.length) {
    total++;
    report.push(`■ ${f}\n    ${diffs.join('\n    ')}`);
  }
}
// そのほかのファイル(クリップボード・CSV)
for (const f of fs.readdirSync(a).filter((f) => !/^[a-z]+-\d\d-/.test(f) && !f.startsWith('_') && f !== 'summary.json')) {
  const pb = path.join(b, f);
  if (!fs.existsSync(pb)) { report.push(`${f}: B に無い`); continue; }
  if (fs.readFileSync(path.join(a, f), 'utf8') !== fs.readFileSync(pb, 'utf8')) {
    total++;
    report.push(`■ ${f} が違う`);
  }
}
const sa = JSON.parse(fs.readFileSync(path.join(a, 'summary.json')));
const sb = JSON.parse(fs.readFileSync(path.join(b, 'summary.json')));
if (JSON.stringify(sa) !== JSON.stringify(sb)) report.push(`summary が違う\n A ${JSON.stringify(sa).slice(0, 1500)}\n B ${JSON.stringify(sb).slice(0, 1500)}`);
console.log(report.join('\n'));
console.log(`\n違う段: ${total} / ${files.length}`);
