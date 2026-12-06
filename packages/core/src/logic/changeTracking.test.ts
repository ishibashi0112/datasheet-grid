// 追加(1.8.0 / 変更の追跡): logic/changeTracking の純関数のテストです(控えの記録・照合・右クリックの項目・説明の文字)。
import { describe, expect, it, vi } from 'vitest';
import {
  buildRevertMenuItems,
  describeUnsavedCell,
  formatUnsavedSummary,
  reconcileUnsavedRecords,
  recordGridRowsChange,
  resolveTrackedColumns,
  type UnsavedRecords,
} from './changeTracking';
import { DEFAULT_GRID_LOCALE_TEXT } from './localeText';
import { DEFAULT_CHANGE_TRACKING_LOCALE_TEXT } from './localeTextFeatures';
import { localeTextEn } from '../locales/en';
import type { GridColumn, GridContextMenuActionItem, GridContextMenuTarget, RowModel } from '../model/gridTypes.core';

type Row = { id: string; a: number; b: string; ok: boolean };

const columns: GridColumn<Row>[] = [
  { key: 'a', title: 'A', width: 100, valueFormatter: ({ value }) => `${String(value)} 円` },
  { key: 'b', title: 'B', width: 100 },
  { key: 'ok', title: 'OK', width: 100, editor: { type: 'checkbox' } },
];
const tracked = resolveTrackedColumns(columns);
const keyOf = (row: Row) => row.id;
const texts = { ...DEFAULT_GRID_LOCALE_TEXT, ...DEFAULT_CHANGE_TRACKING_LOCALE_TEXT };

const rowModelOf = (rows: Row[]): RowModel<Row> => ({
  getRowCount: () => rows.length,
  getRow: (index) => rows[index] as Row,
  getSourceIndex: (index) => index,
  getRowKey: (index) => (rows[index] as Row).id,
});

describe('recordGridRowsChange / reconcileUnsavedRecords', () => {
  it('最初に変わる前の値だけを控え、同じ参照の行は比べない', () => {
    const records: UnsavedRecords = new Map();
    const r0: Row[] = [
      { id: 'x', a: 1, b: 'p', ok: false },
      { id: 'y', a: 2, b: 'q', ok: false },
    ];
    const r1 = [{ ...(r0[0] as Row), a: 10 }, r0[1] as Row];
    expect(recordGridRowsChange(records, r0, r1, keyOf, tracked)).toBe(1);
    const r2 = [{ ...(r1[0] as Row), a: 20, b: 'P' }, r1[1] as Row];
    recordGridRowsChange(records, r1, r2, keyOf, tracked);
    expect([...(records.get('x')?.saved ?? [])]).toEqual([
      ['a', 1],
      ['b', 'p'],
    ]);
    expect(records.has('y')).toBe(false);
  });

  it('足した行は追わず、位置が動いただけの行は変更にしない', () => {
    const records: UnsavedRecords = new Map();
    const r0: Row[] = [
      { id: 'x', a: 1, b: 'p', ok: false },
      { id: 'y', a: 2, b: 'q', ok: false },
    ];
    const r1 = [{ id: 'z', a: 0, b: '', ok: false }, r0[1] as Row, r0[0] as Row];
    expect(recordGridRowsChange(records, r0, r1, keyOf, tracked)).toBe(0);
    expect(records.size).toBe(0);
  });

  it('照合: 値が戻った列を外し、空の控えを捨て、消えた行は keepDetached で残す', () => {
    const records: UnsavedRecords = new Map([
      ['x', { saved: new Map<string, unknown>([['a', 1], ['b', 'p']]), index: 0, present: true }],
      ['y', { saved: new Map<string, unknown>([['a', 2]]), index: 1, present: true }],
    ]);
    const rows: Row[] = [{ id: 'x', a: 1, b: 'P', ok: false }];
    expect(reconcileUnsavedRecords(records, rows, keyOf, tracked, true)).toBe(true);
    expect([...(records.get('x')?.saved.keys() ?? [])]).toEqual(['b']);
    expect(records.get('y')?.present).toBe(false);
    reconcileUnsavedRecords(records, rows, keyOf, tracked, false);
    expect(records.has('y')).toBe(false);
  });
});

describe('describeUnsavedCell / formatUnsavedSummary', () => {
  const row: Row = { id: 'x', a: 5, b: 'p', ok: true };
  it('変更前の値をセルと同じ書き方で出す', () => {
    expect(describeUnsavedCell(columns[0] as GridColumn<Row>, row, 3, texts)).toBe('未保存(変更前: 3 円)');
    expect(describeUnsavedCell(columns[1] as GridColumn<Row>, row, '', texts)).toBe('未保存(変更前: (空))');
    expect(describeUnsavedCell(columns[2] as GridColumn<Row>, row, false, texts)).toBe('未保存(変更前: オフ)');
    expect(describeUnsavedCell(columns[1] as GridColumn<Row>, row, null, { ...texts, ...localeTextEn })).toBe(
      'Unsaved (was (empty))',
    );
    // 複数選択は候補の名前を文言の区切りでつなぐ(1.11.0 の点検 ED2-02)。
    const tags = {
      key: 'b',
      width: 80,
      editor: { type: 'select', multiple: true, options: [{ value: 'u', label: 'Urgent' }, { value: 'c', label: 'Billable' }] },
    } as GridColumn<Row>;
    expect(describeUnsavedCell(tags, row, ['c', 'u'], { ...texts, ...localeTextEn })).toBe('Unsaved (was Urgent, Billable)');
    expect(describeUnsavedCell(tags, row, ['c', 'u'], { ...texts, multiSelectSeparator: ' / ' })).toBe(
      '未保存(変更前: Urgent / Billable)',
    );
  });

  it('件数(0 なら出さない、英語は数で変わる)', () => {
    expect(formatUnsavedSummary({ rowCount: 2, cellCount: 3 }, texts)).toBe('未保存 2 行・3 セル');
    expect(formatUnsavedSummary({ rowCount: 0, cellCount: 0 }, texts)).toBeNull();
    expect(formatUnsavedSummary({ rowCount: 1, cellCount: 1 }, { ...texts, ...localeTextEn })).toBe('Unsaved: 1 row, 1 cell');
  });
});

describe('buildRevertMenuItems', () => {
  const rows: Row[] = [
    { id: 'x', a: 10, b: 'P', ok: false },
    { id: 'y', a: 20, b: 'q', ok: false },
    { id: 'z', a: 3, b: 'r', ok: false },
  ];
  const saved = new Map<string, Map<string, unknown>>([
    ['x', new Map<string, unknown>([['a', 1], ['b', 'p']])],
    ['y', new Map<string, unknown>([['a', 2]])],
  ]);
  const build = (
    target: GridContextMenuTarget<Row>,
    isTargetSelected: boolean,
    selection: Parameters<typeof buildRevertMenuItems>[0]['selection'],
    getSpan?: Parameters<typeof buildRevertMenuItems>[0]['getSpan'],
  ) => {
    const revert = vi.fn();
    const items = buildRevertMenuItems<Row>({
      target,
      isTargetSelected,
      selection,
      rowModel: rowModelOf(rows),
      orderedColumns: columns,
      getUnsavedCells: (key) => saved.get(String(key)),
      trackedColumns: tracked,
      revert,
      texts,
      getSpan,
    }) as GridContextMenuActionItem[];
    return { items, revert };
  };
  const cellTarget = (rowIndex: number, colIndex: number): GridContextMenuTarget<Row> => {
    const row = rows[rowIndex] as Row;
    const column = columns[colIndex] as GridColumn<Row>;
    return { type: 'cell', rowIndex, colIndex, rowKey: row.id, row, column, value: undefined };
  };

  it('未保存のセル: セルと(ほかにもあれば)行の項目', () => {
    const { items, revert } = build(cellTarget(0, 0), false, null);
    expect(items.map((item) => item.label)).toEqual(['このセルの変更を取り消す', 'この行の変更を取り消す']);
    items[0]?.onSelect();
    expect(revert).toHaveBeenLastCalledWith([{ rowKey: 'x', columnKey: 'a' }]);
    items[1]?.onSelect();
    expect(revert).toHaveBeenLastCalledWith([{ rowKey: 'x' }]);
  });

  it('行に未保存のセルが 1 つだけならセルの項目だけ / 未保存の無い行は空', () => {
    expect(build(cellTarget(1, 0), false, null).items.map((item) => item.id)).toEqual(['ssg-revert-cell']);
    expect(build(cellTarget(2, 0), false, null).items).toEqual([]);
    // 保存済みのセルでも、行にほかの未保存のセルがあれば行の項目。
    expect(build(cellTarget(1, 1), false, null).items.map((item) => item.id)).toEqual(['ssg-revert-row']);
  });

  it('選択範囲の中にほかの未保存のセルがあれば選択範囲の項目(範囲の列だけ)', () => {
    const selection = { type: 'cell' as const, range: { start: { row: 0, col: 0 }, end: { row: 2, col: 0 } } };
    const { items, revert } = build(cellTarget(0, 0), true, selection);
    expect(items.map((item) => item.id)).toEqual(['ssg-revert-cell', 'ssg-revert-row', 'ssg-revert-selection']);
    items[2]?.onSelect();
    expect(revert).toHaveBeenLastCalledWith([
      { rowKey: 'x', columnKey: 'a' },
      { rowKey: 'y', columnKey: 'a' },
    ]);
  });

  it('範囲の未保存がその行の未保存と同じセルなら選択範囲の項目を出さない(実アプリの点検 C4-05)', () => {
    // 1 行目の 2 セル(a・b。どちらも未保存)だけを選んで右クリック。
    const selection = { type: 'cell' as const, range: { start: { row: 0, col: 0 }, end: { row: 0, col: 1 } } };
    expect(build(cellTarget(0, 0), true, selection).items.map((item) => item.id)).toEqual(['ssg-revert-cell', 'ssg-revert-row']);
  });

  it('行番号: 行の項目と、行の選択で選択範囲の項目', () => {
    const row = rows[0] as Row;
    const target: GridContextMenuTarget<Row> = { type: 'rowHeader', rowIndex: 0, rowKey: 'x', row };
    expect(build(target, false, null).items.map((item) => item.id)).toEqual(['ssg-revert-row']);
    const { items } = build(target, true, { type: 'row', startRow: 0, endRow: 1 });
    expect(items.map((item) => item.id)).toEqual(['ssg-revert-row', 'ssg-revert-selection']);
  });

  it('縦の結合のセルの項目は結合のすべての行のセルを取り消し、結合だけを選んだ範囲の項目は出さない(1.16.0 の点検 CS1-01)', () => {
    // 0〜1 行目の a 列が 1 つの結合(どちらも未保存)。
    const getSpan = (row: number, col: number) => (col === 0 && row <= 1 ? { top: 0, bottom: 1, left: 0, right: 0 } : null);
    const selection = { type: 'cell' as const, range: { start: { row: 0, col: 0 }, end: { row: 1, col: 0 } } };
    const { items, revert } = build(cellTarget(0, 0), true, selection, getSpan);
    expect(items.map((item) => item.id)).toEqual(['ssg-revert-cell', 'ssg-revert-row']);
    items[0]?.onSelect();
    expect(revert).toHaveBeenLastCalledWith([
      { rowKey: 'x', columnKey: 'a' },
      { rowKey: 'y', columnKey: 'a' },
    ]);
  });
});