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

  // 追加(1.19.0 / 複数の範囲。別視点の見直し QA-2): 足した範囲も結合まで広げる(selectRanges で結合の途中を指したとき)。
  it('足した範囲(extraSelections)のセルの範囲も結合を含むように広げ、変わらなければ同じ配列', () => {
    const { controller } = setup();
    const extra = { type: 'cell' as const, range: { start: { row: 1, col: 0 }, end: { row: 1, col: 0 } } };
    const plain = { type: 'cell' as const, range: { start: { row: 0, col: 3 }, end: { row: 1, col: 3 } } };
    const columnRange = { type: 'col' as const, startCol: 0, endCol: 0 };
    const next = state({
      extraSelections: [extra, plain, columnRange],
      selection: { type: 'cell', range: { start: { row: 4, col: 3 }, end: { row: 4, col: 3 } } },
    });
    const followed = controller.followState(state({}), next);
    expect(followed.extraSelections).toEqual([
      { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 2, col: 0 } } },
      plain,
      columnRange,
    ]);
    expect(followed.extraSelections?.[1]).toBe(plain);
    const settled = { ...followed };
    expect(controller.followState(state({}), settled).extraSelections).toBe(settled.extraSelections);
    expect(controller.refollow(settled).extraSelections).toBe(settled.extraSelections);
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


describe('cellSpanController(別視点のレビューの修正)', () => {
  it('縦の結合のほかの行へ写すのは、そのセルが編集できて検査で拒まれない行だけ(H2)', () => {
    const { controller, rows } = setup();
    const next = rows.slice();
    next[0] = { ...rows[0], dept: '総務' };
    const out = controller.reconcileWrites(rows, next, {
      // 2 行目(id 2)は編集できない。
      canEditCell: (_rowIndex, _colIndex, row) => row.id !== 2,
    });
    expect(out.map((row) => row.dept)).toEqual(['総務', '営業', '総務', '開発', '開発']);
    const rejected = controller.reconcileWrites(rows, next, {
      // 3 行目(id 3)は検査で拒まれる(reject)。
      canEditCell: undefined,
    });
    expect(rejected.map((row) => row.dept)).toEqual(['総務', '総務', '総務', '開発', '開発']);
    const rejectColumns: GridColumn<Row>[] = columns.map((column) =>
      column.key === 'dept'
        ? { ...column, validationMode: 'reject', validate: ({ value, row }) => (row.id === 3 && value === '総務' ? 'だめ' : true) }
        : column,
    );
    const guarded = createCellSpanController<Row>();
    guarded.update({ index: guarded.resolve({ enabled: true, rowModel: modelOf(rows), columns: rejectColumns }) });
    expect(guarded.reconcileWrites(rows, next, {}).map((row) => row.dept)).toEqual(['総務', '総務', '営業', '開発', '開発']);
  });

  it('readOnly のときは写さない(左上だけの書き込みは結合を分ける)', () => {
    const { controller, rows } = setup();
    const next = rows.slice();
    next[0] = { ...rows[0], dept: '総務' };
    expect(controller.reconcileWrites(rows, next, { readOnly: true }).map((row) => row.dept)).toEqual([
      '総務',
      '営業',
      '営業',
      '開発',
      '開発',
    ]);
  });

  it('Shift で広げた範囲は広げる前の起点から広げ直す(起点が結合の端へずれていかない。M2)', () => {
    const { controller } = setup();
    // 起点はメモの列の 2 行目(id 2)。左へ 2 列広げるとチームの結合(0〜1 行)で 0〜1 行に広がる。
    const start = { row: 1, col: 3 };
    const first = controller.followState(
      state({ activeCell: start }),
      state({ activeCell: start, selection: { type: 'cell', range: { start, end: { row: 1, col: 1 } } } }),
    );
    expect(first.selection).toEqual({ type: 'cell', range: { start: { row: 0, col: 3 }, end: { row: 1, col: 1 } } });
    const expandedStart = first.selection?.type === 'cell' ? first.selection.range.start : start;
    expect(controller.rawStart(expandedStart)).toEqual(start);
    // reducer が起点のオブジェクトをそのまま持ち越して右へ縮めたら、広げる前の起点から広げ直す(1 行に戻る)。
    const shrunk = controller.followState(first, {
      ...first,
      selection: { type: 'cell', range: { start: expandedStart, end: { row: 1, col: 3 } } },
    });
    expect(shrunk.selection).toEqual({ type: 'cell', range: { start: { row: 1, col: 3 }, end: { row: 1, col: 3 } } });
    // 新しく押した起点(別のオブジェクト)は、同じ座標でもそのまま。
    const clicked = { row: 0, col: 3 };
    const fresh = controller.followState(first, {
      ...first,
      selection: { type: 'cell', range: { start: clicked, end: clicked } },
    });
    expect(fresh.selection).toEqual({ type: 'cell', range: { start: clicked, end: clicked } });
  });

  it('resolveFull は展開行を開いた行の下で結合を切る(検索の数え方を画面とそろえる)', () => {
    const { controller, rows } = setup();
    const full = modelOf(rows.slice());
    expect(controller.resolveFull(full, null).getSpan(0, 0)).toEqual({ top: 0, bottom: 2, left: 0, right: 0 });
    expect(controller.resolveFull(full, null, new Set([2])).getSpan(0, 0)).toEqual({ top: 0, bottom: 1, left: 0, right: 0 });
    // ページの行の数で切る。
    expect(controller.resolveFull(full, 2).getSpan(0, 0)).toEqual({ top: 0, bottom: 1, left: 0, right: 0 });
  });
});

describe('実アプリの点検の修正', () => {
  it('隠れたセルだけへの書き込み(戻すと何も変わらない)は前の配列を返す(CS6-01)', () => {
    const { controller, rows } = setup();
    const next = rows.slice();
    next[1] = { ...rows[1], dept: '' };
    expect(controller.reconcileWrites(rows, next)).toBe(rows);
  });

  it('表が替わったら寄せ直しの action を送り、refollow は隠れたアクティブセルを左上へ・範囲を広げる(CS6-01)', () => {
    const rows = makeRows();
    const controller = createCellSpanController<Row>();
    const actions: unknown[] = [];
    const dispatch = (action: unknown) => {
      actions.push(action);
    };
    const first = controller.resolve({ enabled: true, rowModel: modelOf(rows), columns });
    controller.update({ index: first, dispatch });
    expect(actions).toEqual([{ type: 'cellSpan/follow' }]);
    controller.update({ index: first, dispatch });
    expect(actions).toHaveLength(1);
    // 4 行目(開発)を営業に変えると、営業の結合が 0〜3 行目に伸びる。
    const merged = rows.slice();
    merged[3] = { ...rows[3], dept: '営業' };
    const second = controller.resolve({ enabled: true, rowModel: modelOf(merged), columns });
    controller.update({ index: second, dispatch });
    expect(actions).toHaveLength(2);
    const before = state({
      activeCell: { row: 3, col: 0 },
      selection: { type: 'cell', range: { start: { row: 3, col: 0 }, end: { row: 3, col: 0 } } },
    });
    const after = controller.refollow(before);
    expect(after.activeCell).toEqual({ row: 0, col: 0 });
    expect(after.selection).toEqual({ type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 3, col: 0 } } });
    // 寄せる所が無ければ同じ state。
    expect(controller.refollow(after)).toBe(after);
    // 編集中は動かさない。
    const editing = { ...before, editingCell: { row: 3, col: 0 } };
    expect(controller.refollow(editing).activeCell).toEqual({ row: 3, col: 0 });
  });

  it('木の列に書いた結合と serverSide を開発時に知らせる(CS3-04)', () => {
    const controller = createCellSpanController<Row>();
    expect(controller.warnings({ isServerSide: false, columns })).toEqual([]);
    expect(controller.warnings({ isServerSide: false, columns, treeColumnKey: 'note' })).toEqual([]);
    expect(controller.warnings({ isServerSide: false, columns, treeColumnKey: 'dept' }).map((warning) => warning.id)).toEqual([
      'cellSpan:treeColumn',
    ]);
    expect(controller.warnings({ isServerSide: false, columns, treeColumnKey: 'name' }).map((warning) => warning.id)).toEqual([
      'cellSpan:treeColumn',
    ]);
    expect(controller.warnings({ isServerSide: true, columns, treeColumnKey: 'dept' }).map((warning) => warning.id)).toEqual([
      'cellSpan:serverSide',
    ]);
  });
});