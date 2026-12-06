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
