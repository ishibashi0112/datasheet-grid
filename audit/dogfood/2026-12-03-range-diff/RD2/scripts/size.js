// ページごとの JS(gzip)の合計を部品の有無で比べる
const { chromium } = require('playwright');
const zlib = require('zlib');
(async () => {
  const b = await chromium.launch();
  const res = {};
  const files = {};
  for (const v of ['blank', 'standard', 'ct', 'ct-dv', 'ct-dv-rd', 'rd-only', 'dv-only']) {
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    const js = new Map();
    p.on('response', async (r) => {
      if (r.request().resourceType() === 'script' || /\.js(\?|$)/.test(r.url())) {
        try { const body = await r.body(); js.set(r.url(), body); } catch {}
      }
    });
    await p.goto(`http://localhost:3672/v/${v}`, { waitUntil: 'networkidle' });
    await p.waitForSelector('.ssg-root');
    await p.waitForTimeout(2500); // 遅延読み込み(ポップアップの部品の先読み)も入る
    let total = 0, initial = 0;
    files[v] = {};
    for (const [u, body] of js) { const g = zlib.gzipSync(body, { level: 9 }).length; total += g; files[v][u.replace(/^.*\/_next\/static\/chunks\//, '')] = g; }
    res[v] = { files: js.size, gzipKB: +(total / 1024).toFixed(2) };
    await ctx.close();
  }
  console.log(JSON.stringify(res, null, 1));
  const base = res.standard.gzipKB;
  for (const v of Object.keys(res)) console.log(v, 'grid part (vs blank page):', (res[v].gzipKB - res.blank.gzipKB).toFixed(2), 'KB');
  for (const v of Object.keys(res)) console.log(v, '+' + (res[v].gzipKB - base).toFixed(2) + 'KB vs standard');
  // React / Next の共通部分を除いたグリッドの分の目安: standard にだけ / 各ページにだけある chunk
  const common = Object.keys(files.standard).filter((f) => Object.keys(res).every((v) => f in files[v]));
  console.log('common chunks', common.length, 'gzip KB', (common.reduce((s, f) => s + files.standard[f], 0) / 1024).toFixed(2));
  for (const v of Object.keys(res)) { const own = Object.keys(files[v]).filter((f) => !common.includes(f)); console.log(v, 'own chunks', own.length, (own.reduce((s, f) => s + files[v][f], 0) / 1024).toFixed(2), 'KB'); }
  await b.close();
})();
