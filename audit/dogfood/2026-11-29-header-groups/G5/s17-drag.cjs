// グループの掴み手で 2 月を 1 月の前へ / 週の列を月の外へ動かそうとする
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
const order = (page) =>
  page.evaluate(() => [...document.querySelectorAll('.ssg-header-row [data-ssg-col-key]')].map((c) => c.dataset.ssgColKey).filter((k) => /^w|Total$/.test(k)).join(' '));
async function slowDrag(page, from, to, steps = 14, shotName) {
  await page.mouse.move(from.x, from.y);
  await page.waitForTimeout(150);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
    await page.waitForTimeout(40);
  }
  if (shotName) await shot(page, shotName, { x: 0, y: 40, width: 1400, height: 320 });
  await page.mouse.up();
  await page.waitForTimeout(600);
}
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 700));
  await page.waitForTimeout(400);
  console.log('before :', await order(page));
  // 2 月のグループにホバーして掴み手を出す
  const feb = await box(page, '.ssg-col-group-cell[data-ssg-col-group="feb"]');
  await page.mouse.move(feb.x + 60, feb.y + feb.height / 2);
  await page.waitForTimeout(300);
  const grip = await page.evaluate(() => {
    const g = document.querySelector('.ssg-col-group-cell[data-ssg-col-group="feb"] [class*="grip"]');
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, cls: g.className, tip: g.getAttribute('data-ssg-tooltip'), hidden: g.getAttribute('aria-hidden') };
  });
  console.log('grip', grip);
  const jan = await box(page, '.ssg-col-group-cell[data-ssg-col-group="jan"]');
  await slowDrag(page, grip, { x: Math.max(jan.x + 8, 530), y: grip.y + 30 }, 14, '17-group-drag-mid');
  console.log('after group drag feb->before jan:', await order(page));
  await shot(page, '17-group-drag-after', { x: 0, y: 40, width: 1400, height: 320 });
  // 週の列 3/1週 を 2 月の中へ動かそうとする
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 1100));
  await page.waitForTimeout(400);
  const w = await box(page, '.ssg-header-row [data-ssg-col-key="w20270301"]');
  await page.mouse.move(w.x + w.width / 2, w.y + w.height / 2);
  await page.waitForTimeout(300);
  const cgrip = await page.evaluate(() => {
    const h = document.querySelector('.ssg-header-row [data-ssg-col-key="w20270301"]');
    const g = h.querySelector('[class*="grip"]');
    const r = (g || h).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, has: !!g };
  });
  const tgt = await box(page, '.ssg-header-row [data-ssg-col-key="w20270215"]');
  console.log('col grip', cgrip);
  await slowDrag(page, cgrip, { x: tgt.x + 10, y: cgrip.y }, 14, '17-col-drag-mid');
  console.log('after col drag 3/1 into feb:', await order(page));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
