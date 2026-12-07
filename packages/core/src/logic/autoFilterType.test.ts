// 追加(1.17.0 / 見出しのフィルター欄): 'auto' の列の種類(フィルター画面と見出しのフィルター欄で共有)。
import { describe, expect, it } from 'vitest';

import type { GridColumn } from '../model/gridTypes.unbound';
import { createAutoColumnFilterTypeResolver } from './autoFilterType';

type Row = { qty: unknown };
const column: GridColumn<Row> = { key: 'qty', title: '数量', width: 80, filterType: 'auto' };

describe('createAutoColumnFilterTypeResolver', () => {
  it('行が無ければ textSet で控えず、行が来たら決めて控える', () => {
    const resolve = createAutoColumnFilterTypeResolver<Row>();
    expect(resolve(column, { columnFilters: {}, isServerSide: false, rows: [] })).toBe('textSet');
    expect(resolve(column, { columnFilters: {}, isServerSide: false, rows: [{ qty: 1 }, { qty: '2' }] })).toBe('numberSet');
    // 控えたので、値が変わっても同じ。
    expect(resolve(column, { columnFilters: {}, isServerSide: false, rows: [{ qty: 'x' }] })).toBe('numberSet');
  });

  it('掛かっている記述子の kind が先・ラベル行は空として数える', () => {
    const resolve = createAutoColumnFilterTypeResolver<Row>();
    expect(
      resolve(column, { columnFilters: { qty: { kind: 'textSet', condition: null, set: null } }, isServerSide: false, rows: [{ qty: 1 }] }),
    ).toBe('textSet');
    expect(
      resolve(column, {
        columnFilters: {},
        isServerSide: false,
        rows: [{ qty: '見出し' }, { qty: 3 }],
        isLabelRow: (_row, index) => index === 0,
      }),
    ).toBe('numberSet');
  });
});