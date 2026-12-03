// 追加(1.13.0 / 範囲の飾り): キーから枠を求める純粋な関数のテストです。
import { describe, expect, it } from 'vitest';
import {
  createRangeDecorationRowIndex,
  createRangeDecorationsMemo,
  groupConsecutive,
  isSameRangeDecorations,
  resolveRangeDecorationFrames,
  resolveRangeDecorationLabelsAt,
  type RangeDecorationFrameInputs,
} from './rangeDecorations';
import { buildGridPaneLayout } from './geometry';
import { createDetailRowMetrics, createUniformRowMetrics } from './verticalGeometry';
import type { GridColumn, GridRangeDecoration, RowModel } from '../model/gridTypes.unbound';

type Row = { id: string };
// 左固定 1 列(60px)+ 中央 3 列(100 / 80 / 70px。c2 は数値 = 右寄せ)+ 右固定 1 列(50px)。
const ordered: GridColumn<Row>[] = [
  { key: 'l', title: 'L', width: 60, pinned: 'left' },
  { key: 'c1', title: 'C1', width: 100 },
  { key: 'c2', title: 'C2', width: 80, align: 'right' },
  { key: 'c3', title: 'C3', width: 70 },
  { key: 'r', title: 'R', width: 50, pinned: 'right' },
];
const layout = buildGridPaneLayout(ordered, {});

const makeModel = (keys: readonly string[], extra?: Partial<RowModel<Row>>): RowModel<Row> => ({
  getRowCount: () => keys.length,
  getRow: (index) => ({ id: keys[index]! }),
  getSourceIndex: (index) => index,
  getRowKey: (index) => keys[index]!,
  ...extra,
});

const keys = Array.from({ length: 20 }, (_, i) => `k${i}`);
const inputs = (over?: Partial<RangeDecorationFrameInputs<Row>>): RangeDecorationFrameInputs<Row> => ({
  paneLayout: layout,
  rowModel: makeModel(keys),
  windowFirstRow: 0,
  windowLastRow: 19,
  rowMetrics: createUniformRowMetrics(20, 30),
  detailActive: false,
  detailExtras: [],
  ...over,
});

const deco = (over: Partial<GridRangeDecoration>): GridRangeDecoration => ({
  id: 'd',
  rowKeys: ['k2'],
  columnKeys: ['c1'],
  ...over,
});

describe('groupConsecutive', () => {
  it('続いた番号を塊にまとめ、同じ番号は 1 つに', () => {
    expect(groupConsecutive([1, 2, 3, 5, 6, 9])).toEqual([
      { start: 1, end: 3 },
      { start: 5, end: 6 },
      { start: 9, end: 9 },
    ]);
    expect(groupConsecutive([2, 2, 3])).toEqual([{ start: 2, end: 3 }]);
    expect(groupConsecutive([])).toEqual([]);
  });
});

describe('resolveRangeDecorationFrames', () => {
  it('1 つのセル: そのペインのローカル矩形と名札', () => {
    const frames = resolveRangeDecorationFrames([deco({ label: '田中', color: '#c2410c' })], inputs(), createRangeDecorationRowIndex());
    expect(frames.left).toEqual([]);
    expect(frames.right).toEqual([]);
    expect(frames.center).toHaveLength(1);
    const [frame] = frames.center;
    expect(frame!.rect).toEqual({ left: 0, top: 60, width: 100, height: 30 });
    expect(frame!.color).toBe('#c2410c');
    expect(frame!.label).toEqual({ text: '田中', side: 'right', inside: false });
    expect([frame!.openLeft, frame!.openRight, frame!.openTop, frame!.openBottom]).toEqual([false, false, false, false]);
  });

  it('隣り合う行と列は 1 つの枠、並べ替えで離れた行は枠を分け、名札は最初の枠だけ', () => {
    const model = makeModel(['k0', 'k1', 'k5', 'k2', 'k3', 'k4']);
    const frames = resolveRangeDecorationFrames(
      [deco({ rowKeys: ['k2', 'k3', 'k5'], columnKeys: ['c1', 'c2'], label: 'AI' })],
      inputs({ rowModel: model, windowLastRow: 5, rowMetrics: createUniformRowMetrics(6, 30) }),
      createRangeDecorationRowIndex(),
    );
    // k5 = ビューの 2 行目、k2 / k3 = 3〜4 行目 → 2..4 は続いているので 1 つの枠。
    expect(frames.center.map((f) => f.rect)).toEqual([{ left: 0, top: 60, width: 180, height: 90 }]);
    const sorted = makeModel(['k2', 'k0', 'k3', 'k1', 'k5', 'k4']);
    const split = resolveRangeDecorationFrames(
      [deco({ rowKeys: ['k2', 'k3', 'k5'], columnKeys: ['c1', 'c2'], label: 'AI' })],
      inputs({ rowModel: sorted, windowLastRow: 5, rowMetrics: createUniformRowMetrics(6, 30) }),
      createRangeDecorationRowIndex(),
    );
    expect(split.center.map((f) => f.rect.top)).toEqual([0, 60, 120]);
    expect(split.center.map((f) => f.label?.text ?? null)).toEqual(['AI', null, null]);
    // 一番上の行の名札は枠の内側。
    expect(split.center[0]!.label!.inside).toBe(true);
  });

  it('離れた列は枠を分ける', () => {
    const frames = resolveRangeDecorationFrames([deco({ columnKeys: ['c1', 'c3'] })], inputs(), createRangeDecorationRowIndex());
    expect(frames.center.map((f) => f.rect)).toEqual([
      { left: 0, top: 60, width: 100, height: 30 },
      { left: 180, top: 60, width: 70, height: 30 },
    ]);
  });

  it('固定列をまたぐ枠はペインごとに分け、境目の線は引かない', () => {
    const frames = resolveRangeDecorationFrames(
      [deco({ columnKeys: ['l', 'c1', 'c2', 'c3', 'r'] })],
      inputs(),
      createRangeDecorationRowIndex(),
    );
    expect(frames.left.map((f) => [f.openLeft, f.openRight])).toEqual([[false, true]]);
    expect(frames.center.map((f) => [f.openLeft, f.openRight])).toEqual([[true, true]]);
    expect(frames.right.map((f) => [f.openLeft, f.openRight])).toEqual([[true, false]]);
    // 中央の端の列を含まないときはつながらない。
    const gap = resolveRangeDecorationFrames([deco({ columnKeys: ['l', 'c2'] })], inputs(), createRangeDecorationRowIndex());
    expect(gap.left[0]!.openRight).toBe(false);
    expect(gap.center[0]!.openLeft).toBe(false);
    // 左と右だけ(中央が無い)はつながらない。
    const sides = resolveRangeDecorationFrames([deco({ columnKeys: ['l', 'r'] })], inputs(), createRangeDecorationRowIndex());
    expect(sides.left[0]!.openRight).toBe(false);
    expect(sides.right[0]!.openLeft).toBe(false);
  });

  it('名札の寄せる側: 左端が数値なら左、両端が文字なら右、文字から数値なら左。corner はいつも右', () => {
    const side = (columnKeys: string[], placement?: 'side' | 'corner') =>
      resolveRangeDecorationFrames([deco({ columnKeys, label: 'x' })], inputs({ labelPlacement: placement }), createRangeDecorationRowIndex())
        .center.find((f) => f.label)?.label?.side;
    expect(side(['c2'])).toBe('left');
    expect(side(['c2', 'c3'])).toBe('left');
    expect(side(['c3'])).toBe('right');
    expect(side(['c1', 'c2'])).toBe('left');
    expect(side(['c2'], 'corner')).toBe('right');
  });

  it('名札は寄せる側の端の枠に付く(ペインをまたぐとき)', () => {
    const frames = resolveRangeDecorationFrames([deco({ columnKeys: ['l', 'c1'], label: '佐藤' })], inputs(), createRangeDecorationRowIndex());
    // 両端が文字 → 右 = 中央の枠。
    expect(frames.left[0]!.label).toBeNull();
    expect(frames.center[0]!.label?.side).toBe('right');
  });

  it('表示に無い行・ラベル行・グループ行・列に無いキーは描かない', () => {
    const model = makeModel(['k0', 'k1', 'k2', 'k3'], {
      getLabelRow: (index) => (index === 1 ? ({ kind: 'label' } as never) : undefined),
      getGroupRow: (index) => (index === 3 ? ({ kind: 'group' } as never) : undefined),
    });
    const base = inputs({ rowModel: model, windowLastRow: 3, rowMetrics: createUniformRowMetrics(4, 30) });
    expect(resolveRangeDecorationFrames([deco({ rowKeys: ['k1', 'k3', 'zz'] })], base, createRangeDecorationRowIndex()).center).toEqual([]);
    expect(resolveRangeDecorationFrames([deco({ columnKeys: ['nope'] })], base, createRangeDecorationRowIndex()).center).toEqual([]);
    // 読み込んでいない行(getRow が undefined)も描かない。
    const unloaded = makeModel(['k0', 'k1'], { getRow: () => undefined as never });
    expect(
      resolveRangeDecorationFrames([deco({ rowKeys: ['k0'] })], inputs({ rowModel: unloaded }), createRangeDecorationRowIndex()).center,
    ).toEqual([]);
    // 入力行(行モデルの newRow の位置)も描かない。
    const entry = makeModel(['k0', 'k1', '__new__'], { newRow: { index: 2 } as never });
    const entryFrames = resolveRangeDecorationFrames(
      [deco({ rowKeys: ['k1', '__new__'] })],
      inputs({ rowModel: entry, windowLastRow: 2, rowMetrics: createUniformRowMetrics(3, 30) }),
      createRangeDecorationRowIndex(),
    ).center;
    expect(entryFrames.map((frame) => frame.rect)).toEqual([{ left: 0, top: 30, width: 100, height: 30 }]);
  });

  it('描画窓の外は入れず、窓で切った端は線を引かない。名札は窓で上を切られていない最初の枠', () => {
    const decoration = deco({ rowKeys: ['k3', 'k4', 'k5', 'k6', 'k10'], label: 'x' });
    const frames = resolveRangeDecorationFrames([decoration], inputs({ windowFirstRow: 5, windowLastRow: 12 }), createRangeDecorationRowIndex());
    expect(frames.center.map((f) => [f.rect.top, f.rect.height, f.openTop, f.openBottom])).toEqual([
      [150, 60, true, false],
      [300, 30, false, false],
    ]);
    expect(frames.center.map((f) => f.label?.text ?? null)).toEqual([null, 'x']);
    expect(resolveRangeDecorationFrames([decoration], inputs({ windowFirstRow: 12, windowLastRow: 19 }), createRangeDecorationRowIndex()).center).toEqual([]);
    expect(resolveRangeDecorationFrames([decoration], inputs({ windowFirstRow: 1, windowLastRow: 0 }), createRangeDecorationRowIndex()).center).toEqual([]);
  });

  it('展開行の帯は避けて分ける', () => {
    const base = createUniformRowMetrics(20, 30);
    const extras = [{ index: 2, height: 100 }];
    const metrics = createDetailRowMetrics(base, extras);
    const frames = resolveRangeDecorationFrames(
      [deco({ rowKeys: ['k2', 'k3'] })],
      inputs({ rowMetrics: metrics, detailActive: true, detailExtras: extras }),
      createRangeDecorationRowIndex(),
    );
    expect(frames.center.map((f) => [f.rect.top, f.rect.height])).toEqual([
      [60, 30],
      [190, 30],
    ]);
  });

  it('同じ飾りの枠のキーは位置が変わっても同じ(滑らせる)', () => {
    const a = resolveRangeDecorationFrames([deco({ rowKeys: ['k2'] })], inputs(), createRangeDecorationRowIndex());
    const b = resolveRangeDecorationFrames([deco({ rowKeys: ['k9'] })], inputs(), createRangeDecorationRowIndex());
    expect(a.center[0]!.key).toBe(b.center[0]!.key);
    expect(a.center[0]!.rect.top).not.toBe(b.center[0]!.rect.top);
  });

  it('fill / dashed / 空の色', () => {
    const [frame] = resolveRangeDecorationFrames([deco({ fill: true, lineStyle: 'dashed', color: '' })], inputs(), createRangeDecorationRowIndex()).center;
    expect([frame!.fill, frame!.dashed, frame!.color]).toEqual([true, true, undefined]);
  });
});

describe('createRangeDecorationRowIndex', () => {
  it('前の位置を使い、見つからないキーがあれば表を 1 回だけ通す', () => {
    let reads = 0;
    const order = ['a', 'b', 'c', 'd'];
    const model = makeModel(order, {
      getRowKey: (index) => {
        reads += 1;
        return order[index]!;
      },
    });
    const index = createRangeDecorationRowIndex();
    expect(index.resolve(model, 'c')).toBe(2);
    const afterScan = reads;
    expect(index.resolve(model, 'zz')).toBe(-1);
    expect(index.resolve(model, 'a')).toBe(0);
    // 通した後は表を通し直さない(キャッシュの確かめの 1 回ずつだけ)。
    expect(reads - afterScan).toBeLessThanOrEqual(1);
    // 行モデルが変わったら位置を確かめ直す(並べ替え)。
    const sorted = makeModel(['d', 'c', 'b', 'a']);
    expect(index.resolve(sorted, 'a')).toBe(3);
    expect(index.resolve(sorted, 'd')).toBe(0);
  });
});

describe('中身で比べる', () => {
  it('isSameRangeDecorations と memo', () => {
    const a = [deco({ rowKeys: ['k1', 'k2'], label: 'x' })];
    const b = [deco({ rowKeys: ['k1', 'k2'], label: 'x' })];
    expect(isSameRangeDecorations(a, b)).toBe(true);
    expect(isSameRangeDecorations(a, [deco({ rowKeys: ['k1'], label: 'x' })])).toBe(false);
    expect(isSameRangeDecorations(a, [deco({ rowKeys: ['k1', 'k2'], label: 'y' })])).toBe(false);
    expect(isSameRangeDecorations(a, [deco({ rowKeys: ['k1', 'k2'], label: 'x', lineStyle: 'solid' })])).toBe(true);
    const memo = createRangeDecorationsMemo();
    const first = memo(a);
    expect(memo(b)).toBe(first);
    expect(memo(undefined)).toEqual([]);
    expect(memo([])).toBe(memo(undefined));
  });

  it('resolveRangeDecorationLabelsAt: セルに掛かる飾りの名札(表示の順)', () => {
    const list = [
      deco({ id: 'a', rowKeys: ['k1'], columnKeys: ['c1'], label: '田中' }),
      deco({ id: 'b', rowKeys: ['k1', 'k2'], columnKeys: ['c1', 'c2'], label: 'AI が変更' }),
      deco({ id: 'c', rowKeys: ['k1'], columnKeys: ['c1'] }),
    ];
    expect(resolveRangeDecorationLabelsAt(list, 'k1', 'c1')).toEqual(['田中', 'AI が変更']);
    expect(resolveRangeDecorationLabelsAt(list, 'k2', 'c1')).toEqual(['AI が変更']);
    expect(resolveRangeDecorationLabelsAt(list, 'k3', 'c1')).toEqual([]);
    expect(resolveRangeDecorationLabelsAt(list, undefined, 'c1')).toEqual([]);
  });
});