// 1.19.0 / 複数の範囲(multiRangeSelection): 足した範囲(extraSelections)の reducer の決まりのテストです。
import { describe, expect, it } from 'vitest';
import { gridActions } from './gridActions';
import { createInitialGridUiState, gridUiReducer, MAX_SELECTION_RANGES } from './gridReducer';
import { getSelectionRanges } from './gridSelectors';
import type { GridUiAction } from './gridActions';
import type { GridUiState } from './gridTypes.unbound';

const run = (state: GridUiState, ...actions: GridUiAction[]): GridUiState =>
  actions.reduce((current, action) => gridUiReducer(current, action), state);

const cellRange = (r0: number, c0: number, r1: number, c1: number) =>
  ({ type: 'cell', range: { start: { row: r0, col: c0 }, end: { row: r1, col: c1 } } }) as const;

// B2:C3 を選んだ後に Ctrl + ドラッグで E5:F6 を足した state。
const twoRanges = (): GridUiState =>
  run(
    createInitialGridUiState(),
    gridActions.startSelection({ row: 1, col: 1 }),
    gridActions.updateSelection({ row: 2, col: 2 }),
    gridActions.endSelection(),
    gridActions.startSelection({ row: 4, col: 4 }, 'add'),
    gridActions.updateSelection({ row: 5, col: 5 }),
    gridActions.endSelection(),
  );

describe('複数の範囲の reducer', () => {
  it('Ctrl で始めた範囲は今の範囲を足した範囲へ移し、最後の範囲が選択になる', () => {
    const state = twoRanges();
    expect(state.extraSelections).toEqual([cellRange(1, 1, 2, 2)]);
    expect(state.selection).toEqual(cellRange(4, 4, 5, 5));
    expect(state.activeCell).toEqual({ row: 4, col: 4 });
    expect(getSelectionRanges(state)).toEqual([cellRange(1, 1, 2, 2), cellRange(4, 4, 5, 5)]);
  });

  it('選択が無いときの Ctrl はふつうのクリックと同じ', () => {
    const state = run(createInitialGridUiState(), gridActions.startSelection({ row: 3, col: 3 }, 'add'));
    expect(state.extraSelections).toBeUndefined();
    expect(state.selection).toEqual(cellRange(3, 3, 3, 3));
    expect(state.dragState).toMatchObject({ type: 'selection' });
    expect(state.dragState).not.toHaveProperty('adding');
  });

  it('ふつうのクリック・並べ替えは足した範囲を外す', () => {
    const clicked = run(twoRanges(), gridActions.startSelection({ row: 0, col: 0 }), gridActions.endSelection());
    expect(clicked.extraSelections).toBeUndefined();
    expect(getSelectionRanges(clicked)).toEqual([cellRange(0, 0, 0, 0)]);
    const sorted = gridUiReducer(twoRanges(), gridActions.setSort([{ columnKey: 'a', direction: 'asc' }]));
    expect(sorted.extraSelections).toBeUndefined();
    expect(sorted).not.toHaveProperty('extraSelections');
  });

  it('Shift(keep)は最後の範囲だけを広げ、足した範囲は残す', () => {
    const state = run(
      twoRanges(),
      gridActions.startSelection({ row: 4, col: 4 }, 'keep'),
      gridActions.updateSelection({ row: 7, col: 4 }),
      gridActions.endSelection(),
      gridActions.activateCell({ row: 7, col: 4 }),
    );
    expect(state.extraSelections).toEqual([cellRange(1, 1, 2, 2)]);
    expect(state.selection).toEqual(cellRange(4, 4, 7, 4));
  });

  it('行・列の見出しの Ctrl は行・列の範囲を足す', () => {
    const rows = run(twoRanges(), gridActions.startRowSelection(8, 0, 'add'), gridActions.endSelection());
    expect(getSelectionRanges(rows)).toEqual([
      cellRange(1, 1, 2, 2),
      cellRange(4, 4, 5, 5),
      { type: 'row', startRow: 8, endRow: 8 },
    ]);
    const cols = run(rows, gridActions.startColumnSelection(3, 0, 'add'), gridActions.endSelection());
    expect(getSelectionRanges(cols)).toHaveLength(4);
    expect(cols.selection).toEqual({ type: 'col', startCol: 3, endCol: 3 });
  });

  it('Esc はすべての範囲を外し、足しているドラッグの Esc は足していた範囲だけを外す', () => {
    const cleared = gridUiReducer(twoRanges(), gridActions.clearSelection());
    expect(cleared.selection).toBeNull();
    expect(cleared).not.toHaveProperty('extraSelections');

    const adding = run(
      twoRanges(),
      gridActions.startSelection({ row: 8, col: 0 }, 'add'),
      gridActions.updateSelection({ row: 9, col: 1 }),
    );
    expect(adding.dragState).toMatchObject({ adding: true });
    const cancelled = gridUiReducer(adding, gridActions.clearSelection());
    expect(getSelectionRanges(cancelled)).toEqual([cellRange(1, 1, 2, 2), cellRange(4, 4, 5, 5)]);
    expect(cancelled.dragState).toBeNull();
    expect(cancelled.activeCell).toEqual({ row: 4, col: 4 });
  });

  it('selection/setRanges は最後の範囲を選択に、アクティブセルを最後の範囲の始まりに置く', () => {
    const state = gridUiReducer(
      createInitialGridUiState(),
      gridActions.setSelectionRanges([cellRange(0, 0, 1, 1), { type: 'col', startCol: 3, endCol: 4 }]),
    );
    expect(state.extraSelections).toEqual([cellRange(0, 0, 1, 1)]);
    expect(state.selection).toEqual({ type: 'col', startCol: 3, endCol: 4 });
    expect(state.activeCell).toEqual({ row: 0, col: 3 });
    // 1 つだけなら足した範囲は無い。空は選択を外しアクティブセルは残す。
    const one = gridUiReducer(state, gridActions.setSelectionRanges([cellRange(2, 2, 2, 2)]));
    expect(one).not.toHaveProperty('extraSelections');
    const none = gridUiReducer(one, gridActions.setSelectionRanges([]));
    expect(none.selection).toBeNull();
    expect(none.activeCell).toEqual({ row: 2, col: 2 });
    // アクティブセルを渡したらそこ。
    const active = gridUiReducer(none, gridActions.setSelectionRanges([cellRange(5, 5, 6, 6)], { row: 6, col: 6 }));
    expect(active.activeCell).toEqual({ row: 6, col: 6 });
  });

  it('範囲は 100 まで(超えたら一番古い範囲から外す)', () => {
    let state = createInitialGridUiState();
    for (let index = 0; index < MAX_SELECTION_RANGES + 5; index += 1) {
      state = run(state, gridActions.startSelection({ row: index, col: 0 }, 'add'), gridActions.endSelection());
    }
    const ranges = getSelectionRanges(state);
    expect(ranges).toHaveLength(MAX_SELECTION_RANGES);
    expect(ranges[0]).toEqual(cellRange(5, 0, 5, 0));
    expect(ranges[ranges.length - 1]).toEqual(cellRange(MAX_SELECTION_RANGES + 4, 0, MAX_SELECTION_RANGES + 4, 0));
    const set = gridUiReducer(
      createInitialGridUiState(),
      gridActions.setSelectionRanges(Array.from({ length: 120 }, (_, row) => cellRange(row, 0, row, 0))),
    );
    expect(getSelectionRanges(set)).toHaveLength(MAX_SELECTION_RANGES);
    expect(set.selection).toEqual(cellRange(119, 0, 119, 0));
  });

  it('行の数が減ったら足した範囲も詰め、外にはみ出した範囲は外す', () => {
    const state = gridUiReducer(
      createInitialGridUiState(),
      gridActions.setSelectionRanges([cellRange(0, 0, 1, 1), cellRange(3, 0, 6, 1), cellRange(8, 0, 9, 0), cellRange(0, 3, 0, 3)]),
    );
    const clamped = gridUiReducer(state, gridActions.clampSelectionToRowCount(5));
    expect(clamped.extraSelections).toEqual([cellRange(0, 0, 1, 1), cellRange(3, 0, 4, 1)]);
  });

  it('編集・行の選択のチェック・列の幅の変更は足した範囲を残す', () => {
    const editing = run(twoRanges(), gridActions.startEdit({ row: 4, col: 4 }), gridActions.stopEdit());
    expect(editing.extraSelections).toEqual([cellRange(1, 1, 2, 2)]);
  });
});
