// 普段の流れ: 入力行で足す(Enter / 最後の列の Tab / 別の行を押す / 外のボタン)・Escape で捨てる・
// 既存の行の実棚数を直す・行を消す・元に戻す・保存(失敗 / 成功 / 待つ間の編集)・再読込。
// 各段で getChanges() と自分の控えを照らし合わせる。
const { open, shot, sleep, frames, changes, cell, newRowCell } = require('./lib.cjs');

const base = process.argv[2] || 'http://localhost:5643/';
let failures = 0;
const check = (label, ok, detail) => {
  console.log(`${ok ? 'OK ' : 'NG '} ${label}${detail ? ' :: ' + detail : ''}`);
  if (!ok) failures += 1;
};

(async () => {
  const { browser, page, logs } = await open(base);
  const probe = (expr, arg) => page.evaluate(expr, arg);
  const ledger = { added: new Set(), edited: new Map(), removed: new Set() };
  const settle = async () => { await frames(page, 3); await sleep(150); };

  // --- a. Enter で足す
  await page.getByRole('button', { name: '行を追加' }).click();
  await settle();
  await page.keyboard.type('a-001');
  await page.keyboard.press('Tab');
  await page.keyboard.press('F2');
  await page.keyboard.insertText('新規 蛍光ペン(青)');
  await page.keyboard.press('Enter');
  await settle();
  let rows = await probe(() => window.__e3.rows());
  let last = rows.at(-1);
  check('a: Enter で 1 行足す', rows.length === 100001 && last.code === 'a-001' && last.name === '新規 蛍光ペン(青)', JSON.stringify({ len: rows.length, code: last.code, name: last.name }));
  ledger.added.add(last.id);
  let active = await probe(() => window.__e3.grid().getActiveCell());
  check('a: Enter の後は次の入力行の同じ列', active.row === 100001 && active.col === 1, JSON.stringify(active));
  check('a: createRow は 1 回', (await probe(() => window.__e3.createRowCount)) === 1, String(await probe(() => window.__e3.createRowCount)));

  // --- b. 最後の列の Tab で足す
  await page.keyboard.press('Home');
  await page.keyboard.type('a-002');
  await page.keyboard.press('Enter'); // 品番を確定(下書き)→ 次の入力行?(Enter は行にする)
  await settle();
  rows = await probe(() => window.__e3.rows());
  check('b0: 品番だけで Enter → 行になる(下書きのエディタの Enter)', rows.length === 100002, String(rows.length));
  ledger.added.add(rows.at(-1).id);
  // 今度は最後の列の Tab
  await page.keyboard.press('Home');
  await page.keyboard.type('a-003');
  await page.keyboard.press('Tab');
  await page.keyboard.press('End'); // 最後の列(備考)へ
  await page.keyboard.press('F2');
  await page.keyboard.insertText('最後の列で Tab');
  await page.keyboard.press('Tab');
  await settle();
  rows = await probe(() => window.__e3.rows());
  check('b: 最後の列の Tab で行になる', rows.length === 100003 && rows.at(-1).code === 'a-003' && rows.at(-1).note === '最後の列で Tab', JSON.stringify(rows.at(-1)));
  ledger.added.add(rows.at(-1).id);
  active = await probe(() => window.__e3.grid().getActiveCell());
  check('b: Tab の後は次の入力行の最初の編集できる列', active && active.row === 100003 && active.col === 0, JSON.stringify(active));
  const focusIn = await probe(() => !!document.activeElement?.closest('.ssg-root'));
  check('b: フォーカスはグリッドの中', focusIn);

  // --- c. 別の行を押して足す
  await page.keyboard.type('a-004');
  await page.keyboard.press('Tab'); // 下書き(編集していない)
  await settle();
  await cell(page, 99998, 'countQty').click();
  await settle();
  rows = await probe(() => window.__e3.rows());
  check('c: 別の行を押すと行になる', rows.length === 100004 && rows.at(-1).code === 'a-004', String(rows.length));
  ledger.added.add(rows.at(-1).id);

  // --- d. 編集中にグリッドの外の「選んだ行を消す」ボタン(フォーカスが外へ)
  await page.getByRole('button', { name: '行を追加' }).click();
  await settle();
  await page.keyboard.type('a-005');
  await page.keyboard.press('Tab'); // 下書き(編集していない)
  await page.getByRole('button', { name: '選んだ行を消す' }).click(); // 外のボタン(行を選んでいないので何もしない)
  await settle();
  rows = await probe(() => window.__e3.rows());
  check('d: 編集中に外を押すと行になる', rows.length === 100005 && rows.at(-1).code === 'a-005', String(rows.length));
  ledger.added.add(rows.at(-1).id);

  // --- e. Escape で捨てる(createRow を余計に呼ばない)
  const crBefore = await probe(() => window.__e3.createRowCount);
  await page.getByRole('button', { name: '行を追加' }).click();
  await settle();
  await page.keyboard.press('F2');
  await page.keyboard.press('Escape'); // 開いて閉じただけ
  await settle();
  await page.keyboard.press('F2');
  await page.keyboard.press('Escape');
  await settle();
  const crAfterOpenClose = await probe(() => window.__e3.createRowCount);
  check('e: 開いて閉じただけでは createRow は 1 回だけ', crAfterOpenClose - crBefore === 1, `${crBefore} -> ${crAfterOpenClose}`);
  await page.keyboard.type('a-006');
  await page.keyboard.press('Tab');
  await settle();
  const draftState = await probe(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'));
  check('e: 値を書くと draft', draftState === 'draft', draftState);
  await page.keyboard.press('Escape');
  await settle();
  const afterEsc = await probe(() => ({ len: window.__e3.rows().length, st: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'), cnt: window.__e3.rowsChangeCount }));
  check('e: Escape で下書きを捨てる', afterEsc.len === 100005 && afterEsc.st === 'empty', JSON.stringify(afterEsc));
  await page.keyboard.press('Home');
  await page.keyboard.type('a-007');
  await page.keyboard.press('Enter');
  await settle();
  const crAfter = await probe(() => window.__e3.createRowCount);
  check('e: 捨てた後に打っても createRow は呼び直さない(使い回す)', crAfter === crAfterOpenClose, `${crAfterOpenClose} -> ${crAfter}`);
  rows = await probe(() => window.__e3.rows());
  ledger.added.add(rows.at(-1).id);
  check('e: 捨てた後の行が足される', rows.length === 100006 && rows.at(-1).code === 'a-007', rows.at(-1).code);

  // --- f. 既存の行の実棚数を直す
  await page.evaluate(() => window.__e3.grid().scrollToRow(10, { align: 'start' }));
  await settle();
  for (const r of [10, 11, 12]) {
    await cell(page, r, 'countQty').click();
    await page.keyboard.type('777');
    await page.keyboard.press('Enter');
    await settle();
    const id = (await probe(() => window.__e3.rows()))[r].id;
    ledger.edited.set(id, ['countQty']);
  }
  let c = await changes(page);
  check('f: getChanges の added と控え', c.addedCount === ledger.added.size && c.added.every((a) => ledger.added.has(a.k)), JSON.stringify(c.added.map((a) => a.k)));
  check('f: getChanges の rows と控え', c.rowCount === 3 && c.cellCount === 3 && c.rows.every((r) => ledger.edited.has(r.k)), JSON.stringify(c.rows));
  // 足した行のセルを直しても cell にならない
  const lastView = await probe(() => window.__e3.grid().getViewRowIndex(window.__e3.rows().at(-1).id));
  await page.evaluate((r) => window.__e3.grid().scrollToRow(r), lastView);
  await settle();
  await cell(page, lastView, 'countQty').click();
  await page.keyboard.type('5');
  await page.keyboard.press('Enter');
  await settle();
  c = await changes(page);
  check('f: 足した行を直しても cellCount は増えない', c.cellCount === 3 && c.added.find((a) => a.code === 'a-007')?.countQty === 5, JSON.stringify(c.added.at(-1)));
  await shot(page, 'flow1-added-and-edited.png');

  // --- g. 行を消す(既存 2 行 + 足した行 1 行)
  await page.evaluate(() => window.__e3.grid().scrollToRow(20, { align: 'start' }));
  await settle();
  const delIds = await probe(() => [20, 21].map((i) => window.__e3.rows()[i].id));
  await page.locator('.ssg-body-row[data-row-index="20"] .ssg-row-checkbox').click();
  await page.locator('.ssg-body-row[data-row-index="21"] .ssg-row-checkbox').click();
  const addedToDelete = [...ledger.added][1]; // a-002
  await page.evaluate((k) => window.__e3.grid().setRowSelection({ type: 'include', rowKeys: [...window.__e3.grid().getSelectedRowKeys(), k] }), addedToDelete);
  await page.getByRole('button', { name: '選んだ行を消す' }).click();
  await settle();
  delIds.forEach((id) => ledger.removed.add(id));
  ledger.added.delete(addedToDelete);
  c = await changes(page);
  check('g: removed は既存の 2 行', c.removedCount === 2 && c.removed.every((k) => ledger.removed.has(k)), JSON.stringify(c.removed));
  check('g: 足した行を消すと added から消える', c.addedCount === ledger.added.size && !c.added.some((a) => a.k === addedToDelete), JSON.stringify(c.added.map((a) => a.code)));
  const bar = await page.locator('.ssg-bar-chip--unsaved').textContent().catch(() => null);
  console.log('   下部バー:', bar);
  // 元に戻す
  await cell(page, 22, 'countQty').click().catch(async () => { await page.locator('.ssg-body-cell').first().click(); });
  await page.keyboard.press('Control+z');
  await settle();
  c = await changes(page);
  check('g: Ctrl+Z で消した行が戻る', c.removedCount === 0 && c.addedCount === ledger.added.size + 1, JSON.stringify({ removed: c.removedCount, added: c.addedCount }));
  await page.keyboard.press('Control+Shift+z');
  await settle();
  c = await changes(page);
  check('g: やり直しで消える', c.removedCount === 2 && c.addedCount === ledger.added.size, JSON.stringify({ removed: c.removedCount, added: c.addedCount }));

  // --- h. 保存の失敗
  await page.getByLabel('次の保存を失敗させる').check();
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await sleep(1200);
  const msgFail = await page.getByTestId('message').textContent();
  c = await changes(page);
  check('h: 失敗したら変更は残る', msgFail.includes('失敗') && c.addedCount === ledger.added.size && c.removedCount === 2 && c.rowCount === 3, msgFail);

  // --- i. 保存の成功 + 待つ間に足す / 直す / 消す
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await sleep(100);
  // 待つ間に: 入力行で 1 行・既存の行を 1 セル・既存の行を 1 行消す
  await page.getByRole('button', { name: '行を追加' }).click();
  await settle();
  await page.keyboard.type('w-001');
  await page.keyboard.press('Enter');
  await settle();
  rows = await probe(() => window.__e3.rows());
  const waitAdded = rows.at(-1).id;
  await page.evaluate(() => window.__e3.grid().scrollToRow(40, { align: 'start' }));
  await settle();
  await cell(page, 40, 'note').click();
  await page.keyboard.type('wait-edit');
  await page.keyboard.press('Enter');
  await settle();
  const waitEdited = (await probe(() => window.__e3.rows()))[40].id;
  // 送った行(10 行目)を打ち直す
  const resentId = [...ledger.edited.keys()][0];
  const resentView = await probe((k) => window.__e3.grid().getViewRowIndex(k), resentId);
  await page.evaluate((r) => window.__e3.grid().scrollToRow(r, { align: 'start' }), resentView);
  await settle();
  await cell(page, resentView, 'countQty').click();
  await page.keyboard.type('778');
  await page.keyboard.press('Enter');
  await settle();
  await sleep(1200);
  const msgOk = await page.getByTestId('message').textContent();
  c = await changes(page);
  const rowsAfter = await probe(() => window.__e3.rows());
  const savedAdded = rowsAfter.find((r) => r.code.toLowerCase() === 'a-001');
  check('i: 保存できた', msgOk.startsWith('保存しました'), msgOk);
  check('i: サーバーが直した品番(大文字)が取り込まれる', savedAdded && savedAdded.code === 'A-001', savedAdded && savedAdded.code);
  check('i: 待つ間に足した行は追加のまま', c.addedCount === 1 && c.added[0].k === waitAdded, JSON.stringify(c.added));
  check('i: 待つ間に直したセルと打ち直したセルは未保存', c.rowCount === 2 && c.rows.some((r) => r.k === waitEdited) && c.rows.some((r) => r.k === resentId), JSON.stringify(c.rows));
  check('i: 消した行は保存済み', c.removedCount === 0, String(c.removedCount));
  const serverHas = await probe((k) => !!window.__e3.server.get(k), waitAdded);
  check('i: 待つ間に足した行はサーバーにまだ無い', !serverHas);
  await shot(page, 'flow1-after-save.png');

  // --- j. 再読込(applyRows asSaved)で未保存の追加行と直したセルが残るか
  await page.getByRole('button', { name: 'サーバーから再読込' }).click();
  await sleep(1500);
  c = await changes(page);
  rows = await probe(() => window.__e3.rows());
  check('j: 再読込の後も足した行が残る', c.addedCount === 1 && rows.some((r) => r.id === waitAdded), JSON.stringify({ added: c.addedCount, len: rows.length }));
  check('j: 再読込の後も直したセルが残る', c.rowCount === 2, JSON.stringify(c.rows));

  // --- k. すべて取り消す
  await page.getByRole('button', { name: 'すべて取り消す' }).click();
  await settle();
  c = await changes(page);
  rows = await probe(() => window.__e3.rows());
  check('k: すべて取り消すで 0 件', c.addedCount === 0 && c.rowCount === 0 && !rows.some((r) => r.id === waitAdded), JSON.stringify({ c, len: rows.length }));
  await page.keyboard.press('Control+z');
  await settle();
  c = await changes(page);
  check('k: 取り消しを Ctrl+Z で戻す', c.addedCount === 1 && c.rowCount === 2, JSON.stringify({ added: c.addedCount, rows: c.rowCount }));

  console.log('failures', failures);
  console.log('--- console');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
