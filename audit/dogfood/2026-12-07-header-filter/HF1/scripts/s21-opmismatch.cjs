const L = require('./lib.cjs');
const face = (page, k) => L.cell(page, k).locator('.ssg-header-filter-operator-face').textContent();
const sel = (page, k) => L.cell(page, k).locator('select.ssg-header-filter-operator-select');
const st = async (page, k, label) => console.log(label, '| face', await face(page, k), '| input', JSON.stringify(await L.input(page, k).inputValue()), '| state', JSON.stringify((await L.filters(page)).columnFilters[k] ?? null), '| shown', (await L.counts(page)).shown);
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  console.log('arrival options', await sel(page, 'arrival').evaluate((s) => [...s.options].map((o) => o.value).join(',')));
  console.log('price options', await sel(page, 'price').evaluate((s) => [...s.options].map((o) => o.value).join(',')));
  // ケース 1: 式を打って 300ms 待つ → ボタンで「以下」
  await L.input(page, 'stock').click();
  await page.keyboard.type('>1000');
  await page.waitForTimeout(1000);
  await st(page, 'stock', '1 typed >1000');
  await sel(page, 'stock').selectOption('lte');
  await page.waitForTimeout(1000);
  await st(page, 'stock', '1 button ≤');
  console.log('   expect ≤1000:', await L.expectCount(page, 'r => r.stock != null && r.stock <= 1000'), ' expect >1000:', await L.expectCount(page, 'r => r.stock != null && r.stock > 1000'));
  await page.screenshot({ path: '../shots/21-op-mismatch.png', clip: { x: 480, y: 240, width: 300, height: 60 } });
  // 離れる
  await page.mouse.click(700, 600);
  await page.waitForTimeout(400);
  await st(page, 'stock', '1 after blur');
  // ケース 2: 値だけを打つ → ボタンを変える
  await L.input(page, 'price').click();
  await page.keyboard.type('1000');
  await page.waitForTimeout(1000);
  await st(page, 'price', '2 typed 1000');
  await sel(page, 'price').selectOption('gt');
  await page.waitForTimeout(1000);
  await st(page, 'price', '2 button >');
  // ケース 3: 先に離れて正規化された後にボタン
  await L.input(page, 'price').click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('>=2000');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.mouse.click(700, 600);
  await page.waitForTimeout(300);
  await st(page, 'price', '3 >=2000 blurred');
  await sel(page, 'price').selectOption('lt');
  await page.waitForTimeout(1000);
  await st(page, 'price', '3 button <');
  // 日付
  await sel(page, 'arrival').selectOption('range');
  await page.waitForTimeout(300);
  console.log('arrival ph', await L.input(page, 'arrival').getAttribute('placeholder'));
  await L.input(page, 'arrival').click();
  await page.keyboard.type('12/1..12/31');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await st(page, 'arrival', '4 arrival range');
  await sel(page, 'arrival').selectOption('onOrBefore');
  await page.waitForTimeout(1000);
  await st(page, 'arrival', '4 arrival range -> onOrBefore');
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
