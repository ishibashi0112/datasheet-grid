const { chromium } = require('playwright');
const zlib = require('zlib');
(async () => {
  const browser = await chromium.launch();
  const out = {};
  for (const r of ['base', 'none', 'none-tree', 'std', 'std-tree']) {
    for (let run = 0; run < 2; run++) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const recs = [];
      let loadAt = null;
      page.on('load', () => { loadAt = Date.now(); });
      page.on('response', async (resp) => {
        if (resp.request().resourceType() !== 'script') return;
        const t = Date.now();
        try { const b = await resp.body(); recs.push({ u: resp.url(), b, t }); } catch {}
      });
      await page.goto(`http://localhost:3633/size/${r}`, { waitUntil: 'load' });
      await page.waitForTimeout(2500);
      const initial = recs.filter((x) => x.t <= loadAt + 5);
      const late = recs.filter((x) => x.t > loadAt + 5);
      const gz = (xs) => xs.reduce((a, x) => a + zlib.gzipSync(x.b, { level: 9 }).length, 0) / 1024;
      const all = Buffer.concat(recs.map((x) => x.b)).toString('utf8');
      const has = (s) => all.includes(s);
      out[r + '#' + run] = { initial: gz(initial).toFixed(2), late: gz(late).toFixed(2), lateFiles: late.length, treeToggle: has('ssg-tree-toggle'), treegrid: has('"treegrid"') || has("'treegrid'") || has('treegrid'), closedTreeRows: has('closedTreeRows'), expandTreeRow: has('expandTreeRow') };
      await ctx.close();
    }
  }
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(12), JSON.stringify(v));
  await browser.close();
})();
