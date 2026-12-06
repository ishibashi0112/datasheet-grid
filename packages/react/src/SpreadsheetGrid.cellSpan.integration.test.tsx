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
});
