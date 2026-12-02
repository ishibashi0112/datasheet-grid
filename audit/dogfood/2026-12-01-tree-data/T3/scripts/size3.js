const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const bodies = [];
  page.on('response', async (resp) => { if (resp.request().resourceType() === 'script') { try { bodies.push(await resp.body()); } catch {} } });
  await page.goto('http://localhost:3633/size/none', { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  const all = Buffer.concat(bodies).toString('utf8');
  fs.writeFileSync('scripts/esb/turbo-none.js', all);
  const esb = fs.readdirSync('scripts/esb/out-none').map((f) => fs.readFileSync('scripts/esb/out-none/' + f, 'utf8')).join('\n');
  const esbTree = fs.readdirSync('scripts/esb/out-nonetree').map((f) => fs.readFileSync('scripts/esb/out-nonetree/' + f, 'utf8')).join('\n');
  const probes = ['ssg-find-bar', 'ssg-fill-handle', 'ssg-col-drag-float', 'ssg-total-row', 'ssg-pinned', 'ssg-tree-aggregate', 'ssg-tree-indent', 'ssg-tree-toggle', 'ssg-unsaved-mark', 'ssg-col-group-cell', 'ssg-scroll-hint', 'ssg-chip', 'ssg-ime-input', 'ssg-select-search', 'ssg-label-row', 'ssg-group-caption', 'ssg-refetch-bar', 'ssg-menu-panel', 'ssg-filter-chip', 'ssg-ctx', 'tree-unmatched'];
  for (const p of probes) console.log(p.padEnd(22), 'turbo-none:', all.includes(p), ' esbuild-none:', esb.includes(p), ' esbuild-none+tree:', esbTree.includes(p));
  await browser.close();
})();
