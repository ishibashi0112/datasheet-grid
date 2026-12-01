// highlightChanges の光らせと未保存の印の重なり(DSF 2)
const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount, checkMarks } = L;
const dark = process.argv[2] === '1';
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=1&hl=1&n=20000${dark ? '&dark=1' : ''}`, { dsf: 2, width: 1300, height: 700 });
  await installProbe(page);
  const suffix = dark ? '-dark' : '';
  // 数量(データバー)・割引%(カラースケール)・状態(チップ)・入金(チェック)・粗利率(diverging)を直す
  await cell(page, 1000001, 'qty').click(); await page.keyboard.type('120'); await page.keyboard.press('Enter');
  await cell(page, 1000002, 'discount').click(); await page.keyboard.type('29'); await page.keyboard.press('Enter');
  await cell(page, 1000003, 'status').dblclick(); await page.waitForTimeout(200); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
  await cell(page, 1000004, 'paid').click(); await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  await page.screenshot({ path: `shots/hl-during${suffix}.png`, clip: { x: 0, y: 120, width: 1300, height: 260 } });
  const flashing = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--changed')].map((c) => c.getAttribute('data-ssg-col-key') + '@' + c.closest('[data-row-key]').getAttribute('data-row-key') + (c.classList.contains('ssg-body-cell--unsaved') ? '+unsaved' : '')));
  console.log('flashing', JSON.stringify(flashing));
  await page.waitForTimeout(1200);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `shots/hl-after${suffix}.png`, clip: { x: 0, y: 120, width: 1300, height: 260 } });
  // 外からの更新(先頭 200 行の在庫 + 1)。在庫を直した行と直していない行
  await cell(page, 1000005, 'stock').click(); await page.keyboard.type('999'); await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  let c = await rowsCount(page);
  await page.getByRole('button', { name: 'サーバーから在庫を更新' }).click();
  await page.waitForTimeout(80);
  console.log('flash after external', await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--changed').length));
  await page.screenshot({ path: `shots/hl-external${suffix}.png`, clip: { x: 0, y: 120, width: 1300, height: 360 } });
  await page.waitForTimeout(1000);
  console.log('marks after external', JSON.stringify(await checkMarks(page)));
  console.log('row 1000005 stock', await cell(page, 1000005, 'stock').textContent(), await cell(page, 1000005, 'stock').getAttribute('aria-description'));
  console.log('row 1000006 stock', await cell(page, 1000006, 'stock').textContent(), await cell(page, 1000006, 'stock').getAttribute('aria-description'));
  // ツールチップ
  await cell(page, 1000002, 'discount').hover();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `shots/hl-tooltip${suffix}.png`, clip: { x: 900, y: 120, width: 400, height: 200 } });
  console.log('tooltip', await page.locator('.ssg-tooltip').allTextContents());
  console.log(logs.join('\n'));
  await browser.close();
})();
