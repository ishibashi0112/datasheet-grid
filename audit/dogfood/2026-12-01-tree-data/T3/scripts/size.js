const { chromium } = require('playwright');
const zlib = require('zlib');
(async () => {
  const browser = await chromium.launch();
  const res = {};
  for (const r of ['base', 'none', 'none-tree', 'std', 'std-tree', 'full', '../wbs']) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const bodies = new Map();
    page.on('response', async (resp) => {
      const u = resp.url();
      if (resp.request().resourceType() === 'script') {
        try { bodies.set(u, await resp.body()); } catch {}
      }
    });
    await page.goto(`http://localhost:3633/size/${r}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500); // idle preloads (popups) may load
    let raw = 0, gz = 0;
    const files = [];
    for (const [u, b] of bodies) { const g = zlib.gzipSync(b, { level: 9 }).length; raw += b.length; gz += g; files.push([u.split('/').pop(), (g / 1024).toFixed(1)]); }
    res[r] = { files: bodies.size, rawKB: (raw / 1024).toFixed(1), gzKB: (gz / 1024).toFixed(2), list: files };
    await ctx.close();
  }
  for (const [k, v] of Object.entries(res)) console.log(k.padEnd(10), 'files', v.files, 'raw', v.rawKB, 'KB gzip', v.gzKB, 'KB');
  const d = (a, b) => (Number(res[a].gzKB) - Number(res[b].gzKB)).toFixed(2);
  console.log('none - base =', d('none', 'base'), '| none-tree - none =', d('none-tree', 'none'), '| std - base =', d('std', 'base'), '| std-tree - std =', d('std-tree', 'std'), '| full - base =', d('full', 'base'));
  console.log(JSON.stringify(res['std-tree'].list), '\n', JSON.stringify(res['std'].list));
  await browser.close();
})();
