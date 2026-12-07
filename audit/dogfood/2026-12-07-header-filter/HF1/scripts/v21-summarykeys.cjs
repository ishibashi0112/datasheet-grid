const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { price: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 1000 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 50000 } } } } } }));
  await L.settle(page, 400);
  const pos = await page.evaluate(() => { const c = document.querySelectorAll('.ssg-body-row')[0].querySelectorAll('[role="gridcell"]'); const t = [...document.querySelectorAll('[role="gridcell"]')].find(e => /^\d[\d,]*$/.test(e.textContent)); const b = t.getBoundingClientRect(); return { x: b.x + 10, y: b.y + b.height / 2 }; });
  await page.mouse.click(pos.x, pos.y);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(150);
  console.log('↑ to summary:', JSON.stringify(await L.activeInfo(page)));
  for (const k of ['Delete', 'Backspace']) {
    await page.keyboard.press(k); await page.waitForTimeout(400);
    console.log(k, JSON.stringify((await L.filters(page)).columnFilters.price ?? null), (await L.activeInfo(page)).aria);
  }
  await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  console.log('Enter: popover', await page.locator('.ssg-filter-popover').count(), (await L.activeInfo(page)).aria);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log('Esc:', (await L.activeInfo(page)).aria);
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(500);
  console.log('Alt+↓ on summary: popover', await page.locator('.ssg-filter-popover').count());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(200);
  console.log('↓ from summary:', JSON.stringify(await L.activeInfo(page)));
  // 区分(選ぶ型)で Alt+↓
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp'); await page.waitForTimeout(150);
  console.log('category ↑:', (await L.activeInfo(page)).aria);
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(500);
  console.log('Alt+↓ on choice button: popover', await page.locator('.ssg-filter-popover').count(), (await L.activeInfo(page)).aria);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.keyboard.press(' '); await page.waitForTimeout(500);
  console.log('Space on choice: popover', await page.locator('.ssg-filter-popover').count());
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
