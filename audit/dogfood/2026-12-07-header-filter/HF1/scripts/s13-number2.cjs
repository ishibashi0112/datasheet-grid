const L = require('./lib.cjs');
const dump = (page) => page.evaluate(() => {
  const d = document.querySelector('.ssg-filter-popover');
  return d ? d.innerText.replace(/\n+/g, ' | ').slice(0, 400) : null;
});
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'stock').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(500);
  const pop = page.locator('.ssg-filter-popover');
  console.log('stock popover:', await dump(page));
  console.log(await pop.evaluate((d) => [...d.querySelectorAll('select,input,button')].map((e) => e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 15)) + (e.value !== undefined ? '=' + e.value : '')).join(' / ')));
  await page.screenshot({ path: '../shots/13a-stock-popover.png' });
  // number の画面: 入力欄に式を打つ形?
  const inputs = pop.locator('input');
  console.log('inputs', await inputs.count());
  await pop.locator('select').first().selectOption('lt');
  await inputs.first().fill('10');
  await page.waitForTimeout(200);
  const add = pop.locator('button.ssg-filter-add-cond');
  console.log('add button', await add.count());
  if (await add.count()) {
    await add.click();
    await page.waitForTimeout(200);
    console.log('after add:', await dump(page));
    console.log(await pop.evaluate((d) => [...d.querySelectorAll('select,input,button')].map((e) => e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 15)) + (e.value !== undefined ? '=' + e.value : '')).join(' / ')));
    await pop.locator('button.ssg-filter-join-btn', { hasText: 'または' }).click();
    await pop.locator('.ssg-filter-second select').first().selectOption('gte');
    const sec = pop.locator('.ssg-filter-second input');
    await sec.first().fill('4900');
    await page.waitForTimeout(200);
    await page.screenshot({ path: '../shots/13b-stock-2cond.png' });
    const apply = pop.locator('button.ssg-filter-btn-primary');
    console.log('primary', await apply.textContent());
    await apply.click();
    await page.waitForTimeout(500);
  }
  console.log('state', JSON.stringify((await L.filters(page)).columnFilters));
  console.log('count', (await L.counts(page)).shown, 'expect', await L.expectCount(page, 'r => r.stock != null && (r.stock < 10 || r.stock >= 4900)'));
  console.log('hf stock:', await L.cell(page, 'stock').evaluate((c) => c.innerText + ' | ' + (c.querySelector('[aria-label]')?.getAttribute('aria-label'))));
  await page.evaluate(() => window.__grid.openFilterManager());
  await page.waitForTimeout(600);
  console.log('panel:', await page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].map((d) => d.innerText.replace(/\n+/g, ' | ')).join(' // ').slice(0, 400)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);

  // 1 つ目を空にする: 在庫の画面を開き直して 1 つ目を消す
  await L.cell(page, 'stock').locator('.ssg-header-filter-summary').click();
  await page.waitForTimeout(500);
  console.log('reopen:', await dump(page));
  console.log(await pop.evaluate((d) => [...d.querySelectorAll('select,input,button')].map((e) => e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 15)) + (e.value !== undefined ? '=' + e.value : '')).join(' / ')));
  await pop.locator('input').first().fill('');
  await page.waitForTimeout(300);
  console.log('first emptied (still open):', JSON.stringify((await L.filters(page)).columnFilters.stock), (await L.counts(page)).shown);
  const apply2 = pop.locator('button.ssg-filter-btn-primary');
  console.log('primary', await apply2.textContent());
  await apply2.click();
  await page.waitForTimeout(500);
  console.log('first emptied applied:', JSON.stringify((await L.filters(page)).columnFilters.stock), (await L.counts(page)).shown, 'expect(>=4900)', await L.expectCount(page, 'r => r.stock != null && r.stock >= 4900'));
  console.log('hf stock:', await L.cell(page, 'stock').evaluate((c) => c.innerText.replace(/\n/g, ' ') + ' | value=' + (c.querySelector('input')?.value)));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
