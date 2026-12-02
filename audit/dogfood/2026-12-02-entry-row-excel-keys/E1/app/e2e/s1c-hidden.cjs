const L = require('./lib.cjs');
const { NEW } = L;
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const sc = () => page.evaluate(() => { const el = [...document.querySelectorAll('.ssg-root *')].find((e) => { const s = getComputedStyle(e); return (s.overflowY === 'auto' || s.overflowY === 'scroll') && e.scrollHeight > e.clientHeight; }); return el ? { cls: el.className, top: Math.round(el.scrollTop), max: el.scrollHeight - el.clientHeight } : null; });
  const state = async (tag) => p(tag, JSON.stringify({ active: await L.active(page), nr: await L.newRowState(page), rows: (await L.rowsInfo(page)).length, geo: await L.geo(page), sc: await sc() }));
  await page.click('[data-testid=add]');
  await page.waitForTimeout(300);
  await state('0');
  // 入力行の品番に打って Tab(下書き)→ グリッドの外(サーバーから読み直す ではなく 見出しのタイトル)を押す
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.keyboard.type('BLT-M6'); await page.keyboard.press('Tab'); await page.waitForTimeout(150);
  await state('1 draft');
  await page.mouse.click(300, 30); // タイトルの辺り(グリッドの外)
  await page.waitForTimeout(400);
  await state('2 after click outside');
  await L.shot(page, '17-after-outside-click');
  // ホイールで下まで
  const g = await page.locator('.ssg-root').boundingBox();
  await page.mouse.move(g.x + 400, g.y + 300);
  await page.mouse.wheel(0, 2000);
  await page.waitForTimeout(400);
  await state('3 after wheel');
  await L.shot(page, '18-after-wheel');
  // 別の行を押して確定するケース
  await L.clickCell(page, NEW, 'productCode');
  await page.keyboard.type('NUT-M6'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await state('4 after Enter commit');
  await page.keyboard.type('ABC'); await page.keyboard.press('Tab'); await page.waitForTimeout(150);
  await state('5 draft2');
  await L.clickCell(page, 'o-299', 'qty');
  await page.waitForTimeout(400);
  await state('6 after click other row');
  await L.shot(page, '19-after-click-other-row');
  await browser.close();
})();
