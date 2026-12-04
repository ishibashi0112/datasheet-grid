const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = 'http://localhost:3662';
(async () => {
  const browser = await chromium.launch();
  const sets = {};
  for (const name of ['empty', 'none', 'standard', 'both']) {
    const page = await browser.newPage();
    const js = new Map();
    page.on('response', async (res) => { const url = res.url(); if (/\.js(\?|$)/.test(url)) { try { js.set(url.split('/').pop(), await res.body()); } catch {} } });
    await page.goto(`${BASE}/size/${name}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    sets[name] = js;
  }
  const emptyKeys = new Set(sets.empty.keys());
  for (const name of ['none', 'standard', 'both']) {
    console.log('==', name);
    for (const [k, b] of sets[name]) {
      if (emptyKeys.has(k)) continue;
      const s = b.toString();
      const tags = ['ColumnFilterPopover', 'ssg-filter-popover', 'toolPanel', 'ssg-tool-panel', 'virtual-core', 'ssg-find-bar', 'text/html', 'mso-number-format', 'findReplace', 'React'].filter((t) => s.includes(t));
      console.log(' ', k.padEnd(28), (zlib.gzipSync(b, { level: 9 }).length / 1024).toFixed(2) + 'KB', tags.join(','));
    }
  }
  await browser.close();
})();
