const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?scheme=light', dsf: 2 });
  await L.typeInto(page, 'P-00002', 'price', '1');
  await L.typeInto(page, 'P-00003', 'stock', '2');
  await page.locator('[data-testid=scheme-toggle]').click(); await page.waitForTimeout(400);
  console.log('html scheme', await page.evaluate(() => document.documentElement.getAttribute('data-mantine-color-scheme')), 'root class', await page.evaluate(() => document.querySelector('.ssg-root').className));
  const b = await L.cellBox(page, 'P-00002', 'price');
  await page.mouse.move(b.x + 6, b.y + 6); await page.waitForTimeout(900);
  await L.shot(page, '23-dark-tooltip', { clip: { x: b.x - 200, y: b.y - 60, width: 500, height: 160 } });
  await L.clickCell(page, 'P-00002', 'price', { button: 'right' }); await page.waitForTimeout(300);
  await L.shot(page, '23-dark-menu', { clip: { x: b.x - 100, y: b.y - 20, width: 520, height: 300 } });
  const cs = await page.evaluate(() => { const p = document.querySelector('.ssg-menu-panel'); const t = document.querySelector('.ssg-tooltip'); return [getComputedStyle(p).backgroundColor, getComputedStyle(p).color]; });
  console.log('menu colors', cs);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
  await browser.close();
})();
