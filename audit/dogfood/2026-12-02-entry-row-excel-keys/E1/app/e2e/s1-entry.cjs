// 入力行に 1 行ずつ打って足す: Enter / 最後の列の Tab / 別の行を押す / グリッドの外のボタン
const L = require('./lib.cjs');
const { NEW } = L;
(async () => {
  const { browser, page, logs } = await L.open();
  const p = (...a) => console.log(...a);
  // --- A: 行を追加 → 得意先を打って Enter
  await page.click('[data-testid=add]');
  await page.waitForTimeout(300);
  p('A0 active', await L.active(page), 'newRow', await L.newRowState(page), 'createRowCalls', await page.evaluate(() => window.__app.createRowCalls.slice()));
  await page.keyboard.type('C-001');
  await page.waitForTimeout(400);
  p('A1 editorOpen', await L.editorOpen(page), 'newRow', await L.newRowState(page), 'createRowCalls', await page.evaluate(() => window.__app.createRowCalls.slice()));
  await L.shot(page, '10-A-typing-customer');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  p('A2 rows', JSON.stringify(await L.rowsInfo(page)), 'active', await L.active(page), 'newRow', await L.newRowState(page));
  p('A2 changes', JSON.stringify(await L.changes(page)));
  p('A2 bar', await L.bottomBar(page));
  await L.shot(page, '11-A-after-enter');

  // --- B: Tab で全部の列を埋めて、最後の列の Tab
  // アクティブは入力行の得意先のはず
  await page.keyboard.type('C-002');
  await page.waitForTimeout(400);
  await page.keyboard.press('Tab'); // 得意先確定 → 担当
  await page.waitForTimeout(150);
  p('B0 after customer tab active', await L.active(page), 'newRow', await L.newRowState(page));
  await page.keyboard.press('Tab'); // 担当(読み取り専用) → 品番
  await page.keyboard.type('BLT-M6');
  await page.keyboard.press('Tab');
  await page.keyboard.type('六角ボルト M6 ');
  await page.keyboard.press('Tab');
  await page.keyboard.type('50');
  await page.keyboard.press('Tab');
  await page.keyboard.type('12');
  await page.keyboard.press('Tab'); // → 金額
  await page.keyboard.press('Tab'); // → 納期
  p('B1 active', await L.active(page));
  await page.keyboard.type('2027/1/20');
  await page.keyboard.press('Tab'); // → 状態
  p('B2 active', await L.active(page), 'editor', await L.editorOpen(page));
  await page.keyboard.press('Tab'); // → 備考
  await page.keyboard.type('午前着指定');
  await L.shot(page, '12-B-before-last-tab');
  p('B3 rows before last tab', (await L.rowsInfo(page)).length, 'newRow', await L.newRowState(page));
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  p('B4 rows', JSON.stringify(await L.rowsInfo(page)), 'active', await L.active(page), 'newRow', await L.newRowState(page));
  p('B4 changes', JSON.stringify(await L.changes(page)));
  await L.shot(page, '13-B-after-last-tab');

  // --- C: 入力行に打って、別の行を押す
  await page.keyboard.type('C-003');
  await page.waitForTimeout(400);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.type('NUT-M8');
  await page.keyboard.press('Enter'); // Enter → 行になる? (ドキュメント: 下書きのエディタで Enter は行にする)
  await page.waitForTimeout(300);
  p('C1 rows', (await L.rowsInfo(page)).length, 'active', await L.active(page), 'newRow', await L.newRowState(page));
  // Tab だけで抜けてから別の行
  await page.keyboard.type('C-004');
  await page.waitForTimeout(400);
  await page.keyboard.press('Tab'); // 確定(下書き)
  await page.waitForTimeout(200);
  p('C2 rows (draft)', (await L.rowsInfo(page)).length, 'newRow', await L.newRowState(page));
  await L.clickCell(page, 'o-298', 'productName');
  await page.waitForTimeout(300);
  p('C3 rows after click other row', JSON.stringify(await L.rowsInfo(page)), 'active', await L.active(page), 'newRow', await L.newRowState(page));

  // --- D: 入力行に打ってグリッドの外のボタン(保存)を押す
  await L.clickCell(page, NEW, 'productCode');
  await page.keyboard.type('TAP-19');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  p('D0 draft', await L.newRowState(page), 'save disabled?', await page.isDisabled('[data-testid=save]'));
  const sum0 = await page.evaluate(() => window.__app.summary());
  p('D0 summary', JSON.stringify(sum0));
  await page.click('[data-testid=save]', { force: true }).catch((e) => p('click err', e.message));
  await page.waitForTimeout(200);
  p('D1 rows', JSON.stringify(await L.rowsInfo(page)), 'newRow', await L.newRowState(page));
  p('D1 log', JSON.stringify(await page.evaluate(() => window.__app.log())));
  await page.waitForTimeout(1200);
  p('D2 log', JSON.stringify(await page.evaluate(() => window.__app.log())));
  p('D2 changes', JSON.stringify(await L.changes(page)));
  p('createRowCalls', await page.evaluate(() => window.__app.createRowCalls.slice()));
  await L.shot(page, '14-D-after-save');
  p('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
