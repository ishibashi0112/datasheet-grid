const L = require('./lib.cjs');
const face = (page, k) => L.cell(page, k).locator('.ssg-header-filter-operator-face').textContent();
const sel = (page, k) => L.cell(page, k).locator('select.ssg-header-filter-operator-select');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'price').click();
  await page.keyboard.type('>1000');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('Enter: face', await face(page, 'price'), 'select', await sel(page, 'price').inputValue(), 'input', await L.input(page, 'price').inputValue(), JSON.stringify((await L.filters(page)).columnFilters.price));
  await page.screenshot({ path: '../shots/20a-enter-face.png', clip: { x: 480, y: 240, width: 260, height: 60 } });
  // 条件のボタンを変える(値 >1000 のまま)
  await sel(page, 'price').selectOption('lte');
  await page.waitForTimeout(900);
  console.log('op->lte: face', await face(page, 'price'), 'input', await L.input(page, 'price').inputValue(), JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'expect<=1000', await L.expectCount(page, 'r => r.price != null && r.price <= 1000'));
  console.log('focus', JSON.stringify(await L.activeInfo(page)));
  // 範囲に変える
  await sel(page, 'price').selectOption('between');
  await page.waitForTimeout(900);
  console.log('op->between: face', await face(page, 'price'), 'input', await L.input(page, 'price').inputValue(), 'ph', await L.input(page, 'price').getAttribute('placeholder'), JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown);
  await L.input(page, 'price').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('100..200');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('range typed: input', await L.input(page, 'price').inputValue(), JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'expect', await L.expectCount(page, 'r => r.price != null && r.price >= 100 && r.price <= 200'));
  // 範囲の欄に 1 つの値
  await page.keyboard.press('Control+A');
  await page.keyboard.type('150');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('range op + single value 150: input', await L.input(page, 'price').inputValue(), 'invalid', await L.input(page, 'price').getAttribute('aria-invalid'), JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'face', await face(page, 'price'));
  // 空白
  await sel(page, 'price').selectOption('blank');
  await page.waitForTimeout(900);
  console.log('op->blank: face', await face(page, 'price'), 'input', await L.input(page, 'price').inputValue(), 'disabled', await L.input(page, 'price').isDisabled(), JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'expect', await L.expectCount(page, 'r => r.price == null'));
  await page.screenshot({ path: '../shots/20b-blank.png', clip: { x: 480, y: 240, width: 260, height: 60 } });
  // 空白でない → 等しい に戻す
  await sel(page, 'price').selectOption('eq');
  await page.waitForTimeout(900);
  console.log('op->eq (from blank): input', await L.input(page, 'price').inputValue(), JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown);
  // キーボードで条件のボタンへ行けるか(Shift+Tab で input から select へ?)
  await L.input(page, 'stock').click();
  await page.keyboard.press('Shift+Tab');
  console.log('Shift+Tab from stock input:', JSON.stringify(await L.activeInfo(page)));
  // 日付: 範囲を選んで 12/1..12/31
  await sel(page, 'arrival').selectOption('range');
  await page.waitForTimeout(300);
  await L.input(page, 'arrival').click();
  await page.keyboard.type('12/1..12/31');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('arrival range:', JSON.stringify((await L.filters(page)).columnFilters.arrival), 'ph', await L.input(page, 'arrival').getAttribute('placeholder'));
  await sel(page, 'arrival').selectOption('onOrBefore');
  await page.waitForTimeout(900);
  console.log('arrival range->onOrBefore:', await L.input(page, 'arrival').inputValue(), JSON.stringify((await L.filters(page)).columnFilters.arrival));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
