const { open, shot, box, drag } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 900));
  await page.waitForTimeout(400);
  const probe = async (label) => {
    const b = await (await page.$('button[aria-label^="2027年3月 を"]')).boundingBox();
    const hit = await page.evaluate((p) => { const e = document.elementFromPoint(p.x, p.y); return `${e.tagName}|${e.closest('button')?.getAttribute('aria-label')}|${e.closest('[data-pane]')?.dataset.pane}`; }, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
    console.log(label, JSON.stringify(b), hit, 'scrollLeft', await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollLeft));
    return b;
  };
  await probe('initial');
  const f2 = await box(page, '.ssg-col-group-cell[data-ssg-col-group="feb"]');
  await drag(page, { x: f2.x + f2.width - 2, y: f2.y + 15 }, { x: f2.x + f2.width + 72, y: f2.y + 15 });
  await page.waitForTimeout(400);
  const b = await probe('after resize');
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(500);
  console.log('closed:', await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell--closed')].map((c) => c.dataset.ssgColGroup).join(',')), await page.textContent('[data-testid=log]'));
  await shot(page, 'dbg2', { x: 0, y: 40, width: 1400, height: 200 });
  await browser.close();
})();
