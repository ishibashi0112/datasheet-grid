// 1.19.0 / 複数の範囲(multiRangeSelection): 足した範囲のコピー・切り取り・貼り付けのテストです。
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClipboardController, type ClipboardControllerArgs } from './clipboardController';
import { createInitialGridUiState, gridUiReducer } from '../model/gridReducer';
import { gridActions, type GridUiAction } from '../model/gridActions';
import { multiRangeSelectionCore } from '../engine/multiRangeSelection';
import type { GridColumn, GridSelection, GridUiState, RowModel } from '../model/gridTypes.unbound';

type Row = { id: number; a: string; b: string; c: string; n: number | null };
const columns: GridColumn<Row>[] = [
  { key: 'a', title: 'A', width: 80 },
  { key: 'b', title: 'B', width: 80 },
  { key: 'c', title: 'C', width: 80, editable: false },
  { key: 'n', title: 'N', width: 80, editor: { type: 'number' } },
];
const rows: Row[] = Array.from({ length: 5 }, (_, i) => ({ id: i, a: `a${i}`, b: `b${i}`, c: `c${i}`, n: i }));
const rowModel: RowModel<Row> = {
  getRowCount: () => rows.length,
  getRow: (i) => rows[i],
  getSourceIndex: (i) => i,
  getRowKey: (i) => rows[i]?.id ?? i,
};

const cellRange = (r0: number, c0: number, r1: number, c1: number): NonNullable<GridSelection> => ({
  type: 'cell',
  range: { start: { row: r0, col: c0 }, end: { row: r1, col: c1 } },
});

const stateWith = (...ranges: NonNullable<GridSelection>[]): GridUiState =>
  gridUiReducer(createInitialGridUiState(), gridActions.setSelectionRanges(ranges));

let writeText: ReturnType<typeof vi.fn>;
beforeEach(() => {
  writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterEach(() => {
  vi.restoreAllMocks();
});

const setup = (uiState: GridUiState, overrides: Partial<ClipboardControllerArgs<Row>> = {}) => {
  const dispatch = vi.fn<(a: GridUiAction) => void>();
  const onRowsChange = vi.fn<(next: Row[]) => void>();
  const onCopied = vi.fn();
  const onMultiRangeUnavailable = vi.fn();
  const controller = createClipboardController<Row>();
  controller.update({
    rows,
    rowModel,
    visibleColumns: columns,
    uiState,
    readOnly: false,
    canEditCell: undefined,
    onRowsChange,
    dispatch,
    onCopied,
    multiRange: multiRangeSelectionCore,
    onMultiRangeUnavailable,
    ...overrides,
  });
  return { controller, dispatch, onRowsChange, onCopied, onMultiRangeUnavailable };
};

const pasteEvent = (text: string) => ({
  clipboardData: { getData: () => text },
  preventDefault: vi.fn(),
  target: null,
});

describe('複数の範囲のコピー', () => {
  it('同じ行の範囲は左から列をつなぐ(範囲の間の列は出さない)', async () => {
    const { controller, onCopied } = setup(stateWith(cellRange(1, 3, 2, 3), cellRange(1, 0, 2, 0)));
    await controller.handleCopy();
    expect(writeText).toHaveBeenCalledWith('a1\t1\na2\t2');
    expect(onCopied).toHaveBeenCalledWith(cellRange(1, 0, 2, 0), undefined, [cellRange(1, 3, 2, 3), cellRange(1, 0, 2, 0)]);
  });

  it('同じ列の範囲は上から行をつなぐ', async () => {
    const { controller } = setup(stateWith(cellRange(3, 1, 4, 1), cellRange(0, 1, 0, 1)));
    await controller.handleCopy();
    expect(writeText).toHaveBeenCalledWith('b0\nb3\nb4');
  });

  it('見出しつきのコピーはつないだ列の見出し', async () => {
    const { controller } = setup(stateWith(cellRange(0, 0, 0, 0), cellRange(0, 2, 0, 2)), { copyHeaders: true });
    await controller.handleCopy();
    expect(writeText).toHaveBeenCalledWith('A\tC\na0\tc0');
  });

  it('つなげない範囲・切り取りは案内だけでクリップボードと点線は変えない', async () => {
    const mixed = setup(stateWith(cellRange(0, 0, 1, 1), cellRange(3, 2, 4, 3)));
    await mixed.controller.handleCopy();
    expect(writeText).not.toHaveBeenCalled();
    expect(mixed.onCopied).not.toHaveBeenCalled();
    expect(mixed.onMultiRangeUnavailable).toHaveBeenCalledWith('copy');

    const cut = setup(stateWith(cellRange(0, 0, 0, 0), cellRange(0, 1, 0, 1)));
    await cut.controller.handleCut();
    expect(writeText).not.toHaveBeenCalled();
    expect(cut.onMultiRangeUnavailable).toHaveBeenCalledWith('cut');
  });

  it('機能が無ければ最後の範囲だけ(今までどおり)', async () => {
    const { controller } = setup(stateWith(cellRange(0, 0, 0, 0), cellRange(2, 1, 2, 1)), { multiRange: undefined });
    await controller.handleCopy();
    expect(writeText).toHaveBeenCalledWith('b2');
  });

  it('右クリックのメニューの範囲(scope)を渡したらその範囲だけ', async () => {
    const { controller } = setup(stateWith(cellRange(0, 0, 0, 0), cellRange(2, 1, 2, 1)));
    await controller.handleCopy({ selection: cellRange(4, 0, 4, 0), activeCell: { row: 4, col: 0 } });
    expect(writeText).toHaveBeenCalledWith('a4');
  });
});

describe('複数の範囲の貼り付け', () => {
  it('1 つのセルのコピーはすべての範囲へ書き、書けないセルは知らせる(選択は変えない)', () => {
    const onPasteSkipped = vi.fn();
    const { controller, onRowsChange, dispatch } = setup(stateWith(cellRange(0, 0, 1, 0), cellRange(3, 1, 3, 2)), {
      onPasteSkipped,
    });
    const event = pasteEvent('X');
    controller.handlePaste(event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(onRowsChange).toHaveBeenCalledTimes(1);
    const next = onRowsChange.mock.calls[0]![0];
    expect(next.map((row) => [row.a, row.b, row.c])).toEqual([
      ['X', 'b0', 'c0'],
      ['X', 'b1', 'c1'],
      ['a2', 'b2', 'c2'],
      ['a3', 'X', 'c3'],
      ['a4', 'b4', 'c4'],
    ]);
    expect(next[4]).toBe(rows[4]);
    expect(dispatch).not.toHaveBeenCalled();
    expect(onPasteSkipped).toHaveBeenCalledWith({
      cells: [expect.objectContaining({ rowIndex: 3, columnKey: 'c', text: 'X', reason: 'readOnly' })],
    });
  });

  it('列のパーサで読む(数の列は数)', () => {
    const { controller, onRowsChange } = setup(stateWith(cellRange(0, 3, 0, 3), cellRange(2, 3, 2, 3)));
    controller.handlePaste(pasteEvent('１２'));
    const next = onRowsChange.mock.calls[0]![0];
    expect(next[0]!.n).toBe(12);
    expect(next[2]!.n).toBe(12);
  });

  it('2 セル以上のコピー・範囲いっぱいにしない表は案内だけ', () => {
    const many = setup(stateWith(cellRange(0, 0, 0, 0), cellRange(2, 0, 2, 0)));
    many.controller.handlePaste(pasteEvent('x\ty'));
    expect(many.onRowsChange).not.toHaveBeenCalled();
    expect(many.onMultiRangeUnavailable).toHaveBeenCalledWith('paste');

    const noFill = setup(stateWith(cellRange(0, 0, 0, 0), cellRange(2, 0, 2, 0)), { pasteFillsSelection: false });
    noFill.controller.handlePaste(pasteEvent('x'));
    expect(noFill.onRowsChange).not.toHaveBeenCalled();
    expect(noFill.onMultiRangeUnavailable).toHaveBeenCalledWith('paste');
  });

  it('serverSide は 1 回の書き戻し(重なったセルは 1 回)', () => {
    const applyServerSideCellEdits = vi.fn(() => 1);
    const { controller } = setup(stateWith(cellRange(0, 0, 1, 1), cellRange(1, 1, 2, 1)), {
      onRowsChange: undefined,
      applyServerSideCellEdits,
    });
    controller.handlePaste(pasteEvent('Z'));
    expect(applyServerSideCellEdits).toHaveBeenCalledTimes(1);
    const edits = (applyServerSideCellEdits.mock.calls[0] as unknown as [{ viewIndex: number; column: GridColumn<Row> }[]])[0];
    expect(edits.map((edit) => `${edit.viewIndex}:${edit.column.key}`)).toEqual(['0:a', '0:b', '1:a', '1:b', '2:b']);
  });
});
