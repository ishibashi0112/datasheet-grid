const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch').default || require('pixelmatch');
const [dirA, tagA, dirB, tagB, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
for (const f of fs.readdirSync(dirA).filter((f) => f.startsWith(tagA + '-'))) {
  const name = f.slice(tagA.length + 1);
  const fb = path.join(dirB, `${tagB}-${name}`);
  if (!fs.existsSync(fb)) { console.log('missing', name); continue; }
  const a = PNG.sync.read(fs.readFileSync(path.join(dirA, f)));
  const b = PNG.sync.read(fs.readFileSync(fb));
  if (a.width !== b.width || a.height !== b.height) { console.log(name, 'size differs'); continue; }
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  if (n > 0) fs.writeFileSync(path.join(outDir, `diff-${name}`), PNG.sync.write(diff));
  console.log(name.padEnd(30), n);
}
