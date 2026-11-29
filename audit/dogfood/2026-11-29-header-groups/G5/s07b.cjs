const { open, shot, box } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ dsf: 3, init: () => { if (!sessionStorage.getItem('x')) { localStorage.clear(); sessionStorage.setItem('x', '1'); } } });
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + 900, sc.y + 300);
  await page.mouse.wheel(600, 0);
  await page.waitForTimeout(400);
  const btn = await page.$('button[aria-label="2027年1月 を閉じる"]');
  const bb = await btn.boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.waitForTimeout(700);
  await page.mouse.move(10, 10);
  await page.waitForTimeout(300);
  await shot(page, '07b-jan-closed-x3', { x: 610, y: 115, width: 110, height: 35 });
  const r = await page.evaluate(() => {
    const cell = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="jan"]');
    const q = (s) => { const e = cell.querySelector(s); const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return `${s}: x=${b.x.toFixed(1)} w=${b.width.toFixed(1)} ov=${cs.overflow} vis=${cs.visibility} op=${cs.opacity} minw=${cs.minWidth} flex=${cs.flexShrink}`; };
    return [q('.ssg-col-group-label'), q('.ssg-col-group-title'), q('.month-head'), q('.month-head__badge'), q('button'), `cell overflow=${getComputedStyle(cell).overflow} clip=${getComputedStyle(cell).clipPath}`];
  });
  console.log(r.join('\n'));
  await browser.close();
})();
