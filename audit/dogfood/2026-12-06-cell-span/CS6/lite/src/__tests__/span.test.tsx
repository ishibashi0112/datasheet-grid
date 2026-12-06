// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { useRef, useState } from 'react';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing';
import {
  createSpreadsheetGrid,
  cellSpanFeature,
  paginationFeature,
  exportFeature,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid/lite';
import { columns } from '../App';
import { makeSlots, type Slot } from '../schedule';

const Grid = createSpreadsheetGrid({ features: { cellSpan: cellSpanFeature, pagination: paginationFeature, export: exportFeature } });

let handle: SpreadsheetGridHandle<Slot> | null = null;
let changes: Slot[][] = [];

function Schedule() {
  const [rows, setRows] = useState(makeSlots);
  const ref = useRef<SpreadsheetGridHandle<Slot>>(null);
  return (
    <Grid
      ref={(h) => {
        ref.current = h;
        handle = h;
      }}
      rows={rows}
      onRowsChange={(next) => {
        changes.push(next);
        setRows(next);
      }}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      pagination={{ pageSize: 10 }}
    />
  );
}

beforeAll(() => {
  installJsdomLayoutStubs({ width: 1600, height: 800 });
});
afterEach(() => {
  cleanup();
  changes = [];
  handle = null;
});

const centerOrLeftCell = (container: HTMLElement, rowKey: string, col: string) =>
  container.querySelector<HTMLElement>(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${col}"]`);

describe('セルの結合(/lite)', () => {
  it('縦と横の結合を描く・隠れたセルは描かない', () => {
    const { container } = render(<Schedule />);
    const d1 = centerOrLeftCell(container, 's1', 'date')!;
    expect(d1.getAttribute('aria-rowspan')).toBe('3');
    expect(d1.getAttribute('data-ssg-row-span')).toBe('3');
    expect(d1.classList.contains('ssg-body-cell--spanned')).toBe(true);
    expect(centerOrLeftCell(container, 's2', 'date')).toBeNull();
    // s10 はページ 1 の最後(s11/s12 と同じ日付)= ページの境で切れる
    expect(centerOrLeftCell(container, 's10', 'date')!.hasAttribute('aria-rowspan')).toBe(false);
  });

  it('結合を押すと左上・直すと結合したすべての行に書く・元に戻すは 1 回', async () => {
    const user = userEvent.setup();
    const { container } = render(<Schedule />);
    const wh = centerOrLeftCell(container, 's2', 'warehouse')!;
    expect(wh.getAttribute('aria-rowspan')).toBe('2');
    await user.dblClick(wh);
    const input = screen.getByRole('textbox', { name: '倉庫 を編集' });
    await user.clear(input);
    await user.type(input, '神戸倉庫{Enter}');
    expect(changes).toHaveLength(1);
    const next = changes[0]!;
    expect(next.find((r) => r.id === 's2')!.warehouse).toBe('神戸倉庫');
    expect(next.find((r) => r.id === 's3')!.warehouse).toBe('神戸倉庫');
    expect(next.find((r) => r.id === 's1')!.warehouse).toBe('東京第一倉庫');
    await act(async () => {});
    await user.keyboard('{Control>}z{/Control}');
    expect(changes).toHaveLength(2);
    expect(changes[1]!.find((r) => r.id === 's3')!.warehouse).toBe('大阪南倉庫');
  });

  it('結合への貼り付け(隠れた所の値は書かない)', async () => {
    const user = userEvent.setup();
    const { container } = render(<Schedule />);
    await user.click(centerOrLeftCell(container, 's2', 'warehouse')!);
    expect(handle!.getActiveCell()).toEqual({ row: 1, col: 1 });
    await user.paste('福岡倉庫\n札幌倉庫');
    expect(changes).toHaveLength(1);
    expect(changes[0]!.find((r) => r.id === 's2')!.warehouse).toBe('福岡倉庫');
    expect(changes[0]!.find((r) => r.id === 's3')!.warehouse).toBe('福岡倉庫');
  });

  it('ページ 2 へ替えた後の結合と書き込み', async () => {
    const user = userEvent.setup();
    const { container } = render(<Schedule />);
    await user.click(screen.getByRole('button', { name: 'ページ 2' }));
    const grid = screen.getByRole('grid');
    expect(within(grid).getAllByText('2026-12-04')).toHaveLength(1);
    const d11 = centerOrLeftCell(container, 's11', 'date')!;
    expect(d11.getAttribute('aria-rowspan')).toBe('2');
    const closed = centerOrLeftCell(container, 's14', 'time')!;
    expect(closed.getAttribute('aria-colspan')).toBe('5');
    expect(centerOrLeftCell(container, 's14', 'item')).toBeNull();
    await user.click(centerOrLeftCell(container, 's11', 'warehouse')!);
    await user.keyboard('{Delete}');
    expect(changes).toHaveLength(1);
    expect(changes[0]!.find((r) => r.id === 's11')!.warehouse).toBe('');
    expect(changes[0]!.find((r) => r.id === 's12')!.warehouse).toBe('');
    expect(changes[0]!.find((r) => r.id === 's10')!.warehouse).toBe('東京第一倉庫');
  });

  it('getExportData の page と cellSpans', async () => {
    render(<Schedule />);
    act(() => handle!.setPage(1));
    const data = handle!.getExportData({ scope: 'page', includeCellSpans: true, includeRowKeys: true });
    expect(data.rowKeys?.[0]).toBe('s11');
    expect(data.cellSpans).toContainEqual({ row: 0, col: 0, rowSpan: 2, colSpan: 1 });
    expect(data.cellSpans).toContainEqual({ row: 3, col: 2, rowSpan: 1, colSpan: 5 });
    const all = handle!.getExportData({ includeCellSpans: true });
    expect(all.cellSpans).toContainEqual({ row: 9, col: 0, rowSpan: 3, colSpan: 1 });
  });
});
