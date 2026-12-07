const L = require('./lib.cjs');
const rowById = (page, id) => page.evaluate((id) => window.__rows.find((r) => r.id === id), id);
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  // 1 打ちかけ中にスクロール
  await L.input(page, 'price').click();
  await page.keyboard.type('>=50000', { delay: 30 });
  await page.mouse.move(700, 600);
  await page.mouse.wheel(0, 1500);
  await page.mouse.wheel(300, 0);
  await L.settle(page, 700);
  console.log('1 scroll while pending:', JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'exp', await L.expectCount(page, 'r => r.price != null && r.price >= 50000'), 'focus', (await L.activeInfo(page)).hfKey);
  // 2 打ちかけ中に並べ替え(API)
  await L.input(page, 'price').click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('>=60000', { delay: 30 });
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'price', direction: 'desc' }] }));
  await L.settle(page, 700);
  const top = await page.evaluate(() => window.__rows.find(r => r.id === window.__grid.getRowKey(0)));
  console.log('2 sort while pending:', JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'exp', await L.expectCount(page, 'r => r.price != null && r.price >= 60000'), 'top price', top.price, 'sort', JSON.stringify((await page.evaluate(() => window.__grid.getState().sort))));
  // 3 ほかの欄へ移ってすぐ打つ
  await L.input(page, 'price').click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('>=70000', { delay: 10 });
  await page.keyboard.press('Tab');
  await page.keyboard.type('5..', { delay: 10 });
  await L.settle(page, 700);
  console.log('3 next field:', JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown, 'exp', await L.expectCount(page, 'r => r.price != null && r.price >= 70000 && r.stock != null && r.stock >= 5'));
  // 4 編集中に欄を押す
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: {} }, sort: [] }));
  await L.settle(page, 400);
  const key0 = await page.evaluate(() => window.__grid.getRowKey(2));
  const cellBox = await page.evaluate((k) => { const r0 = window.__rows.find(r => r.id === k); const c = [...document.querySelectorAll('[role="gridcell"]')].find(c => c.textContent === r0.name); const b = c.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, t: c.textContent }; }, key0);
  console.log('4 target row', key0, JSON.stringify(cellBox));
  await page.mouse.dblclick(cellBox.x, cellBox.y);
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Nut X');
  await L.input(page, 'stock').click();
  await page.waitForTimeout(300);
  console.log('4 committed on click to field:', JSON.stringify(await rowById(page, key0)), 'focus', (await L.activeInfo(page)).hfKey);
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
