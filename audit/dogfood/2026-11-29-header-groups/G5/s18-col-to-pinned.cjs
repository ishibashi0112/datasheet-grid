// グループの中の列(3/1週)を左の固定ペインの上へ引いて離す → 固定が変わってグループの外へ出るか
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
const panes = (page) =>
  page.evaluate(() => {
    const out = {};
    document.querySelectorAll('.ssg-header-row[data-pane]').forEach((r) => {
      out[r.dataset.pane] = [...r.querySelectorAll('[data-ssg-col-key]')].map((c) => c.dataset.ssgColKey).join(' ');
    });
    const g = [...document.querySelectorAll('.ssg-col-group-cell')].map((c) => `${c.dataset.ssgColGroup}:${c.getAttribute('aria-colindex')}+${c.getAttribute('aria-colspan')}@${c.closest('[data-pane]')?.dataset.pane || c.closest('[role=row]')?.parentElement?.className?.slice(0, 20)}`);
    return JSON.stringify(out, null, 1) + '\n groups: ' + g.join(' ');
  });
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  await page.evaluate(() => (document.querySelector('.ssg-scroll-container').scrollLeft = 1100));
  await page.waitForTimeout(400);
  const h = await box(page, '.ssg-header-row [data-ssg-col-key="w20270301"]');
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.waitForTimeout(300);
  const g = await page.evaluate(() => {
    const r = document.querySelector('.ssg-header-row [data-ssg-col-key="w20270301"] .ssg-header-grip').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  const name = await box(page, '.ssg-header-row [data-ssg-col-key="name"]');
  await page.mouse.move(g.x, g.y);
  await page.mouse.down();
  const to = { x: name.x + name.width - 30, y: g.y };
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(g.x + ((to.x - g.x) * i) / 12, g.y);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(200);
  await shot(page, '18-mid', { x: 0, y: 40, width: 1400, height: 320 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  console.log(await panes(page));
  await shot(page, '18-after', { x: 0, y: 40, width: 1400, height: 320 });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
