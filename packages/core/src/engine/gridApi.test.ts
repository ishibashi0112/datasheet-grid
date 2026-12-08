// 追加(本体分解 E-5): 命令的 API の実体(createGridApi)の単体テストです(update 前の既定値 / 選択 API の dispatch /
//   スクロール target と markApiScroll / エクスポート scope / getState / 展開行ガード / パネル委譲)。
// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { createGridApi, type GridApiArgs } from './gridApi';
import { createExportCommands } from './exportCommands';

// 変更(差し込み式 段階 2): エクスポートは機能セットの export から(全部入りと同じ構成でテストする)。
const withExport = { export: { createExportCommands } };
import type { CsvExportScope, GridColumn, RowModel } from '../model/gridTypes.unbound';
import type { GridUiAction } from '../model/gridActions';
import { createInitialGridUiState } from '../model/gridReducer';
import { createUniformRowMetrics } from '../logic/verticalGeometry';
import { createDetailIndexCache } from '../logic/detailRow';
import { buildColumnGroupTree } from '../logic/columnGroups';
import type { GridPaneLayout } from '../logic/geometry';

type Row = { id: number; name: string };

const rows: Row[] = [
  { id: 1, name: 'a' },
  { id: 2, name: 'b' },
  { id: 3, name: 'c' },
];
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 80 },
  { key: 'name', title: '名前', width: 120 },
];
const rowModel: RowModel<Row> = {
  getRowCount: () => rows.length,
  getRow: (i) => rows[i],
  getSourceIndex: (i) => i,
  getRowKey: (i) => rows[i]?.id ?? i,
};
const paneLayout: GridPaneLayout<Row> = {
  left: { pane: 'left', entries: [], totalWidth: 0 },
  center: {
    pane: 'center',
    entries: columns.map((column, logicalIndex) => ({
      column,
      logicalIndex,
      paneLocalStart: logicalIndex * 100,
      paneLocalSize: 100,
      paneLocalEnd: logicalIndex * 100 + 100,
    })),
    totalWidth: 200,
  },
  right: { pane: 'right', entries: [], totalWidth: 0 },
};

const makeScrollElement = () => {
  const el = document.createElement('div');
  let scrollTop = 0;
  let scrollLeft = 0;
  Object.defineProperty(el, 'scrollTop', { get: () => scrollTop, set: (v: number) => (scrollTop = v) });
  Object.defineProperty(el, 'scrollLeft', { get: () => scrollLeft, set: (v: number) => (scrollLeft = v) });
  Object.defineProperty(el, 'clientHeight', { value: 100 });
  Object.defineProperty(el, 'clientWidth', { value: 300 });
  Object.defineProperty(el, 'scrollHeight', { value: 1000 });
  Object.defineProperty(el, 'scrollWidth', { value: 300 });
  el.scrollTo = ((options: ScrollToOptions) => {
    if (typeof options.top === 'number') scrollTop = options.top;
    if (typeof options.left === 'number') scrollLeft = options.left;
  }) as typeof el.scrollTo;
  return el;
};

const makeArgs = (overrides: Partial<GridApiArgs<Row>> = {}) => {
  const actions: GridUiAction[] = [];
  const markApiScroll = vi.fn();
  const args: GridApiArgs<Row> = {
    scrollContainerRef: { current: makeScrollElement() },
    dispatch: (action) => {
      actions.push(action);
    },
    rowModel,
    viewRowCount: rows.length,
    leafRowCount: rows.length,
    groupTree: null,
    rowMetrics: createUniformRowMetrics(rows.length, 30),
    paneLayout,
    orderedColumns: columns,
    columns,
    onColumnsChange: undefined,
    uiState: createInitialGridUiState(),
    headerHeight: 36,
    verticalScaleFactor: 1,
    leftPaneTotalWidth: 0,
    rightPaneTotalWidth: 0,
    centerLeadingWidth: 56,
    windowFirstRow: 0,
    windowLastRow: 2,
    physicalBodyHeight: 90,
    rows,
    isServerSide: false,
    serverSideRefresh: vi.fn(),
    serverSideRetryFailed: vi.fn(),
    resolvedRowKeyGetter: (row) => row.id,
    isRowExportable: undefined,
    activeToolPanelTab: null,
    openToolPanel: vi.fn(),
    closeToolPanel: vi.fn(),
    undoRows: vi.fn(),
    redoRows: vi.fn(),
    canUndoRows: () => true,
    canRedoRows: () => false,
    clearUndoHistory: vi.fn(),
    detailRowEnabled: false,
    detailIsExpandable: undefined,
    detailIndexCacheRef: { current: createDetailIndexCache() },
    moveRowByKey: vi.fn(),
    commitRowSelection: vi.fn(),
    markApiScroll,
    find: { open: vi.fn(), close: vi.fn(), next: vi.fn(), prev: vi.fn() },
    ...overrides,
  };
  return { args, actions, markApiScroll };
};

describe('createGridApi', () => {
  it('update 前は安全な既定値を返し、update 後は最新 args を読む(ハンドルの参照は不変)', () => {
    const api = createGridApi<Row>(withExport);
    const handle = api.handle;
    expect(handle.getActiveCell()).toBeNull();
    expect(handle.getSelectedRows()).toEqual([]);
    expect(handle.exportCsv()).toBe('');
    expect(handle.canUndo()).toBe(false);
    const { args } = makeArgs();
    api.update(args);
    expect(api.handle).toBe(handle);
    expect(handle.canUndo()).toBe(true);
    expect(handle.getVisibleRowRange()).toEqual({ startIndex: 0, endIndex: 3 });
  });

  it('外したグリッドのハンドル(dispose の後)は状態を変えず、読むメソッドは外したときの値を返す(S4-22)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const api = createGridApi<Row>(withExport);
    const applyRowsChange = vi.fn();
    const startEditCell = vi.fn(() => true);
    const { args, actions } = makeArgs({ applyRowsChange, startEditCell });
    api.update(args);
    api.dispose();
    api.handle.applyRows((prev) => prev.slice(1));
    api.handle.undo();
    api.handle.selectCell(1, 1);
    expect(api.handle.startEditing(0, 1)).toBe(false);
    // 値を返すメソッドは何もしなかったときの値(1.12.0 の実アプリの点検 RC5-01)。
    expect(api.handle.commitNewRow()).toBe(false);
    // 1.13.0 の実アプリでの点検 RD5-04: 変更を回るのも false。
    expect(api.handle.goToNextChange()).toBe(false);
    expect(api.handle.goToPrevChange()).toBe(false);
    expect(api.handle.replaceNext('x')).toEqual({ replaced: 0, skipped: 0 });
    const all = api.handle.replaceAll('x');
    expect(all).toBeInstanceOf(Promise);
    expect(applyRowsChange).not.toHaveBeenCalled();
    expect(args.undoRows).not.toHaveBeenCalled();
    expect(startEditCell).not.toHaveBeenCalled();
    expect(actions).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('applyRows()');
    // 読むメソッドは外したときの値。
    expect(api.handle.canUndo()).toBe(true);
    expect(api.handle.exportCsv()).not.toBe('');
    await expect(all).resolves.toEqual({ replaced: 0, skipped: 0 });
    // つなぎ直したら(React の StrictMode の二重マウント)効く。
    api.update(args);
    api.handle.applyRows((prev) => prev.slice(1));
    expect(applyRowsChange).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('applyState({ columns }) は並び・表示・固定・幅が今と同じなら onColumnsChange を呼ばない(S10-01)', () => {
    const api = createGridApi<Row>(withExport);
    const onColumnsChange = vi.fn();
    const { args } = makeArgs({ onColumnsChange });
    api.update(args);
    api.handle.applyState(api.handle.getState());
    api.handle.applyState({ columns: api.handle.getState().columns });
    expect(onColumnsChange).not.toHaveBeenCalled();
    api.handle.applyState({ columns: [{ key: 'name' }, { key: 'id' }] });
    expect(onColumnsChange).toHaveBeenCalledTimes(1);
    expect(onColumnsChange.mock.calls[0]?.[0].map((column: GridColumn<Row>) => column.key)).toEqual(['name', 'id']);
    api.handle.applyState({ columns: [{ key: 'id', visible: false }, { key: 'name' }] });
    expect(onColumnsChange).toHaveBeenCalledTimes(2);
  });

  it('選択 API は reducer への dispatch に翻訳され、scrollIntoView で位置が変わると markApiScroll が呼ばれる', () => {
    const api = createGridApi<Row>(withExport);
    const { args, actions, markApiScroll } = makeArgs();
    api.update(args);
    api.handle.selectCell(2, 1, { scrollIntoView: true });
    expect(actions.map((action) => action.type)).toEqual(['selection/start', 'selection/end']);
    // 行 2 の top(60)+ 高さ 30 + ヘッダー 36 = 126 > viewport 100 → 下端揃えでスクロール。
    expect(args.scrollContainerRef.current?.scrollTop).toBe(26);
    expect(markApiScroll).toHaveBeenCalledTimes(1);
    // 既に可視なら 'auto' は no-op(markApiScroll も呼ばれない)。
    api.handle.scrollToRow(2);
    expect(markApiScroll).toHaveBeenCalledTimes(1);
    api.handle.setRowSelection({ type: 'include', rowKeys: [2] });
    expect(args.commitRowSelection).toHaveBeenCalledWith({ mode: 'include', keys: new Set([2]) });
  });

  // 追加(1.0.1 の確かめ直し G): ブラウザが範囲へ収めて位置が変わらなかったら(scroll イベントが来ない)印を戻す。
  it('位置が変わらなかった API のスクロールは、markApiScroll の印を戻す', () => {
    const api = createGridApi<Row>(withExport);
    const restore = vi.fn();
    const { args } = makeArgs({ markApiScroll: vi.fn(() => restore) });
    const el = args.scrollContainerRef.current!;
    // ブラウザの上限が計算より 1px 下(見える高さの小数)で、今そこにいる。
    el.scrollTop = 901;
    el.scrollTo = (() => {}) as typeof el.scrollTo;
    api.update(args);
    api.handle.scrollToBottom();
    expect(args.markApiScroll).toHaveBeenCalledTimes(1);
    expect(restore).toHaveBeenCalledTimes(1);
    // 動いたときは戻さない。
    el.scrollTo = ((options: ScrollToOptions) => {
      el.scrollTop = options.top ?? el.scrollTop;
    }) as typeof el.scrollTo;
    api.handle.scrollToTop();
    expect(args.markApiScroll).toHaveBeenCalledTimes(2);
    expect(restore).toHaveBeenCalledTimes(1);
  });

  // 追加(audit B-05): 範囲外 index はビュー座標内へクランプする(API_REFERENCE の記述どおり)。
  // 追加(監査 M-05): 行高実測モードでは scrollToBottom() 直後の計測で総高が伸びたら末尾へ合わせ直す。
  it('scrollToBottom: 行高実測モードでは総高が伸びたら末尾へ再補正し、上スクロール後や固定行高ではしない', () => {
    let scrollHeight = 1000;
    let scrollTop = 0;
    const el = document.createElement('div');
    Object.defineProperty(el, 'scrollTop', { get: () => scrollTop, set: (v: number) => (scrollTop = v) });
    Object.defineProperty(el, 'scrollLeft', { get: () => 0, set: () => {} });
    Object.defineProperty(el, 'clientHeight', { value: 100 });
    Object.defineProperty(el, 'clientWidth', { value: 300 });
    Object.defineProperty(el, 'scrollHeight', { get: () => scrollHeight });
    Object.defineProperty(el, 'scrollWidth', { value: 300 });
    el.scrollTo = ((options: ScrollToOptions) => {
      if (typeof options.top === 'number') scrollTop = options.top;
    }) as typeof el.scrollTo;
    const base = makeArgs({ scrollContainerRef: { current: el }, headerHeight: 0, physicalBodyHeight: 1000, measuredRowHeights: true });
    const api = createGridApi<Row>(withExport);
    api.update(base.args);
    api.handle.scrollToBottom();
    expect(scrollTop).toBe(900);
    // 計測で総高が伸びた → 末尾へ再補正
    scrollHeight = 1200;
    api.update({ ...base.args, physicalBodyHeight: 1200 });
    expect(scrollTop).toBe(1100);
    // ユーザーが上へスクロールした後の伸長では補正しない
    scrollTop = 500;
    scrollHeight = 1300;
    api.update({ ...base.args, physicalBodyHeight: 1300 });
    expect(scrollTop).toBe(500);

    // 固定行高(measuredRowHeights なし)では再補正しない
    scrollHeight = 1000;
    const fixed = { ...base.args, physicalBodyHeight: 1000, measuredRowHeights: false };
    api.update(fixed);
    api.handle.scrollToBottom();
    expect(scrollTop).toBe(900);
    scrollHeight = 1200;
    api.update({ ...fixed, physicalBodyHeight: 1200 });
    expect(scrollTop).toBe(900);
  });

  // 追加(Solid 版 段階 3-2): deferBottomPin のときは update で合わせ直さず、settleBottomPin()(DOM を書き終えた後)で合わせ直す。
  it('scrollToBottom: deferBottomPin では update で末尾へ合わせ直さず、settleBottomPin で最新の総高へ合わせ直す', () => {
    let scrollHeight = 1000;
    let scrollTop = 0;
    const el = document.createElement('div');
    Object.defineProperty(el, 'scrollTop', { get: () => scrollTop, set: (v: number) => (scrollTop = v) });
    Object.defineProperty(el, 'scrollLeft', { get: () => 0, set: () => {} });
    Object.defineProperty(el, 'clientHeight', { value: 100 });
    Object.defineProperty(el, 'clientWidth', { value: 300 });
    Object.defineProperty(el, 'scrollHeight', { get: () => scrollHeight });
    Object.defineProperty(el, 'scrollWidth', { value: 300 });
    el.scrollTo = ((options: ScrollToOptions) => {
      if (typeof options.top === 'number') scrollTop = Math.min(options.top, scrollHeight - 100);
    }) as typeof el.scrollTo;
    const base = makeArgs({
      scrollContainerRef: { current: el },
      headerHeight: 0,
      physicalBodyHeight: 1000,
      measuredRowHeights: true,
      deferBottomPin: true,
    });
    const api = createGridApi<Row>(withExport);
    api.update(base.args);
    api.handle.scrollToBottom();
    expect(scrollTop).toBe(900);
    // 総高が伸びた args を受けても update では動かさない(DOM が先に伸びていても、合わせ直すのは settleBottomPin)
    scrollHeight = 1300;
    api.update({ ...base.args, physicalBodyHeight: 1200 });
    expect(scrollTop).toBe(900);
    // 同じ回にもう一度伸びる(最新の総高で合わせ直す)
    api.update({ ...base.args, physicalBodyHeight: 1300 });
    expect(scrollTop).toBe(900);
    expect(base.args.markApiScroll).toHaveBeenCalledTimes(1);
    // DOM を書き終えた後
    api.settleBottomPin();
    expect(scrollTop).toBe(1200);
    // 総高が変わっていなければ、ほかの args(合計行の高さ)が変わっても合わせ直さない
    scrollHeight = 1350;
    api.update({ ...base.args, physicalBodyHeight: 1300, footerHeight: 50 });
    api.settleBottomPin();
    expect(scrollTop).toBe(1200);
    // 上へスクロールした後の伸長では合わせ直さない
    scrollTop = 500;
    api.update({ ...base.args, physicalBodyHeight: 1400 });
    scrollHeight = 1400;
    api.settleBottomPin();
    expect(scrollTop).toBe(500);
  });

  // 追加(Solid 版 段階 3-2): 固定する前の update の総高の変化(最初の update など)は、固定した後の settle に持ち越さない。
  it('scrollToBottom: deferBottomPin で、固定する前の総高の変化は settleBottomPin に持ち越さない', () => {
    let scrollHeight = 1000;
    let scrollTop = 0;
    const el = document.createElement('div');
    Object.defineProperty(el, 'scrollTop', { get: () => scrollTop, set: (v: number) => (scrollTop = v) });
    Object.defineProperty(el, 'scrollLeft', { get: () => 0, set: () => {} });
    Object.defineProperty(el, 'clientHeight', { value: 100 });
    Object.defineProperty(el, 'clientWidth', { value: 300 });
    Object.defineProperty(el, 'scrollHeight', { get: () => scrollHeight });
    Object.defineProperty(el, 'scrollWidth', { value: 300 });
    el.scrollTo = ((options: ScrollToOptions) => {
      if (typeof options.top === 'number') scrollTop = Math.min(options.top, scrollHeight - 100);
    }) as typeof el.scrollTo;
    const base = makeArgs({
      scrollContainerRef: { current: el },
      headerHeight: 0,
      physicalBodyHeight: 1000,
      measuredRowHeights: true,
      deferBottomPin: true,
    });
    const api = createGridApi<Row>(withExport);
    // 最初の update(前の総高が無い)の後、settle せずに固定する
    api.update(base.args);
    api.handle.scrollToBottom();
    expect(scrollTop).toBe(900);
    expect(base.args.markApiScroll).toHaveBeenCalledTimes(1);
    // 総高は変わらない。settle は何もしない(合計行の高さが増えた args でも末尾へ動かさない)
    scrollHeight = 1050;
    api.update({ ...base.args, footerHeight: 50 });
    api.settleBottomPin();
    expect(scrollTop).toBe(900);
    expect(base.args.markApiScroll).toHaveBeenCalledTimes(1);
  });

  it('selectCell / setActiveCell / selectRange は範囲外 index をクランプする', () => {
    const api = createGridApi<Row>(withExport);
    const { args, actions } = makeArgs();
    api.update(args);
    api.handle.selectCell(999, 999);
    expect(actions[0]).toMatchObject({ type: 'selection/start', cell: { row: 2, col: 1 } });
    actions.length = 0;
    api.handle.setActiveCell({ row: -5, col: -1 });
    expect(actions[0]).toMatchObject({ type: 'cell/activate', cell: { row: 0, col: 0 } });
    actions.length = 0;
    api.handle.selectRange({ start: { row: -1, col: 0 }, end: { row: 50, col: 50 } });
    expect(actions[0]).toMatchObject({ type: 'selection/start', cell: { row: 0, col: 0 } });
    expect(actions[1]).toMatchObject({ type: 'selection/update', cell: { row: 2, col: 1 } });
    actions.length = 0;
    api.handle.setActiveCell(null);
    expect(actions[0]).toMatchObject({ type: 'cell/activate', cell: null });
  });

  // 追加(英語対応の確かめ直し): 0 行のときは無い 1 行目を選ばない(getSelection() が存在しない行を返さない)。
  it('0 行のときの selectCell / selectRange / setActiveCell は何もしない(クリアの null はそのまま)', () => {
    const api = createGridApi<Row>(withExport);
    const { args, actions } = makeArgs();
    api.update({ ...args, viewRowCount: 0 });
    api.handle.selectCell(0, 0);
    api.handle.selectRange({ start: { row: 2, col: 1 }, end: { row: 3, col: 1 } });
    api.handle.setActiveCell({ row: 0, col: 0 });
    expect(actions).toEqual([]);
    api.handle.setActiveCell(null);
    expect(actions[0]).toMatchObject({ type: 'cell/activate', cell: null });
  });

  it('exportCsv は scope に応じて行 / 列を解決し、selection 無しの scope=selection は空文字', () => {
    const api = createGridApi<Row>(withExport);
    const { args } = makeArgs();
    api.update(args);
    expect(api.handle.exportCsv()).toBe('ID,名前\r\n1,a\r\n2,b\r\n3,c');
    expect(api.handle.exportCsv({ scope: 'selection' })).toBe('');
    api.update({
      ...args,
      uiState: {
        ...args.uiState,
        selection: { type: 'cell', range: { start: { row: 1, col: 1 }, end: { row: 2, col: 1 } } },
      },
    });
    expect(api.handle.exportCsv({ scope: 'selection', includeHeaders: false })).toBe('b\r\nc');
    expect(api.handle.getExportData({ scope: 'rendered' }).rows).toHaveLength(3);
  });

  // 追加(1.0.0): 4 つ以外の scope(型を通さずに渡された、1.0.0 で消した 'all' / 'visible' など)は、合計行も含めて
  //   'view' と同じに扱い、開発時に警告する。
  it("4 つ以外の scope は 'view' として扱い、開発時に警告する", () => {
    const api = createGridApi<Row>(withExport);
    const cells = new Map([['id', { value: 6, kind: 'sum' as const }]]);
    const { args } = makeArgs({ totalRowExport: { cells, label: '合計' } });
    api.update(args);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      for (const scope of ['all', 'visible'] as unknown as CsvExportScope[]) {
        expect(api.handle.exportCsv({ scope, includeTotalRow: true })).toBe('ID,名前\r\n1,a\r\n2,b\r\n3,c\r\n6,');
        expect(api.handle.getExportData({ scope })).toEqual(api.handle.getExportData({ scope: 'view' }));
      }
      expect(warn).toHaveBeenCalledTimes(4);
      expect(warn.mock.calls[0]?.[0]).toContain("scope 'all' はありません。'view' として扱います");
      expect(warn.mock.calls[2]?.[0]).toContain("The export scope 'visible' does not exist");
    } finally {
      warn.mockRestore();
    }
  });

  // 追加(合計行 3A): includeTotalRow は scope 'view' で合計行が有効なときだけ末尾に 1 行出す。
  it('includeTotalRow: view のときだけ合計行を末尾に出し、rowKinds に total を付ける', () => {
    const api = createGridApi<Row>(withExport);
    const cells = new Map([['id', { value: 6, kind: 'sum' as const }]]);
    const { args } = makeArgs({ totalRowExport: { cells, label: '合計' } });
    api.update(args);
    // 既定(includeTotalRow なし)は従来どおり。
    expect(api.handle.exportCsv()).toBe('ID,名前\r\n1,a\r\n2,b\r\n3,c');
    // 先頭列(ID)に値があるので見出しは置かない。
    expect(api.handle.exportCsv({ includeTotalRow: true })).toBe('ID,名前\r\n1,a\r\n2,b\r\n3,c\r\n6,');
    expect(api.handle.exportCsv({ includeTotalRow: true, scope: 'view' })).toBe('ID,名前\r\n1,a\r\n2,b\r\n3,c\r\n6,');
    expect(api.handle.exportCsv({ includeTotalRow: true, scope: 'raw', includeHeaders: false })).toBe('1,a\r\n2,b\r\n3,c');
    expect(api.handle.exportCsv({ includeTotalRow: true, scope: 'rendered', includeHeaders: false })).toBe('1,a\r\n2,b\r\n3,c');
    const data = api.handle.getExportData({ includeTotalRow: true });
    expect(data.rowKinds).toEqual(['data', 'data', 'data', 'total']);
    expect(data.rows.at(-1)).toEqual([
      { value: 6, text: '6' },
      { value: null, text: '' },
    ]);
    expect(api.handle.getExportData().rowKinds).toBeUndefined();
    // 先頭列に値がなければ見出しを置く。
    api.update({ ...args, totalRowExport: { cells: new Map([['name', { value: 3, kind: 'count' as const }]]), label: '計' } });
    expect(api.handle.exportCsv({ includeTotalRow: true, includeHeaders: false })).toBe('1,a\r\n2,b\r\n3,c\r\n計,3');
    // 合計行が無効(totalRowExport なし)なら出さない。
    api.update({ ...args, totalRowExport: undefined });
    expect(api.handle.exportCsv({ includeTotalRow: true, includeHeaders: false })).toBe('1,a\r\n2,b\r\n3,c');
    expect(api.handle.getExportData({ includeTotalRow: true }).rowKinds).toBeUndefined();
  });

  // 追加(合計行 3A): 合計行の高さは行を見せる位置と末尾へのスクロールに効く(既定 0 は従来どおり)。
  it('footerHeight: scrollToRow は合計行の上に見せ、scrollToBottom は合計行ぶん先まで進む', () => {
    const api = createGridApi<Row>(withExport);
    const { args } = makeArgs({ footerHeight: 30 });
    api.update(args);
    // 行 2 の下端 36 + 90 = 126。可視の下端は 100 - 30 = 70 → 56。
    api.handle.scrollToRow(2);
    expect(args.scrollContainerRef.current?.scrollTop).toBe(56);
    api.handle.scrollToBottom();
    // 36 + 90 + 30 - 100 = 56。
    expect(args.scrollContainerRef.current?.scrollTop).toBe(56);
    const plain = makeArgs();
    api.update(plain.args);
    api.handle.scrollToBottom();
    expect(plain.args.scrollContainerRef.current?.scrollTop).toBe(26);
  });

  // 追加(BR-5): 行の位置を縮めて持つモード(縮尺 ≠ 1)で行を下端に合わせるときは物理位置を切り上げる(WebKit は
  //   スクロール位置の小数を切り捨てるため、切り上げないと最後の行が下に隠れる)。上端に合わせるときはそのまま。
  it('縮尺のあるとき、下端合わせ(end / 下へ動く auto)だけ物理位置を切り上げる', () => {
    const api = createGridApi<Row>(withExport);
    const { args } = makeArgs({ verticalScaleFactor: 2.4 });
    api.update(args);
    const el = args.scrollContainerRef.current;
    // 行 2: 36 + 60 + 30 - 100 = 26(論理)→ 26 / 2.4 = 10.83 → 11。
    api.handle.scrollToRow(2, { align: 'end' });
    expect(el?.scrollTop).toBe(11);
    // 上端合わせ: 行 1 の top 30 → 12.5(切り上げない)。
    api.handle.scrollToRow(1, { align: 'start' });
    expect(el?.scrollTop).toBe(12.5);
    // auto で上へ動く(上端合わせ)ときも切り上げない: 物理 40 = 論理 96 から行 1 へ → 12.5。
    if (el) el.scrollTop = 40;
    api.handle.scrollToRow(1);
    expect(el?.scrollTop).toBe(12.5);
    // auto で下へ動く(下端合わせ)ときは切り上げる。
    if (el) el.scrollTop = 0;
    api.handle.scrollToCell(2, 0);
    expect(el?.scrollTop).toBe(11);
  });

  // 追加(BR-5 見直し): 見えている行への 'auto' は動かない(論理位置を物理へ戻した値が浮動小数の誤差で 7.000…01 に
  //   なっても切り上げない)。
  it('縮尺のあるとき、見えている行への auto は位置を変えず markApiScroll も呼ばない', () => {
    const api = createGridApi<Row>(withExport);
    const { args, markApiScroll } = makeArgs({ verticalScaleFactor: 2.4 });
    api.update(args);
    const el = args.scrollContainerRef.current;
    // 物理 7 = 論理 16.8。行 1(36 + 30 = 66 〜 96)は可視域 52.8 〜 116.8 に入っている。7 * 2.4 / 2.4 は 7 より少し大きい
    //   (切り上げると 8 になる)。7.75 * 2.4 / 2.4 は 7.75 より少し小さい(WebKit は小数を切り捨てるので 1 上へ動く)。
    //   どちらも今の物理位置をそのまま渡す。
    expect((7 * 2.4) / 2.4).toBeGreaterThan(7);
    expect((7.75 * 2.4) / 2.4).toBeLessThan(7.75);
    for (const top of [7, 7.75]) {
      if (el) el.scrollTop = top;
      api.handle.scrollToRow(1);
      expect(el?.scrollTop).toBe(top);
      api.handle.scrollToCell(1, 0);
      expect(el?.scrollTop).toBe(top);
    }
    expect(markApiScroll).not.toHaveBeenCalled();
  });

  // 追加(audit L-20): escapeFormulas は直列化まで届く(既定は従来どおり)。
  it('exportCsv の escapeFormulas は数式として解釈される値の先頭に \' を付ける', () => {
    const api = createGridApi<Row>(withExport);
    const formulaColumns: GridColumn<Row>[] = [
      { ...columns[0] },
      { ...columns[1], formatClipboardValue: (value) => `=${String(value)}` },
    ];
    const { args } = makeArgs({ orderedColumns: formulaColumns, columns: formulaColumns });
    api.update(args);
    expect(api.handle.exportCsv({ includeHeaders: false })).toBe('1,=a\r\n2,=b\r\n3,=c');
    expect(api.handle.exportCsv({ includeHeaders: false, escapeFormulas: true })).toBe(
      "1,'=a\r\n2,'=b\r\n3,'=c",
    );
  });

  it('getState は永続スライス + 列メタを返し、openFilterManager / closeFilterManager はツールパネルへ委譲', () => {
    const api = createGridApi<Row>(withExport);
    const { args } = makeArgs({ activeToolPanelTab: 'filter' });
    api.update(args);
    const state = api.handle.getState();
    expect(state.columns?.map((column) => column.key)).toEqual(['id', 'name']);
    api.handle.openFilterManager();
    expect(args.openToolPanel).toHaveBeenCalledWith('filter');
    api.handle.closeFilterManager();
    expect(args.closeToolPanel).toHaveBeenCalledTimes(1);
    api.update({ ...args, activeToolPanelTab: 'columns' });
    api.handle.closeFilterManager();
    expect(args.closeToolPanel).toHaveBeenCalledTimes(1);
  });

  it('展開行 API: detailRow 無効では no-op、isExpandable=false の行は展開しない', () => {
    const api = createGridApi<Row>(withExport);
    const disabled = makeArgs();
    api.update(disabled.args);
    api.handle.setDetailRowExpanded(1, true);
    expect(disabled.actions).toEqual([]);
    const enabled = makeArgs({ detailRowEnabled: true, detailIsExpandable: (row) => row.id !== 1 });
    api.update(enabled.args);
    api.handle.setDetailRowExpanded(1, true);
    expect(enabled.actions).toEqual([]);
    api.handle.setDetailRowExpanded(2, true);
    expect(enabled.actions.map((action) => action.type)).toEqual(['detail/setExpanded']);
  });

  it('機能セットに export が無ければエクスポートは空を返し、downloadCsv は何もしない', () => {
    const api = createGridApi<Row>();
    const { args } = makeArgs();
    api.update(args);
    expect(api.handle.exportCsv()).toBe('');
    expect(api.handle.exportCsv({ bom: true })).toBe('\uFEFF');
    expect(api.handle.getExportData()).toEqual({ columns: [], rows: [] });
    const createElement = vi.spyOn(document, 'createElement');
    api.handle.downloadCsv('a.csv');
    expect(createElement).not.toHaveBeenCalled();
    createElement.mockRestore();
  });

  // 追加(1.0 前の最終チェック FC-34): URL はクリックの直後ではなく、少し待ってから破棄する。
  it('downloadCsv はダウンロード用の URL を少し待ってから破棄する', () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => 'blob:test');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(Object.create(URL), { createObjectURL, revokeObjectURL }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    try {
      const api = createGridApi<Row>(withExport);
      const { args } = makeArgs();
      api.update(args);
      api.handle.downloadCsv('a.csv');
      expect(click).toHaveBeenCalledTimes(1);
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1000);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:test');
    } finally {
      click.mockRestore();
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
// 追加(英語対応): 使い方の誤りの警告は開発時だけ出し(本番の JS から文を除く)、日本語の行と英語の行の 2 行。
describe('使い方の誤りの警告(開発時だけ・2 行)', () => {
  it('serverSide の getInvalidCells / clientSide の refreshServerSide・retryServerSideLoads は開発時だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const serverApi = createGridApi<Row>(withExport);
      serverApi.update(makeArgs({ isServerSide: true }).args);
      const clientApi = createGridApi<Row>(withExport);
      clientApi.update(makeArgs().args);
      const callAll = () => {
        expect(serverApi.handle.getInvalidCells()).toEqual([]);
        clientApi.handle.refreshServerSide();
        clientApi.handle.retryServerSideLoads();
      };
      callAll();
      const messages = warn.mock.calls.map(([message]) => String(message));
      expect(messages).toHaveLength(3);
      for (const message of messages) {
        const lines = message.split('\n');
        expect(lines).toHaveLength(2);
        expect(lines[1]).not.toMatch(/[぀-ヿ㐀-鿿]/);
      }
      expect(messages[0]).toContain('getInvalidCells is not available with serverSide');
      warn.mockClear();
      vi.stubEnv('NODE_ENV', 'production');
      callAll();
      expect(warn).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
      warn.mockRestore();
    }
  });

  // 追加(1.6.0 / 列見出しの多段化): 列のグループの開閉・状態の保存・エクスポートの段。
  describe('列のグループ', () => {
    const groupedColumns: GridColumn<Row>[] = [
      { key: 'id', title: 'ID', width: 80 },
      { key: 'name', title: '名前', width: 120 },
    ];
    const tree = buildColumnGroupTree([
      { key: 'all', title: '全体', collapsible: true, children: [{ key: 'inner', title: '中', children: ['id'] }, 'name'] },
    ]);

    it('setColumnGroupOpen は開閉できるグループだけ dispatch し、それ以外は開発時に警告する', () => {
      const api = createGridApi<Row>(withExport);
      const { args, actions } = makeArgs({ columns: groupedColumns, columnGroupTree: tree });
      api.update(args);
      api.handle.setColumnGroupOpen('all', false);
      expect(actions.at(-1)).toMatchObject({ type: 'columnGroup/setOpen', groupKey: 'all', open: false });
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        api.handle.setColumnGroupOpen('inner', false);
        api.handle.setColumnGroupOpen('missing', true);
        expect(actions).toHaveLength(1);
        expect(warn).toHaveBeenCalledTimes(2);
        expect(warn.mock.calls[0]?.[0]).toContain('`inner`');
      } finally {
        warn.mockRestore();
      }
    });

    it('getState は開閉できるグループがあるときだけ closedColumnGroups を入れ、applyState で戻す', () => {
      const api = createGridApi<Row>(withExport);
      const plain = makeArgs({ columns: groupedColumns });
      api.update(plain.args);
      expect(api.handle.getState().closedColumnGroups).toBeUndefined();
      const { args, actions } = makeArgs({
        columns: groupedColumns,
        columnGroupTree: tree,
        uiState: { ...createInitialGridUiState(), closedColumnGroupKeys: new Set(['all', 'gone']) },
      });
      api.update(args);
      expect(api.handle.getState().closedColumnGroups).toEqual(['all']);
      api.handle.applyState({ closedColumnGroups: [] });
      expect(actions.at(-1)).toMatchObject({ type: 'columnGroup/setClosedKeys' });
      const count = actions.length;
      api.handle.applyState({ sort: [] });
      expect(actions.slice(count).some((action) => action.type === 'columnGroup/setClosedKeys')).toBe(false);
    });

    it('includeColumnGroups でグループの段を見出しの上に出す(CSV は先頭の列に名前、getExportData は columnGroups)', () => {
      const api = createGridApi<Row>(withExport);
      const { args } = makeArgs({ columns: groupedColumns, columnGroupTree: tree });
      api.update(args);
      expect(api.handle.exportCsv()).toBe('ID,名前\r\n1,a\r\n2,b\r\n3,c');
      expect(api.handle.exportCsv({ includeColumnGroups: true })).toBe('全体,\r\n中,\r\nID,名前\r\n1,a\r\n2,b\r\n3,c');
      expect(api.handle.getExportData({ includeColumnGroups: true }).columnGroups).toEqual([
        [{ key: 'all', title: '全体', start: 0, span: 2 }],
        [{ key: 'inner', title: '中', start: 0, span: 1 }],
      ]);
      expect(api.handle.getExportData().columnGroups).toBeUndefined();
      // 見出しを出さないときは段も出さない。
      expect(api.handle.exportCsv({ includeColumnGroups: true, includeHeaders: false })).toBe('1,a\r\n2,b\r\n3,c');
    });
  });
});

// 追加(1.18.0 / 画面で書けるメモ・右クリックの行の挿入)
describe('メモと足した行(1.18.0)', () => {
  it('getExportData({ includeNotes }) は列のメモと書いたメモを改行でつないだ文を出す(CSV には入れない)', async () => {
    const { buildCellNoteIndex } = await import('../logic/cellNotes');
    const api = createGridApi<Row>(withExport);
    const noted: GridColumn<Row>[] = [
      { key: 'id', title: 'ID', width: 80, cellNote: ({ row }) => (row.id === 2 ? '列のメモ' : null) },
      columns[1]!,
    ];
    const { args } = makeArgs({
      columns: noted,
      orderedColumns: noted,
      cellNotes: buildCellNoteIndex([
        { rowKey: 2, columnKey: 'id', text: '書いたメモ' },
        { rowKey: 3, columnKey: 'name', text: 'c のメモ' },
      ]),
    });
    api.update(args);
    expect(api.handle.getExportData({ includeNotes: true }).notes).toEqual([
      { row: 1, col: 0, text: '列のメモ\n書いたメモ' },
      { row: 2, col: 1, text: 'c のメモ' },
    ]);
    expect(api.handle.getExportData().notes).toBeUndefined();
    expect(api.handle.exportCsv()).toBe('ID,名前\r\n1,a\r\n2,b\r\n3,c');
  });

  it('openCellNote: 口が無ければ false、引数なしはアクティブセル、片方だけ・範囲の外・編集中は false', () => {
    const api = createGridApi<Row>(withExport);
    const openCellNote = vi.fn(() => true);
    api.update(makeArgs().args);
    expect(api.handle.openCellNote()).toBe(false);
    const ui = { ...createInitialGridUiState(), activeCell: { row: 1, col: 1 } };
    api.update(makeArgs({ openCellNote, uiState: ui }).args);
    expect(api.handle.openCellNote()).toBe(true);
    expect(openCellNote).toHaveBeenLastCalledWith({ row: 1, col: 1 });
    expect(api.handle.openCellNote(2, 0)).toBe(true);
    expect(openCellNote).toHaveBeenLastCalledWith({ row: 2, col: 0 });
    expect(api.handle.openCellNote(2)).toBe(false);
    expect(api.handle.openCellNote(9, 0)).toBe(false);
    api.update(makeArgs({ openCellNote, uiState: { ...ui, editingCell: { row: 1, col: 1 } } }).args);
    expect(api.handle.openCellNote()).toBe(false);
  });

  it('openCellNote: 渡したセルで開いたらアクティブセルをそのセルへ移す。アクティブセルのまま・開けないときは選択を変えない(1.18.0 の点検 MN5-05)', () => {
    const api = createGridApi<Row>(withExport);
    const ui = { ...createInitialGridUiState(), activeCell: { row: 1, col: 1 } };
    const opened = makeArgs({ openCellNote: () => true, uiState: ui });
    api.update(opened.args);
    expect(api.handle.openCellNote(1, 1)).toBe(true);
    expect(opened.actions.some((action) => action.type === 'selection/start')).toBe(false);
    expect(api.handle.openCellNote(2, 0)).toBe(true);
    expect(opened.actions).toContainEqual(expect.objectContaining({ type: 'selection/start', cell: { row: 2, col: 0 } }));
    const refused = makeArgs({ openCellNote: () => false, uiState: ui });
    api.update(refused.args);
    expect(api.handle.openCellNote(2, 0)).toBe(false);
    expect(refused.actions.some((action) => action.type === 'selection/start')).toBe(false);
  });

  it('revealAfterRowsChange: 今の行モデルでは探さず、行が変わった次の描画でそのセルを選ぶ', () => {
    const api = createGridApi<Row>(withExport);
    const first = makeArgs();
    api.update(first.args);
    // 行のキーが行の番号の表では、足す前の行モデルにも同じキー(1)の行がある。
    api.revealAfterRowsChange(1, 1);
    expect(first.actions.some((action) => action.type === 'selection/start')).toBe(false);
    const inserted: Row[] = [{ id: 9, name: '' }, ...rows];
    const nextModel: RowModel<Row> = {
      getRowCount: () => inserted.length,
      getRow: (i) => inserted[i],
      getSourceIndex: (i) => i,
      getRowKey: (i) => (i === 0 ? 1 : i + 1),
    };
    const second = makeArgs({ rowModel: nextModel, rows: inserted, viewRowCount: inserted.length });
    api.update(second.args);
    expect(second.actions).toContainEqual({ type: 'selection/start', cell: { row: 0, col: 1 } });
  });
});