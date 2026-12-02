// 本アプリ: 入力行に 1 行打って、最後のセルのエディタが開いたまま「保存」を押す(ふつうの速さのクリック)
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  await L.clickCell(page, 'o-5', 'qty'); await page.keyboard.type('55'); await page.keyboard.press('Enter'); // 保存ボタンを有効に
  await L.addOrder(page, { customer: 'C-002', code: 'NUT-M6', name: '六角ナット M6', qty: 20, price: 6, enter: false });
  p('editor open?', await L.editorOpen(page), JSON.stringify(await L.newRowState(page)));
  await page.evaluate(() => { window.__server.forceNext = 'ok'; });
  const s = await page.locator('[data-testid=save]').boundingBox();
  await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
  await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up();
  await page.waitForTimeout(1400);
  p('server request', JSON.stringify((await L.serverState(page)).requests.slice(-1)));
  p('newRow after save', JSON.stringify(await L.newRowState(page)), 'rows', (await L.rowsInfo(page)).length);
  p('changes', JSON.stringify(await L.changes(page)));
  p('badge', await page.textContent('[data-testid=unsaved-badge]'));
  await L.shot(page, '33-draft-after-save');
  await browser.close();
})();
