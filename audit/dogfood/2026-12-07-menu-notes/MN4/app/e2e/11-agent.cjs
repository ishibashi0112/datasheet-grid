const { open, cellCenter, waitLoaded } = require('./lib.cjs');
const exec = (page, name, input) => page.evaluate(([n, i]) => window.__app.agentTools.execute(n, i), [name, input]);
const noteAt = (page, rowKey, col) => page.evaluate(([r, c]) => window.__app.getNotes().find((n) => String(n.rowKey) === r && n.columnKey === c)?.text ?? null, [String(rowKey), col]);
const cellInfo = (page, rowKey, col) => page.evaluate(([r, c]) => { const el = document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`); return el ? { text: el.textContent, note: el.classList.contains('ssg-body-cell--has-note'), desc: el.getAttribute('aria-description') } : null; }, [String(rowKey), col]);
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  const gv = await exec(page, 'customers_get_view', {});
  console.log('1 get_view:', JSON.stringify(gv).slice(0, 900));
  const rr = await exec(page, 'customers_read_rows', { start: 0, count: 3, columns: ['code', 'name', 'creditLimit'] });
  console.log('2 read_rows:', JSON.stringify(rr));
  // メモのあるセル(2,name)へ書く
  console.log('   before (2,name):', JSON.stringify(await cellInfo(page, 2, 'name')));
  const w = await exec(page, 'customers_set_cells', { edits: [{ rowKey: 2, column: 'name', value: '鈴木流通(株)' }, { rowKey: '3', column: 'creditLimit', value: '５,０００,０００' }, { rowKey: 1, column: 'code', value: 'X' }, { rowKey: 50000, column: 'name', value: '遠く' }] });
  console.log('3 set_cells:', JSON.stringify(w));
  await page.waitForTimeout(300);
  console.log('   after (2,name):', JSON.stringify(await cellInfo(page, 2, 'name')), ' (3,credit):', JSON.stringify(await cellInfo(page, 3, 'creditLimit')), ' note 2:', await noteAt(page, 2, 'name'), ' note 3:', await noteAt(page, 3, 'creditLimit'));
  // 書く途中で失敗
  await page.evaluate(() => { window.__app.serverControls.forceFailNextWrite = 1; window.__app.serverControls.writeDelay = 600; });
  const wf = await exec(page, 'customers_set_cells', { edits: [{ rowKey: 5, column: 'memo', value: 'AI が書いた備考' }] });
  console.log('4 set_cells 失敗:', JSON.stringify(wf));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, window.__app.gridRef.current.getColIndex('memo')));
  await page.waitForTimeout(400);
  console.log('   (5,memo):', JSON.stringify(await cellInfo(page, 5, 'memo')), ' note 5 memo:', await noteAt(page, 5, 'memo'));
  await page.evaluate(() => { window.__app.serverControls.writeDelay = null; });
  // メモの画面を開いたまま AI が同じセルを書く
  await page.evaluate(() => window.__app.gridRef.current.scrollToCell(0, 1));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__app.gridRef.current.openCellNote(9, 1));
  await page.waitForTimeout(300);
  await page.keyboard.type('人が書いているメモ');
  const w2 = await exec(page, 'customers_set_cells', { edits: [{ rowKey: 10, column: 'name', value: 'AI 吉田物産' }] });
  await page.waitForTimeout(300);
  console.log('5 メモを開いたまま AI が書く:', JSON.stringify(w2), ' dialog?', await page.evaluate(() => document.querySelector('[role="dialog"] textarea')?.value), ' focus', await page.evaluate(() => document.activeElement?.tagName));
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('   保存後 (10,name):', JSON.stringify(await cellInfo(page, 10, 'name')), ' note:', await noteAt(page, 10, 'name'));
  // go_to_row 遠く
  const g = await exec(page, 'customers_go_to_row', { rowKey: null, index: 89999, column: 'name' });
  console.log('6 go_to_row 89999:', JSON.stringify(g), ' active:', JSON.stringify(await page.evaluate(() => window.__app.gridRef.current.getActiveCell())));
  await page.waitForTimeout(300);
  console.log('   (90000,name):', JSON.stringify(await cellInfo(page, 90000, 'name')));
  // Shift+F2 でそのセルのメモ
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(400);
  console.log('   Shift+F2:', await page.evaluate(() => document.querySelector('[role="dialog"]')?.getAttribute('aria-label')), await page.evaluate(() => document.querySelector('[role="dialog"] textarea')?.value), 'focus', await page.evaluate(() => document.activeElement?.tagName));
  await page.keyboard.press('Escape');
  // AI が遠くの行を書く(読み込み済み)→ メモ
  const w3 = await exec(page, 'customers_set_cells', { edits: [{ rowKey: 90000, column: 'name', value: 'AI 遠くの顧客' }] });
  console.log('7 set_cells 90000:', JSON.stringify(w3), JSON.stringify(await cellInfo(page, 90000, 'name')), ' note:', await noteAt(page, 90000, 'name'));
  // read_selection
  const rs = await exec(page, 'customers_read_selection', {});
  console.log('8 read_selection:', JSON.stringify(rs).slice(0, 400));
  // set_view で絞り込み → メモの印が正しい行に
  const sv = await exec(page, 'customers_set_view', { mode: 'replace', filters: [{ column: 'name', op: 'contains', value: '鈴木流通', values: null, to: null }], sort: null, search: null, hide: null, show: null });
  console.log('9 set_view:', JSON.stringify(sv));
  await waitLoaded(page);
  await page.waitForTimeout(500);
  const marks = await page.evaluate(() => [...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')].slice(0, 12).map((r) => { const k = r.getAttribute('data-row-key'); const cells = [...r.querySelectorAll('.ssg-body-cell--has-note')].map((c) => c.getAttribute('data-ssg-col-key')); return cells.length ? `${k}:${cells.join(',')}` : null; }).filter(Boolean));
  const expect = await page.evaluate(() => { const keys = [...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')].slice(0, 12).map((r) => Number(r.getAttribute('data-row-key'))); const cols = new Set(['name', 'kana', 'region', 'rank', 'owner', 'creditLimit', 'lastOrderAt']); return window.__app.getNotes().filter((n) => keys.includes(n.rowKey) && cols.has(n.columnKey)).map((n) => `${n.rowKey}:${n.columnKey}`); });
  console.log('   印:', marks, ' 期待(メモの配列から):', expect);
  console.log(logs.join('\n'));
  await browser.close();
})();
