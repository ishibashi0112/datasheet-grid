const L = require('./lib.cjs');
const vis = (page, k) => page.evaluate((k) => {
  const f = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`);
  if (!f) return 'none';
  const r = f.getBoundingClientRect();
  const pinL = [...document.querySelectorAll('.ssg-header-filter-cell')].filter(c => c.closest('[data-pane="left"]')).map(c => c.getBoundingClientRect().right);
  const pinR = [...document.querySelectorAll('.ssg-header-filter-cell')].filter(c => c.closest('[data-pane="right"]')).map(c => c.getBoundingClientRect().left);
  return `x=${r.left.toFixed(0)}..${r.right.toFixed(0)} leftPaneRight=${Math.max(...pinL).toFixed(0)} rightPaneLeft=${Math.min(...pinR).toFixed(0)} body.scrollLeft=${document.querySelector('.ssg-body-viewport, .ssg-scroll, [class*="viewport"]')?.scrollLeft}`;
}, k);
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off', viewport: { width: 760, height: 700 } });
  await L.input(page, 'name').click();
  for (const k of ['category', 'price', 'stock', 'arrival', 'supplier', 'status']) {
    await page.keyboard.press('Tab');
    await page.waitForTimeout(250);
    console.log('Tab ->', (await L.activeInfo(page)).hfKey, await vis(page, (await L.activeInfo(page)).hfKey));
  }
  await page.screenshot({ path: '../shots/v10-narrow-status.png' });
  // Shift+Tab back to supplier
  await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(250);
  console.log('Shift+Tab ->', (await L.activeInfo(page)).hfKey, await vis(page, 'supplier'));
  await page.keyboard.type('やまだ');
  await page.screenshot({ path: '../shots/v10-narrow-supplier.png' });
  // 横に流す(ホイール)
  const body = await page.locator('.ssg-body-row').first().boundingBox();
  await page.mouse.move(400, body.y + 100);
  await page.mouse.wheel(-600, 0);
  await page.waitForTimeout(400);
  console.log('after wheel left: focus', JSON.stringify(await L.activeInfo(page)), await vis(page, 'supplier'));
  await L.settle(page, 600);
  console.log('filter', JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown);
  await page.keyboard.type('せい');
  await page.waitForTimeout(300);
  console.log('typing after scroll away: field', await L.input(page, 'supplier').inputValue(), 'focus', (await L.activeInfo(page)).hfKey);
  await page.screenshot({ path: '../shots/v10-narrow-scrolled.png' });
  // 縦にスクロール
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(400);
  console.log('after vertical wheel: focus', (await L.activeInfo(page)).hfKey, 'header filter y', await page.evaluate(() => document.querySelector('.ssg-header-filter-row')?.getBoundingClientRect().top));
  await page.screenshot({ path: '../shots/v10-narrow-vscrolled.png' });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
