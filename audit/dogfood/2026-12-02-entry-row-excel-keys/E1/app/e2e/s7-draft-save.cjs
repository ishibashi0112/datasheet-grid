// 下書きのまま「保存」を押す(保存ボタンは未保存の件数で有効 / 無効)
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  // (1) 何も変えていない状態で、入力行に 1 行ぶん打って(下書き)保存を押す
  await L.addOrder(page, { customer: 'C-001', code: 'BLT-M6', name: '六角ボルト M6', qty: 10, price: 12, enter: false });
  await page.keyboard.press('Tab'); await page.waitForTimeout(200); // 単価を確定、下書きのまま
  p('draft', JSON.stringify(await L.newRowState(page)), 'save disabled', await page.isDisabled('[data-testid=save]'));
  await page.evaluate(() => { window.__server.forceNext = 'ok'; });
  const b = await page.locator('[data-testid=save]').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(100);
  p('after click: rows', (await L.rowsInfo(page)).length, 'save disabled', await page.isDisabled('[data-testid=save]'), 'log', JSON.stringify(await page.evaluate(() => window.__app.log().slice(0, 2))));
  await page.waitForTimeout(1200);
  p('after wait: log', JSON.stringify(await page.evaluate(() => window.__app.log().slice(0, 2))), 'server calls', await page.evaluate(() => window.__server.calls));
  // (2) ほかに未保存があるとき(保存ボタンが有効)に下書きのまま保存 → 下書きも送られるか
  await L.clickCell(page, 'o-5', 'qty'); await page.keyboard.type('55'); await page.keyboard.press('Enter');
  await L.addOrder(page, { customer: 'C-002', code: 'NUT-M6', name: '六角ナット M6', qty: 20, price: 6, enter: false });
  await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  p('(2) draft', JSON.stringify(await L.newRowState(page)), 'save disabled', await page.isDisabled('[data-testid=save]'));
  await page.evaluate(() => { window.__server.forceNext = 'ok'; });
  const b2 = await page.locator('[data-testid=save]').boundingBox();
  await page.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2);
  await page.waitForTimeout(1300);
  p('(2) server last request', JSON.stringify((await L.serverState(page)).requests.slice(-1)));
  p('(2) changes after', JSON.stringify(await L.changes(page)));
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
