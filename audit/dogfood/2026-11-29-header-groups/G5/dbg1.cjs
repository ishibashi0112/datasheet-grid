const { open, shot, box } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 1000));
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => {
    const out = [];
    for (const k of ['jan', 'feb', 'mar']) {
      const c = document.querySelector(`.ssg-col-group-cell[data-ssg-col-group="${k}"]`);
      const b = c.getBoundingClientRect();
      const probe = (x, y) => { const e = document.elementFromPoint(x, y); return `${e.tagName}.${(e.className || '').toString().slice(0, 50)}|${e.closest('[data-ssg-col-group]')?.dataset.ssgColGroup || e.closest('[data-ssg-col-key]')?.dataset.ssgColKey}`; };
      out.push(`${k} [${b.left},${b.right}] y=${b.top}..${b.bottom} mid=${probe(b.left + b.width / 2, b.top + b.height / 2)} rightEdge=${probe(b.right - 2, b.top + b.height / 2)}`);
    }
    return out.join('\n');
  });
  console.log(r);
  console.log('scrollLeft', await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollLeft));
  await shot(page, 'dbg1', { x: 0, y: 40, width: 1400, height: 200 });
  await browser.close();
})();
