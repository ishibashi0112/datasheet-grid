// 普段の流れ: 直す・足す・貼る・元に戻す・消す・Excel のキー → getChanges と自分の控えを比べる
const { open, changes, rowsLen } = require('./lib.cjs');
const { cell, createModel, compare, addLine } = require('./flowlib.cjs');
const { checkRendered } = require('./check.cjs');
const q = process.argv[2] || '';
const tag = (q.match(/mode=([\w-]+)/) || [, 'signal'])[1] + (process.env.DIST ? '-' + process.env.DIST.replace(/\W+/g, '_') : '');
(async () => {
  const { browser, page, logs } = await open(q);
  const m = createModel();
  const val = (key) => page.evaluate((key) => ({ ...window.__e5.rows().find((r) => r.id === key) }), key);
  // 1) セルを直す
  await (await cell(page, 'L-000002', 'qty')).click();
  await page.keyboard.type('40'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  m.edit('L-000002', 'qty');
  await compare(page, m, '1 edit qty');
  // 2) 入力行で 2 行足す
  const a1 = await addLine(page, 'n-001', '追加 1', 1); m.added.add(a1);
  const a2 = await addLine(page, 'n-002', '追加 2', 2); m.added.add(a2);
  await compare(page, m, '2 add 2 rows');
  // 3) 入力行へ 3 行を貼る
  await page.click('#btn-add');
  await page.evaluate(() => navigator.clipboard.writeText('p-001\t貼付 1\t5\t100\np-002\t貼付 2\t6\t200\np-003\t貼付 3\t7\t300'));
  const callsBefore = await page.evaluate(() => window.__e5.createRowCalls());
  await page.keyboard.press('Control+v'); await page.waitForTimeout(250);
  const pasted = await page.evaluate(() => window.__e5.rows().filter((r) => r.code.startsWith('p-')).map((r) => r.id));
  pasted.forEach((k) => m.added.add(k));
  console.log('pasted rows', pasted.length, 'createRow calls +', (await page.evaluate(() => window.__e5.createRowCalls())) - callsBefore, 'rows', await rowsLen(page));
  console.log('last rows', JSON.stringify(await page.evaluate(() => window.__e5.rows().slice(-3).map((r) => [r.code, r.name, r.qty, r.unitPrice]))));
  await compare(page, m, '3 paste 3 rows into input row');
  console.log('newRow state after paste', await page.evaluate(() => document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row')));
  // 4) 元に戻す / やり直す
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  pasted.forEach((k) => m.added.delete(k));
  await compare(page, m, '4 undo paste');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200);
  pasted.forEach((k) => m.added.add(k));
  await compare(page, m, '4 redo paste');
  // 5) 行を選んで消す(既存の行と足した行)
  await (await cell(page, 'L-000003', 'code')).waitFor();
  await page.click('.ssg-body-row[data-row-key="L-000003"][data-pane=left] .ssg-row-checkbox');
  await page.evaluate((k) => { const g = window.__e5.grid(); g.scrollToRow(g.getViewRowIndex(k)); }, a2); await page.waitForTimeout(150);
  await page.click(`.ssg-body-row[data-row-key="${a2}"][data-pane=left] .ssg-row-checkbox`);
  await page.click('#btn-remove'); await page.waitForTimeout(200);
  m.removed.add('L-000003'); m.added.delete(a2);
  await compare(page, m, '5 remove L-000003 and added n-002');
  // 6) Ctrl+D(数量 L-000010..12)
  const q10 = (await val('L-000010')).qty, q11 = (await val('L-000011')).qty, q12 = (await val('L-000012')).qty;
  await (await cell(page, 'L-000010', 'qty')).click();
  await page.keyboard.down('Shift'); await (await cell(page, 'L-000012', 'qty')).click(); await page.keyboard.up('Shift');
  await page.keyboard.press('Control+d'); await page.waitForTimeout(200);
  const after = [(await val('L-000010')).qty, (await val('L-000011')).qty, (await val('L-000012')).qty];
  console.log('Ctrl+D qty', [q10, q11, q12], '->', after);
  if (q11 !== q10) m.edit('L-000011', 'qty'); if (q12 !== q10) m.edit('L-000012', 'qty');
  await compare(page, m, '6 Ctrl+D');
  // 7) 範囲を選んで打って Ctrl+Enter(品名 L-000020..22)
  await (await cell(page, 'L-000020', 'name')).click();
  await page.keyboard.down('Shift'); await (await cell(page, 'L-000022', 'name')).click(); await page.keyboard.up('Shift');
  await page.keyboard.type('ABC'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(200);
  console.log('Ctrl+Enter names', (await val('L-000020')).name, (await val('L-000021')).name, (await val('L-000022')).name);
  ['L-000020', 'L-000021', 'L-000022'].forEach((k) => m.edit(k, 'name'));
  await compare(page, m, '7 Ctrl+Enter');
  // 8) Ctrl+X → Ctrl+V(L-000030 の品番・品名 → L-000031)
  const v30 = await val('L-000030'), v31 = await val('L-000031');
  await (await cell(page, 'L-000030', 'code')).click();
  await page.keyboard.down('Shift'); await (await cell(page, 'L-000030', 'name')).click(); await page.keyboard.up('Shift');
  await page.keyboard.press('Control+x'); await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/t9-${tag}-cut.png` });
  await (await cell(page, 'L-000031', 'code')).click();
  await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
  const n30 = await val('L-000030'), n31 = await val('L-000031');
  console.log('cut/paste 30', [v30.code, v30.name], '->', [n30.code, n30.name], ' 31', [v31.code, v31.name], '->', [n31.code, n31.name]);
  m.edit('L-000030', 'code'); m.edit('L-000030', 'name'); m.edit('L-000031', 'code'); m.edit('L-000031', 'name');
  await compare(page, m, '8 cut+paste');
  await page.screenshot({ path: `shots/t9-${tag}-cut-pasted.png` });
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  const u30 = await val('L-000030'), u31 = await val('L-000031');
  console.log('undo cut/paste 30', [u30.code, u30.name], '31', [u31.code, u31.name]);
  m.unedit('L-000030', 'code'); m.unedit('L-000030', 'name'); m.unedit('L-000031', 'code'); m.unedit('L-000031', 'name');
  await compare(page, m, '8 undo cut+paste');
  // 9) Ctrl+; で納期(L-000040)
  await (await cell(page, 'L-000040', 'dueDate')).click();
  await page.keyboard.press('Control+;'); await page.waitForTimeout(150);
  console.log('Ctrl+; dueDate', (await val('L-000040')).dueDate);
  m.edit('L-000040', 'dueDate');
  await compare(page, m, '9 Ctrl+;');
  // 10) 足した行を直す(セルの未保存には数えない)
  await (await cell(page, a1, 'qty')).click();
  await page.keyboard.type('99'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await compare(page, m, '10 edit added row');
  console.log('added row now', JSON.stringify((await changes(page)).added.find((a) => a.key === a1)?.row));
  console.log('render check', JSON.stringify(await checkRendered(page)));
  // 11) 並べ替え中に入力行で足す
  await page.evaluate(() => window.__e5.grid().applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
  await page.waitForTimeout(200);
  const a3 = await addLine(page, 'n-003', '並べ替え中', 45); m.added.add(a3);
  console.log('sorted add: view index of n-003', await page.evaluate((k) => window.__e5.grid().getViewRowIndex(k), a3), 'rows', await rowsLen(page));
  await compare(page, m, '11 add while sorted');
  console.log('render check', JSON.stringify(await checkRendered(page)));
  await page.screenshot({ path: `shots/t9-${tag}-sorted.png` });
  await page.evaluate(() => window.__e5.grid().applyState({ sort: [] })); await page.waitForTimeout(150);
  // 12) 絞り込み中に足す(条件に合わない行)
  await page.fill('.ssg-root input[type=search], .ssg-root input[placeholder*=グローバル]', 'ボルト');
  await page.waitForTimeout(500);
  const a4 = await addLine(page, 'n-004', 'ナット', 3); m.added.add(a4);
  console.log('filtered add: rows', await rowsLen(page), 'view index', await page.evaluate((k) => window.__e5.grid().getViewRowIndex(k), a4), 'bar', await page.evaluate(() => document.querySelector('.ssg-bar-chip')?.textContent));
  await compare(page, m, '12 add while filtered');
  await page.screenshot({ path: `shots/t9-${tag}-filtered.png` });
  await page.fill('.ssg-root input[type=search], .ssg-root input[placeholder*=グローバル]', '');
  await page.waitForTimeout(500);
  console.log('final render check', JSON.stringify(await checkRendered(page)));
  console.log('--- console'); console.log(logs.map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
