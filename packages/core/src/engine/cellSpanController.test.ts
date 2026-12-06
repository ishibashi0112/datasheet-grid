import { describe, expect, it } from 'vitest';
import type { GridColumn, GridUiState, RowModel } from '../model/gridTypes.unbound';
import { createInitialGridUiState } from '../model/gridReducer';
import { createCellSpanController } from './cellSpanController';

type Row = { id: number; dept: string; team: string; name: string; note: string };

const makeRows = (): Row[] => [
  { id: 1, dept: '営業', team: 'A', name: '佐藤', note: '' },
  { id: 2, dept: '営業', team: 'A', name: '鈴木', note: '' },
  { id: 3, dept: '営業', team: 'B', name: '高橋', note: '' },
  { id: 4, dept: '開発', team: 'C', name: '田中', note: 'x' },
  { id: 5, dept: '開発', team: 'C', name: '伊藤', note: 'y' },
];

const modelOf = (rows: Row[], order?: number[]): RowModel<Row> => {
  const view = order ?? rows.map((_, index) => index);
  return {
    getRowCount: () => view.length,
    getRow: (index) => rows[view[index]],
    getSourceIndex: (index) => view[index],
    getRowKey: (index) => rows[view[index]]?.id ?? index,
  };
};

const columns: GridColumn<Row>[] = [
  { key: 'dept', title: '部署', width: 100, spanRows: true },
  { key: 'team', title: 'チーム', width: 100, spanRows: true },
  { key: 'name', title: '名前', width: 100, colSpan: ({ row }) => (row.id === 4 ? 2 : 1) },
  { key: 'note', title: 'メモ', width: 100 },
];

const setup = (rows = makeRows(), order?: number[]) => {
  const controller = createCellSpanController<Row>();
  const index = controller.resolve({ enabled: true, rowModel: modelOf(rows, order), columns });
  controller.update({ index });
  return { controller, index, rows };
};

const state = (patch: Partial<GridUiState>): GridUiState => ({ ...createInitialGridUiState(), ...patch });

describe('cellSpanController.resolve', () => {
  it('入力が同じなら同じ表、止めているか結合の列が無ければ何もしない表', () => {
    const controller = createCellSpanController<Row>();
    const rowModel = modelOf(makeRows());
    const inputs = { enabled: true, rowModel, columns };
    const first = controller.resolve(inputs);
    expect(controller.resolve({ ...inputs })).toBe(first);
    expect(first.active).toBe(true);
    expect(controller.resolve({ ...inputs, enabled: false }).active).toBe(false);
    const plainColumns: GridColumn<Row>[] = columns.map((column) => ({ ...column, spanRows: undefined, colSpan: undefined }));
    expect(controller.resolve({ enabled: true, rowModel, columns: plainColumns }).active).toBe(false);
  });
});

describe('cellSpanController.followState', () => {
  it('範囲の選択を結合を含むように広げる', () => {
    const { controller } = setup();
    const previous = state({});
    const next = state({ selection: { type: 'cell', range: { start: { row: 1, col: 0 }, end: { row: 1, col: 0 } } } });
    const followed = controller.followState(previous, next);
    expect(followed.selection).toEqual({ type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 2, col: 0 } } });
  });

  it('隠れたセルのアクティブセルは左上へ寄せ、入ったセルを覚える', () => {
    const { controller } = setup();
    const followed = controller.followState(state({ activeCell: { row: 0, col: 1 } }), state({ activeCell: { row: 1, col: 0 } }));
    expect(followed.activeCell).toEqual({ row: 0, col: 0 });
    expect(controller.entryFor({ row: 0, col: 0 })).toEqual({ row: 1, col: 0 });
    // 結合の外へ出たら忘れる。
    controller.followState(followed, state({ activeCell: { row: 3, col: 3 } }));
    expect(controller.entryFor({ row: 0, col: 0 })).toBeNull();
  });

  it('横の結合の右の列は左へ寄せる・寄せた結果が前と同じなら前の state', () => {
    const { controller } = setup();
    const previous = state({ activeCell: { row: 3, col: 2 } });
    const followed = controller.followState(previous, { ...previous, activeCell: { row: 3, col: 3 } });
    expect(followed).toBe(previous);
  });

  it('編集するセルも左上へ寄せる', () => {
    const { controller } = setup();
    const followed = controller.followState(state({}), state({ activeCell: { row: 2, col: 0 }, editingCell: { row: 2, col: 0 } }));
    expect(followed.editingCell).toEqual({ row: 0, col: 0 });
    expect(followed.activeCell).toEqual({ row: 0, col: 0 });
  });
});

describe('cellSpanController.reconcileWrites', () => {
  it('縦の結合の左上を書いたら結合のすべての行へ同じ値', () => {
    const { controller, rows } = setup();
    const next = rows.slice();
    next[0] = { ...rows[0], dept: '総務' };
    const out = controller.reconcileWrites(rows, next);
    expect(out.map((row) => row.dept)).toEqual(['総務', '総務', '総務', '開発', '開発']);
    // ほかの列はそのまま。
    expect(out[1].team).toBe('A');
    expect(out[3]).toBe(rows[3]);
  });

  it('隠れたセルへ来た値は捨てる(縦の 2 行目以降・横の右の列)', () => {
    const { controller, rows } = setup();
    const next = rows.slice();
    next[1] = { ...rows[1], dept: '総務', name: '鈴木2' };
    next[3] = { ...rows[3], note: 'z' };
    const out = controller.reconcileWrites(rows, next);
    expect(out[1].dept).toBe('営業');
    // 結合に入らないセルの変更は残す。
    expect(out[1].name).toBe('鈴木2');
    expect(out[3].note).toBe('x');
  });

  it('並べ替えた表でも元の行の番号で書く・何も直さなければ同じ配列', () => {
    const rows = makeRows();
    const { controller } = setup(rows, [3, 4, 0, 1, 2]);
    const next = rows.slice();
    next[3] = { ...rows[3], dept: '人事' };
    const out = controller.reconcileWrites(rows, next);
    expect(out.map((row) => row.dept)).toEqual(['営業', '営業', '営業', '人事', '人事']);
    const plain = rows.slice();
    plain[2] = { ...rows[2], name: '高橋2' };
    expect(controller.reconcileWrites(rows, plain)).toBe(plain);
  });

  it('左上を空にしたら結合のすべての行を空にする(Delete)', () => {
    const { controller, rows } = setup();
    const next = rows.slice();
    next[3] = { ...rows[3], team: '' };
    const out = controller.reconcileWrites(rows, next);
    expect(out[3].team).toBe('');
    expect(out[4].team).toBe('');
  });
});
