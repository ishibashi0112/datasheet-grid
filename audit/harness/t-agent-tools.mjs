// 追加(1.14.0 / AI エージェントの道具): /ai の createGridAgentTools を実ブラウザのグリッドで動かす確かめ(`?s=basic&n=60&tc=1`。
//   列の定義はハーネスの既定 = ID は左に固定、状態は右に固定、非表示の列あり。window.__agent から道具を作る)。
//   - 道具の一覧(既定は見え方の 3 つ、許すと 6 つ)と注釈(読む道具は readOnlyHint、行の文字を返す道具は untrustedContentHint)。
//   - get_view: 列・今の条件・件数・選択。行のデータは返さない・columnHints で false の列は出さない。
//   - set_view: 絞り込み・並び・列を隠す → 表の行と見出し・getState()・件数。使えない条件は dropped。見せない列がある表では
//     search を入れない(見せない列の中身に当たるため)。
//   - read_rows: 今の並びの行・select の列は候補の名前・上限・more・行のキーが表の data-row-key と同じ。
//   - go_to_row: 遠くの行へスクロールしてそのセルがアクティブ(画面の中)・文字で書いた数のキー・絞り込みで隠れた行は失敗。
//   - read_selection: マウスで選んだ範囲・多すぎると truncated。
//   - set_cells: 貼り付けと同じ規則(全角の数・候補の名前・読み取り専用・候補に無い値・reject の検査・見せない列)→ 表の文字と
//     未保存の印・onRowsChange は 1 回・結果に件数と undoable・本物の Ctrl+Z 1 回で全部戻る。confirm(false / Promise の true)・表ごとの readOnly。
//   - WebMCP: 模擬の document.modelContext へ登録 → 道具を呼ぶ → abort で外れる。WebMCP の無いページでは false。同じ名前の
//     道具があると、この呼び出しで登録した道具をまとめて外して false。書く道具の注釈は consequentialHint。
//     Chromium では本物の WebMCP(--enable-features=WebMCP の document.modelContext)にも登録し、getTools() の一覧と注釈・
//     executeTool で読む / 書く(表に入る)・同じ名前を登録し直すと警告して false・abort で外れることを見る。
//   - 壊れた入力・無い道具・表が無いときは { ok: false }(throw しない)。ページのエラーが無いこと。
//   Solid 版は SSG_AUDIT_FRAMEWORK=solid HARNESS_BASE=http://127.0.0.1:5179/。スクリーンショットは .out/agent-tools-<版>-<ブラウザ>.png。
import { open, check, skip, summary, waitIdle, unexpectedPageErrors, cell, events, clearEvents, BROWSER, FRAMEWORK, OUT } from './pw.mjs';

const modifier = 'Control';

// 道具を作る(ページの中)。名前は audit、行は 20 行まで、選択は 30 セルまで、書くのを許す、非表示の secret は見せない。
const setupTools = (page, extra = '') =>
  page.evaluate((extraSource) => {
    window.__agentCalls = [];
    const extraOptions = extraSource ? new Function(`return (${extraSource});`)() : {};
    window.__agentTools = window.__agent.createGridAgentTools({
      grid: () => window.__grid,
      columns: window.__columns(),
      name: 'audit',
      description: 'ハーネスの表',
      columnHints: { secret: false, qty: '個' },
      readRows: { maxRows: 20 },
      readSelection: { maxCells: 30 },
      editCells: true,
      allowColumnVisibility: true,
      onToolCall: (call) => window.__agentCalls.push(call.name),
      ...extraOptions,
    });
    return window.__agentTools.definitions.map((tool) => tool.name);
  }, extra);

const run = (page, name, input) => page.evaluate(({ name, input }) => window.__agentTools.execute(name, input), { name, input });

// 表に描いている行のキー(上から)。
const renderedKeys = (page) =>
  page.evaluate(() => {
    const seen = new Map();
    for (const row of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
      const index = Number(row.getAttribute('data-row-index'));
      if (!seen.has(index)) seen.set(index, row.getAttribute('data-row-key'));
    }
    return [...seen.entries()].sort((a, b) => a[0] - b[0]).map((entry) => entry[1]);
  });

const cellByKey = (page, rowKey, colKey) =>
  page.evaluate(
    ({ rowKey, colKey }) => {
      const element = document.querySelector(`.ssg-body-row[data-row-key="${rowKey}"] .ssg-body-cell[data-ssg-col-key="${colKey}"]`);
      if (!element) return null;
      const scroller = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
      const rect = element.getBoundingClientRect();
      return {
        text: element.textContent.trim(),
        unsaved: element.classList.contains('ssg-body-cell--unsaved'),
        active: element.classList.contains('ssg-body-cell--active') || element.getAttribute('aria-selected') === 'true',
        inView: rect.top >= scroller.top - 1 && rect.bottom <= scroller.bottom + 1,
      };
    },
    { rowKey, colKey },
  );

const { page, pageErrors, close } = await open('basic', { query: 'n=60&tc=1' });

// ───────────────────────── 道具の一覧 ─────────────────────────
const defaultNames = await page.evaluate(() =>
  window.__agent.createGridAgentTools({ grid: () => window.__grid, columns: window.__columns() }).definitions.map((tool) => tool.name),
);
check('既定の道具は見え方の 3 つ(grid_ の頭)', JSON.stringify(defaultNames) === JSON.stringify(['grid_get_view', 'grid_set_view', 'grid_go_to_row']), defaultNames);
const names = await setupTools(page);
check(
  '許すと 6 つ(audit_ の頭)',
  JSON.stringify(names) ===
    JSON.stringify(['audit_get_view', 'audit_set_view', 'audit_go_to_row', 'audit_read_rows', 'audit_read_selection', 'audit_set_cells']),
  names,
);
const annotations = await page.evaluate(() => Object.fromEntries(window.__agentTools.tools.map((tool) => [tool.name, tool.annotations])));
check(
  '注釈: 読む道具は readOnlyHint、行の文字を返す道具は untrustedContentHint、書く道具は readOnlyHint: false',
  annotations.audit_get_view.readOnlyHint === true &&
    annotations.audit_read_rows.readOnlyHint === true &&
    annotations.audit_read_rows.untrustedContentHint === true &&
    annotations.audit_read_selection.untrustedContentHint === true &&
    annotations.audit_set_cells.readOnlyHint === false &&
    annotations.audit_set_cells.consequentialHint === true &&
    annotations.audit_set_view.readOnlyHint === false,
  annotations,
);
const schemaJson = await page.evaluate(() => JSON.stringify(window.__agentTools.definitions));
check('定義は JSON にでき、見せない列(secret)の名前を含まない', !schemaJson.includes('secret') && schemaJson.length > 1000, schemaJson.length);

// ───────────────────────── get_view ─────────────────────────
const view = await run(page, 'audit_get_view', {});
check('get_view: ok・件数 60 / 60・選択なし', view.ok === true && view.rowCounts?.shown === 60 && view.rowCounts?.total === 60 && view.activeCell === null, {
  ok: view.ok,
  rowCounts: view.rowCounts,
  activeCell: view.activeCell,
});
const viewJson = JSON.stringify(view);
check('get_view: 行のデータ(item-000001 / note 1)を返さない', !viewJson.includes('item-000001') && !viewJson.includes('note 1'), viewJson.length);
check('get_view: 列の一覧に数量(補足「個」)があり、secret は無い', viewJson.includes('qty') && viewJson.includes('個') && !viewJson.includes('secret'));
check('get_view: editCells のときだけ書ける列の説明(editableColumns)', Array.isArray(view.editableColumns) && view.editableColumns.length > 0, view.editableColumns?.length);

// ───────────────────────── set_view ─────────────────────────
await clearEvents(page);
const setView = await run(page, 'audit_set_view', {
  mode: 'replace',
  filters: [
    { column: 'category', op: 'in', value: null, values: ['A'], to: null },
    { column: 'nope', op: '=', value: '1', values: null, to: null },
  ],
  sort: [{ column: 'qty', direction: 'desc' }],
  search: null,
  hide: ['note'],
  show: [],
});
await waitIdle(page, 300);
check('set_view: ok・変わった・件数 15 / 60', setView.ok === true && setView.changed === true && setView.rowCounts?.shown === 15 && setView.rowCounts?.total === 60, setView);
check('set_view: 無い列の条件は dropped に理由', Array.isArray(setView.dropped) && setView.dropped.length === 1, setView.dropped);
const stateAfter = await page.evaluate(() => {
  const state = window.__grid.getState();
  return { filters: Object.keys(state.filters.columnFilters), sort: state.sort };
});
check('set_view: getState() に条件と並び', stateAfter.filters.includes('category') && stateAfter.sort[0]?.columnKey === 'qty' && stateAfter.sort[0]?.direction === 'desc', stateAfter);
const categoryTexts = await page.evaluate(() =>
  [...document.querySelectorAll('.ssg-body-row .ssg-body-cell[data-ssg-col-key="category"]')].map((element) => element.textContent.trim()),
);
check('set_view: 表の行はカテゴリ A だけ', categoryTexts.length > 0 && categoryTexts.every((text) => text.includes('A')), categoryTexts.slice(0, 5));
const noteHeader = await page.locator('.ssg-header-cell[data-ssg-col-key="note"]').count();
check('set_view: 隠した列(備考)の見出しが消え、onColumnsChange が呼ばれた', noteHeader === 0 && (await events(page, 'onColumnsChange')).length >= 1, noteHeader);
const unchanged = await run(page, 'audit_set_view', JSON.stringify({ mode: 'refine', filters: [], sort: null, search: null, hide: [], show: [] }));
check('set_view: 何も変えない答え(refine・sort: null = 今の並びのまま。JSON の文字)は changed: false', unchanged.ok === true && unchanged.changed === false, unchanged);

// ───────────────────────── read_rows ─────────────────────────
const read = await run(page, 'audit_read_rows', { start: 0, count: 100, columns: ['id', 'name', 'qty', 'category'] });
const keysOnScreen = await renderedKeys(page);
check(
  'read_rows: 上限 20 行の中で今の 15 行・more: false・列は頼んだ 4 つ',
  read.ok === true && read.rows?.length === 15 && read.more === false && JSON.stringify(read.columns) === JSON.stringify(['id', 'name', 'qty', 'category']),
  { ok: read.ok, length: read.rows?.length, more: read.more, columns: read.columns },
);
check(
  'read_rows: 行のキーが表の data-row-key と同じ並び',
  read.rows?.slice(0, keysOnScreen.length).every((row, index) => String(row.key) === keysOnScreen[index]),
  { read: read.rows?.slice(0, 5).map((row) => row.key), screen: keysOnScreen.slice(0, 5) },
);
const qtyValues = read.rows?.map((row) => row.cells[2]).filter((text) => text !== '').map((text) => Number(String(text).replace(/,/g, '')));
check(
  'read_rows: 数量は多い順(書式なしの数)・カテゴリは候補の名前',
  qtyValues.every((value, index) => index === 0 || qtyValues[index - 1] >= value) && read.rows.every((row) => row.cells[3] === 'カテゴリ A'),
  { qty: qtyValues.slice(0, 5), category: read.rows?.[0]?.cells[3] },
);
const page2 = await run(page, 'audit_read_rows', { start: 10, count: 20, columns: null });
check(
  'read_rows: start 10 から 5 行・columns: null は表示しているすべて(隠した備考と secret は無い)',
  page2.ok === true && page2.rows?.length === 5 && !page2.columns.includes('note') && !page2.columns.includes('secret') && page2.columns.includes('status'),
  { length: page2.rows?.length, columns: page2.columns },
);
const badColumn = await run(page, 'audit_read_rows', { start: 0, count: 5, columns: ['secret'] });
check('read_rows: 見せない列を頼むと { ok: false }', badColumn.ok === false && typeof badColumn.error === 'string', badColumn);

// 見え方を戻す(全部の行・備考も見せる)。
const reset = await run(page, 'audit_set_view', { mode: 'replace', filters: [], sort: [], search: null, hide: [], show: ['note'] });
await waitIdle(page, 300);
check('set_view: replace の空で条件を外し、show で列を戻す', reset.ok === true && reset.rowCounts?.shown === 60 && (await page.locator('.ssg-header-cell[data-ssg-col-key="note"]').count()) === 1, reset.rowCounts);

// 見せない列(columnHints で false)がある表では検索を使わせない(見せない列の中身に当たるため)。
const searchLocked = await run(page, 'audit_set_view', { mode: 'refine', filters: [], sort: [], search: 'item-000001', hide: [], show: [] });
await waitIdle(page, 200);
const globalText = await page.evaluate(() => window.__grid.getState().filters.globalText);
check('set_view: 見せない列がある表では search を入れず dropped で伝える', searchLocked.ok === true && globalText === '' && Array.isArray(searchLocked.dropped) && searchLocked.dropped.length === 1 && searchLocked.rowCounts?.shown === 60, {
  searchLocked,
  globalText,
});

// ───────────────────────── go_to_row ─────────────────────────
const go = await run(page, 'audit_go_to_row', { rowKey: '55', index: null, column: 'status' });
await waitIdle(page, 300);
const target55 = await cellByKey(page, 55, 'status');
const active = await page.evaluate(() => window.__grid.getActiveCell());
check('go_to_row: 文字で書いた数のキー "55" で行 55 の状態へ', go.ok === true && go.rowKey === 55 && go.column === 'status', go);
check('go_to_row: 行 55 の状態のセルが画面の中でアクティブ', target55?.inView === true && active?.row === 54, { target55, active });
const goIndex = await run(page, 'audit_go_to_row', { rowKey: null, index: 2, column: null });
check('go_to_row: index 2 と column: null(今の列)', goIndex.ok === true && goIndex.rowKey === 3 && goIndex.column === 'status', goIndex);
await run(page, 'audit_set_view', { mode: 'replace', filters: [{ column: 'category', op: 'in', value: null, values: ['B'], to: null }], sort: [], search: null, hide: [], show: [] });
await waitIdle(page, 300);
const hiddenRow = await run(page, 'audit_go_to_row', { rowKey: 1, index: null, column: null });
check('go_to_row: 絞り込みで隠れた行は { ok: false } と理由', hiddenRow.ok === false && /not in the current view/.test(hiddenRow.error), hiddenRow);
await run(page, 'audit_set_view', { mode: 'replace', filters: [], sort: [], search: null, hide: [], show: [] });
await waitIdle(page, 300);

// ───────────────────────── read_selection ─────────────────────────
await page.evaluate(() => window.__grid.scrollToRow?.(0));
await page.locator('.ssg-scroll-container').evaluate((element) => {
  element.scrollTop = 0;
  element.scrollLeft = 0;
});
await waitIdle(page, 200);
await cell(page, 0, 'name').click();
await cell(page, 2, 'qty').click({ modifiers: ['Shift'] });
await waitIdle(page, 150);
const selection = await run(page, 'audit_read_selection', {});
check(
  'read_selection: マウスで選んだ 3 行 × 名前・数量',
  selection.ok === true &&
    JSON.stringify(selection.columns) === JSON.stringify(['name', 'qty']) &&
    selection.rows?.map((row) => row.key).join(',') === '1,2,3' &&
    selection.rows?.[0]?.cells[0] === 'item-000001' &&
    selection.truncated === false &&
    selection.selection?.rows === 3,
  { columns: selection.columns, keys: selection.rows?.map((row) => row.key), first: selection.rows?.[0], truncated: selection.truncated },
);
await page.keyboard.press(`${modifier}+a`);
await waitIdle(page, 150);
const big = await run(page, 'audit_read_selection', {});
check('read_selection: すべて選ぶと 30 セルまでで truncated', big.ok === true && big.truncated === true && big.rows.length * big.columns.length <= 30 && big.rows.length >= 1, {
  rows: big.rows?.length,
  columns: big.columns?.length,
  truncated: big.truncated,
});
await cell(page, 0, 'name').click();
await waitIdle(page, 100);

// ───────────────────────── set_cells ─────────────────────────
const before = await page.evaluate(() => window.__rows().slice(0, 8).map((row) => ({ ...row })));
await clearEvents(page);
const written = await run(page, 'audit_set_cells', {
  edits: [
    { rowKey: 1, column: 'name', value: 'エージェント' },
    { rowKey: 2, column: 'qty', value: '１２' },
    { rowKey: '3', column: 'category', value: 'カテゴリ B' },
    { rowKey: 8, column: 'active', value: true },
    { rowKey: 4, column: 'qty', value: -5 },
    { rowKey: 5, column: 'category', value: 'Z' },
    { rowKey: 6, column: 'secret', value: 'x' },
    { rowKey: 9999, column: 'name', value: 'x' },
  ],
});
await waitIdle(page, 250);
const reasons = Object.fromEntries((written.skipped ?? []).map((skip) => [`${skip.rowKey}/${skip.column}`, skip.reason]));
check('set_cells: 4 つ書いて 4 つ飛ばす', written.ok === true && written.written === 4 && written.skipped?.length === 4, written);
check('set_cells: 結果に書いた後の件数と元に戻せること(undoable)', written.rowCounts?.shown === 60 && written.rowCounts?.loading === false && written.undoable === true, {
  rowCounts: written.rowCounts,
  undoable: written.undoable,
});
check(
  'set_cells: 飛ばした理由(reject の検査 = invalid・候補に無い = notOption・見せない列 = noColumn・無い行 = notShown)',
  reasons['4/qty'] === 'invalid' && reasons['5/category'] === 'notOption' && reasons['6/secret'] === 'noColumn' && reasons['9999/name'] === 'notShown',
  reasons,
);
const after = await page.evaluate(() => window.__rows().slice(0, 8));
check(
  'set_cells: 値は貼り付けと同じ規則(全角の数 → 12・候補の名前 → B・チェックボックス true)',
  after[0].name === 'エージェント' && after[1].qty === 12 && after[2].category === 'B' && after[7].active === true && after[3].qty === before[3].qty && after[4].category === before[4].category,
  { name: after[0].name, qty: after[1].qty, category: after[2].category, active: after[7].active },
);
const cell1 = await cellByKey(page, 1, 'name');
const cell3 = await cellByKey(page, 3, 'category');
check('set_cells: 表の文字が変わり、未保存の印が付く', cell1?.text === 'エージェント' && cell1?.unsaved === true && cell3?.text.includes('B') && cell3?.unsaved === true, { cell1, cell3 });
const changes = await page.evaluate(() => window.__grid.getChanges());
check('set_cells: getChanges() は 4 セル・onRowsChange は 1 回', changes.cellCount === 4 && (await events(page, 'onRowsChange')).length === 1, {
  cellCount: changes.cellCount,
  onRowsChange: (await events(page, 'onRowsChange')).length,
});
await page.screenshot({ path: `${OUT}agent-tools-${FRAMEWORK}-${BROWSER}.png` });
// 本物の Ctrl+Z 1 回で全部戻る(グリッドにフォーカスを置いてから)。
await cell(page, 0, 'id').click();
await page.keyboard.press(`${modifier}+z`);
await waitIdle(page, 250);
const undone = await page.evaluate(() => window.__rows().slice(0, 8));
const changesAfterUndo = await page.evaluate(() => window.__grid.getChanges());
const cell1Undone = await cellByKey(page, 1, 'name');
check(
  '本物の Ctrl+Z 1 回で 4 セルとも戻り、印も消える',
  undone[0].name === before[0].name && undone[1].qty === before[1].qty && undone[2].category === before[2].category && undone[7].active === before[7].active && changesAfterUndo.cellCount === 0 && cell1Undone?.unsaved === false,
  { name: undone[0].name, cellCount: changesAfterUndo.cellCount, cell1Undone },
);
const same = await run(page, 'audit_set_cells', { edits: [{ rowKey: 1, column: 'name', value: before[0].name }] });
check('set_cells: 同じ値は unchanged で書かない', same.ok === true && same.written === 0 && same.skipped?.[0]?.reason === 'unchanged', same);
const tooMany = await run(page, 'audit_set_cells', { edits: Array.from({ length: 501 }, (_, index) => ({ rowKey: 1, column: 'name', value: `x${index}` })) });
check('set_cells: 上限(既定 500)を超えると何も書かず { ok: false }', tooMany.ok === false && (await page.evaluate(() => window.__rows()[0].name)) === before[0].name, tooMany);

// confirm: false で書かない・Promise の true で書く(summary は文言のキー agentEditSummary)。
await setupTools(page, '{ confirm: (request) => { window.__confirmRequest = request; return false; } }');
const declined = await run(page, 'audit_set_cells', { edits: [{ rowKey: 1, column: 'name', value: '確かめる' }] });
const confirmRequest = await page.evaluate(() => window.__confirmRequest);
check(
  'confirm が false なら書かず、summary は「1 セルを書き換えます(「名前」)」',
  declined.ok === false && (await page.evaluate(() => window.__rows()[0].name)) === before[0].name && confirmRequest?.summary === '1 セルを書き換えます(「名前」)' && confirmRequest?.tool === 'audit_set_cells',
  { declined, confirmRequest },
);
await setupTools(page, '{ confirm: () => new Promise((resolve) => setTimeout(() => resolve(true), 50)) }');
const accepted = await run(page, 'audit_set_cells', { edits: [{ rowKey: 1, column: 'name', value: '確かめた' }] });
await waitIdle(page, 200);
check('confirm が Promise の true なら書く', accepted.ok === true && accepted.written === 1 && (await page.evaluate(() => window.__rows()[0].name)) === '確かめた', accepted);
await cell(page, 0, 'id').click();
await page.keyboard.press(`${modifier}+z`);
await waitIdle(page, 200);

// 表ごとの readOnly。
await setupTools(page);
await page.evaluate(() => window.__setProps({ readOnly: true }));
await waitIdle(page, 200);
const readOnly = await run(page, 'audit_set_cells', { edits: [{ rowKey: 2, column: 'name', value: 'x' }] });
check('表が readOnly のときは書かず readOnly', readOnly.ok === true && readOnly.written === 0 && readOnly.skipped?.[0]?.reason === 'readOnly', readOnly);
await page.evaluate(() => window.__setProps({ readOnly: false }));
await waitIdle(page, 200);

// ───────────────────────── WebMCP ─────────────────────────
const webMcp = await page.evaluate(async () => {
  const none = await window.__agent.registerGridAgentTools(window.__agentTools);
  const registry = new Map();
  document.modelContext = {
    registerTool(tool, options) {
      if (registry.has(tool.name)) throw new Error('duplicate');
      registry.set(tool.name, tool);
      options?.signal?.addEventListener('abort', () => registry.delete(tool.name));
    },
  };
  const controller = new AbortController();
  const ok = await window.__agent.registerGridAgentTools(window.__agentTools, { signal: controller.signal });
  const registered = [...registry.keys()];
  const annotations = registry.get('audit_read_rows')?.annotations;
  const viaAgent = await registry.get('audit_get_view').execute({}, { signal: new AbortController().signal });
  controller.abort();
  const left = registry.size;
  // 同じ名前の道具が 1 つでもあれば、この呼び出しで登録した道具をまとめて外して false(別の表の道具が混ざらない)。
  registry.set('audit_set_view', { name: 'audit_set_view', other: true });
  const rolledBack = await window.__agent.registerGridAgentTools(window.__agentTools, { signal: new AbortController().signal });
  const afterRollback = [...registry.keys()];
  delete document.modelContext;
  return { none, ok, registered, annotations, viaAgent: { ok: viaAgent.ok, shown: viaAgent.rowCounts?.shown }, left, rolledBack, afterRollback };
});
check('WebMCP: document.modelContext の無いページでは false', webMcp.none === false, webMcp.none);
check('WebMCP: 6 つの道具を登録して true・注釈つき', webMcp.ok === true && webMcp.registered.length === 6 && webMcp.annotations?.untrustedContentHint === true, webMcp);
check('WebMCP: エージェントから呼んだ道具が表を読む・abort で外れる', webMcp.viaAgent.ok === true && webMcp.viaAgent.shown === 60 && webMcp.left === 0, webMcp);
check('WebMCP: 同じ名前の道具があると、登録した道具をまとめて外して false', webMcp.rolledBack === false && JSON.stringify(webMcp.afterRollback) === JSON.stringify(['audit_set_view']), {
  rolledBack: webMcp.rolledBack,
  afterRollback: webMcp.afterRollback,
});

// ───────────────────────── 失敗の形 ─────────────────────────
const failures = await page.evaluate(async () => {
  const tools = window.__agentTools;
  const empty = window.__agent.createGridAgentTools({ grid: () => null, columns: window.__columns(), editCells: true });
  return {
    broken: await tools.execute('audit_set_cells', '{broken'),
    unknown: await tools.execute('audit_nope', {}),
    array: await tools.execute('audit_go_to_row', []),
    noGrid: await empty.execute('grid_get_view', {}),
  };
});
check(
  '壊れた入力・無い道具・表が無いときは { ok: false, error }(throw しない)',
  Object.values(failures).every((output) => output.ok === false && typeof output.error === 'string'),
  failures,
);
const calls = await page.evaluate(() => window.__agentCalls);
check('onToolCall は道具を呼ぶたびに呼ばれる(無い道具の名前は呼ばない)', Array.isArray(calls) && calls.includes('audit_get_view') && calls.includes('audit_set_cells') && !calls.includes('audit_nope'), calls);

// 同じ名前の登録の失敗(上のまとめて外す確かめ)は開発時に警告する。
const unexpected = unexpectedPageErrors(pageErrors, ['registerGridAgentTools']);
check('ページのエラーが無い', unexpected.length === 0, unexpected);
await close();

// ───────────────────────── 本物の WebMCP(Chromium の --enable-features=WebMCP)─────────────────────────
if (BROWSER === 'chromium') {
  const real = await open('basic', { query: 'n=20&tc=1', args: ['--enable-features=WebMCP'] });
  const result = await real.page.evaluate(async () => {
    const context = document.modelContext;
    if (!context) return { missing: true };
    const tools = window.__agent.createGridAgentTools({
      grid: () => window.__grid,
      columns: window.__columns(),
      name: 'audit',
      readRows: true,
      editCells: true,
    });
    const controller = new AbortController();
    const registered = await window.__agent.registerGridAgentTools(tools, { signal: controller.signal });
    const listed = await context.getTools();
    const byName = Object.fromEntries(listed.map((tool) => [tool.name, tool]));
    const readOutput = await context.executeTool(byName.audit_read_rows, { start: 0, count: 2, columns: ['name'] });
    const writeOutput = await context.executeTool(byName.audit_set_cells, { edits: [{ rowKey: 1, column: 'name', value: 'WebMCP から' }] });
    await new Promise((resolve) => setTimeout(resolve, 100));
    const again = await window.__agent.registerGridAgentTools(tools);
    controller.abort();
    await new Promise((resolve) => setTimeout(resolve, 50));
    const left = (await context.getTools()).map((tool) => tool.name);
    return {
      registered,
      names: listed.map((tool) => tool.name).sort(),
      readAnnotations: byName.audit_read_rows?.annotations,
      writeAnnotations: byName.audit_set_cells?.annotations,
      schema: typeof byName.audit_set_cells?.inputSchema,
      read: typeof readOutput === 'string' ? JSON.parse(readOutput) : readOutput,
      write: typeof writeOutput === 'string' ? JSON.parse(writeOutput) : writeOutput,
      row1: window.__rows()[0].name,
      cell: document.querySelector('.ssg-body-row[data-row-key="1"] .ssg-body-cell[data-ssg-col-key="name"]')?.textContent.trim(),
      again,
      left,
    };
  });
  if (result.missing) {
    skip('本物の WebMCP', 'この Chromium には document.modelContext が無い');
  } else {
    check(
      '本物の WebMCP: 5 つの道具を登録し、getTools() に名前と注釈(read_rows は readOnlyHint と untrustedContentHint)',
      result.registered === true &&
        result.names.length === 5 &&
        result.readAnnotations?.readOnlyHint === true &&
        result.readAnnotations?.untrustedContentHint === true &&
        result.writeAnnotations?.readOnlyHint === false,
      result,
    );
    check(
      '本物の WebMCP: executeTool で行を読み、セルに書くと表に入る',
      result.read?.ok === true && result.read.rows?.[0]?.cells?.[0] === 'item-000001' && result.write?.ok === true && result.write.written === 1 && result.row1 === 'WebMCP から' && result.cell === 'WebMCP から',
      { read: result.read?.rows, write: result.write, row1: result.row1, cell: result.cell },
    );
    check('本物の WebMCP: 同じ名前の登録し直しは false(開発時に警告)・abort で外れる', result.again === false && result.left.length === 0, { again: result.again, left: result.left });
  }
  const expectedWarnings = ['registerGridAgentTools'];
  const realUnexpected = unexpectedPageErrors(real.pageErrors, expectedWarnings);
  check('本物の WebMCP: 同じ名前の警告のほかにページのエラーが無い', realUnexpected.length === 0 && real.pageErrors.some((line) => line.includes('registerGridAgentTools')), realUnexpected);
  await real.close();
} else {
  skip('本物の WebMCP', 'Chromium の --enable-features=WebMCP だけで見る');
}
summary();