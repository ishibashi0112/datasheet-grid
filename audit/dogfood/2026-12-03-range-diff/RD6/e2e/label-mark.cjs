// 名札と変更の印(左上の三角)の重なり
const { chromium } = require('playwright');
const path = require('path');
const { sleep } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await page.goto('http://localhost:5676/?view=group&diff=1&deco=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(1200);
  const info = await page.evaluate(() => {
    const row = [...document.querySelectorAll('.ssg-body-row')].find((r) => r.getAttribute('data-row-key') === '1' && r.querySelector('[data-ssg-col-key="amount"]'));
    const cell = row.querySelector('[data-ssg-col-key="amount"]');
    const mark = cell.querySelector('.ssg-unsaved-mark') || cell.querySelector('[class*="mark"]');
    const label = document.querySelector('.ssg-range-decoration-label');
    const rr = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10); };
    const markStyle = mark ? getComputedStyle(mark) : null;
    const pseudo = getComputedStyle(cell, '::before');
    const pseudoA = getComputedStyle(cell, '::after');
    // 三角の点で一番上の要素
    const c = cell.getBoundingClientRect();
    const hit = document.elementFromPoint(c.left + 2, c.top + 2);
    return { cellCls: cell.className, cell: rr(cell), mark: rr(mark), markCls: mark?.className, label: rr(label), before: { content: pseudo.content, w: pseudo.width, bt: pseudo.borderTopWidth }, after: { content: pseudoA.content, w: pseudoA.width }, hitAtCorner: hit?.className };
  });
  console.log(JSON.stringify(info, null, 1));
  const c = info.cell;
  await page.screenshot({ path: path.join(__dirname, '..', 'out', 'combos', 'label-over-mark.png'), clip: { x: c[0] - 40, y: c[1] - 45, width: 260, height: 90 } });
  await browser.close();
})();
