// 追加(1.16.0 / セルの結合): spanRows / colSpan の結合テストです。描き方(左上のセルが結合ぶんの高さと幅・隠れたセルは描かない・
//   aria-rowspan / aria-colspan・公開の CSS)、押した / キーで入ったセルは左上へ・範囲の選択は結合を含むように広がる・Enter / Tab の
//   移動は結合の外へ、書き込み(確定・Delete・貼り付け・チェックボックス)は結合のすべての行へ 1 回の onRowsChange(元に戻すも 1 回)、
//   書式つきのコピーの rowspan / colspan と getExportData の cellSpans を固定します。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

type Row = { id: number; dept: string; team: string; name: string; note: string; done: boolean };

const columns: GridColumn<Row>[] = [
  { key: 'dept', title: '部署', width: 100, editable: true, spanRows: true },
  { key: 'team', title: 'チーム', width: 100, editable: true, spanRows: true },
  { key: 'name', title: '名前', width: 100, editable: true, colSpan: ({ row }) => (row.id === 4 ? 2 : 1) },
  { key: 'note', title: 'メモ', width: 100, editable: true },
  { key: 'done', title: '済', width: 60, editable: true, editor: { type: 'checkbox' }, spanRows: true },
];

const INITIAL: Row[] = [
  { id: 1, dept: '営業', team: 'A', name: '佐藤', note: 'n1', done: false },
  { id: 2, dept: '営業', team: 'A', name: '鈴木', note: 'n2', done: false },
  { id: 3, dept: '営業', team: 'B', name: '高橋', note: 'n3', done: true },
  { id: 4, dept: '開発', team: 'C', name: '小計', note: '', done: true },
  { id: 5, dept: '開発', team: 'C', name: '伊藤', note: 'n5', done: true },
];

let restore: () => void;
let clipboardText = '';
let writeText: ReturnType<typeof vi.fn>;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
  writeText = vi.fn((text: string) => {
    clipboardText = text;
    return Promise.resolve();
  });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  writeText.mockClear();
  clipboardText = '';
});

let currentRows: Row[] = [];
let rowsChanges = 0;

function Harness({ gridRef, extra }: { gridRef: Ref<SpreadsheetGridHandle<Row>>; extra?: Partial<SpreadsheetGridProps<Row>> }) {
  const [rows, setRows] = useState<Row[]>(INITIAL);
  useEffect(() => {
    currentRows = rows;
  }, [rows]);
  return (
    <SpreadsheetGrid
      ref={gridRef}
      rows={rows}
      onRowsChange={(next) => {
        rowsChanges += 1;
        setRows(next);
      }}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      rowHeight={30}
      {...extra}
    />
  );
}

const setup = (extra?: Partial<SpreadsheetGridProps<Row>>) => {
  currentRows = INITIAL;
  rowsChanges = 0;
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const { container } = render(<Harness gridRef={ref} extra={extra} />);
  const shell = container.querySelector('.ssg-shell') as HTMLElement;
  return { ref, shell, container };
};

const key = (shell: HTMLElement, init: Parameters<typeof fireEvent.keyDown>[1]) => {
  act(() => {
    fireEvent.keyDown(shell, init);
  });
};

const cellsOf = (container: HTMLElement, rowKey: number) =>
  Array.from(container.querySelectorAll<HTMLElement>(`.ssg-body-row[data-row-key="${rowKey}"] [role="gridcell"]`)).map(
    (cell) => cell.getAttribute('data-ssg-col-key'),
  );

describe('描き方', () => {
  it('縦の結合は左上の行のセルが結合ぶんの高さで、ほかの行のセルは描かない', () => {
    const { container } = setup();
    const dept = container.querySelector<HTMLElement>('.ssg-body-row[data-row-key="1"] [data-ssg-col-key="dept"]');
    expect(dept?.classList.contains('ssg-body-cell--spanned')).toBe(true);
    expect(dept?.getAttribute('aria-rowspan')).toBe('3');
    expect(dept?.getAttribute('data-ssg-row-span')).toBe('3');
    expect(dept?.style.height).toBe('90px');
    expect(dept?.querySelector('.ssg-cell-span-content')?.textContent).toBe('営業');
    expect(cellsOf(container, 2)).toEqual(['name', 'note']);
    // 縦の結合を描く行は top で置く(中身の sticky を効かせる)。
    const row1 = container.querySelector<HTMLElement>('.ssg-body-row[data-row-key="1"]');
    expect(row1?.style.transform).toBe('none');
  });

  it('横の結合は左の列のセルが結合ぶんの幅で、右の列は描かない', () => {
    const { container } = setup();
    const name = container.querySelector<HTMLElement>('.ssg-body-row[data-row-key="4"] [data-ssg-col-key="name"]');
    expect(name?.getAttribute('aria-colspan')).toBe('2');
    expect(name?.getAttribute('data-ssg-col-span')).toBe('2');
    expect(name?.style.width).toBe('200px');
    expect(cellsOf(container, 4)).not.toContain('note');
  });

  it('機能が無い構成(spanRows を外した列)ではふつうのセル', () => {
    const plain = columns.map((column) => ({ ...column, spanRows: undefined, colSpan: undefined }));
    const { container } = setup({ columns: plain });
    expect(container.querySelectorAll('.ssg-body-cell--spanned')).toHaveLength(0);
    expect(cellsOf(container, 2)).toContain('dept');
  });

  // 追加(1.16.0 のユーザーの確認): 結合のセルもふつうのセルと同じく見た目を変えられる。ctx は左上のセルのもので、隠れたセルの
  //   関数は呼ばない。
  it('cellClassName(関数と style)・getRowClassName・renderCell・cellNote・カラースケールが結合のセルにも効く', () => {
    const classNameRows: number[] = [];
    const styled = columns.map((column): GridColumn<Row> => {
      if (column.key === 'dept') {
        return {
          ...column,
          cellClassName: (ctx) => {
            classNameRows.push(ctx.row.id);
            return { className: 'my-dept', style: { backgroundColor: 'rgb(1, 2, 3)' } };
          },
          cellNote: (ctx) => `メモ ${ctx.row.id}`,
          renderCell: ({ value, row }) => <b className="my-render">{`${String(value)}-${row.id}`}</b>,
        };
      }
      if (column.key === 'name') {
        return { ...column, cellClassName: (ctx) => `my-name-${ctx.row.id}` };
      }
      return column;
    });
    const withScale: GridColumn<Row>[] = [
      ...styled,
      { key: 'id', title: '番号', width: 60, spanRows: () => true, conditionalFormat: { colorScale: {} } },
    ];
    const { container } = setup({
      columns: withScale,
      getRowClassName: (row) => (row.id === 1 ? 'my-row-1' : undefined),
    });
    const dept = container.querySelector<HTMLElement>('.ssg-body-row[data-row-key="1"] [data-ssg-col-key="dept"]');
    expect(dept?.getAttribute('data-ssg-row-span')).toBe('3');
    expect(dept?.classList.contains('my-dept')).toBe(true);
    expect(dept?.classList.contains('my-row-1')).toBe(true);
    expect(dept?.style.backgroundColor).toBe('rgb(1, 2, 3)');
    expect(dept?.style.height).toBe('90px');
    expect(dept?.getAttribute('data-ssg-tooltip')).toBe('メモ 1');
    expect(dept?.querySelector('.ssg-cell-span-content > .my-render')?.textContent).toBe('営業-1');
    // 隠れたセル(営業の 2・3 行目)の関数は呼ばない。
    expect([...new Set(classNameRows)].sort((a, b) => a - b)).toEqual([1, 4]);
    // 横の結合も左のセルの ctx。
    const name = container.querySelector<HTMLElement>('.ssg-body-row[data-row-key="4"] [data-ssg-col-key="name"]');
    expect(name?.getAttribute('data-ssg-col-span')).toBe('2');
    expect(name?.classList.contains('my-name-4')).toBe(true);
    // カラースケールの背景も結合のセルに付く。
    const id = container.querySelector<HTMLElement>('.ssg-body-row[data-row-key="1"] [data-ssg-col-key="id"]');
    expect(id?.classList.contains('ssg-body-cell--cf-scale')).toBe(true);
    expect(id?.getAttribute('data-ssg-row-span')).toBe('5');
  });
});

describe('選択とキー', () => {
  it('隠れたセルを選ぶと左上がアクティブセル、範囲は結合を含むように広がる', () => {
    const { ref } = setup();
    act(() => {
      ref.current?.selectCell(2, 0);
    });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 0, col: 0 });
    act(() => {
      ref.current?.selectRange({ start: { row: 1, col: 0 }, end: { row: 1, col: 1 } });
    });
    expect(ref.current?.getSelection()).toEqual({
      type: 'cell',
      range: { start: { row: 0, col: 0 }, end: { row: 2, col: 1 } },
    });
  });

  it('↓ で結合の下へ、横へ出るときは入った行から', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(1, 2);
    });
    key(shell, { key: 'ArrowLeft' });
    key(shell, { key: 'ArrowLeft' });
    // 2 列目(チーム)の 0〜1 行目の結合を通って、部署の結合(左上 0 行目)へ。
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 0, col: 0 });
    key(shell, { key: 'ArrowRight' });
    // 入った行(1 行目)から右へ: チームの結合(0〜1 行目)の左上。
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 0, col: 1 });
    key(shell, { key: 'ArrowRight' });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 1, col: 2 });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    key(shell, { key: 'ArrowDown' });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 3, col: 0 });
  });
});

describe('書き込み', () => {
  it('縦の結合で確定すると結合のすべての行へ(1 回の変更・元に戻すも 1 回)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(1, 0);
    });
    key(shell, { key: 'F2' });
    const input = document.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
    expect(input).not.toBeNull();
    act(() => {
      fireEvent.change(input as HTMLInputElement, { target: { value: '総務' } });
    });
    act(() => {
      fireEvent.keyDown(input as HTMLInputElement, { key: 'Enter' });
    });
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.dept)).toEqual(['総務', '総務', '総務', '開発', '開発']);
    // Enter は結合の下へ(確定の後の移動は次のフレーム)。
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 3, col: 0 });
    act(() => {
      ref.current?.undo();
    });
    expect(currentRows.map((row) => row.dept)).toEqual(['営業', '営業', '営業', '開発', '開発']);
  });

  it('Delete は結合のすべての行を空にする', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(3, 1);
    });
    key(shell, { key: 'Delete' });
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.team)).toEqual(['A', 'A', 'B', '', '']);
  });

  it('貼り付けは結合のセルの値を結合のすべての行へ・隠れたセルへの値は捨てる', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(3, 2);
    });
    act(() => {
      fireEvent.paste(shell, { clipboardData: { getData: () => '合計\t無視' } });
    });
    expect(currentRows[3]).toMatchObject({ name: '合計', note: '' });
  });

  it('チェックボックスの Space は結合のすべての行を切り替える', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(4, 4);
    });
    key(shell, { key: ' ' });
    expect(currentRows.map((row) => row.done)).toEqual([false, false, false, false, false]);
  });
});

describe('コピーとエクスポート', () => {
  it('文字のコピーは行ごとの値', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 2, col: 0 } });
    });
    await act(async () => {
      fireEvent.keyDown(shell, { key: 'c', ctrlKey: true });
      await Promise.resolve();
    });
    expect(clipboardText).toBe('営業\n営業\n営業');
  });

  it('getExportData の includeCellSpans で結合の位置', () => {
    const { ref } = setup();
    const data = ref.current?.getExportData({ includeCellSpans: true });
    expect(data?.cellSpans).toEqual([
      { row: 0, col: 0, rowSpan: 3, colSpan: 1 },
      { row: 0, col: 1, rowSpan: 2, colSpan: 1 },
      { row: 0, col: 4, rowSpan: 2, colSpan: 1 },
      { row: 2, col: 4, rowSpan: 3, colSpan: 1 },
      { row: 3, col: 0, rowSpan: 2, colSpan: 1 },
      { row: 3, col: 1, rowSpan: 2, colSpan: 1 },
      { row: 3, col: 2, rowSpan: 1, colSpan: 2 },
    ]);
    // 値は行ごと(結合のすべての行に値)。
    expect(data?.rows.map((cells) => cells[0]?.text)).toEqual(['営業', '営業', '営業', '開発', '開発']);
    expect(ref.current?.getExportData().cellSpans).toBeUndefined();
  });

  it('ツリーデータの親の集計のセルは、画面でも getExportData の cellSpans でも結ばない', () => {
    type TreeRow = { id: number; parent: number | null; name: string; budget: number };
    const treeRows: TreeRow[] = [
      { id: 1, parent: null, name: '葉', budget: 10 },
      { id: 2, parent: null, name: '親', budget: 10 },
      { id: 3, parent: 2, name: '子', budget: 20 },
    ];
    const ref = createRef<SpreadsheetGridHandle<TreeRow>>();
    const { container } = render(
      <SpreadsheetGrid
        ref={ref}
        rows={treeRows}
        columns={[
          { key: 'name', title: '名前', width: 120 },
          { key: 'budget', title: '予算', width: 100, aggFunc: 'sum', spanRows: true },
        ]}
        rowKeyGetter={(row) => row.id}
        treeData={{ getParentKey: (row) => row.parent, column: 'name' }}
        rowHeight={30}
      />,
    );
    // 親の予算のセルは子の合計(20)。元の値(10)が上の葉と同じでも結ばない。
    expect(container.querySelector('.ssg-body-cell--spanned')).toBeNull();
    // エクスポート(木をすべて開いた並び: 葉・親・子)でも、親の集計のセルは結ばない。
    expect(ref.current?.getExportData({ includeCellSpans: true }).cellSpans).toEqual([]);
  });
});


describe('別視点のレビューの修正', () => {
  const paste = (shell: HTMLElement, text: string) => {
    act(() => {
      fireEvent.paste(shell, { clipboardData: { getData: () => text } });
    });
  };

  it('隠れたセルへ違う文字を貼ると書かなかったセルとして知らせる(同じ文字・空の文字は知らせない。H1)', () => {
    const onPasteSkipped = vi.fn();
    const { ref, shell } = setup({ onPasteSkipped });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    paste(shell, '総務\n人事\n総務');
    expect(currentRows.map((row) => row.dept)).toEqual(['総務', '総務', '総務', '開発', '開発']);
    expect(onPasteSkipped).toHaveBeenCalledTimes(1);
    expect(onPasteSkipped.mock.calls[0]?.[0].cells).toEqual([
      expect.objectContaining({ rowIndex: 1, columnKey: 'dept', text: '人事', reason: 'readOnly' }),
    ]);
  });

  it('隠れたセルへ違う文字を貼る切り取りは元を空にしない(値を失わない。H1)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 3 }, end: { row: 2, col: 3 } });
    });
    await act(async () => {
      fireEvent.keyDown(shell, { key: 'x', ctrlKey: true });
      await Promise.resolve();
    });
    expect(clipboardText).toBe('n1\nn2\nn3');
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    paste(shell, clipboardText);
    expect(currentRows.map((row) => row.dept)).toEqual(['n1', 'n1', 'n1', '開発', '開発']);
    expect(currentRows.map((row) => row.note)).toEqual(['n1', 'n2', 'n3', '', 'n5']);
  });

  it('結合のほかの行で canEditCell が false のセルへは写さない(H2)', async () => {
    const { ref, shell } = setup({
      canEditCell: (_rowIndex, _colIndex, row, column) => !(row.id === 2 && column.key === 'dept'),
    });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    key(shell, { key: 'F2' });
    const input = document.querySelector<HTMLInputElement>('.ssg-cell-editor-input') as HTMLInputElement;
    act(() => {
      fireEvent.change(input, { target: { value: '総務' } });
    });
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(currentRows.map((row) => row.dept)).toEqual(['総務', '営業', '総務', '開発', '開発']);
  });

  it('縦の結合で fillRow の候補を選ぶと、結合のすべての行にほかの項目も書く(M1)', () => {
    const selectColumns: GridColumn<Row>[] = columns.map((column) =>
      column.key === 'dept'
        ? {
            ...column,
            editor: {
              type: 'select',
              search: true,
              options: [
                { value: '総務', label: '総務' },
                { value: '人事', label: '人事' },
              ],
              fillRow: (option) => ({ note: `${String(option.value)}のメモ` }),
            },
          }
        : column,
    );
    const { ref, shell } = setup({ columns: selectColumns });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    key(shell, { key: 'F2' });
    const input = document.activeElement as HTMLInputElement;
    act(() => {
      fireEvent.change(input, { target: { value: '人事' } });
    });
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.dept)).toEqual(['人事', '人事', '人事', '開発', '開発']);
    expect(currentRows.map((row) => row.note)).toEqual(['人事のメモ', '人事のメモ', '人事のメモ', '', 'n5']);
  });

  it('Shift+矢印で広げて縮めると、広げる前の起点へ戻る(M2)', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(1, 3);
    });
    key(shell, { key: 'ArrowLeft', shiftKey: true });
    key(shell, { key: 'ArrowLeft', shiftKey: true });
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 0, col: 3 }, end: { row: 1, col: 1 } } });
    key(shell, { key: 'ArrowRight', shiftKey: true });
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 1, col: 3 }, end: { row: 1, col: 2 } } });
  });

  it('1 画面より高い結合から PageDown / PageUp で結合の外へ出る(M3)', () => {
    const many: Row[] = Array.from({ length: 120 }, (_, index) => ({
      id: index + 1,
      dept: index < 60 ? '営業' : '開発',
      team: `t${index}`,
      name: `n${index}`,
      note: '',
      done: false,
    }));
    const { ref, shell } = setup({ rows: many });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    key(shell, { key: 'PageDown' });
    const afterDown = ref.current?.getActiveCell();
    expect(afterDown?.row).toBeGreaterThanOrEqual(60);
    act(() => {
      ref.current?.selectCell(70, 0);
    });
    // 開発の結合(60〜119 行)の左上は 60 行目。PageUp は結合の上の端から数える。
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 60, col: 0 });
    key(shell, { key: 'PageUp' });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 0, col: 0 });
  });
});

describe('実アプリの点検の修正', () => {
  const paste = (shell: HTMLElement, text: string) => {
    act(() => {
      fireEvent.paste(shell, { clipboardData: { getData: () => text } });
    });
  };
  const copy = async (shell: HTMLElement, cut = false) => {
    await act(async () => {
      fireEvent.keyDown(shell, { key: cut ? 'x' : 'c', ctrlKey: true });
      await Promise.resolve();
    });
  };

  it('1 つの結合のコピーは 1 つの値として貼る(下の別の結合まで書き換えない。CS3-01)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    await copy(shell);
    // ほかのアプリへは行ごとの値のまま。
    expect(clipboardText).toBe('A\nA');
    act(() => {
      ref.current?.selectCell(2, 1);
    });
    paste(shell, clipboardText);
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.team)).toEqual(['A', 'A', 'A', 'C', 'C']);
  });

  it('1 つの結合のコピーを小さい結合へ貼ると、その結合を埋める(CS3-01)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    await copy(shell);
    expect(clipboardText).toBe('営業\n営業\n営業');
    act(() => {
      ref.current?.selectCell(3, 0);
    });
    paste(shell, clipboardText);
    expect(currentRows.map((row) => row.dept)).toEqual(['営業', '営業', '営業', '営業', '営業']);
  });

  it('貼った範囲が下の結合の左上の行まで届いても、範囲の外の行は書き換えない(結合はそこで分かれる。CS3-01)', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(2, 1);
    });
    paste(shell, '甲\n乙');
    expect(currentRows.map((row) => row.team)).toEqual(['A', 'A', '甲', '乙', 'C']);
  });

  it('pasteFillsSelection が false でも、選んだ結合へ貼った 1 つの値は結合のすべての行へ(CS3-01)', () => {
    const { ref, shell } = setup({ pasteFillsSelection: false });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    paste(shell, '総務');
    expect(currentRows.map((row) => row.dept)).toEqual(['総務', '総務', '総務', '開発', '開発']);
  });

  it('1 つの結合の切り取りは、貼った 1 つのセルへ移し、元の結合のすべての行を空にする(CS3-01)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    await copy(shell, true);
    act(() => {
      ref.current?.selectCell(4, 3);
    });
    paste(shell, clipboardText);
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.dept)).toEqual(['', '', '', '開発', '開発']);
    expect(currentRows.map((row) => row.note)).toEqual(['n1', 'n2', 'n3', '', '営業']);
  });

  it('copyHeaders でも 1 つの結合のコピーには見出しを付けない(1 つのセルと同じ。CS3-01)', async () => {
    const { ref, shell } = setup({ copyHeaders: true });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    await copy(shell);
    expect(clipboardText).toBe('営業\n営業\n営業');
  });

  it('値が変わって結合が伸び、アクティブセルが隠れたら左上へ寄せる(CS6-01)', () => {
    const { ref } = setup();
    act(() => {
      ref.current?.selectCell(3, 1);
    });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 3, col: 1 });
    // 開発(C)のチームを B にすると、2〜4 行目の B の結合になる。
    act(() => {
      ref.current?.applyRows((prev) => prev.map((row) => (row.id >= 4 ? { ...row, team: 'B' } : row)));
    });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 2, col: 1 });
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 2, col: 1 }, end: { row: 4, col: 1 } } });
  });

  it('外したグリッドのハンドルの getExportData も外したときの結合を返す(CS5-04)', () => {
    currentRows = INITIAL;
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const view = render(<Harness gridRef={ref} />);
    const handle = ref.current as SpreadsheetGridHandle<Row>;
    const before = handle.getExportData({ includeCellSpans: true }).cellSpans;
    expect(before?.length).toBe(7);
    view.unmount();
    expect(handle.getExportData({ includeCellSpans: true }).cellSpans).toEqual(before);
  });

  it('開いた展開行をまたぐ結合も、エクスポートでは結ぶ(出した表に展開行は無い。画面では切る。CS3-05)', () => {
    const { ref, container } = setup({ detailRow: { render: () => <div>詳細</div>, height: 40 } });
    act(() => {
      ref.current?.setDetailRowExpanded(1, true);
    });
    // 画面: 営業の結合は 1 行目(id 1)の展開行で切れる。
    const anchor = container.querySelector<HTMLElement>('.ssg-body-row[data-row-key="2"] [data-ssg-col-key="dept"]');
    expect(anchor?.getAttribute('data-ssg-row-span')).toBe('2');
    expect(ref.current?.getExportData({ includeCellSpans: true }).cellSpans?.[0]).toEqual({ row: 0, col: 0, rowSpan: 3, colSpan: 1 });
  });

  it('startEditing で結合に隠れたセルを渡すと、結合の左上をその値で編集する(CS2-02)', () => {
    const { ref } = setup();
    let started: boolean | undefined;
    act(() => {
      started = ref.current?.startEditing(3, 3);
    });
    expect(started).toBe(true);
    const input = document.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
    expect(input?.value).toBe('小計');
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 3, col: 2 });
    act(() => {
      fireEvent.keyDown(input as HTMLInputElement, { key: 'Escape' });
    });
    act(() => {
      started = ref.current?.startEditing(2, 0);
    });
    expect(started).toBe(true);
    expect(document.querySelector<HTMLInputElement>('.ssg-cell-editor-input')?.value).toBe('営業');
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 0, col: 0 });
  });
});

describe('実アプリの点検の修正(30 行の名簿)', () => {
  type Member = { id: number; dept: string; team: string; name: string; memo: string; budget: number };
  const members: Member[] = Array.from({ length: 30 }, (_, index) => ({
    id: index + 1,
    dept: index < 15 ? '営業部' : '開発部',
    team: index % 15 < 8 ? '第一' : '第二',
    name: `社員${index + 1}`,
    memo: '',
    budget: index < 15 ? 100 : 200,
  }));
  const memberColumns: GridColumn<Member>[] = [
    { key: 'dept', title: '部署', width: 100, editable: true, spanRows: true },
    {
      key: 'team',
      title: 'チーム',
      width: 100,
      editable: true,
      spanRows: ({ rowA, rowB }) => rowA.dept === rowB.dept && rowA.team === rowB.team,
    },
    { key: 'name', title: '氏名', width: 120, editable: true },
    { key: 'memo', title: 'メモ', width: 160, editable: true },
    { key: 'budget', title: '部署予算', width: 100, editable: true, spanRows: ({ rowA, rowB }) => rowA.dept === rowB.dept },
  ];
  let latest: Member[] = members;
  let setColumnsOutside: (columns: GridColumn<Member>[]) => void = () => {};
  function Roster({ gridRef }: { gridRef: Ref<SpreadsheetGridHandle<Member>> }) {
    const [rows, setRows] = useState(members);
    const [cols, setCols] = useState(memberColumns);
    useEffect(() => {
      setColumnsOutside = setCols;
    }, []);
    useEffect(() => {
      latest = rows;
    }, [rows]);
    return (
      <SpreadsheetGrid
        ref={gridRef}
        rows={rows}
        onRowsChange={setRows}
        columns={cols}
        onColumnsChange={setCols}
        rowKeyGetter={(row) => row.id}
        rowHeight={30}
        find={{ replace: true }}
      />
    );
  }
  const mount = () => {
    latest = members;
    const ref = createRef<SpreadsheetGridHandle<Member>>();
    const { container } = render(<Roster gridRef={ref} />);
    const shell = container.querySelector('.ssg-shell') as HTMLElement;
    return { ref, shell };
  };

  it('Shift+← で結合に入って Shift+→ で戻すと、元の 1 セルに戻る(CS1-03)', () => {
    const { ref, shell } = mount();
    act(() => {
      ref.current?.selectCell(3, 2);
    });
    key(shell, { key: 'ArrowLeft', shiftKey: true });
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 0, col: 2 }, end: { row: 7, col: 1 } } });
    key(shell, { key: 'ArrowRight', shiftKey: true });
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 3, col: 2 }, end: { row: 3, col: 2 } } });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 3, col: 2 });
  });

  it('Shift+クリックで結合を含んで広がった範囲から、もう一度 Shift+クリックすると広げる前の起点から選び直す(CS2-01)', () => {
    const { ref, shell } = mount();
    const press = (rowKey: number, columnKey: string, shiftKey = false) => {
      const cell = shell.querySelector<HTMLElement>(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${columnKey}"]`);
      expect(cell).not.toBeNull();
      act(() => {
        fireEvent.pointerDown(cell as HTMLElement, { button: 0, pointerType: 'mouse', pointerId: 1, shiftKey });
      });
      act(() => {
        fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse', pointerId: 1 });
      });
      act(() => {
        fireEvent.click(cell as HTMLElement, { shiftKey });
      });
    };
    press(4, 'name');
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 3, col: 2 });
    // 部署の結合(0〜14 行目)まで広がる。アクティブセルは押した所のまま。
    press(1, 'dept', true);
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 14, col: 2 }, end: { row: 0, col: 0 } } });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 3, col: 2 });
    // 結合の無い所へ Shift+クリックすると、広げる前の起点(3 行目)から。アクティブセルも範囲の中。
    press(6, 'name', true);
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 3, col: 2 }, end: { row: 5, col: 2 } } });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 3, col: 2 });
  });

  it('結合に入ったセルからの Home / End / Ctrl+← / Ctrl+→ は入った行から動く(CS1-04)', () => {
    const { ref, shell } = mount();
    act(() => {
      ref.current?.selectCell(5, 2);
    });
    key(shell, { key: 'Home' });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 0, col: 0 });
    key(shell, { key: 'End' });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 0, col: 4 });
    key(shell, { key: 'ArrowLeft' });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 5, col: 3 });
    key(shell, { key: 'ArrowLeft', ctrlKey: true });
    key(shell, { key: 'ArrowRight', ctrlKey: true });
    key(shell, { key: 'ArrowLeft' });
    expect(ref.current?.getActiveCell()).toMatchObject({ row: 5, col: 3 });
  });

  it('選んだ結合の列を隠すと、選択は同じ位置の列の結合になる(隠した列の結合の大きさのまま残らない。CS1-02)', () => {
    const { ref } = mount();
    act(() => {
      ref.current?.selectCell(2, 0);
    });
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 14, col: 0 } } });
    act(() => {
      setColumnsOutside(memberColumns.map((column) => (column.key === 'dept' ? { ...column, visible: false } : column)));
    });
    expect(ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 7, col: 0 } } });
  });

  it('すべて置換は結合を 1 つと数え、結合のすべての行を書き換える(CS1-05)', async () => {
    const { ref } = mount();
    act(() => {
      ref.current?.openFind({ query: '第一', replace: true });
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    let result: { replaced: number; skipped: number } | undefined;
    await act(async () => {
      result = await ref.current?.replaceAll('第1');
    });
    expect(result).toEqual({ replaced: 2, skipped: 0 });
    expect(latest.filter((row) => row.team === '第1')).toHaveLength(16);
    expect(latest.filter((row) => row.team === '第一')).toHaveLength(0);
  });
});