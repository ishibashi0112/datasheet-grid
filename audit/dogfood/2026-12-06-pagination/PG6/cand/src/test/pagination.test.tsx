import { describe, expect, it, vi } from 'vitest';
import { useRef, useState } from 'react';
import { render, screen, waitFor, within, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SpreadsheetGrid, type GridColumn, type GridPageInfo, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { makeOrders, type Order } from '../data';

const columns: GridColumn<Order>[] = [
  { key: 'orderNo', title: '受注番号', width: 110, readOnly: true },
  { key: 'customer', title: '顧客', width: 180, editable: true },
  { key: 'qty', title: '数量', width: 80, editable: true, editor: { type: 'number' } },
];

function Paged(props: { onPage?: (i: GridPageInfo) => void; onRows?: (r: Order[]) => void; loading?: boolean; showBottomBar?: boolean; handle?: (h: SpreadsheetGridHandle<Order> | null) => void }) {
  const [rows, setRows] = useState(() => makeOrders(230));
  const ref = useRef<SpreadsheetGridHandle<Order>>(null);
  props.handle?.(ref.current);
  return (
    <SpreadsheetGrid<Order>
      ref={(h) => { (ref as { current: SpreadsheetGridHandle<Order> | null }).current = h; props.handle?.(h); }}
      rows={props.loading ? [] : rows}
      onRowsChange={(r) => { setRows(r); props.onRows?.(r); }}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      pagination={{ pageSize: 50 }}
      onPageChange={props.onPage}
      loading={props.loading}
      showBottomBar={props.showBottomBar}
    />
  );
}

const center = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[data-pane="center"].ssg-body-row')];

describe('ページ送り(jsdom)', () => {
  it('ページ送りのボタンを role で探して次のページへ', async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();
    const { container } = render(<Paged onPage={onPage} />);
    const nav = screen.getByRole('navigation', { name: 'ページ' });
    expect(within(nav).getByRole('button', { name: 'ページ 1' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('button', { name: '前のページ' })).toBeDisabled();
    await user.click(within(nav).getByRole('button', { name: '次のページ' }));
    expect(onPage).toHaveBeenCalledWith(expect.objectContaining({ page: 1, firstRow: 50, pageCount: 5 }));
    expect(within(nav).getByRole('button', { name: 'ページ 2' })).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(center(container)[0]?.textContent).toContain('J-00051'));
    expect(screen.getAllByText('51–100 / 230 行')).toHaveLength(2); // 範囲の文字と aria-live の読み上げの 2 つ
  });

  it('表示件数を選ぶ', async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();
    render(<Paged onPage={onPage} />);
    await user.selectOptions(screen.getByRole('combobox', { name: '表示件数' }), '20');
    expect(onPage).toHaveBeenLastCalledWith(expect.objectContaining({ pageSize: 20, pageCount: 12 }));
  });

  it('2 ページ目で直すと 2 ページ目の行に書く', async () => {
    const user = userEvent.setup();
    const onRows = vi.fn();
    const { container } = render(<Paged onRows={onRows} />);
    await user.click(screen.getByRole('button', { name: 'ページ 2' }));
    const row = center(container)[0]!;
    const cell = row.querySelector<HTMLElement>('[data-ssg-col-key="customer"]')!;
    await user.dblClick(cell);
    const input = screen.getByRole('textbox', { name: '顧客 を編集' });
    await user.clear(input);
    await user.type(input, '二頁商事{Enter}');
    const rows = onRows.mock.lastCall![0] as Order[];
    expect(rows.find((r) => r.customer === '二頁商事')?.id).toBe('o51');
  });

  it('下部バーを出さない表は帯にページ送り', () => {
    render(<Paged showBottomBar={false} />);
    expect(screen.getByRole('navigation', { name: 'ページ' })).toBeInTheDocument();
  });

  it('読み込み中は aria-busy と骨組みの行', () => {
    const { container } = render(<Paged loading />);
    expect(screen.getByRole('grid')).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelector('.ssg-root')).toHaveClass('ssg-root--loading');
    expect(screen.queryByText('表示する行がありません')).toBeNull();
    expect(screen.getAllByText('読み込み中').length).toBeGreaterThan(0);
  });

  it('ハンドルの setPage / getPageInfo', async () => {
    let h: SpreadsheetGridHandle<Order> | null = null;
    render(<Paged handle={(x) => { if (x) h = x; }} />);
    act(() => h!.setPage(4));
    expect(h!.getPageInfo()).toEqual({ page: 4, pageCount: 5, pageSize: 50, rowCount: 230, firstRow: 200 });
    act(() => h!.selectCell(10, 1));
    expect(h!.getPageInfo()!.page).toBe(0);
    void fireEvent;
  });
});
