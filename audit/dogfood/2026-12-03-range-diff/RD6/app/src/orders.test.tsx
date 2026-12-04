// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RefObject } from 'react';
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing';
import type { SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { OrdersView } from './views/Orders';
import { PricesView } from './views/Prices';
import { rd6 } from './fakeServer';
import type { Order, Price } from './data';

beforeAll(() => {
  installJsdomLayoutStubs({ width: 1600, height: 800 });
});
afterEach(() => {
  cleanup();
  rd6.log.length = 0;
});

const ordersHandle = () => (rd6.handles.orders as RefObject<SpreadsheetGridHandle<Order>>).current!;
const pricesHandle = () => (rd6.handles.prices as RefObject<SpreadsheetGridHandle<Price>>).current!;

function cellOf(container: HTMLElement, rowText: string, colIndex: number) {
  // 受注番号は左に固定した列なので、左のペインの行で探して同じ aria-rowindex の中央の行を引く
  const allRows = [...container.querySelectorAll<HTMLElement>('.ssg-body-row')];
  const hit = allRows.find((r) => r.textContent?.includes(rowText));
  if (!hit) throw new Error(`行が見つからない: ${rowText}`);
  const index = hit.getAttribute('aria-rowindex');
  const row = container.querySelector<HTMLElement>(`[data-pane="center"].ssg-body-row[aria-rowindex="${index}"]`);
  if (!row) throw new Error(`中央の行が見つからない: ${rowText}`);
  const cell = row.querySelector<HTMLElement>(`[aria-colindex="${colIndex}"]`);
  if (!cell) throw new Error(`セルが見つからない: ${colIndex}`);
  return cell;
}

describe('価格表(trackChanges = true)', () => {
  it('品名を直すと getChanges に入り、保存で消える', async () => {
    const user = userEvent.setup();
    const { container } = render(<PricesView />);
    const cell = screen.getAllByText('A4 コピー用紙')[0]!.closest<HTMLElement>('[role="gridcell"]')!;
    await user.dblClick(cell);
    const input = screen.getByRole('textbox', { name: '品名 を編集' });
    await user.clear(input);
    await user.type(input, 'A3 コピー用紙{Enter}');
    expect(screen.getByText('A3 コピー用紙')).toBeTruthy();
    const changes = pricesHandle().getChanges();
    expect(changes.rowCount).toBe(1);
    expect(changes.cellCount).toBe(1);
    expect(changes.rows[0]!.rowKey).toBe('P-0003');
    expect(changes.rows[0]!.columnKeys).toEqual(['name']);
    expect(changes.rows[0]!.original.name).toBe('A4 コピー用紙');
    expect('added' in changes).toBe(false);
    expect(container.querySelectorAll('.ssg-body-cell--unsaved').length).toBe(1);
    await user.click(screen.getByTestId('save'));
    await waitFor(() => expect(screen.getByTestId('message').textContent).toBe('保存しました'), { timeout: 3000 });
    expect(pricesHandle().getChanges().rowCount).toBe(0);
    expect(container.querySelectorAll('.ssg-body-cell--unsaved').length).toBe(0);
  });
});

describe('受注明細(trackChanges = { rows: true })', () => {
  it('セルの変更・行の追加・行の削除が getChanges に入る', async () => {
    const user = userEvent.setup();
    const { container } = render(<OrdersView />);
    // 備考を直す(J-00002)
    const note = cellOf(container, 'J-00002', 9);
    await user.dblClick(note);
    const input = screen.getByRole('textbox', { name: '備考 を編集' });
    await user.type(input, '  確認済み  {Enter}');
    let changes = ordersHandle().getChanges();
    expect(changes.rowCount).toBe(1);
    expect(changes.rows[0]!.columnKeys).toEqual(['note']);
    expect(changes.rows[0]!.row.note).toBe('  確認済み  ');
    expect(changes.addedCount).toBe(0);
    expect(changes.removedCount).toBe(0);

    // 行を消す(applyRows)
    act(() => {
      ordersHandle().applyRows((prev) => prev.filter((r) => r.id !== 'J-00003'));
    });
    changes = ordersHandle().getChanges();
    expect(changes.removedCount).toBe(1);
    expect(changes.removed?.[0]?.rowKey).toBe('J-00003');

    // 行を足す(applyRows)
    act(() => {
      ordersHandle().applyRows((prev) => [
        ...prev,
        { id: 'N-9999', date: '2026-12-04', customer: '鈴木物産', product: '電卓', qty: 2, price: 1500, status: '受付', note: '' },
      ]);
    });
    changes = ordersHandle().getChanges();
    expect(changes.addedCount).toBe(1);
    expect(changes.added?.[0]?.rowKey).toBe('N-9999');
    expect(screen.getByTestId('summary').textContent).toContain('追加 1');

    // 保存(サーバーは備考の空白を詰めて返す)
    await user.click(screen.getByTestId('save'));
    await waitFor(() => expect(screen.getByTestId('message').textContent).toContain('保存しました'), { timeout: 3000 });
    changes = ordersHandle().getChanges();
    expect(changes.rowCount).toBe(0);
    expect(changes.addedCount).toBe(0);
    expect(changes.removedCount).toBe(0);
    expect(within(cellOf(container, 'J-00002', 9)).getByText('確認済み')).toBeTruthy();
  });

  it('revertChanges で元へ戻り、元に戻すで取り消せる', async () => {
    const user = userEvent.setup();
    const { container } = render(<OrdersView />);
    const note = cellOf(container, 'J-00004', 9);
    await user.dblClick(note);
    await user.type(screen.getByRole('textbox', { name: '備考 を編集' }), '要確認{Enter}');
    expect(ordersHandle().getChanges().cellCount).toBe(1);
    act(() => ordersHandle().revertChanges());
    expect(ordersHandle().getChanges().cellCount).toBe(0);
    expect(cellOf(container, 'J-00004', 9).textContent).toBe('');
    act(() => {
      ordersHandle().undo();
    });
    expect(ordersHandle().getChanges().cellCount).toBe(1);
  });
});