// 追加(1.7.0 / 検索できる選択エディタ): select エディタの fillRow(候補を選んだら、ほかの項目も同じ 1 回の編集で書く)の
//   テストです。clientSide は onRowsChange 1 回、serverSide は updateRows へ渡す変更の 1 つの配列。
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditController, type EditControllerArgs } from './editController';
import { createInitialGridUiState } from '../model/gridReducer';
import type { GridColumn, GridSelectEditorOption, RowModel } from '../model/gridTypes.unbound';
import { resolveSelectFillRow } from '../logic/selectFillRow';

type Row = { id: number; code: string; name: string; price: number; memo?: string };

const PRODUCTS: GridSelectEditorOption[] = [
  { value: 'P-1', label: 'ボルト', data: { name: 'ボルト M6', price: 12 } },
  { value: 'P-2', label: 'ナット', data: { name: 'ナット M6', price: -1 } },
];

const fillRow = vi.fn((option: GridSelectEditorOption) => {
  const data = option.data as { name: string; price: number };
  return { name: data.name, price: data.price, code: 'ignored' } as Partial<Row>;
});

const columns: GridColumn<Row>[] = [
  { key: 'code', title: '品番', width: 100, editor: { type: 'select', options: PRODUCTS, fillRow } },
  { key: 'name', title: '品名', width: 160 },
  {
    key: 'price',
    title: '単価',
    width: 80,
    editor: { type: 'number' },
    validate: ({ value }) => (Number(value) < 0 ? '0 以上' : true),
    validationMode: 'reject',
  },
];

const makeRowModel = (rows: Row[]): RowModel<Row> => ({
  getRow: (i) => rows[i],
  getRowCount: () => rows.length,
  getSourceIndex: (i) => i,
  getRowKey: (i) => rows[i]?.id ?? i,
});

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 0);
  fillRow.mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const ROWS: Row[] = [
  { id: 1, code: 'P-0', name: '', price: 0 },
  { id: 2, code: 'P-0', name: '', price: 0 },
];

const makeArgs = (rows: Row[]): EditControllerArgs<Row> => ({
  uiState: { ...createInitialGridUiState(), editingCell: { row: 1, col: 0 } },
  rows,
  visibleColumns: columns,
  columns,
  rowModel: makeRowModel(rows),
  setEditorInitialValue: vi.fn(),
  onRowsChange: vi.fn(),
  dispatch: vi.fn(),
  gridRootRef: { current: null },
  editorActionGuardRef: { current: false },
});

describe('resolveSelectFillRow', () => {
  it('fillRow の項目から、編集しているこの列と reject の検査を通らない項目を外す', () => {
    expect(resolveSelectFillRow(columns[0]!, ROWS[0]!, 1, PRODUCTS[0], columns)).toEqual({ name: 'ボルト M6', price: 12 });
    expect(resolveSelectFillRow(columns[0]!, ROWS[0]!, 1, PRODUCTS[1], columns)).toEqual({ name: 'ナット M6' });
    expect(fillRow).toHaveBeenLastCalledWith(PRODUCTS[1], { row: ROWS[0], rowKey: 1 });
  });

  it('候補が無い(打った文字の確定)・fillRow が無い・オブジェクトを返さないときは null', () => {
    expect(resolveSelectFillRow(columns[0]!, ROWS[0]!, 1, undefined, columns)).toBeNull();
    expect(resolveSelectFillRow(columns[1]!, ROWS[0]!, 1, PRODUCTS[0], columns)).toBeNull();
    const nullish: GridColumn<Row> = {
      key: 'code',
      title: '品番',
      width: 100,
      editor: { type: 'select', options: PRODUCTS, fillRow: () => null as unknown as Partial<Row> },
    };
    expect(resolveSelectFillRow(nullish, ROWS[0]!, 1, PRODUCTS[0], columns)).toBeNull();
  });

  it('列に無い項目もそのまま書く(行の項目の名前)', () => {
    const withMemo: GridColumn<Row> = {
      key: 'code',
      title: '品番',
      width: 100,
      editor: { type: 'select', options: PRODUCTS, fillRow: () => ({ memo: '自動' }) },
    };
    expect(resolveSelectFillRow(withMemo, ROWS[0]!, 1, PRODUCTS[0], columns)).toEqual({ memo: '自動' });
  });

  it('今の行と同じ値の項目は書かない(書き戻しの changes に入れない。1.7.0 / S2-05)', () => {
    const row: Row = { id: 1, code: 'P-0', name: 'ボルト M6', price: 0 };
    expect(resolveSelectFillRow(columns[0]!, row, 1, PRODUCTS[0], columns)).toEqual({ price: 12 });
    const same: Row = { id: 1, code: 'P-0', name: 'ボルト M6', price: 12 };
    expect(resolveSelectFillRow(columns[0]!, same, 1, PRODUCTS[0], columns)).toBeNull();
  });
});

describe('editController の fillRow', () => {
  it('clientSide: 選んだ値とほかの項目を onRowsChange の 1 回で書く', () => {
    const c = createEditController<Row>();
    const args = makeArgs(ROWS);
    c.update(args);
    expect(c.commitEdit('P-1', undefined, PRODUCTS[0])).toEqual({ status: 'committed' });
    expect(args.onRowsChange).toHaveBeenCalledTimes(1);
    const written = (args.onRowsChange as ReturnType<typeof vi.fn>).mock.calls[0][0] as Row[];
    expect(written[1]).toEqual({ id: 2, code: 'P-1', name: 'ボルト M6', price: 12 });
    expect(written[0]).toBe(ROWS[0]);
  });

  it('打った文字の確定(候補を渡さない)では fillRow を呼ばない', () => {
    const c = createEditController<Row>();
    const args = makeArgs(ROWS);
    c.update(args);
    c.commitEdit('P-9');
    expect(fillRow).not.toHaveBeenCalled();
    const written = (args.onRowsChange as ReturnType<typeof vi.fn>).mock.calls[0][0] as Row[];
    expect(written[1]).toEqual({ id: 2, code: 'P-9', name: '', price: 0 });
  });

  it('値が変わらない確定では fillRow を呼ばない(書かない)', () => {
    const c = createEditController<Row>();
    const args = makeArgs(ROWS);
    c.update(args);
    c.commitEdit('P-0', undefined, { value: 'P-0', label: '旧品' });
    expect(fillRow).not.toHaveBeenCalled();
    expect(args.onRowsChange).not.toHaveBeenCalled();
  });

  it('serverSide: 選んだ値とほかの項目を 1 つの配列で渡す(updateRows は 1 回)', () => {
    const c = createEditController<Row>();
    const applyServerSideCellEdits = vi.fn(() => 1);
    const args = { ...makeArgs(ROWS), onRowsChange: undefined, applyServerSideCellEdits };
    c.update(args);
    expect(c.commitEdit('P-1', undefined, PRODUCTS[0])).toEqual({ status: 'committed' });
    expect(applyServerSideCellEdits).toHaveBeenCalledTimes(1);
    const edits = (applyServerSideCellEdits.mock.calls[0] as unknown[])[0] as {
      viewIndex: number;
      column: GridColumn<Row>;
      value: unknown;
    }[];
    expect(edits.map((edit) => [edit.viewIndex, edit.column.key, edit.value])).toEqual([
      [1, 'code', 'P-1'],
      [1, 'name', 'ボルト M6'],
      [1, 'price', 12],
    ]);
  });
});