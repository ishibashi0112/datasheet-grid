const { open, shot, box } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + sc.width / 2, sc.y + 300);
  for (const dx of [500, 300, 400, 300, 600]) {
    await page.mouse.wheel(dx, 0);
    await page.waitForTimeout(400);
    const left = await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollLeft);
    await shot(page, `02-h-${Math.round(left)}`, { x: 0, y: 80, width: 1400, height: 260 });
    console.log('scrollLeft', left);
  }
  const groups = await page.evaluate(() =>
    [...document.querySelectorAll('.ssg-col-group-cell')].map((c) => {
      const r = c.getBoundingClientRect();
      const label = c.querySelector('[class*="label"], .month-head') || c;
      const lr = label.getBoundingClientRect();
      return `${c.getAttribute('data-ssg-col-group')} x=${Math.round(r.x)} w=${Math.round(r.width)} y=${Math.round(r.y)} h=${Math.round(r.height)} label.x=${Math.round(lr.x)} rowidx=${c.closest('[role=row]')?.getAttribute('aria-rowindex')} colidx=${c.getAttribute('aria-colindex')} span=${c.getAttribute('aria-colspan')}`;
    }),
  );
  console.log(groups.join('\n'));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
