const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ init: () => { if (!sessionStorage.getItem('x')) { localStorage.removeItem('g5-schedule-state'); sessionStorage.setItem('x', '1'); } } });
  const info = () => page.evaluate(() => {
    const g = document.querySelector('[role=grid]');
    const idx = [...document.querySelectorAll('[role=row]')].map((r) => Number(r.getAttribute('aria-rowindex'))).filter((n) => !isNaN(n));
    const pinnedB = [...document.querySelectorAll('.ssg-pinned-row')].map((r) => r.getAttribute('aria-rowindex'));
    const total = [...document.querySelectorAll('[class*="total-row"][role=row]')].map((r) => r.getAttribute('aria-rowindex'));
    return `rowcount=${g.getAttribute('aria-rowcount')} maxIndex=${Math.max(...idx)} pinned=${[...new Set(pinnedB)]} total=${[...new Set(total)]}`;
  });
  console.log('initial', await info());
  await page.click('text=すべて折りたたむ');
  await page.waitForTimeout(600);
  console.log('collapsed all', await info());
  await page.evaluate(() => window.g5grid.current.setDetailRowExpanded('T-0001', true));
  await page.click('text=すべて展開');
  await page.waitForTimeout(600);
  console.log('expanded + detail', await info());
  await browser.close();
})();
