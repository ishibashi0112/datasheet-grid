// 下書きの間の Ctrl+Z / 入力行での Ctrl+D・Ctrl+;・Ctrl+R / Shift+Space と行のチェックボックス
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const tail = () => page.evaluate(() => window.__app.rows().slice(-2).map((r) => [r.orderNo, r.customer, r.productCode, r.qty, r.dueDate].join('|')));
  const nrText = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row--new')].map((r) => r.innerText.replace(/\s+/g, ' ')).join(' / '));
  // A を足す(Enter)→ 下書き B を打つ → Ctrl+Z
  await page.click('[data-testid=add]'); await page.waitForTimeout(200);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.keyboard.type('ROW-A'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  await page.keyboard.type('ROW-B'); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  p('1 rows', (await L.rowsInfo(page)).length, JSON.stringify(await tail()), 'newRow', JSON.stringify(await L.newRowState(page)), await nrText());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  p('2 after Ctrl+Z with draft', (await L.rowsInfo(page)).length, JSON.stringify(await tail()), 'newRow', JSON.stringify(await L.newRowState(page)), await nrText(), 'active', JSON.stringify(await L.active(page)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // 入力行で Ctrl+D(1 行 → 上の行を写す)
  await page.click('[data-testid=add]'); await page.waitForTimeout(200);
  p('3 active', JSON.stringify(await L.active(page)));
  await page.keyboard.press('Control+d'); await page.waitForTimeout(300);
  p('4 after Ctrl+D on new row', (await L.rowsInfo(page)).length, 'newRow', JSON.stringify(await L.newRowState(page)), await nrText(), 'calls', await page.evaluate(() => window.__app.createRowCalls.length));
  // 納期へ移って Ctrl+;
  for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight');
  p('5 active', JSON.stringify(await L.active(page)));
  await page.keyboard.press('Control+;'); await page.waitForTimeout(300);
  p('6 after Ctrl+; on new row', (await L.rowsInfo(page)).length, 'newRow', JSON.stringify(await L.newRowState(page)), await nrText());
  await page.keyboard.press('Control+r'); await page.waitForTimeout(300);
  p('7 after Ctrl+R on new row', page.url(), (await L.rowsInfo(page)).length, await nrText());
  // Shift+Space と行のチェックボックス
  await L.clickCell(page, 'o-60', 'productName');
  await page.keyboard.press('Shift+Space'); await page.waitForTimeout(200);
  p('8 Shift+Space: checkbox-selected rows', JSON.stringify(await page.evaluate(() => window.__app.grid().getSelectedRowKeys())), 'remove button', await page.textContent('[data-testid=remove]'));
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
