// 追加(1.11.0 / 行ごとのエディタ): 列の editorForRow で、同じ列の行ごとにエディタ(number / select / checkbox / text)が変わること。
//   開くエディタ・確定する値の型・チェックボックスのセルの描画・貼り付けの既定のパーサ・組み込みの検査を固定します。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, GridColumnEditor, SpreadsheetGridHandle } from './model/gridTypes';

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
});

type Kind = 'qty' | 'status' | 'flag' | 'note';
type Row = { id: number; kind: Kind; value: unknown };

const EDITORS: Record<Kind, GridColumnEditor<Row> | undefined> = {
  qty: { type: 'number', min: 0, max: 10 },
  status: {
    type: 'select',
    options: [
      { value: 'open', label: '受付' },
      { value: 'done', label: '完了' },
    ],
    clipboard: 'label',
  },
  flag: { type: 'checkbox' },
  // undefined は列の editor(text)。
  note: undefined,
};

const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 60 },
  { key: 'kind', title: '種類', width: 80 },
  {
    key: 'value',
    title: '値',
    width: 160,
    editable: true,
    editor: { type: 'text' },
    editorForRow: (row) => EDITORS[row.kind],
  },
];

const initialRows: Row[] = [
  { id: 1, kind: 'qty', value: 3 },
  { id: 2, kind: 'status', value: 'open' },
  { id: 3, kind: 'flag', value: false },
  { id: 4, kind: 'note', value: 'a' },
];

let currentRows: Row[] = [];

function Harness({ gridRef }: { gridRef: Ref<SpreadsheetGridHandle<Row>> }) {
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
    />
  );
}

const setup = () => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const utils = render(<Harness gridRef={ref} />);
  const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
  const openAt = (row: number) => {
    act(() => {
      ref.current?.setActiveCell({ row, col: 2 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    return utils.container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
  };
  const cell = (row: number) =>
    utils.container.querySelector<HTMLElement>(`.ssg-body-row[data-row-index="${row}"] .ssg-body-cell[data-ssg-col-key="value"]`);
  return { ...utils, ref, shell, openAt, cell };
};

describe('editorForRow(行ごとのエディタ)', () => {
  it('number の行は数値のエディタで開き、確定した値は数値', () => {
    const { openAt } = setup();
    const input = openAt(0)!;
    expect(input.type).toBe('number');
    fireEvent.change(input, { target: { value: '7' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[0]?.value).toBe(7);
  });

  it('select の行は選択のエディタで開き、候補を押すとその値', () => {
    const { openAt } = setup();
    const input = openAt(1)!;
    expect(input.classList.contains('ssg-cell-editor-input--select')).toBe(true);
    const done = Array.from(document.querySelectorAll<HTMLElement>('.ssg-select-editor-option')).find(
      (option) => option.textContent?.includes('完了'),
    );
    expect(done).toBeDefined();
    fireEvent.click(done!);
    expect(currentRows[1]?.value).toBe('done');
  });

  it('checkbox の行だけセルにチェックボックスを描き、ほかの行は文字', () => {
    const { cell } = setup();
    expect(cell(0)).not.toBeNull();
    expect(cell(2)?.querySelector('.ssg-cell-checkbox')).not.toBeNull();
    expect(cell(0)?.querySelector('.ssg-cell-checkbox')).toBeNull();
    expect(cell(3)?.querySelector('.ssg-cell-checkbox')).toBeNull();
    expect(cell(3)?.textContent).toContain('a');
  });

  it('undefined を返した行は列の editor(text)で、確定した値は文字のまま', () => {
    const { openAt } = setup();
    const input = openAt(3)!;
    expect(input.type).toBe('text');
    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(currentRows[3]?.value).toBe('12');
  });

  it('貼り付けの既定のパーサも行ごと(数値・label・文字)', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.setActiveCell({ row: 0, col: 2 });
    });
    fireEvent.paste(shell, { clipboardData: { getData: () => '9\n完了\nTRUE\n12' } });
    expect(currentRows.map((row) => row.value)).toEqual([9, 'done', true, '12']);
  });

  it('組み込みの検査(number の max)は number の行だけ', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.setActiveCell({ row: 0, col: 2 });
    });
    fireEvent.paste(shell, { clipboardData: { getData: () => '11' } });
    act(() => {
      ref.current?.setActiveCell({ row: 3, col: 2 });
    });
    fireEvent.paste(shell, { clipboardData: { getData: () => '11' } });
    const invalid = ref.current?.getInvalidCells() ?? [];
    expect(invalid.map((entry) => entry.rowKey)).toEqual([1]);
  });

  it('編集の間に外から行が変わってエディタの種類が替わったら、編集を取り消す(1.11.0 / レビュー EB-7)', () => {
    const { ref, openAt, container } = setup();
    const input = openAt(0)!;
    fireEvent.change(input, { target: { value: '7' } });
    act(() => {
      ref.current?.applyRows((prev) => prev.map((row) => (row.id === 1 ? { ...row, kind: 'flag' } : row)), { undoable: false });
    });
    expect(container.querySelector('.ssg-cell-editor-input')).toBeNull();
    expect(currentRows[0]?.value).toBe(3);
    // 種類が同じままの変更(ほかの列)では編集を続ける。
    const again = openAt(3)!;
    fireEvent.change(again, { target: { value: 'b' } });
    act(() => {
      ref.current?.applyRows((prev) => prev.map((row) => (row.id === 4 ? { ...row, kind: 'note', id: 4 } : row)), { undoable: false });
    });
    expect(container.querySelector('.ssg-cell-editor-input')).not.toBeNull();
  });
});