// 追加(1.10.0 / 入力行): 入力行の小さな部品(logic/newRow)のテストです。範囲の選択を入力行の外へ寄せる決まりと、空の入力行の
//   文字・最初の編集できる列を固定します(動きの全体は React 版の結合テストと Solid 版の比較テスト)。
import { describe, expect, it, vi } from 'vitest';
import { createInitialGridUiState } from '../model/gridReducer';
import type { GridColumn, GridUiState, RowModel } from '../model/gridTypes.unbound';
import { ROW_DRAG_HANDLE_COLUMN_KEY } from './rowReorder';
import {
  confineSelectionToDataRows,
  getSelectableRowCount,
  isNewRowAt,
  peekEditRow,
  resolveEditRow,
  resolveFirstEditableColIndex,
  resolveNewRowPlaceholder,
} from './newRow';

type Row = { id: number; name: string };

const withSelection = (patch: Partial<GridUiState>): GridUiState => ({ ...createInitialGridUiState(), ...patch });

describe('confineSelectionToDataRows', () => {
  const entry = 5;

  it('入力行から始めた範囲はアクティブセルの 1 セルにする', () => {
    const state = withSelection({
      activeCell: { row: 5, col: 1 },
      selection: { type: 'cell', range: { start: { row: 5, col: 1 }, end: { row: 2, col: 3 } } },
    });
    const next = confineSelectionToDataRows(state, entry);
    expect(next.selection).toEqual({ type: 'cell', range: { start: { row: 5, col: 1 }, end: { row: 5, col: 1 } } });
    expect(next.activeCell).toEqual({ row: 5, col: 1 });
  });

  it('入力行の 1 セルの選択のままアクティブセルだけをデータの行へ移したら、選択もそのセルへ(E5-03)', () => {
    const cell = withSelection({
      activeCell: { row: 2, col: 3 },
      selection: { type: 'cell', range: { start: { row: 5, col: 1 }, end: { row: 5, col: 1 } } },
    });
    const next = confineSelectionToDataRows(cell, entry);
    expect(next.selection).toEqual({ type: 'cell', range: { start: { row: 2, col: 3 }, end: { row: 2, col: 3 } } });
    expect(next.activeCell).toEqual({ row: 2, col: 3 });
    const row = withSelection({ activeCell: { row: 1, col: 0 }, selection: { type: 'row', startRow: 5, endRow: 5 } });
    expect(confineSelectionToDataRows(row, entry).activeCell).toEqual({ row: 1, col: 0 });
  });

  it('データの行から入力行まで広げた範囲は最後のデータの行まで', () => {
    const state = withSelection({
      activeCell: { row: 1, col: 0 },
      selection: { type: 'cell', range: { start: { row: 1, col: 0 }, end: { row: 5, col: 2 } } },
    });
    const next = confineSelectionToDataRows(state, entry);
    expect(next.selection).toEqual({ type: 'cell', range: { start: { row: 1, col: 0 }, end: { row: 4, col: 2 } } });
    expect(next.activeCell).toEqual({ row: 1, col: 0 });
  });

  it('行の選択も入力行を含めない(入力行から始めた行の選択は 1 セル)', () => {
    const fromData = confineSelectionToDataRows(
      withSelection({ activeCell: { row: 3, col: 0 }, selection: { type: 'row', startRow: 3, endRow: 5 } }),
      entry,
    );
    expect(fromData.selection).toEqual({ type: 'row', startRow: 3, endRow: 4 });
    const fromEntry = confineSelectionToDataRows(
      withSelection({ activeCell: { row: 5, col: 2 }, selection: { type: 'row', startRow: 5, endRow: 5 } }),
      entry,
    );
    expect(fromEntry.selection).toEqual({ type: 'cell', range: { start: { row: 5, col: 2 }, end: { row: 5, col: 2 } } });
  });

  it('列の選択はそのまま、範囲の選択の間はアクティブセルを入力行に置かない', () => {
    const col = withSelection({ activeCell: { row: 5, col: 1 }, selection: { type: 'col', startCol: 1, endCol: 1 } });
    expect(confineSelectionToDataRows(col, entry)).toBe(col);
    const pulled = confineSelectionToDataRows(
      withSelection({
        activeCell: { row: 5, col: 1 },
        selection: { type: 'cell', range: { start: { row: 2, col: 1 }, end: { row: 4, col: 1 } } },
      }),
      entry,
    );
    expect(pulled.activeCell).toEqual({ row: 4, col: 1 });
  });

  it('変わらなければ同じ状態を返す(store が知らせない)', () => {
    const state = withSelection({
      activeCell: { row: 5, col: 1 },
      selection: { type: 'cell', range: { start: { row: 5, col: 1 }, end: { row: 5, col: 1 } } },
    });
    expect(confineSelectionToDataRows(state, entry)).toBe(state);
    const data = withSelection({
      activeCell: { row: 0, col: 0 },
      selection: { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 4, col: 2 } } },
    });
    expect(confineSelectionToDataRows(data, entry)).toBe(data);
  });
});

describe('行モデルから読む関数', () => {
  const rows: Row[] = [{ id: 1, name: 'a' }];
  const ensureRow = vi.fn(() => ({ id: 9, name: '' }));
  const model: RowModel<Row> = {
    getRow: (i) => rows[i] as Row,
    getRowCount: () => 2,
    getSourceIndex: (i) => (i < 1 ? i : (undefined as unknown as number)),
    getRowKey: (i) => i,
    newRow: {
      index: 1,
      peekRow: () => undefined,
      ensureRow,
      hasDraft: () => false,
      writeRow: () => {},
      commit: () => false,
      takeRow: () => undefined,
      noteAppended: () => {},
    },
  };

  it('入力行の番号と、選べる行の数', () => {
    expect(isNewRowAt(model, 1)).toBe(true);
    expect(isNewRowAt(model, 0)).toBe(false);
    expect(getSelectableRowCount(model)).toBe(1);
    expect(getSelectableRowCount({ getRowCount: () => 3 })).toBe(3);
  });

  it('編集できない列では createRow を呼ばない', () => {
    ensureRow.mockClear();
    expect(resolveEditRow(model, 1, false)).toBeUndefined();
    expect(peekEditRow(model, 1)).toBeUndefined();
    expect(ensureRow).not.toHaveBeenCalled();
    expect(resolveEditRow(model, 1)).toEqual({ id: 9, name: '' });
    expect(ensureRow).toHaveBeenCalledTimes(1);
    expect(resolveEditRow(model, 0)).toBe(rows[0]);
  });
});

describe('空の入力行の文字と最初の編集できる列', () => {
  const columns: GridColumn<Row>[] = [
    { key: ROW_DRAG_HANDLE_COLUMN_KEY, title: '', width: 20 },
    { key: 'id', title: 'ID', width: 60, readOnly: true },
    { key: 'done', title: '済', width: 60, editor: { type: 'checkbox' } },
    { key: 'name', title: '名前', width: 100 },
  ];

  it('合成列・読み取り専用・チェックボックスの列を飛ばす', () => {
    expect(resolveFirstEditableColIndex(columns, false)).toBe(3);
    expect(resolveFirstEditableColIndex(columns, true)).toBe(-1);
  });

  it('文字は最初の編集できる列だけ、関数は列ごと、空文字は出さない', () => {
    const name = columns[3] as GridColumn<Row>;
    const id = columns[1] as GridColumn<Row>;
    expect(resolveNewRowPlaceholder(undefined, '既定', name, 'name')).toBe('既定');
    expect(resolveNewRowPlaceholder(undefined, '既定', id, 'name')).toBeNull();
    expect(resolveNewRowPlaceholder('', '既定', name, 'name')).toBeNull();
    const perColumn = (column: GridColumn<Row>) => (column.key === 'id' ? '自動' : null);
    expect(resolveNewRowPlaceholder(perColumn, '既定', id, 'name')).toBe('自動');
    expect(resolveNewRowPlaceholder(perColumn, '既定', name, 'name')).toBeNull();
  });
});