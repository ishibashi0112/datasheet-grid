const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 2 })).newPage();
  await p.goto('http://localhost:3672/trap/min', { waitUntil: 'networkidle' }); await p.waitForSelector('.ssg-root'); await sleep(600);
  const c = p.locator('[data-row-key="6"] [data-ssg-col-key="date"]').first();
  const bb = await c.boundingBox();
  await p.screenshot({ path: '../shots/min-showOriginal.png', clip: { x: bb.x - 170, y: bb.y - 40, width: bb.width + 180, height: bb.height + 80 } });
  console.log(JSON.stringify(await c.evaluate((cell) => { const v = cell.querySelector('.ssg-cell-value').getBoundingClientRect(); const o = cell.querySelector('.ssg-diff-original').getBoundingClientRect(); const r = cell.getBoundingClientRect(); return { cls: cell.className, cell: [Math.round(r.left), Math.round(r.right)], original: [Math.round(o.left), Math.round(o.right)], value: [Math.round(v.left), Math.round(v.right)] }; })));
  await b.close();
})();
