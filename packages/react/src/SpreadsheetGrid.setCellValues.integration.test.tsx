// 追加(1.14.0 / エージェントの道具): 命令的 API の getRowCounts / getRowKey / setCellValues と getExportData の rows /
//   includeRowKeys の結合テストです。書き込みの規則(貼り付けと同じ)・書かなかったセルの理由・元に戻す 1 回・変更の追跡の印・
//   外したハンドルを固定します。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Row = { id: number; name: string; qty: number; status: string; tags: string[]; note?: string; kind?: 'label' };
const initialRows = (): Row[] => [
  { id: 1, name: 'alpha', qty: 5, status: 'open', tags: [] },
  { id: 2, name: 'beta', qty: 12, status: 'done', tags: ['a'] },
  { id: 3, name: 'gamma', qty: 30, status: 'open', tags: [] },
];
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160, editable: true },
  {
    key: 'qty',
    title: '数量',
    width: 100,
    editable: true,
    editor: { type: 'number', min: 0 },
    validationMode: 'reject',
  },
  {
    key: 'status',
    title: '状態',
    width: 100,
    editable: true,
    editor: {
      type: 'select',
      options: [
        { value: 'open', label: '未着手' },
        { value: 'done', label: '完了' },
      ],
    },
  },
  {
    key: 'tags',
    title: 'タグ',
    width: 120,
    editable: true,
    editor: {
      type: 'select',
      multiple: true,
      options: [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ],
    },
  },
  { key: 'note', title: 'メモ', width: 120, readOnly: true },
  { key: 'double', title: '倍', width: 80, getValue: (row) => row.qty * 2 },
];

let currentRows: Row[] = [];

function Harness({ gridRef, extra }: { gridRef: Ref<SpreadsheetGridHandle<Row>>; extra?: Partial<SpreadsheetGridProps<Row>> }) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  useEffect(() => {
    currentRows = rows;
  }, [rows]);
  return (
    <SpreadsheetGrid
      ref={gridRef}
      columns={columns}
      rows={rows}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      {...extra}
    />
  );
}

const setup = (extra?: Partial<SpreadsheetGridProps<Row>>) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const utils = render(<Harness gridRef={ref} extra={extra} />);
  return { ...utils, ref };
};

describe('getRowCounts / getRowKey', () => {
  it('件数は下部バーと同じ(見えている行 / 全部の行)、getRowKey は getViewRowIndex の逆', () => {
    const { ref } = setup();
    expect(ref.current!.getRowCounts()).toEqual({ shown: 3, total: 3, loading: false });
    expect(ref.current!.getRowKey(0)).toBe(1);
    expect(ref.current!.getRowKey(2)).toBe(3);
    expect(ref.current!.getRowKey(3)).toBeNull();
    expect(ref.current!.getRowKey(-1)).toBeNull();
    expect(ref.current!.getRowKey(0.5)).toBeNull();
    for (const key of [1, 2, 3]) {
      expect(ref.current!.getRowKey(ref.current!.getViewRowIndex(key))).toBe(key);
    }
  });

  it('絞り込みで減った件数と、ラベル行を数えない全部の行', () => {
    const rows: Row[] = [
      { id: 100, name: '見出し', qty: 0, status: 'open', tags: [], kind: 'label' },
      ...initialRows(),
    ];
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(
      <SpreadsheetGrid
        ref={ref}
        columns={columns}
        rows={rows}
        rowKeyGetter={(row) => row.id}
        enableGlobalFilter
        initialState={{ filters: { globalText: 'gamma' } }}
        labelRow={{ isLabelRow: (row) => row.kind === 'label', getLabel: (row) => row.name }}
      />,
    );
    expect(ref.current!.getRowCounts()).toEqual({ shown: 1, total: 3, loading: false });
  });
});

describe('setCellValues', () => {
  it('文字は列のパーサで読み、select は値か名前、複数選択は配列か区切りの文字で書く(元に戻す 1 回)', () => {
    const { ref } = setup();
    let result: ReturnType<SpreadsheetGridHandle<Row>['setCellValues']> | undefined;
    act(() => {
      result = ref.current!.setCellValues([
        { rowKey: 1, columnKey: 'name', value: 'ALPHA' },
        { rowKey: 1, columnKey: 'qty', value: '１,２００' },
        { rowKey: 2, columnKey: 'status', value: '未着手' },
        { rowKey: 3, columnKey: 'status', value: 'done' },
        { rowKey: 1, columnKey: 'tags', value: ['B', 'a'] },
        { rowKey: 3, columnKey: 'tags', value: 'B、A' },
      ]);
    });
    expect(result).toEqual({ written: 6, skipped: [], marked: [] });
    expect(currentRows.map((row) => [row.name, row.qty, row.status, row.tags])).toEqual([
      ['ALPHA', 1200, 'open', ['a', 'b']],
      ['beta', 12, 'open', ['a']],
      ['gamma', 30, 'done', ['a', 'b']],
    ]);
    expect(ref.current!.canUndo()).toBe(true);
    act(() => {
      ref.current!.undo();
    });
    expect(currentRows).toEqual(initialRows());
    expect(ref.current!.canUndo()).toBe(false);
  });

  it('書かなかったセルは理由つきで返す(読み取り専用・計算列・候補に無い・検査・同じ値・見えない行・無い列)', () => {
    const { ref } = setup({ canEditCell: (_rowIndex, _colIndex, row, column) => column.key !== 'name' || row.id !== 2 });
    let result: ReturnType<SpreadsheetGridHandle<Row>['setCellValues']> | undefined;
    act(() => {
      result = ref.current!.setCellValues([
        { rowKey: 1, columnKey: 'note', value: 'x' },
        { rowKey: 1, columnKey: 'double', value: 3 },
        { rowKey: 2, columnKey: 'name', value: 'B' },
        { rowKey: 1, columnKey: 'status', value: 'blocked' },
        { rowKey: 1, columnKey: 'tags', value: ['a', 'z'] },
        { rowKey: 1, columnKey: 'qty', value: -1 },
        { rowKey: 1, columnKey: 'qty', value: 5 },
        { rowKey: 99, columnKey: 'name', value: 'x' },
        { rowKey: 3, columnKey: 'nope', value: 'x' },
      ]);
    });
    const reasons = result!.skipped.map((skip) => `${String(skip.rowKey)}.${skip.columnKey}:${skip.reason}`);
    // 同じセル(1.qty)への 2 回目は後の値(5 = 今と同じ)。
    expect(reasons).toEqual([
      '99.name:notShown',
      '3.nope:noColumn',
      '1.note:readOnly',
      '1.double:readOnly',
      '2.name:readOnly',
      '1.status:notOption',
      '1.tags:notOption',
      '1.qty:unchanged',
    ]);
    expect(result!.written).toBe(0);
    // 1 つも書かなければ履歴にも積まない。
    expect(ref.current!.canUndo()).toBe(false);
    expect(currentRows).toEqual(initialRows());
  });

  it('検査に通らない値は invalid とそのメッセージ、null は空にする', () => {
    const { ref } = setup();
    let result: ReturnType<SpreadsheetGridHandle<Row>['setCellValues']> | undefined;
    act(() => {
      result = ref.current!.setCellValues([
        { rowKey: 1, columnKey: 'qty', value: -3 },
        { rowKey: 2, columnKey: 'name', value: null },
      ]);
    });
    expect(result!.written).toBe(1);
    expect(result!.skipped).toHaveLength(1);
    expect(result!.skipped[0]).toMatchObject({ rowKey: 1, columnKey: 'qty', reason: 'invalid' });
    expect(result!.skipped[0]?.message).toBeTruthy();
    expect(currentRows[1]?.name).toBe('');
  });

  it('allowFreeText の select は候補に無い値も書く', () => {
    const freeColumns = columns.map((column) =>
      column.key === 'status' && column.editor?.type === 'select'
        ? { ...column, editor: { ...column.editor, allowFreeText: true } }
        : column,
    );
    const { ref } = setup({ columns: freeColumns });
    act(() => {
      expect(ref.current!.setCellValues([{ rowKey: 1, columnKey: 'status', value: 'blocked' }])).toEqual({
        written: 1,
        skipped: [],
        marked: [],
      });
    });
    expect(currentRows[0]?.status).toBe('blocked');
  });

  it('グリッドの readOnly と onRowsChange の無い表は書かない', () => {
    const { ref } = setup({ readOnly: true });
    act(() => {
      expect(ref.current!.setCellValues([{ rowKey: 1, columnKey: 'name', value: 'x' }]).skipped[0]?.reason).toBe('readOnly');
    });
    cleanup();
    const ref2 = createRef<SpreadsheetGridHandle<Row>>();
    render(<SpreadsheetGrid ref={ref2} columns={columns} rows={initialRows()} rowKeyGetter={(row) => row.id} />);
    act(() => {
      expect(ref2.current!.setCellValues([{ rowKey: 1, columnKey: 'name', value: 'x' }])).toEqual({
        written: 0,
        skipped: [{ rowKey: 1, columnKey: 'name', reason: 'readOnly' }],
        marked: [],
      });
    });
  });

  it('続けて呼んでも前の書き込みに重ねる(描く前でも)', () => {
    const { ref } = setup();
    act(() => {
      ref.current!.setCellValues([{ rowKey: 1, columnKey: 'name', value: 'one' }]);
      const second = ref.current!.setCellValues([
        { rowKey: 1, columnKey: 'name', value: 'one' },
        { rowKey: 2, columnKey: 'name', value: 'two' },
      ]);
      expect(second.written).toBe(1);
      expect(second.skipped.map((skip) => skip.reason)).toEqual(['unchanged']);
    });
    expect(currentRows.map((row) => row.name)).toEqual(['one', 'two', 'gamma']);
  });

  it('変更の追跡の印が付き、getChanges に出る', () => {
    const { ref, container } = setup({ trackChanges: true });
    act(() => {
      ref.current!.setCellValues([{ rowKey: 2, columnKey: 'qty', value: 99 }]);
    });
    expect(ref.current!.getChanges().rows.map((change) => [change.rowKey, change.columnKeys])).toEqual([[2, ['qty']]]);
    expect(container.querySelectorAll('.ssg-body-cell--unsaved').length).toBeGreaterThan(0);
  });

  it('外したハンドルは 0 件', () => {
    const { ref, unmount } = setup();
    const handle = ref.current!;
    unmount();
    expect(handle.setCellValues([{ rowKey: 1, columnKey: 'name', value: 'x' }])).toEqual({
      written: 0,
      skipped: [],
      marked: [],
    });
    expect(currentRows).toEqual(initialRows());
  });
});

// 追加(1.14.0 の別視点のレビュー): 文字でない値(H-1)・loadOptions の select(M-6)・'mark' の検査(M-5)・getRowKey の
//   グループ行と入力行(L-2)・revealRow が閉じたグループを開く(M-1)。
describe('setCellValues の値の読み方と、レビューの修正', () => {
  type Extra = { id: number; name: string; qty: number; done: string; city: string; data: unknown; memo: string };
  const extraRows = (): Extra[] => [
    { id: 1, name: 'alpha', qty: 5, done: 'no', city: 'tokyo', data: null, memo: 'x' },
    { id: 2, name: 'beta', qty: 12, done: 'yes', city: 'osaka', data: null, memo: 'y' },
  ];
  const extraColumns: GridColumn<Extra>[] = [
    { key: 'name', title: '名前', width: 120, editable: true },
    // strict: 数でない値に検査の印(既定の数の列は貼り付けと同じく読めない文字をそのまま書く)。
    { key: 'qty', title: '数量', width: 80, editable: true, editor: { type: 'number', strict: true } },
    {
      key: 'done',
      title: '済み',
      width: 60,
      editable: true,
      editor: { type: 'checkbox', checkedValue: 'yes', uncheckedValue: 'no' },
    },
    {
      key: 'city',
      title: '都市',
      width: 100,
      editable: true,
      editor: { type: 'select', options: [{ value: 'tokyo', label: '東京' }], loadOptions: async () => [] },
    },
    { key: 'data', title: 'データ', width: 80, editable: true, editor: { type: 'custom', render: () => null } },
    {
      key: 'memo',
      title: 'メモ',
      width: 100,
      editable: true,
      validate: ({ value }) => (value === '' ? '必須です' : true),
    },
  ];
  let extraCurrent: Extra[] = [];
  function ExtraHarness({ gridRef }: { gridRef: Ref<SpreadsheetGridHandle<Extra>> }) {
    const [rows, setRows] = useState<Extra[]>(extraRows);
    useEffect(() => {
      extraCurrent = rows;
    }, [rows]);
    return (
      <SpreadsheetGrid ref={gridRef} columns={extraColumns} rows={rows} onRowsChange={setRows} rowKeyGetter={(row) => row.id} />
    );
  }

  it('H-1: 文字でない値は、組み込みのエディタの列では打った文字として読む(数の列の数・custom はそのまま)', () => {
    const ref = createRef<SpreadsheetGridHandle<Extra>>();
    render(<ExtraHarness gridRef={ref} />);
    let result: ReturnType<SpreadsheetGridHandle<Extra>['setCellValues']> | undefined;
    act(() => {
      result = ref.current!.setCellValues([
        { rowKey: 1, columnKey: 'name', value: 42 },
        { rowKey: 2, columnKey: 'name', value: ['a', 'b'] },
        { rowKey: 1, columnKey: 'qty', value: 7 },
        { rowKey: 2, columnKey: 'qty', value: true },
        { rowKey: 1, columnKey: 'done', value: true },
        { rowKey: 2, columnKey: 'done', value: false },
        { rowKey: 2, columnKey: 'city', value: ['東京'] },
        { rowKey: 1, columnKey: 'data', value: { a: 1 } },
      ]);
    });
    expect(result!.skipped).toEqual([]);
    expect(extraCurrent.map((row) => [row.name, row.qty, row.done, row.city, row.data])).toEqual([
      ['42', 7, 'yes', 'tokyo', { a: 1 }],
      // 数の列の true は数でない文字(strict の列では検査の印)。
      ['a、b', 'true', 'no', 'tokyo', null],
    ]);
    expect(result!.marked).toEqual([{ rowKey: 2, columnKey: 'qty', message: expect.any(String) as string }]);
  });

  it('M-6: loadOptions の select は列定義の候補に無い値もそのまま書く(候補の名前は値に読み替える)', () => {
    const ref = createRef<SpreadsheetGridHandle<Extra>>();
    render(<ExtraHarness gridRef={ref} />);
    act(() => {
      expect(
        ref.current!.setCellValues([
          { rowKey: 1, columnKey: 'city', value: 'nagoya' },
          { rowKey: 2, columnKey: 'city', value: '東京' },
        ]),
      ).toEqual({ written: 2, skipped: [], marked: [] });
    });
    expect(extraCurrent.map((row) => row.city)).toEqual(['nagoya', 'tokyo']);
  });

  it("M-5: 'mark' の列で検査に掛かる値は書いて marked で返す", () => {
    const ref = createRef<SpreadsheetGridHandle<Extra>>();
    render(<ExtraHarness gridRef={ref} />);
    act(() => {
      expect(ref.current!.setCellValues([{ rowKey: 1, columnKey: 'memo', value: '' }])).toEqual({
        written: 1,
        skipped: [],
        marked: [{ rowKey: 1, columnKey: 'memo', message: '必須です' }],
      });
    });
    expect(extraCurrent[0]?.memo).toBe('');
  });

  it('L-2: getRowKey はグループ行と入力行で null', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(
      <SpreadsheetGrid
        ref={ref}
        columns={columns.map((column) => (column.key === 'status' ? { ...column, rowGroup: true } : column))}
        rows={initialRows()}
        onRowsChange={() => {}}
        rowKeyGetter={(row) => row.id}
        newRow
      />,
    );
    const keys = Array.from({ length: 8 }, (_, index) => ref.current!.getRowKey(index));
    // グループ行(done / open)と末尾の入力行は null、データの行は行のキー。
    expect(keys.filter((key) => key !== null).sort()).toEqual([1, 2, 3]);
    expect(keys.some((key) => typeof key === 'string')).toBe(false);
  });

  it('M-1: revealRow は閉じたグループ(と上のグループ)を開いてから見せる', async () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(
      <SpreadsheetGrid
        ref={ref}
        columns={columns.map((column) => (column.key === 'status' ? { ...column, rowGroup: true } : column))}
        rows={initialRows()}
        rowKeyGetter={(row) => row.id}
      />,
    );
    act(() => {
      ref.current!.collapseAllGroups();
    });
    expect(ref.current!.getViewRowIndex(3)).toBe(-1);
    await act(async () => {
      ref.current!.revealRow(3, { columnKey: 'name' });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const index = ref.current!.getViewRowIndex(3);
    expect(index).toBeGreaterThanOrEqual(0);
    expect(ref.current!.getActiveCell()).toEqual({ row: index, col: ref.current!.getColIndex('name') });
    // 開いたのは行 3 のグループだけ。
    expect(ref.current!.getGroupRows().map((group) => group.collapsed)).toEqual(
      ref.current!.getGroupRows().map((group) => !group.groupKey.includes('open')),
    );
  });
});

describe('getExportData の rows / includeRowKeys', () => {
  it('出すデータの行の start から count 行と行のキー', () => {
    const { ref } = setup();
    const data = ref.current!.getExportData({ rows: { start: 1, count: 5 }, includeRowKeys: true });
    expect(data.rowKeys).toEqual([2, 3]);
    expect(data.rows.map((row) => row[0]?.text)).toEqual(['beta', 'gamma']);
    expect(data.rowKinds).toBeUndefined();
  });

  it('rows を指定するとラベル行・合計行・固定行は出さず数えない', () => {
    const rows: Row[] = [
      { id: 100, name: '見出し', qty: 0, status: 'open', tags: [], kind: 'label' },
      ...initialRows(),
    ];
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(
      <SpreadsheetGrid
        ref={ref}
        columns={columns.map((column) => (column.key === 'qty' ? { ...column, aggFunc: 'sum' as const } : column))}
        rows={rows}
        rowKeyGetter={(row) => row.id}
        totalRow
        pinnedTopRows={[{ id: 900, name: 'pin', qty: 0, status: 'open', tags: [] }]}
        labelRow={{ isLabelRow: (row) => row.kind === 'label', getLabel: (row) => row.name }}
      />,
    );
    const sliced = ref.current!.getExportData({
      rows: { start: 0, count: 2 },
      includeRowKeys: true,
      includeLabelRows: true,
      includeTotalRow: true,
      includePinnedRows: true,
    });
    expect(sliced.rowKeys).toEqual([1, 2]);
    // rows を指定しなければ今までどおり(行のキーはデータの行でない行が null)。
    const all = ref.current!.getExportData({ includeRowKeys: true, includeLabelRows: true, includeTotalRow: true });
    expect(all.rowKinds).toEqual(['label', 'data', 'data', 'data', 'total']);
    expect(all.rowKeys).toEqual([null, 1, 2, 3, null]);
  });
});