// 追加(1.9.0 / ツリーデータ): 列幅の自動調整が、子を持つ行の集計のセルを自分の値ではなく集計の文字(種類 + 値)で測ることを
//   固定します(自分の値で測ると合計が切れていた)。jsdom には canvas とレイアウトが無いため、measureText と offsetWidth を
//   「文字数 × 7px」のスタブにします(枠の分は実装の定数)。
// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createColumnWidthAccumulator, type AutosizeAggregateTextOf } from './columnAutosize';
import type { GridColumn } from '../model/gridTypes.unbound';

type Row = { qty: number };

const columns: GridColumn<Row>[] = [{ key: 'qty', title: 'Q', width: 50 }];
const CHAR_PX = 7;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () =>
      ({
        font: '',
        measureText: (text: string) => ({ width: text.length * CHAR_PX }),
      }) as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return (this.textContent ?? '').length * CHAR_PX;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

// ビュー行 0 は子を持つ行(自分の値 0、集計 1,234,567)、1 と 2 は末端の行。
const rows: Row[] = [{ qty: 0 }, { qty: 12 }, { qty: 345 }];
const aggregateTextOf: AutosizeAggregateTextOf<Row> = (column, viewIndex) =>
  viewIndex === 0 && column.key === 'qty' ? { text: '1,234,567', caption: '平均' } : undefined;

const measure = (gridRoot: HTMLElement | null, withAggregates: boolean) => {
  const accumulator = createColumnWidthAccumulator(columns, undefined, withAggregates ? aggregateTextOf : undefined);
  rows.forEach((row, index) => accumulator.collect(row, index));
  return accumulator.finalize({ gridRoot, currentWidths: {} });
};

describe('createColumnWidthAccumulator(ツリーデータの集計のセル)', () => {
  it('子を持つ行の集計のセルは集計の文字(種類 + 値)で測る(DOM 経路)', () => {
    const gridRoot = document.createElement('div');
    document.body.appendChild(gridRoot);
    const plain = measure(gridRoot, false).qty;
    const withAggregates = measure(gridRoot, true).qty;
    // 「平均1,234,567」= 11 文字(+ offsetWidth の丸めを吸収する 1px)。
    expect(withAggregates).toBe(11 * CHAR_PX + 1);
    expect(withAggregates).toBeGreaterThan(plain);
    expect(gridRoot.childElementCount).toBe(0);
  });

  it('canvas だけの経路(DOM に置けない)でも集計の文字で測る', () => {
    expect(measure(null, true).qty).toBeGreaterThan(measure(null, false).qty);
  });

  it('固定行(負の index)には集計を当てない', () => {
    const calls: number[] = [];
    const accumulator = createColumnWidthAccumulator(columns, undefined, (_column, viewIndex) => {
      calls.push(viewIndex);
      return undefined;
    });
    accumulator.collect({ qty: 1 }, -1);
    expect(calls).toEqual([]);
  });
});
