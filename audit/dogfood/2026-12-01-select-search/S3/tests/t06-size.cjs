const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = process.env.BASE || 'http://localhost:3613';
async function measure(path) {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const files = [];
  let loaded = false;
  page.on('response', async (res) => {
    const url = res.url();
    if (!url.endsWith('.js') && !url.includes('.js?')) return;
    try {
      const body = await res.body();
      files.push({ url: url.replace(BASE, ''), raw: body.length, gz: zlib.gzipSync(body, { level: 9 }).length, phase: loaded ? 'after-load' : 'initial' });
    } catch {}
  });
  page.on('load', () => { loaded = true; });
  await page.goto(BASE + path, { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  await browser.close();
  return files;
}
(async () => {
  const out = {};
  for (const p of ['/about', '/employees-basic', '/employees']) {
    const files = await measure(p);
    const init = files.filter((f) => f.phase === 'initial');
    const after = files.filter((f) => f.phase === 'after-load');
    out[p] = { initialGz: init.reduce((a, f) => a + f.gz, 0), afterGz: after.reduce((a, f) => a + f.gz, 0), files };
    console.log(p, 'initial gz', (out[p].initialGz / 1024).toFixed(2), 'KB in', init.length, 'files; after-load gz', (out[p].afterGz / 1024).toFixed(2), 'KB in', after.length);
  }
  const grid = (p) => (out[p].initialGz - out['/about'].initialGz) / 1024;
  console.log('grid part basic', grid('/employees-basic').toFixed(2), 'KB; with selectSearch', grid('/employees').toFixed(2), 'KB; diff', (grid('/employees') - grid('/employees-basic')).toFixed(2), 'KB');
  // per-file diff
  const names = (p) => new Set(out[p].files.map((f) => f.url));
  const b = names('/employees-basic');
  console.log('files only in /employees:', out['/employees'].files.filter((f) => !b.has(f.url)).map((f) => `${f.url} ${(f.gz / 1024).toFixed(2)}KB ${f.phase}`));
  const e = names('/employees');
  console.log('files only in /employees-basic:', out['/employees-basic'].files.filter((f) => !e.has(f.url)).map((f) => `${f.url} ${(f.gz / 1024).toFixed(2)}KB ${f.phase}`));
})();
