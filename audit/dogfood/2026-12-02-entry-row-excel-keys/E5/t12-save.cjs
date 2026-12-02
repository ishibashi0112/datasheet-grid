// 保存の流れ: 成功 / 待つ間の操作 / 失敗 / サーバーが直した値(asSaved)/ すべて取り消す
const { open, changes, rowsLen } = require('./lib.cjs');
const { cell, createModel, compare, addLine } = require('./flowlib.cjs');
const { checkRendered } = require('./check.cjs');
const q = process.argv[2] || '?rows=200';
(async () => {
  const { browser, page, logs } = await open(q);
  const m = createModel();
  const val = (key) => page.evaluate((key) => { const r = window.__e5.rows().find((r) => r.id === key); return r ? { ...r } : null; }, key);
  const serverHas = (id) => page.evaluate((id) => window.__e5.server.snapshot().find((r) => r.id === id) || null, id);
  const lastLog = () => page.evaluate(() => window.__e5.server.log.at(-1));
  await page.selectOption('#fail-mode', 'never');
  // 準備: 直す・足す・消す
  await (await cell(page, 'L-000002', 'name')).dblclick(); await page.keyboard.press('Control+a'); await page.keyboard.insertText(' 計量器 改 '); await page.keyboard.press('Enter'); m.edit('L-000002', 'name');
  const a1 = await addLine(page, 'new-a', ' 追加の明細 ', 3); m.added.add(a1);
  const a2 = await addLine(page, 'new-b', '別の明細', 4); m.added.add(a2);
  await page.evaluate(() => { const g = window.__e5.grid(); g.applyRows(window.__e5.rows().filter((r) => r.id !== 'L-000004')); }); m.removed.add('L-000004');
  await page.waitForTimeout(150);
  await compare(page, m, 'S0 before save');
  // S1: 保存(成功)
  await page.click('#btn-save'); await page.waitForTimeout(1200);
  console.log('S1 message', await page.textContent('#message'), 'log', JSON.stringify(await lastLog()));
  m.added.clear(); m.removed.clear(); m.cells.clear();
  await compare(page, m, 'S1 after save');
  console.log('S1 client a1', JSON.stringify(await val(a1)), 'server a1', JSON.stringify(await serverHas(a1)));
  console.log('S1 client L-000002.name', JSON.stringify((await val('L-000002')).name), 'L-000004 in client', !!(await val('L-000004')), 'in server', !!(await serverHas('L-000004')));
  console.log('S1 render', JSON.stringify(await checkRendered(page)));
  // S2: 保存を待つ間に、足す・直す・消す
  await (await cell(page, 'L-000010', 'qty')).click(); await page.keyboard.type('77'); await page.keyboard.press('Enter'); m.edit('L-000010', 'qty');
  const b1 = await addLine(page, 'new-c', '保存前', 1); m.added.add(b1);
  await page.click('#btn-save'); await page.waitForTimeout(100);
  // 待つ間
  const b2 = await addLine(page, 'new-d', '待つ間に足した', 2);
  await (await cell(page, 'L-000010', 'qty')).click(); await page.keyboard.type('78'); await page.keyboard.press('Enter');
  await (await cell(page, 'L-000011', 'qty')).click(); await page.keyboard.type('5'); await page.keyboard.press('Enter');
  await (await cell(page, b1, 'qty')).click(); await page.keyboard.type('9'); await page.keyboard.press('Enter'); // 送った足した行を待つ間に直す
  await page.evaluate(() => { const g = window.__e5.grid(); g.applyRows(window.__e5.rows().filter((r) => r.id !== 'L-000012')); });
  console.log('S2 during wait status', await page.textContent('#status'));
  await page.waitForTimeout(1200);
  console.log('S2 message', await page.textContent('#message'), 'log', JSON.stringify(await lastLog()));
  // 期待: b2 は追加のまま、L-000010 qty は未保存(送ったのは 77、今は 78)、L-000011 qty 未保存、b1 は保存済みだが qty は未保存のセル、L-000012 は削除のまま
  m.added.clear(); m.cells.clear(); m.removed.clear();
  m.added.add(b2); m.edit('L-000010', 'qty'); m.edit('L-000011', 'qty'); m.removed.add('L-000012');
  if (!m.cells.has(b1)) m.cells.set(b1, new Set(['qty']));
  await compare(page, m, 'S2 after save with edits during wait');
  console.log('S2 b2 in client', !!(await val(b2)), 'L-000012 in client', !!(await val('L-000012')), 'L-000010', (await val('L-000010')).qty, 'b1', JSON.stringify(await val(b1)));
  const c2 = await changes(page);
  console.log('S2 L-000010 original', JSON.stringify(c2.rows.find((r) => r.key === 'L-000010')?.original?.qty), 'b1 original', JSON.stringify(c2.rows.find((r) => r.key === b1)?.original?.qty));
  console.log('S2 render', JSON.stringify(await checkRendered(page)));
  await page.screenshot({ path: 'shots/t12-after-wait-save.png' });
  // S3: 失敗
  await page.selectOption('#fail-mode', 'always');
  const before = await changes(page);
  await page.click('#btn-save'); await page.waitForTimeout(1200);
  console.log('S3 message', await page.textContent('#message'));
  await compare(page, m, 'S3 after failed save');
  // S4: もう一度成功
  await page.selectOption('#fail-mode', 'never');
  await page.click('#btn-save'); await page.waitForTimeout(1200);
  m.added.clear(); m.cells.clear(); m.removed.clear();
  await compare(page, m, 'S4 after retry save');
  console.log('S4 log', JSON.stringify(await lastLog()));
  // S5: すべて取り消す(追加・削除・直した)→ 元に戻す
  await (await cell(page, 'L-000020', 'qty')).click(); await page.keyboard.type('1'); await page.keyboard.press('Enter');
  const c1 = await addLine(page, 'new-e', '取り消す行', 1);
  await page.evaluate(() => { const g = window.__e5.grid(); g.applyRows(window.__e5.rows().filter((r) => r.id !== 'L-000021')); });
  const idx21 = await page.evaluate(() => window.__e5.rows().findIndex((r) => r.id === 'L-000022'));
  await page.click('#btn-revert'); await page.waitForTimeout(200);
  await compare(page, m, 'S5 after revertChanges');
  console.log('S5 L-000021 back at', await page.evaluate(() => window.__e5.rows().findIndex((r) => r.id === 'L-000021')), '(L-000022 was at', idx21, ')', 'c1 present', !!(await val(c1)));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  m.edit('L-000020', 'qty'); m.added.add(c1); m.removed.add('L-000021');
  await compare(page, m, 'S5 undo revert');
  console.log('--- console'); console.log(logs.map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
