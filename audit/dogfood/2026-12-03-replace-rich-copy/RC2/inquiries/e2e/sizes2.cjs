const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = 'http://localhost:3662';
(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (let round = 0; round < 2; round++) for (const name of ['empty', 'none', 'standard', 'find', 'replace', 'rich', 'both']) {
    const page = await browser.newPage();
    const js = new Map();
    let loaded = false;
    page.on('response', async (res) => {
      const url = res.url();
      if (/\.js(\?|$)/.test(url)) { const late = loaded; try { const b = await res.body(); js.set(url, { b, late }); } catch {} }
    });
    page.on('load', () => { setTimeout(() => { loaded = true; }, 200); });
    await page.goto(`${BASE}/size/${name}`, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    let early = 0, late = 0;
    for (const [, { b, late: l }] of js) { const g = zlib.gzipSync(b, { level: 9 }).length; if (l) late += g; else early += g; }
    out[name] = out[name] || [];
    out[name].push({ early, late, files: js.size });
    await page.close();
  }
  const kb = (n) => (n / 1024).toFixed(2);
  for (const [k, arr] of Object.entries(out)) console.log(k.padEnd(9), arr.map((v) => `initial ${kb(v.early - out.empty[0].early)}KB (+late ${kb(v.late)}KB, files ${v.files})`).join(' | '));
  await browser.close();
})();
