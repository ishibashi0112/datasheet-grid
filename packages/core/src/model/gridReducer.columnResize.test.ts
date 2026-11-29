// 追加(監査 B-12): 手動リサイズの下限の契約テスト。`minWidth: 0` を明示した列は 0 まで縮められ、未指定は既定 60。
import { describe, it, expect } from 'vitest';
import { gridActions } from './gridActions';
import { createInitialGridUiState, gridUiReducer } from './gridReducer';
import { createColumnGroupResize } from '../logic/columnGroups';

const resizeTo = (minWidth: number | undefined, clientX: number) => {
  let s = createInitialGridUiState();
  // 列 a(幅 100)を x=500 から掴んで clientX まで動かします。
  s = gridUiReducer(s, gridActions.startColumnResize('a', 500, 100, minWidth as number));
  s = gridUiReducer(s, gridActions.updateColumnResize(clientX));
  return s.columnWidths.a;
};

describe('gridUiReducer (column/resize の下限)', () => {
  it('minWidth: 0 を明示した列は 0 まで縮められる', () => {
    expect(resizeTo(0, 300)).toBe(0);
  });

  it('minWidth を渡さなければ既定の 60 が下限、明示値はその値が下限', () => {
    expect(resizeTo(undefined, 300)).toBe(60);
    expect(resizeTo(30, 300)).toBe(30);
  });
});

// 追加(1.6.0 / 列見出しの多段化): グループの幅のドラッグ(中の列の幅は機能が渡す関数で決める)。
describe('gridUiReducer (列のグループの幅)', () => {
  it('合計の幅を min / max の中で決め、中の列の幅を今の比で書く。どの列も変わらなければ state はそのまま', () => {
    const resize = createColumnGroupResize([
      { key: 'a', startWidth: 100, minWidth: 60, maxWidth: Number.POSITIVE_INFINITY },
      { key: 'b', startWidth: 300, minWidth: 60, maxWidth: Number.POSITIVE_INFINITY },
    ]);
    if (resize === null) throw new Error('resize');
    let s = gridUiReducer(createInitialGridUiState(), { type: 'column/resizeStart', startX: 500, ...resize });
    s = gridUiReducer(s, gridActions.updateColumnResize(700));
    expect(s.columnWidths).toMatchObject({ a: 150, b: 450 });
    expect(gridUiReducer(s, gridActions.updateColumnResize(700))).toBe(s);
    // 合計の下限(60 + 60)より狭くはならない。
    s = gridUiReducer(s, gridActions.updateColumnResize(0));
    expect(s.columnWidths).toMatchObject({ a: 60, b: 60 });
  });
});