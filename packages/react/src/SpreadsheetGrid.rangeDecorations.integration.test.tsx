// 追加(1.13.0 / 範囲の飾り rangeDecorations): 結合テストです。ペインごとの枠・名札・色と塗り・並べ替えで分かれる枠・絞り込みで
//   消えた行・同じ中身の配列で枠を作り直さない・アクティブセルの説明に名札・1,000 を超えたときの開発時の警告を固定します。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import { createRef } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, GridRangeDecoration, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Row = { id: number; name: string; qty: number; note: string };
const rows: Row[] = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, name: `品目 ${i + 1}`, qty: (8 - i) * 10, note: i % 2 === 0 ? 'a' : 'b' }));
const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 60, pinned: 'left' },
  { key: 'name', title: '品名', width: 140 },
  { key: 'qty', title: '数量', width: 100, align: 'right', editor: { type: 'number' } },
  { key: 'note', title: 'メモ', width: 120 },
];
const ROW_HEIGHT = 30;

const renderGrid = (props: Partial<SpreadsheetGridProps<Row>>) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const utils = render(
    <SpreadsheetGrid ref={ref} columns={columns} rows={rows} rowKeyGetter={(row) => row.id} rowHeight={ROW_HEIGHT} {...props} />,
  );
  return { ...utils, ref };
};
const frames = (container: HTMLElement, id?: string) =>
  Array.from(
    container.querySelectorAll<HTMLElement>(id === undefined ? '.ssg-range-decoration' : `.ssg-range-decoration[data-ssg-range-decoration="${id}"]`),
  );
// 枠のペイン(中央のペインは .ssg-center-pane の中、固定列のペインは .ssg-inner-row の最初 / 最後の子の中)。
const paneOf = (element: Element) => {
  if (element.closest('.ssg-center-pane')) {
    return 'center';
  }
  const inner = element.closest('.ssg-inner-row');
  const top = Array.from(inner?.children ?? []).find((child) => child.contains(element));
  return top === inner?.firstElementChild ? 'left' : 'right';
};
const px = (value: string) => Number.parseFloat(value);

describe('rangeDecorations', () => {
  it('隣り合う行と列は 1 つの枠、名札・色・塗り・破線、見せるだけ(aria-hidden)', () => {
    const decorations: GridRangeDecoration[] = [
      { id: 'review', rowKeys: [2, 3], columnKeys: ['name', 'qty'], label: '確認中', color: '#d97706', fill: true, lineStyle: 'dashed' },
    ];
    const { container } = renderGrid({ rangeDecorations: decorations });
    const [frame, ...rest] = frames(container, 'review');
    expect(rest).toEqual([]);
    expect(paneOf(frame!)).toBe('center');
    expect(frame!.getAttribute('aria-hidden')).toBe('true');
    expect(frame!.classList.contains('ssg-range-decoration--fill')).toBe(true);
    expect(frame!.classList.contains('ssg-range-decoration--dashed')).toBe(true);
    expect(frame!.style.getPropertyValue('--ssg-range-decoration-color')).toBe('#d97706');
    expect(px(frame!.style.width)).toBe(240);
    expect(px(frame!.style.height)).toBe(ROW_HEIGHT * 2);
    // 名札は上の線の上。文字(品名)から数値(数量)の範囲なので左へ寄せる(上の行の数量の文字は右寄せ)。
    const label = frame!.querySelector('.ssg-range-decoration-label')!;
    expect(label.textContent).toBe('確認中');
    expect(label.classList.contains('ssg-range-decoration-label--right')).toBe(false);
    expect(label.classList.contains('ssg-range-decoration-label--inside')).toBe(false);
  });

  it('一番上の行は名札を枠の内側へ・両端が文字の列なら右へ', () => {
    const { container } = renderGrid({ rangeDecorations: [{ id: 'top', rowKeys: [1], columnKeys: ['name', 'qty', 'note'], label: '上' }] });
    const label = frames(container, 'top')[0]!.querySelector('.ssg-range-decoration-label')!;
    expect(label.classList.contains('ssg-range-decoration-label--inside')).toBe(true);
    expect(label.classList.contains('ssg-range-decoration-label--right')).toBe(true);
  });

  it('固定列をまたぐ枠はペインごとに分け、境目の線は引かない。名札は 1 つ', () => {
    const { container } = renderGrid({ rangeDecorations: [{ id: 'span', rowKeys: [4], columnKeys: ['id', 'name'], label: 'またぐ' }] });
    const found = frames(container, 'span');
    expect(found.map(paneOf)).toEqual(['left', 'center']);
    expect(found[0]!.classList.contains('ssg-range-decoration--open-right')).toBe(true);
    expect(found[1]!.classList.contains('ssg-range-decoration--open-left')).toBe(true);
    expect(container.querySelectorAll('.ssg-range-decoration-label')).toHaveLength(1);
  });

  it('並べ替えで隣り合えば 1 つの枠・離れれば分ける、絞り込みで消えた行は描かない', () => {
    // id 1 と id 3 は元の並びでは離れている(2 つの枠)。メモ(a / b)で並べると a の 1, 3, 5, 7 が隣り合う。
    const decorations: GridRangeDecoration[] = [{ id: 'pair', rowKeys: [1, 3], columnKeys: ['name'], label: '組' }];
    const { container, ref } = renderGrid({ rangeDecorations: decorations });
    expect(frames(container, 'pair')).toHaveLength(2);
    act(() => {
      ref.current?.applyState({ sort: [{ columnKey: 'note', direction: 'asc' }] });
    });
    expect(frames(container, 'pair')).toHaveLength(1);
    expect(px(frames(container, 'pair')[0]!.style.height)).toBe(ROW_HEIGHT * 2);
    // 「品目 3」だけに絞ると id 1 の枠は消える。
    act(() => {
      ref.current?.applyState({ sort: [], filters: { globalText: '品目 3' } });
    });
    const found = frames(container, 'pair');
    expect(found).toHaveLength(1);
    expect(px(found[0]!.style.height)).toBe(ROW_HEIGHT);
  });

  it('離れた行の飾りは枠を分け、名札は最初の枠だけ', () => {
    const { container } = renderGrid({ rangeDecorations: [{ id: 'split', rowKeys: [2, 5], columnKeys: ['note'], label: '離れ' }] });
    const found = frames(container, 'split');
    expect(found).toHaveLength(2);
    expect(found[0]!.querySelector('.ssg-range-decoration-label')?.textContent).toBe('離れ');
    expect(found[1]!.querySelector('.ssg-range-decoration-label')).toBeNull();
  });

  it('描くたびに作り直した同じ中身の配列では枠を作り直さない・範囲が変わると同じ要素が動く', () => {
    const make = (rowKeys: number[]): GridRangeDecoration[] => [{ id: 'move', rowKeys, columnKeys: ['name'] }];
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const view = (decorations: GridRangeDecoration[]) => (
      <SpreadsheetGrid ref={ref} columns={columns} rows={rows} rowKeyGetter={(row) => row.id} rowHeight={ROW_HEIGHT} rangeDecorations={decorations} />
    );
    const { container, rerender } = render(view(make([2])));
    const before = frames(container, 'move')[0]!;
    const top = px(before.style.top);
    rerender(view(make([2])));
    expect(frames(container, 'move')[0]).toBe(before);
    rerender(view(make([4])));
    const after = frames(container, 'move')[0]!;
    expect(after).toBe(before);
    expect(px(after.style.top) - top).toBe(ROW_HEIGHT * 2);
  });

  it('アクティブセルの読み上げの説明に名札を足す', () => {
    const { container, ref } = renderGrid({ rangeDecorations: [{ id: 'a', rowKeys: [3], columnKeys: ['name'], label: '要確認' }] });
    act(() => {
      ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    const cell = container.querySelector('.ssg-body-row[data-row-key="3"] [data-ssg-col-key="name"]')!;
    expect(cell.getAttribute('aria-description')).toBe('要確認');
    // 飾りの無いセルには付かない。
    act(() => {
      ref.current?.setActiveCell({ row: 2, col: 3 });
    });
    expect(container.querySelector('.ssg-body-row[data-row-key="3"] [data-ssg-col-key="note"]')?.getAttribute('aria-description')).toBeNull();
  });

  it('1,000 を超えると開発時に 1 回警告', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const many: GridRangeDecoration[] = Array.from({ length: 1001 }, (_, i) => ({ id: `d${i}`, rowKeys: [1], columnKeys: ['name'] }));
    renderGrid({ rangeDecorations: many });
    expect(warn.mock.calls.filter((call) => String(call[0]).includes('rangeDecorations が 1001 個'))).toHaveLength(1);
  });

  // 追加(1.13.0 のレビュー DA-1 / DA-6・実アプリでの点検 RD1-05 / RD1-01)
  it('同じ id の飾りは両方描き(要素のキーが重ならない)、開発時に 1 回警告', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = renderGrid({
      rangeDecorations: [
        { id: 'dup', rowKeys: [2], columnKeys: ['name'] },
        { id: 'dup', rowKeys: [5], columnKeys: ['note'] },
      ],
    });
    expect(frames(container, 'dup')).toHaveLength(2);
    expect(warn.mock.calls.filter((call) => String(call[0]).includes('dup'))).toHaveLength(1);
  });

  it('rowKeyGetter が無いと開発時に 1 回警告', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<SpreadsheetGrid columns={columns} rows={rows} rangeDecorations={[{ id: 'a', rowKeys: [0], columnKeys: ['name'] }]} />);
    expect(warn.mock.calls.filter((call) => String(call[0]).includes('rowKeyGetter'))).toHaveLength(1);
  });

  it('名札の文字の色は color に合わせ、labelColor が勝つ', () => {
    const { container } = renderGrid({
      rangeDecorations: [
        { id: 'amber', rowKeys: [3], columnKeys: ['name'], label: 'A', color: '#d97706' },
        { id: 'own', rowKeys: [5], columnKeys: ['name'], label: 'B', color: '#d97706', labelColor: 'white' },
        { id: 'plain', rowKeys: [7], columnKeys: ['name'], label: 'C' },
      ],
    });
    const labelOf = (id: string) => frames(container, id)[0]!.querySelector<HTMLElement>('.ssg-range-decoration-label')!;
    expect(labelOf('amber').style.getPropertyValue('--ssg-range-decoration-label-color')).toBe('#0b1220');
    expect(labelOf('own').style.getPropertyValue('--ssg-range-decoration-label-color')).toBe('white');
    expect(labelOf('plain').style.getPropertyValue('--ssg-range-decoration-label-color')).toBe('');
  });
});