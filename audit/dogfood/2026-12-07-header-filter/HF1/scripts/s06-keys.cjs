const L = require('./lib.cjs');
const short = (a) => a ? `${a.tag}${a.hfKey ? '[hf:' + a.hfKey + ']' : ''}${a.aria ? '(' + a.aria + ')' : ''} ac=${a.activeCell ? a.activeCell.row + ',' + a.activeCell.col : 'null'}` : 'null';
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  // 表の 1 行目の 品名 のセルを押す
  const firstNameCell = page.locator('.ssg-body-row').first().locator('[data-col-key="name"], [data-column-key="name"]');
  console.log('cells found', await firstNameCell.count());
  const cellBox = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row');
    return [...row.querySelectorAll('[role="gridcell"]')].map((c) => ({ k: c.getAttribute('data-col-key') || c.getAttribute('data-column-key') || c.getAttribute('aria-colindex'), t: c.textContent.slice(0, 10), x: c.getBoundingClientRect().x }));
  });
  console.log(JSON.stringify(cellBox));
  await page.mouse.click(260, 307); // 1 行目 品名
  await page.waitForTimeout(150);
  console.log('click row1 name:', short(await L.activeInfo(page)));
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(150);
  console.log('ArrowUp:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab:', short(await L.activeInfo(page)));
  // Shift+Tab から戻る
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(100); console.log('Shift+Tab:', short(await L.activeInfo(page))); }

  // 品番の欄へ: 1 行目 品番 を押して ↑
  await page.mouse.click(110, 307);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(100);
  console.log('品番 ArrowUp:', short(await L.activeInfo(page)));
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(100);
  console.log('first Shift+Tab:', short(await L.activeInfo(page)));

  // 単価の欄: ↓
  await page.mouse.click(560, 307);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(100);
  console.log('単価 ArrowUp:', short(await L.activeInfo(page)));
  await page.keyboard.type('>500');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(500);
  console.log('ArrowDown after typing >500:', short(await L.activeInfo(page)), JSON.stringify((await L.filters(page)).columnFilters));
  // ↑ で戻って Esc
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(100);
  console.log('ArrowUp again:', short(await L.activeInfo(page)), 'value', await L.input(page, 'price').inputValue());
  await page.keyboard.type('9');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  console.log('Esc after typing 9:', short(await L.activeInfo(page)), 'value', await L.input(page, 'price').inputValue(), JSON.stringify((await L.filters(page)).columnFilters));
  // Alt+↓
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(500);
  console.log('Alt+ArrowDown: dialog?', await page.locator('.ssg-filter-popover').count(), short(await L.activeInfo(page)));
  await page.screenshot({ path: '../shots/06-price-popover.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('Esc in popover:', await page.locator('.ssg-filter-popover').count(), short(await L.activeInfo(page)));

  // 欄の無い列(メモ)の 1 行目で ↑
  await page.mouse.click(1050, 307);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(100);
  console.log('メモ ArrowUp:', short(await L.activeInfo(page)));
  // 区分(選ぶ型)の 1 行目で ↑ → Enter
  await page.mouse.click(430, 307);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(100);
  console.log('区分 ArrowUp:', short(await L.activeInfo(page)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  console.log('区分 Enter: popover', await page.locator('.ssg-filter-popover').count(), short(await L.activeInfo(page)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('Esc:', short(await L.activeInfo(page)));

  // 2 行目で ↑ は普通の移動
  // Tab でグリッドの外へ
  await page.mouse.click(260, 343);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(100);
  console.log('Tab from grid:', short(await L.activeInfo(page)));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
