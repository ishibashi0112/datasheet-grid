// 1.19.0 / 複数の範囲(multiRangeSelection): 足した範囲の見張り(行の差し替え・列の並び)のテストです。
import { describe, expect, it, vi } from 'vitest';
import { createMultiRangeSelectionController } from './multiRangeSelection';
import { gridActions } from '../model/gridActions';
import { createInitialGridUiState, gridUiReducer } from '../model/gridReducer';
import type { GridUiState, RowModel } from '../model/gridTypes.unbound';

type Row = { id: string };

const rowModelOf = (rows: Row[]): RowModel<Row> =>
  ({
    getRowCount: () => rows.length,
    getRow: (index: number) => rows[index],
    getRowKey: (index: number) => rows[index]?.id ?? index,
  }) as unknown as RowModel<Row>;

const cellRange = (r0: number, c0: number, r1: number, c1: number) =>
  ({ type: 'cell', range: { start: { row: r0, col: c0 }, end: { row: r1, col: c1 } } }) as const;

const setup = () => {
  let state: GridUiState = gridUiReducer(
    createInitialGridUiState(),
    gridActions.setSelectionRanges([cellRange(0, 0, 1, 0), cellRange(3, 1, 4, 1)]),
  );
  const dispatch = vi.fn((action) => {
    state = gridUiReducer(state, action);
  });
  const controller = createMultiRangeSelectionController<Row>();
  const update = (rows: Row[], columnKeys: string[], enabled = true) =>
    controller.update({
      enabled,
      extraSelections: state.extraSelections,
      rowModel: rowModelOf(rows),
      columnKeys,
      getUiState: () => state,
      dispatch,
    });
  return { update, dispatch, getState: () => state };
};

const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));

describe('足した範囲の見張り', () => {
  it('行の書き込み(キーが同じ行)では外さない', () => {
    const { update, dispatch } = setup();
    update(rows, ['x', 'y']);
    update(rows.map((row) => ({ ...row })), ['x', 'y']);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('範囲の端の行のキーが変わったら足した範囲を外し、最後の範囲は残す', () => {
    const { update, getState } = setup();
    update(rows, ['x', 'y']);
    update([rows[1]!, rows[0]!, ...rows.slice(2)], ['x', 'y']);
    expect(getState().extraSelections).toBeUndefined();
    expect(getState().selection).toEqual(cellRange(3, 1, 4, 1));
  });

  it('列の並びが変わったら外す', () => {
    const { update, getState } = setup();
    update(rows, ['x', 'y']);
    update(rows, ['y', 'x']);
    expect(getState().extraSelections).toBeUndefined();
  });

  it('範囲の外の行の変化では外さない', () => {
    const { update, dispatch } = setup();
    update(rows, ['x', 'y']);
    update([...rows.slice(0, 2), { id: 'c2' }, ...rows.slice(3)], ['x', 'y']);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('multiRangeSelection を false にしたら足した範囲を外す', () => {
    const { update, getState } = setup();
    update(rows, ['x', 'y']);
    update(rows, ['x', 'y'], false);
    expect(getState().extraSelections).toBeUndefined();
    expect(getState().selection).toEqual(cellRange(3, 1, 4, 1));
  });
});