// すべて取り消す / 足した行を消す / 保存した足した行の元に戻す / 右クリックの取り消し / サーバーから読み直す
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  const order = () => page.evaluate(() => window.__app.rows().map((r) => r.orderNo));
  await L.addOrder(page, { customer: 'C-001', code: 'BLT-M6', name: '六角ボルト M6', qty: 10, price: 12 });
  await L.addOrder(page, { customer: 'C-002', code: 'NUT-M6', name: '六角ナット M6', qty: 20, price: 6 });
  await L.clickCell(page, 'o-5', 'qty'); await page.keyboard.type('55'); await page.keyboard.press('Enter');
  await L.checkRow(page, 'o-10'); await L.checkRow(page, 'o-200'); await page.click('[data-testid=remove]'); await page.waitForTimeout(300);
  const before = await order();
  p('(a) before revert', JSON.stringify(await L.changes(page)).slice(0, 300), 'len', before.length);
  await page.click('[data-testid=revert]'); await page.waitForTimeout(400);
  const after = await order();
  p('(a) after revert', JSON.stringify(await L.changes(page)), 'len', after.length, 'idx SO-00010', after.indexOf('SO-00010'), 'idx SO-00200', after.indexOf('SO-00200'), 'o-5 qty', await page.evaluate(() => window.__app.rows().find((r) => r.id === 'o-5').qty));
  p('(a) order is original?', JSON.stringify(after) === JSON.stringify(Array.from({ length: 300 }, (_, i) => 'SO-' + String(i + 1).padStart(5, '0'))));
  await L.clickCell(page, 'o-1', 'productName');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  p('(a) undo of revert', JSON.stringify(await L.changes(page)).slice(0, 400), 'len', (await order()).length);
  await page.keyboard.press('Control+y'); await page.waitForTimeout(400);
  p('(a) redo of revert', JSON.stringify(await L.changes(page)).slice(0, 200));
  // (b) 足した行を選んで消す → 何も無かったことに
  await L.addOrder(page, { customer: 'C-003', code: 'PIP-20', name: '鋼管', qty: 1, price: 1450 });
  const a3 = (await L.rowsInfo(page)).last.slice(-1)[0].id;
  p('(b) added', JSON.stringify(await L.changes(page)));
  await L.checkRow(page, a3); await page.click('[data-testid=remove]'); await page.waitForTimeout(300);
  p('(b) after removing added row', JSON.stringify(await L.changes(page)));
  // (c) 保存した足した行を Ctrl+Z
  await L.addOrder(page, { customer: 'C-004', code: 'VLV-15', name: 'ボール弁', qty: 2, price: 2380 });
  await page.evaluate(() => { window.__server.forceNext = 'ok'; });
  await page.click('[data-testid=save]'); await page.waitForTimeout(1300);
  p('(c) after save', JSON.stringify(await L.changes(page)), 'last', JSON.stringify((await L.rowsInfo(page)).last.slice(-1)));
  await L.clickCell(page, 'o-1', 'productName');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  p('(c) after Ctrl+Z (undo the add of a saved row)', JSON.stringify(await L.changes(page)), 'rows', (await L.rowsInfo(page)).length);
  await page.keyboard.press('Control+y'); await page.waitForTimeout(400);
  p('(c) after redo', JSON.stringify(await L.changes(page)), 'rows', (await L.rowsInfo(page)).length);
  // (d) 右クリックの取り消し(足した行・直したセル)
  await L.addOrder(page, { customer: 'C-005', code: 'TAP-19', name: 'テープ', qty: 3, price: 120 });
  const a5 = (await L.rowsInfo(page)).last.slice(-1)[0].id;
  await L.clickCell(page, a5, 'qty');
  const box = await page.locator(L.cellSel(a5, 'qty')).first().boundingBox();
  await page.mouse.click(box.x + 10, box.y + 10, { button: 'right' }); await page.waitForTimeout(300);
  p('(d) context menu on added row', await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((m) => m.textContent).join(' | ') || 'no menu'));
  await page.keyboard.press('Escape');
  await L.clickCell(page, 'o-7', 'qty'); await page.keyboard.type('70'); await page.keyboard.press('Enter');
  const b7 = await page.locator(L.cellSel('o-7', 'qty')).first().boundingBox();
  await page.mouse.click(b7.x + 10, b7.y + 10, { button: 'right' }); await page.waitForTimeout(300);
  p('(d) context menu on edited cell', await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((m) => m.textContent).join(' | ') || 'no menu'));
  await page.keyboard.press('Escape');
  // 行番号(チェックボックスの欄)を右クリック
  const h7 = await page.locator('.ssg-body-row[data-row-key="o-7"] [role=rowheader]').first().boundingBox();
  await page.mouse.click(h7.x + 5, h7.y + 5, { button: 'right' }); await page.waitForTimeout(300);
  p('(d) context menu on row header', await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].map((m) => m.textContent).join(' | ') || 'no menu'));
  await page.keyboard.press('Escape');
  // (e) サーバーから読み直す(足した行 a5 は未保存・o-7 は未保存・o-20 を消す)
  await L.checkRow(page, 'o-20'); await page.click('[data-testid=remove]'); await page.waitForTimeout(300);
  p('(e) before reload', JSON.stringify(await L.changes(page)));
  await page.click('[data-testid=reload]'); await page.waitForTimeout(800);
  p('(e) after reload', JSON.stringify(await L.changes(page)), 'rows', (await L.rowsInfo(page)).length, 'has o-20?', await page.evaluate(() => window.__app.rows().some((r) => r.id === 'o-20')), 'o-7 qty', await page.evaluate(() => window.__app.rows().find((r) => r.id === 'o-7').qty));
  p(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
