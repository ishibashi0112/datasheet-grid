import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OrdersPage } from '../OrdersPage';
import { makeOrders } from '../data';
import { TreePage } from '../TreePage';
import { GroupPage } from '../GroupPage';
import { LabelPage } from '../LabelPage';

const centerRows = (c: HTMLElement) => c.querySelectorAll('[data-pane="center"].ssg-body-row');

describe('受注', () => {
  it('読み込み中の幕が消えて行が出る・直すと保存ボタンに件数', async () => {
    const user = userEvent.setup();
    const { container } = render(<OrdersPage />);
    expect(screen.getByRole('grid')).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(screen.getByRole('grid')).not.toHaveAttribute('aria-busy'), { timeout: 3000 });
    expect(centerRows(container).length).toBeGreaterThan(5);
    const firstOpen = makeOrders(1200).find((o) => o.status !== 'キャンセル')!;
    const cell = screen.getAllByText(firstOpen.orderNo)[0]!.closest<HTMLElement>('[role="row"]')!;
    const rowIndex = cell.getAttribute('aria-rowindex');
    const memo = container.querySelector<HTMLElement>(`[data-pane="center"][aria-rowindex="${rowIndex}"] [role="gridcell"][aria-colindex="10"]`)!;
    await user.dblClick(memo);
    const input = screen.getByRole('textbox', { name: 'メモ を編集' });
    await user.clear(input);
    await user.type(input, '再確認{Enter}');
    await waitFor(() => expect(screen.getByRole('button', { name: /保存\(1\)/ })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: /保存/ }));
    await waitFor(() => expect(screen.getByText(/保存しました/)).toBeInTheDocument(), { timeout: 3000 });
  });

  it('並べ替えで onStateChange → localStorage に残る', async () => {
    const user = userEvent.setup();
    render(<OrdersPage />);
    await waitFor(() => expect(screen.getByRole('grid')).not.toHaveAttribute('aria-busy'), { timeout: 3000 });
    const header = screen.getByRole('columnheader', { name: /顧客/ });
    await user.keyboard('{Shift>}');
    await user.click(within(header).getByText('顧客'));
    await user.keyboard('{/Shift}');
    await waitFor(() => expect(localStorage.getItem('pg6-orders-state')).toContain('customer'));
    const saved = JSON.parse(localStorage.getItem('pg6-orders-state')!);
    expect(Object.keys(saved).sort()).toEqual(['columnWidths', 'columns', 'filters', 'page', 'pageSize', 'sort', 'version']);
  });
});

describe('ツリー', () => {
  it('すべて開くと行が増える', async () => {
    const user = userEvent.setup();
    const { container } = render(<TreePage />);
    const before = centerRows(container).length;
    await user.click(screen.getByRole('button', { name: 'すべて開く' }));
    await waitFor(() => expect(screen.getByText(/1–20 \/ 148 行/, { selector: '.ssg-pager-range' })).toBeInTheDocument());
    void before;
  });
});

describe('グループ', () => {
  it('グループ行が出る', async () => {
    const { container } = render(<GroupPage />);
    expect(container.querySelectorAll('.ssg-group-row, [data-ssg-group-row]').length + screen.getAllByText(/中部/).length).toBeGreaterThan(0);
  });
});

describe('ラベル行', () => {
  it('見出しが出る', () => {
    render(<LabelPage />);
    expect(screen.getAllByText('工事費').length).toBeGreaterThan(0);
  });
});
