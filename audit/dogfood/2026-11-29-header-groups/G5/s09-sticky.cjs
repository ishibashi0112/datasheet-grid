const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
(async () => {
  const { browser, page } = await open({ init: resetOnce });
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + 900, sc.y + 300);
  for (const left of [300, 400, 480, 520, 560, 600, 640]) {
    await page.evaluate((l) => (document.querySelector('.ssg-scroll-container').scrollLeft = l), left);
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const center = document.querySelector('.ssg-col-group-row[data-pane="center"]') || document.querySelector('[data-pane="center"] .ssg-col-group-cell')?.closest('[role=row]');
      return [...document.querySelectorAll('.ssg-col-group-cell')]
        .filter((c) => ['plan', 'actual'].includes(c.dataset.ssgColGroup))
        .map((c) => {
          const cr = c.getBoundingClientRect();
          const l = c.querySelector('.ssg-col-group-label');
          const lr = l.getBoundingClientRect();
          const t = c.querySelector('.ssg-col-group-title').getBoundingClientRect();
          return `${c.dataset.ssgColGroup} cell=[${Math.round(cr.left)},${Math.round(cr.right)}] label=[${Math.round(lr.left)},${Math.round(lr.right)}] title=[${Math.round(t.left)},${Math.round(t.right)}] pos=${getComputedStyle(l).position} stickyLeft=${l.style.left}`;
        });
    });
    console.log('scrollLeft', left, '\n  ' + r.join('\n  '));
    await shot(page, `09-sticky-${left}`, { x: 500, y: 88, width: 500, height: 100 });
  }
  await browser.close();
})();
