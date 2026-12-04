const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto('http://localhost:3672/trap/min', { waitUntil: 'networkidle' }); await p.waitForSelector('.ssg-root'); await sleep(600);
  for (const off of [0, -6]) {
    await p.evaluate((o) => { const root = document.querySelector('.ssg-root'); const s = [...root.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY)); s.scrollTop = 51 * 36 - o; }, off);
    await sleep(500);
    const lab = await p.evaluate(() => { const hdr = document.querySelector('[role=columnheader]').getBoundingClientRect().bottom; const l = document.querySelector('.ssg-range-decoration-label'); const f = document.querySelector('.ssg-range-decoration'); const row = document.querySelector('[data-row-key="51"]'); return { row: !!row, frameTopMinusHeader: f && Math.round(f.getBoundingClientRect().top - hdr), labelHiddenPx: l && Math.round(hdr - l.getBoundingClientRect().top), labelH: l && Math.round(l.getBoundingClientRect().height) }; });
    console.log('offset', off, JSON.stringify(lab));
    if (off === 0) await p.screenshot({ path: '../shots/min-label.png', clip: { x: 0, y: 0, width: 450, height: 200 } });
  }
  const c = p.locator('.ssg-body-cell--unsaved[data-ssg-col-key="date"]').first();
  const bb = await c.boundingBox();
  await p.screenshot({ path: '../shots/min-showOriginal.png', clip: { x: bb.x - 100, y: bb.y - 4, width: bb.width + 110, height: bb.height + 8 } });
  console.log('value span box vs cell', JSON.stringify(await c.evaluate((cell) => { const v = cell.querySelector('.ssg-cell-value').getBoundingClientRect(); const o = cell.querySelector('.ssg-diff-original').getBoundingClientRect(); const r = cell.getBoundingClientRect(); return { cell: [Math.round(r.left), Math.round(r.right)], original: [Math.round(o.left), Math.round(o.right)], value: [Math.round(v.left), Math.round(v.right)], valueVisiblePx: Math.max(0, Math.round(Math.min(v.right, r.right - 8) - v.left)) }; })));
  await b.close();
})();
