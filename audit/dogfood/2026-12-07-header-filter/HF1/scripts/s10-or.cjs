const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'price').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(500);
  const pop = page.locator('.ssg-filter-popover');
  await pop.locator('select.ssg-filter-select').first().selectOption('lt');
  await pop.locator('input[aria-label="条件の値"]').first().fill('1000');
  await pop.locator('button.ssg-filter-add-cond').click();
  await page.waitForTimeout(200);
  await pop.locator('button.ssg-filter-join-btn', { hasText: 'または' }).click();
  await pop.locator('.ssg-filter-second select.ssg-filter-select').selectOption('gte');
  await pop.locator('.ssg-filter-second input[aria-label="条件の値"]').fill('50000');
  await page.waitForTimeout(900);
  console.log('while open:', JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'expect', await L.expectCount(page, 'r => r.price != null && (r.price < 1000 || r.price >= 50000)'));
  await pop.locator('button.ssg-filter-btn-primary').click();
  await page.waitForTimeout(900);
  console.log('closed:', JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown);
  const hf = await page.evaluate(() => {
    const c = document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="price"]');
    return { html: c.innerHTML.replace(/\s+/g, ' ').slice(0, 800), active: c.hasAttribute('data-ssg-filter-active') };
  });
  console.log('header cell:', JSON.stringify(hf));
  const chips = await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-chip, [class*="chip"]')].map((c) => c.className.split(' ')[0] + ':' + c.textContent.trim()).slice(0, 10));
  console.log('chips:', JSON.stringify(chips));
  await page.screenshot({ path: '../shots/10-or-summary.png', clip: { x: 0, y: 120, width: 1440, height: 200 } });
  // 選んだ値もある: 一覧で 1 つ外す
  await L.cell(page, 'price').locator('.ssg-header-filter-summary').click();
  await page.waitForTimeout(500);
  console.log('summary click -> popover', await pop.count(), (await L.activeInfo(page)).aria);
  // 値の検索で 6 を外す
  const firstOpt = pop.locator('label.ssg-filter-option').first();
  console.log('first option', await firstOpt.textContent());
  await firstOpt.click();
  await page.waitForTimeout(300);
  await pop.locator('button.ssg-filter-btn-primary').click();
  await page.waitForTimeout(900);
  console.log('with set:', JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown);
  const chips2 = await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-chip, [class*="chip"]')].map((c) => c.className.split(' ')[0] + ':' + c.textContent.trim()).slice(0, 10));
  console.log('chips2:', JSON.stringify(chips2));
  const sum = await L.cell(page, 'price').locator('.ssg-header-filter-summary').textContent();
  console.log('header summary2:', sum, await L.cell(page, 'price').locator('.ssg-header-filter-summary').getAttribute('aria-label'));
  await page.screenshot({ path: '../shots/10b-or-set-summary.png', clip: { x: 0, y: 120, width: 1440, height: 200 } });
  // × で外す
  await L.cell(page, 'price').locator('.ssg-header-filter-clear').click();
  await page.waitForTimeout(900);
  console.log('after ×:', JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown, await L.activeInfo(page).then(a=>a.tag+' '+a.aria));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
