// ページを開いたときに読み込まれた JS を集め、gzip して合計する(先読みのチャンクは分ける)
const zlib = require('zlib');
const { open, BASE } = require('./lib.cjs');
async function collect(path) {
  const { browser, page } = await open();
  const files = new Map();
  let phase = 'initial';
  page.on('response', async (res) => {
    const url = res.url();
    if (!/\.js(\?|$)/.test(url)) return;
    const p = phase;
    try { const body = await res.body(); files.set(url.replace(BASE, ''), { gz: zlib.gzipSync(body, { level: 9 }).length, phase: p, popup: /ssg-filter-popover|ssg-tool-panel/.test(body.toString('utf8')) }); } catch {}
  });
  await page.goto(BASE + path, { waitUntil: 'load' });
  phase = 'after-load';
  await page.waitForTimeout(4000);
  await browser.close();
  return files;
}
(async () => {
  const base = await collect('/settings');
  const target = await collect(process.argv[2] || '/employees');
  const sum = (m, f) => [...m.values()].filter(f).reduce((a, x) => a + x.gz, 0) / 1024;
  console.log('/settings  initial', sum(base, (x) => x.phase === 'initial').toFixed(2), 'KB');
  console.log(process.argv[2] || '/employees', 'initial', sum(target, (x) => x.phase === 'initial').toFixed(2), 'KB, after-load', sum(target, (x) => x.phase !== 'initial').toFixed(2), 'KB');
  let extra = 0;
  for (const [u, f] of target) if (!base.has(u)) { extra += f.gz; console.log('   only-in-page', (f.gz / 1024).toFixed(2).padStart(7), f.phase, f.popup ? '(popup)' : '', u); }
  console.log('page-specific JS total', (extra / 1024).toFixed(2), 'KB');
})();
