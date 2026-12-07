// 追加(1.18.0 / 画面で書けるメモ): メモの本体(表・付けられるセル・開く・書く・消す)のテストです。
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCellNotesController, findBodyCellElement, type CellNotesControllerArgs } from './cellNotesController';
import type { GridCellNote, GridColumn, GridLabelRow, RowModel } from '../model/gridTypes.unbound';
import { ROW_DRAG_HANDLE_COLUMN_KEY } from '../logic/rowReorder';

type Row = { id: number; name: string };
const rows: Row[] = [
  { id: 1, name: 'a' },
  { id: 2, name: 'b' },
];
const columns: GridColumn<Row>[] = [
  { key: ROW_DRAG_HANDLE_COLUMN_KEY, title: '', width: 24 },
  { key: 'name', title: '名前', width: 100 },
];
const rowModel: RowModel<Row> = {
  getRowCount: () => rows.length,
  getRow: (i) => rows[i] as Row,
  getSourceIndex: (i) => i,
  getRowKey: (i) => rows[i]?.id ?? i,
};

let frames: FrameRequestCallback[] = [];
beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.push(cb);
    return frames.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const setup = (overrides: Partial<CellNotesControllerArgs<Row>> = {}) => {
  const root = document.createElement('div');
  root.innerHTML =
    '<div class="ssg-body-row" data-row-key="2"><div class="ssg-body-cell" data-ssg-col-key="name"></div></div>';
  document.body.appendChild(root);
  const onCellNotesChange = vi.fn();
  const scrollToCell = vi.fn();
  const notes: GridCellNote[] = [{ rowKey: 1, columnKey: 'name', text: 'メモ' }];
  const controller = createCellNotesController<Row>();
  controller.update({
    active: true,
    notes,
    onCellNotesChange,
    rowModel,
    orderedColumns: columns,
    gridRootRef: { current: root },
    scrollToCell,
    describeCell: (cell) => `A${cell.row + 1}`,
    ...overrides,
  });
  return { controller, onCellNotesChange, scrollToCell, root, notes };
};

describe('cellNotesController', () => {
  it('データの行の値の列だけ(合成列・ラベル行は付けない)。効いていなければ何も無い', () => {
    const { controller } = setup();
    expect(controller.resolveTarget({ row: 0, col: 1 })?.note?.text).toBe('メモ');
    expect(controller.resolveTarget({ row: 1, col: 1 })).toMatchObject({ rowKey: 2, columnKey: 'name', note: undefined });
    expect(controller.resolveTarget({ row: 0, col: 0 })).toBeNull();
    const label = { kind: 'label' } as unknown as GridLabelRow<Row>;
    const withLabel = setup({ rowModel: { ...rowModel, getLabelRow: (i) => (i === 1 ? label : undefined) } });
    expect(withLabel.controller.resolveTarget({ row: 1, col: 1 })).toBeNull();
    const inactive = setup({ active: false });
    expect(inactive.controller.index().active).toBe(false);
    expect(inactive.controller.open({ row: 0, col: 1 })).toBe(false);
  });

  it('書けない表(onCellNotesChange が無い)はメモのあるセルだけ開ける(読むだけ)', () => {
    const { controller } = setup({ onCellNotesChange: undefined });
    expect(controller.isWritable()).toBe(false);
    expect(controller.canOpen({ row: 0, col: 1 })).toBe(true);
    expect(controller.canOpen({ row: 1, col: 1 })).toBe(false);
    expect(controller.open({ row: 0, col: 1 })).toBe(true);
    frames.shift()?.(0);
    expect(controller.editor.getSnapshot().target).toMatchObject({ readOnly: true, original: 'メモ', cellLabel: 'A1' });
  });

  it('開くとセルを見える所へ動かし、次のフレームでセルの右に出す。保存で onCellNotesChange(add)', () => {
    const { controller, onCellNotesChange, scrollToCell, root } = setup();
    const cell = root.querySelector<HTMLElement>('.ssg-body-cell')!;
    cell.getBoundingClientRect = () => ({ left: 10, top: 20, right: 110, bottom: 44, width: 100, height: 24 }) as DOMRect;
    expect(findBodyCellElement(root, 2, 'name')).toBe(cell);
    expect(controller.open({ row: 1, col: 1 })).toBe(true);
    expect(scrollToCell).toHaveBeenCalledWith({ row: 1, col: 1 });
    expect(controller.editor.getSnapshot().target).toBeNull();
    frames.shift()?.(0);
    expect(controller.editor.getSnapshot().layout).toMatchObject({ left: 114, top: 20 });
    const input = document.createElement('textarea');
    input.value = '新しいメモ';
    controller.editor.inputRef.current = input;
    controller.editor.save();
    expect(onCellNotesChange).toHaveBeenCalledWith(
      [
        { rowKey: 1, columnKey: 'name', text: 'メモ' },
        { rowKey: 2, columnKey: 'name', text: '新しいメモ' },
      ],
      expect.objectContaining({ type: 'add', rowKey: 2, columnKey: 'name' }),
    );
  });

  it('開くまでの間(セルを描くのを待つフレーム)にグリッドで打った文字はグリッドへ渡さず、メモの文へ(MN6-01)', () => {
    const { controller, onCellNotesChange, root } = setup();
    const gridKeys = vi.fn();
    root.addEventListener('keydown', gridKeys);
    expect(controller.open({ row: 1, col: 1 })).toBe(true);
    for (const key of ['o', 'k']) {
      root.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    }
    expect(gridKeys).not.toHaveBeenCalled();
    frames.shift()?.(0);
    const input = document.createElement('textarea');
    document.body.appendChild(input);
    controller.editor.inputRef.current = input;
    controller.editor.panelRef.current = document.createElement('div');
    controller.editor.panelMounted();
    frames.shift()?.(0);
    expect(input.value).toBe('ok');
    controller.editor.save();
    expect(onCellNotesChange).toHaveBeenCalledWith(expect.any(Array), expect.objectContaining({ type: 'add', rowKey: 2 }));
    // 閉じた後はグリッドのキー。
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true, cancelable: true }));
    expect(gridKeys).toHaveBeenCalledTimes(1);
  });

  it('開いている間にそのセルの位置の行が変わったら(外からの並べ替え・絞り込み)、書いた文を保存して閉じる(MN4-02)', async () => {
    const { controller, onCellNotesChange, notes, scrollToCell, root } = setup();
    expect(controller.open({ row: 1, col: 1 })).toBe(true);
    frames.shift()?.(0);
    const input = document.createElement('textarea');
    input.value = '書きかけ';
    controller.editor.inputRef.current = input;
    // 同じ行のまま描き直しても閉じない。
    controller.update({
      active: true,
      notes,
      onCellNotesChange,
      rowModel,
      orderedColumns: columns,
      gridRootRef: { current: root },
      scrollToCell,
      describeCell: (cell) => `A${cell.row + 1}`,
    });
    await Promise.resolve();
    expect(controller.editor.isOpen()).toBe(true);
    // 並べ替えで 2 行目に別の行。
    const reversed: Row[] = [...rows].reverse();
    controller.update({
      active: true,
      notes,
      onCellNotesChange,
      rowModel: { ...rowModel, getRow: (i) => reversed[i] as Row, getRowKey: (i) => reversed[i]?.id ?? i },
      orderedColumns: columns,
      gridRootRef: { current: root },
      scrollToCell,
      describeCell: (cell) => `A${cell.row + 1}`,
    });
    await Promise.resolve();
    expect(controller.editor.isOpen()).toBe(false);
    expect(onCellNotesChange).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: 'add', rowKey: 2, columnKey: 'name' }),
    );
  });

  it('消すと delete。読み取り専用のメモは消さない', () => {
    const { controller, onCellNotesChange } = setup();
    controller.remove({ row: 0, col: 1 });
    expect(onCellNotesChange).toHaveBeenCalledWith([], expect.objectContaining({ type: 'delete' }));
    const readOnly = setup({ notes: [{ rowKey: 1, columnKey: 'name', text: 'x', readOnly: true }] });
    readOnly.controller.remove({ row: 0, col: 1 });
    expect(readOnly.onCellNotesChange).not.toHaveBeenCalled();
  });

  it('結合のセルは左上のセルのキー', () => {
    const { controller } = setup({ toSpanAnchor: (cell) => (cell.row === 1 ? { row: 0, col: cell.col } : cell) });
    expect(controller.resolveTarget({ row: 1, col: 1 })).toMatchObject({ rowKey: 1, cell: { row: 0, col: 1 } });
  });
});