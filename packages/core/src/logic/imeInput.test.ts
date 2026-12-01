// 追加(G-2): IME オンのままの直接入力の判定(canStartImeEdit)と、入力受けをグリッド本体として扱うガード
//   (domGuards の isImeInputTarget / shouldIgnoreGridKeydown)の契約テストです。
// 追加(全角数値): number 列も対象になったこと(canStartImeEdit)と、確定した文字列の直し方(resolveImeEditText)。
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import type { GridColumn, GridGroupRow, GridLabelRow, RowModel } from '../model/gridTypes.unbound';
import { canStartImeEdit, resolveImeEditText } from './imeInput';
import { IME_INPUT_ATTRIBUTE, isImeInputTarget, shouldIgnoreGridKeydown } from './domGuards';
import { ROW_DRAG_HANDLE_COLUMN_KEY } from './rowReorder';

type Row = { id: number; name: string; qty: number };

const rows: Row[] = [
  { id: 1, name: 'alpha', qty: 1 },
  { id: 2, name: 'beta', qty: 2 },
];

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 100 },
  { key: 'memo', title: 'メモ', width: 100, editor: { type: 'text' } },
  { key: 'qty', title: '数量', width: 80, editor: { type: 'number' } },
  { key: 'locked', title: '固定', width: 80, readOnly: true },
  { key: ROW_DRAG_HANDLE_COLUMN_KEY, title: '', width: 28 },
  { key: 'day', title: '日付', width: 100, editor: { type: 'date' } },
];

const makeModel = (extra: Partial<RowModel<Row>> = {}): RowModel<Row> => ({
  getRowCount: () => rows.length,
  getRow: (i) => rows[i],
  getSourceIndex: (i) => i,
  getRowKey: (i) => rows[i]?.id,
  ...extra,
});

const ctx = (extra: Partial<Parameters<typeof canStartImeEdit<Row>>[0]> = {}) => ({
  rowModel: makeModel(),
  columns,
  readOnly: false,
  canEditCell: undefined,
  ...extra,
});

describe('canStartImeEdit', () => {
  it('text エディタ(未指定 / type text)と number エディタの編集可能なデータセルだけ true', () => {
    expect(canStartImeEdit(ctx(), { row: 0, col: 0 })).toBe(true);
    expect(canStartImeEdit(ctx(), { row: 1, col: 1 })).toBe(true);
    expect(canStartImeEdit(ctx(), { row: 0, col: 2 })).toBe(true);
  });

  it('text / number 以外のエディタ / 読み取り専用 / 合成列 / 範囲外は false', () => {
    expect(canStartImeEdit(ctx(), { row: 0, col: 5 })).toBe(false);
    expect(canStartImeEdit(ctx(), { row: 0, col: 3 })).toBe(false);
    expect(canStartImeEdit(ctx(), { row: 0, col: 4 })).toBe(false);
    expect(canStartImeEdit(ctx(), { row: 2, col: 0 })).toBe(false);
    expect(canStartImeEdit(ctx(), { row: 0, col: 9 })).toBe(false);
    expect(canStartImeEdit(ctx({ readOnly: true }), { row: 0, col: 0 })).toBe(false);
    expect(canStartImeEdit(ctx({ canEditCell: (rowIndex) => rowIndex !== 1 }), { row: 1, col: 0 })).toBe(false);
    expect(canStartImeEdit(ctx({ readOnly: true }), { row: 0, col: 2 })).toBe(false);
  });

  it('custom エディタは imeDirectInput: true を付けた列だけ true(F-06。1.2.0)', () => {
    const render = () => null;
    const customColumns: GridColumn<Row>[] = [
      { key: 'plain', title: '素', width: 100, editor: { type: 'custom', render } },
      { key: 'ime', title: 'IME', width: 100, editor: { type: 'custom', render, imeDirectInput: true } },
      { key: 'off', title: '明示 off', width: 100, editor: { type: 'custom', render, imeDirectInput: false } },
      { key: 'locked', title: '固定', width: 100, readOnly: true, editor: { type: 'custom', render, imeDirectInput: true } },
    ];
    expect(canStartImeEdit(ctx({ columns: customColumns }), { row: 0, col: 0 })).toBe(false);
    expect(canStartImeEdit(ctx({ columns: customColumns }), { row: 0, col: 1 })).toBe(true);
    expect(canStartImeEdit(ctx({ columns: customColumns }), { row: 0, col: 2 })).toBe(false);
    expect(canStartImeEdit(ctx({ columns: customColumns }), { row: 0, col: 3 })).toBe(false);
    // 確定した文字はそのまま(number のような直しはしない)。
    expect(resolveImeEditText(customColumns, { row: 0, col: 1 }, 'とうきょう')).toBe('とうきょう');
  });

  // 追加(1.7.0 / 検索できる選択エディタ)
  it('select エディタは検索できる列(search / loadOptions / allowFreeText)だけ true', () => {
    const options = [{ value: 'a', label: 'A' }];
    const selectColumns: GridColumn<Row>[] = [
      { key: 'plain', title: '素', width: 100, editor: { type: 'select', options } },
      { key: 'search', title: '検索', width: 100, editor: { type: 'select', options, search: true } },
      { key: 'load', title: '取得', width: 100, editor: { type: 'select', options, loadOptions: async () => options } },
      { key: 'free', title: '自由', width: 100, editor: { type: 'select', options, allowFreeText: true } },
      { key: 'off', title: '明示 off', width: 100, editor: { type: 'select', options, allowFreeText: true, search: false } },
    ];
    const results = selectColumns.map((_, col) => canStartImeEdit(ctx({ columns: selectColumns }), { row: 0, col }));
    expect(results).toEqual([false, true, true, true, false]);
    expect(resolveImeEditText(selectColumns, { row: 0, col: 1 }, 'とうきょう')).toBe('とうきょう');
  });

  it('resolveImeEditText: text 列はそのまま、number 列は半角の数値表記へ直し、読めなければ null', () => {
    expect(resolveImeEditText(columns, { row: 0, col: 0 }, '漢字')).toBe('漢字');
    expect(resolveImeEditText(columns, { row: 0, col: 1 }, '１２')).toBe('１２');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, '１２３')).toBe('123');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, '１２．５')).toBe('12.5');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, 'ー５')).toBe('-5');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, '－５')).toBe('-5');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, '１，２３４')).toBe('1234');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, 'かな')).toBeNull();
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, 'ー５ー')).toBeNull();
  });

  it('resolveImeEditText: number 列で数値の書き始め(「ー」「－」「。」だけ)は半角の "-" / "." にする(数値の打ち始め)', () => {
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, 'ー')).toBe('-');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, '－')).toBe('-');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, '。')).toBe('.');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, '＋')).toBe('+');
    expect(resolveImeEditText(columns, { row: 0, col: 2 }, 'ーー')).toBeNull();
    // text 列はそのまま
    expect(resolveImeEditText(columns, { row: 0, col: 0 }, 'ー')).toBe('ー');
  });

  it('グループ行 / ラベル行 / 未ロード行は false', () => {
    const group = makeModel({ getGroupRow: (i) => (i === 0 ? ({ groupKey: 'g' } as unknown as GridGroupRow) : undefined) });
    expect(canStartImeEdit(ctx({ rowModel: group }), { row: 0, col: 0 })).toBe(false);
    const label = makeModel({ getLabelRow: (i) => (i === 1 ? ({ kind: 'label' } as unknown as GridLabelRow<Row>) : undefined) });
    expect(canStartImeEdit(ctx({ rowModel: label }), { row: 1, col: 0 })).toBe(false);
    const unloaded = makeModel({ getRow: () => undefined as unknown as Row });
    expect(canStartImeEdit(ctx({ rowModel: unloaded }), { row: 0, col: 0 })).toBe(false);
  });
});

describe('入力受けのガード(domGuards)', () => {
  it('入力受けは input でもグリッド本体として扱う(キー操作 / 貼り付けを無視しない)', () => {
    const sink = document.createElement('input');
    sink.setAttribute(IME_INPUT_ATTRIBUTE, '');
    const editor = document.createElement('input');
    expect(isImeInputTarget(sink)).toBe(true);
    expect(isImeInputTarget(editor)).toBe(false);
    expect(isImeInputTarget(null)).toBe(false);
    expect(shouldIgnoreGridKeydown(sink)).toBe(false);
    expect(shouldIgnoreGridKeydown(editor)).toBe(true);
  });
});