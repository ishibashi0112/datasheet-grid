// 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups)の結合テストです。段の描画と読み上げ(段ごとの row・
//   columnheader の aria-colindex / aria-colspan・列見出しの行の番号)、グループに入らない列と浅いグループの列の見出しを上まで
//   伸ばすこと、固定の境目をまたぐグループの分割、開閉(ボタン / applyState / 通知 / getState)、見出しを押して中の列を選ぶ、
//   右端を引いて中の列の幅を比のまま変える、エクスポート(includeColumnGroups)、ツールパネルの「列」タブ(グループごとに
//   まとめて表示 / 非表示)、英語の文言を実コンポーネント越しに固定します。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent, within } from '@testing-library/react';
import { createRef, useState } from 'react';
import type { Ref } from 'react';

import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import { localeTextEn } from './locales/en';
import type { GridColumn, GridColumnGroup, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

type Row = { id: number; name: string; qty: number; price: number; category: string; status: string };

const baseColumns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 60, pinned: 'left' },
  { key: 'name', title: '名前', width: 100 },
  { key: 'qty', title: '数量', width: 80 },
  { key: 'price', title: '単価', width: 120 },
  { key: 'category', title: 'カテゴリ', width: 90 },
  { key: 'status', title: '状態', width: 70, pinned: 'right' },
];
const rows: Row[] = [
  { id: 1, name: 'alpha', qty: 2, price: 100, category: 'A', status: 'open' },
  { id: 2, name: 'beta', qty: 3, price: 200, category: 'B', status: 'closed' },
];
const groups: GridColumnGroup[] = [
  { key: 'product', title: '商品', children: ['id', 'name'] },
  {
    key: 'sales',
    title: '売上',
    collapsible: { keep: ['price'] },
    children: [{ key: 'amount', title: '金額', children: ['qty', 'price'] }, 'category'],
  },
];

const ROW_HEIGHT = 30;
const HEADER_HEIGHT = 40;
const GROUP_HEIGHT = 28;

function Harness(
  props: Partial<SpreadsheetGridProps<Row>> & { gridRef: Ref<SpreadsheetGridHandle<Row>>; controlled?: boolean },
) {
  const { gridRef, controlled = false, ...rest } = props;
  const [columns, setColumns] = useState(baseColumns);
  return (
    <SpreadsheetGrid<Row>
      ref={gridRef}
      rows={rows}
      columns={columns}
      onColumnsChange={controlled ? setColumns : undefined}
      rowKeyGetter={(row) => row.id}
      rowHeight={ROW_HEIGHT}
      headerHeight={HEADER_HEIGHT}
      columnGroupHeaderHeight={GROUP_HEIGHT}
      columnGroups={groups}
      {...rest}
    />
  );
}

const setup = (props: Partial<SpreadsheetGridProps<Row>> & { controlled?: boolean } = {}) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const view = render(<Harness gridRef={ref} {...props} />);
  const grid = view.container.querySelector<HTMLElement>('[role="grid"]');
  if (!grid) throw new Error('grid がありません');
  return { ...view, ref, grid };
};

const headerCell = (container: HTMLElement, key: string) =>
  container.querySelector<HTMLElement>(`.ssg-header-row [data-ssg-col-key="${key}"]`);
const groupCells = (container: HTMLElement, key: string) =>
  Array.from(container.querySelectorAll<HTMLElement>(`[data-ssg-col-group="${key}"]`));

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

describe('列のグループ: 描画と読み上げ', () => {
  it('段ごとに row を作り、グループの見出しは中の最初の列の aria-colindex と続く列の数の aria-colspan を持つ', () => {
    const { container, grid } = setup();
    // 段 2 + 列見出し 1 + データ行 2。
    expect(grid.getAttribute('aria-rowcount')).toBe('5');
    const [sales] = groupCells(container, 'sales');
    const [amount] = groupCells(container, 'amount');
    expect(sales?.getAttribute('role')).toBe('columnheader');
    expect(sales?.closest('[role="row"]')?.getAttribute('aria-rowindex')).toBe('1');
    expect(amount?.closest('[role="row"]')?.getAttribute('aria-rowindex')).toBe('2');
    expect(sales?.getAttribute('aria-colindex')).toBe(headerCell(container, 'qty')?.getAttribute('aria-colindex'));
    expect(sales?.getAttribute('aria-colspan')).toBe('3');
    expect(amount?.getAttribute('aria-colspan')).toBe('2');
    // 列見出しの行は段の後ろ。
    expect(headerCell(container, 'qty')?.closest('[role="row"]')?.getAttribute('aria-rowindex')).toBe('3');
    // 開閉できるグループだけボタンを持つ(既定は開いている)。
    expect(within(sales!).getByRole('button', { name: '売上 を閉じる' }).getAttribute('aria-expanded')).toBe('true');
    expect(within(amount!).queryByRole('button')).toBeNull();
  });

  it('グループに入らない列と浅いグループの列の見出しは上の段まで伸び、名前は一番下に出す', () => {
    const { container } = setup();
    // 状態(グループに入らない) = 2 段ぶん、カテゴリ(売上の直下) = 1 段ぶん、数量(金額の中) = 伸ばさない。
    expect(headerCell(container, 'status')?.style.height).toBe(`${HEADER_HEIGHT + GROUP_HEIGHT * 2}px`);
    expect(headerCell(container, 'status')?.style.top).toBe(`-${GROUP_HEIGHT * 2}px`);
    expect(headerCell(container, 'category')?.style.height).toBe(`${HEADER_HEIGHT + GROUP_HEIGHT}px`);
    expect(headerCell(container, 'qty')?.style.height).toBe(`${HEADER_HEIGHT}px`);
    // 段の器はペインごと(段 2 つぶんの高さ)。
    const blocks = Array.from(container.querySelectorAll<HTMLElement>('.ssg-col-group-block'));
    expect(blocks.map((block) => block.dataset.pane)).toEqual(['left', 'center', 'right']);
    expect(blocks[0]?.style.height).toBe(`${GROUP_HEIGHT * 2}px`);
  });

  it('左の固定の境目をまたぐグループは、ペインごとに分けて名前をそれぞれに出す', () => {
    const { container } = setup();
    const product = groupCells(container, 'product');
    expect(product.map((cell) => cell.closest('.ssg-col-group-block')?.getAttribute('data-pane'))).toEqual(['left', 'center']);
    expect(product.map((cell) => cell.textContent)).toEqual(['商品', '商品']);
    expect(product.map((cell) => cell.getAttribute('aria-colspan'))).toEqual(['1', '1']);
  });

  it('headerAlign と className と renderHeader がグループの見出しに効く', () => {
    const custom: GridColumnGroup[] = [
      {
        key: 'sales',
        title: '売上',
        headerAlign: 'center',
        className: 'my-group',
        renderHeader: ({ group, width }) => <span data-testid="custom">{`${group.title}:${width}`}</span>,
        children: ['qty', 'price'],
      },
    ];
    const { container, getByTestId } = setup({ columnGroups: custom });
    const [sales] = groupCells(container, 'sales');
    expect(sales?.classList.contains('ssg-col-group-cell--align-center')).toBe(true);
    expect(sales?.classList.contains('my-group')).toBe(true);
    expect(getByTestId('custom').textContent).toBe('売上:200');
  });
});

describe('列のグループ: 開閉', () => {
  it('ボタンで閉じると keep の列だけ残し、通知と getState と onStateChange に出る。applyState で開く', () => {
    const onColumnGroupOpenChange = vi.fn();
    const onStateChange = vi.fn();
    const { container, ref } = setup({ onColumnGroupOpenChange, onStateChange });
    const [sales] = groupCells(container, 'sales');
    fireEvent.click(within(sales!).getByRole('button', { name: '売上 を閉じる' }));
    expect(headerCell(container, 'qty')).toBeNull();
    expect(headerCell(container, 'category')).toBeNull();
    expect(headerCell(container, 'price')).not.toBeNull();
    expect(onColumnGroupOpenChange).toHaveBeenCalledTimes(1);
    expect(onColumnGroupOpenChange).toHaveBeenLastCalledWith({ groupKey: 'sales', open: false, closedGroups: ['sales'] });
    expect(ref.current?.getState().closedColumnGroups).toEqual(['sales']);
    expect(onStateChange).toHaveBeenCalled();
    const [closed] = groupCells(container, 'sales');
    expect(closed?.classList.contains('ssg-col-group-cell--closed')).toBe(true);
    expect(within(closed!).getByRole('button', { name: '売上 を開く' }).getAttribute('aria-expanded')).toBe('false');

    act(() => {
      ref.current?.applyState({ closedColumnGroups: [] });
    });
    expect(headerCell(container, 'qty')).not.toBeNull();
    expect(onColumnGroupOpenChange).toHaveBeenLastCalledWith({ groupKey: 'sales', open: true, closedGroups: [] });
  });

  it('行のグループ化の間は、表示から外れたグループ元の列を閉じたときに残す列に選ばない', () => {
    const groupedColumns = baseColumns.map((column) => (column.key === 'name' ? { ...column, rowGroup: true } : column));
    const custom: GridColumnGroup[] = [{ key: 'item', title: '品目', collapsible: true, children: ['name', 'qty'] }];
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <SpreadsheetGrid<Row>
        ref={ref}
        rows={rows}
        columns={groupedColumns}
        rowKeyGetter={(row) => row.id}
        columnGroups={custom}
        initialState={{ closedColumnGroups: ['item'] }}
      />,
    );
    // name はグループ化で表示から外れているので、閉じても数量を残す(グループの見出しが消えない)。
    expect(groupCells(container, 'item')).toHaveLength(1);
    expect(headerCell(container, 'qty')).not.toBeNull();
    expect(headerCell(container, 'name')).toBeNull();
  });

  // 1.6.0 の実アプリの点検 G5-01 / G3-01 / G1-01 / G6-01: 開閉の後もアクティブセルと選択は同じ列(key)に残る。
  it('開閉してもアクティブセルと選択は列の key に付いていく(隠れた列にあればそのグループが残す列へ)', () => {
    const onActiveCellChange = vi.fn();
    const { container, ref } = setup({ onActiveCellChange });
    const categoryCol = ref.current!.getColIndex('category');
    const statusCol = ref.current!.getColIndex('status');
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: categoryCol }, end: { row: 1, col: statusCol } });
    });
    onActiveCellChange.mockClear();
    // 「売上」を閉じると数量とカテゴリが隠れる: 選択は選んでいた列のうち残った状態だけ(選んでいない単価は入れない)、
    //   カテゴリにあったアクティブセルは選択に残った状態へ。
    act(() => {
      ref.current?.setColumnGroupOpen('sales', false);
    });
    const closedStatusCol = ref.current!.getColIndex('status');
    expect(ref.current?.getSelection()).toEqual({
      type: 'cell',
      range: { start: { row: 0, col: closedStatusCol }, end: { row: 1, col: closedStatusCol } },
    });
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: closedStatusCol });
    expect(onActiveCellChange).toHaveBeenCalledTimes(1);
    expect(onActiveCellChange.mock.calls[0]?.[0]?.columnKey).toBe('status');

    // 隠れる列だけを選んでいたときは、そのグループが残す列(単価)へ。
    act(() => {
      ref.current?.setColumnGroupOpen('sales', true);
    });
    act(() => {
      ref.current?.selectCell(0, ref.current.getColIndex('category'));
    });
    act(() => {
      ref.current?.setColumnGroupOpen('sales', false);
    });
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: ref.current!.getColIndex('price') });

    // 状態のセルを選んでから開く: 状態のまま(位置の番号が変わるので、通知は colIndex だけが違う 1 回)。
    act(() => {
      ref.current?.selectCell(1, closedStatusCol);
    });
    onActiveCellChange.mockClear();
    const [closed] = groupCells(container, 'sales');
    fireEvent.click(within(closed!).getByRole('button', { name: '売上 を開く' }));
    expect(ref.current?.getActiveCell()).toEqual({ row: 1, col: statusCol });
    expect(ref.current?.getSelection()).toEqual({
      type: 'cell',
      range: { start: { row: 1, col: statusCol }, end: { row: 1, col: statusCol } },
    });
    expect(onActiveCellChange).toHaveBeenCalledTimes(1);
    expect(onActiveCellChange.mock.calls[0]?.[0]).toMatchObject({ columnKey: 'status', colIndex: statusCol, rowIndex: 1 });
  });

  it('列メニューで固定を外した列は、同じグループの中央の列の隣へ戻る(G3-04)', async () => {
    // 数量を左へ固定して並びの先頭へ引いた後の形。
    const onColumnsChange = vi.fn();
    const pinnedQty: GridColumn<Row>[] = [
      { key: 'qty', title: '数量', width: 80, pinned: 'left' },
      ...baseColumns.filter((column) => column.key !== 'qty'),
    ];
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<Harness gridRef={ref} columns={pinnedQty} onColumnsChange={onColumnsChange} enableColumnMenu />);
    const shell = document.querySelector<HTMLElement>('.ssg-shell')!;
    act(() => {
      ref.current?.setActiveCell({ row: 0, col: ref.current.getColIndex('qty') });
    });
    await act(async () => {
      fireEvent.keyDown(shell, { key: 'ArrowDown', altKey: true });
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    act(() => {
      fireEvent.click(within(document.body).getByRole('menuitem', { name: /列の固定/ }));
    });
    act(() => {
      fireEvent.click(within(document.body).getByRole('menuitemradio', { name: '固定しない' }));
    });
    expect(onColumnsChange).toHaveBeenCalledTimes(1);
    const next = onColumnsChange.mock.calls[0]?.[0] as GridColumn<Row>[];
    expect(next.map((column) => `${column.key}${column.pinned ? `:${column.pinned}` : ''}`)).toEqual([
      'id:left',
      'name',
      'qty',
      'price',
      'category',
      'status:right',
    ]);
  });

  it('列メニュー(Alt+↓)の一番上にその列のグループの開閉の項目がある(G5-02)', async () => {
    const onColumnGroupOpenChange = vi.fn();
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<Harness gridRef={ref} enableColumnMenu onColumnGroupOpenChange={onColumnGroupOpenChange} />);
    const shell = document.querySelector<HTMLElement>('.ssg-shell')!;
    const openMenu = async (key: string) => {
      act(() => {
        ref.current?.setActiveCell({ row: 0, col: ref.current.getColIndex(key) });
      });
      await act(async () => {
        fireEvent.keyDown(shell, { key: 'ArrowDown', altKey: true });
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      });
      return within(document.body).getByRole('menu');
    };
    const items = (menu: HTMLElement) => within(menu).getAllByRole('menuitem').map((item) => item.textContent);
    // 数量: 売上(開閉できる)の中。金額は開閉できないので出さない。
    const qtyMenu = await openMenu('qty');
    expect(items(qtyMenu)[0]).toBe('売上 を閉じる');
    expect(items(qtyMenu)).not.toContain('金額 を閉じる');
    act(() => {
      fireEvent.click(within(qtyMenu).getByRole('menuitem', { name: '売上 を閉じる' }));
    });
    expect(onColumnGroupOpenChange).toHaveBeenCalledWith(expect.objectContaining({ groupKey: 'sales', open: false }));
    expect(headerCell(document.body, 'qty')).toBeNull();
    // 閉じて残った単価のメニューでは「開く」。
    const priceMenu = await openMenu('price');
    expect(items(priceMenu)[0]).toBe('売上 を開く');
    // グループに入っていない列・開閉できないグループだけの列には出さない。
    act(() => {
      fireEvent.keyDown(document.body, { key: 'Escape' });
    });
    const nameMenu = await openMenu('name');
    expect(items(nameMenu).some((text) => text?.includes('を閉じる') || text?.includes('を開く'))).toBe(false);
  });

  it('initialState の closedColumnGroups で閉じて始められ、最初の描画では通知しない', () => {
    const onColumnGroupOpenChange = vi.fn();
    const { container } = setup({ onColumnGroupOpenChange, initialState: { closedColumnGroups: ['sales'] } });
    expect(headerCell(container, 'qty')).toBeNull();
    expect(onColumnGroupOpenChange).not.toHaveBeenCalled();
  });
});

describe('列のグループ: 同じ名前の列の見分け(G2-03)', () => {
  it('並べ替えの文・フィルターの一覧とポップオーバーの見出しで、同じ名前の列にグループの名前を前に付ける', async () => {
    const sameTitleColumns: GridColumn<Row>[] = baseColumns.map((column) =>
      column.key === 'category' ? { ...column, title: '単価', filterType: 'text' } : column.key === 'price' ? { ...column, filterType: 'number' } : column,
    );
    const summaries: string[] = [];
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(
      <Harness
        gridRef={ref}
        columns={sameTitleColumns}
        enableColumnFilter
        renderTopBar={(context) => {
          summaries.push(context.derivedSummary.sortSummaryText);
          // 公開の columns は列定義のまま。
          expect(context.columns.find((column) => column.key === 'category')?.title).toBe('単価');
          return null;
        }}
      />,
    );
    act(() => {
      ref.current?.applyState({
        sort: [
          { columnKey: 'price', direction: 'asc' },
          { columnKey: 'category', direction: 'desc' },
          { columnKey: 'name', direction: 'asc' },
        ],
        filters: { columnFilters: { category: { kind: 'text', value: 'A' } } },
      });
    });
    const last = summaries[summaries.length - 1] ?? '';
    expect(last).toContain('金額 › 単価');
    expect(last).toContain('売上 › 単価');
    expect(last).toContain('名前');
    expect(last).not.toContain('› 名前');
    await act(async () => {
      ref.current?.openFilterManager();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
    expect(within(document.body).getByText('売上 › 単価')).toBeTruthy();
  });
});

describe('列のグループ: 選択と幅', () => {
  it('グループの見出しを押すと中の列をまとめて選び、Shift で今の選択から広げる(起点のグループは丸ごと残す)', () => {
    const { container, ref } = setup();
    const qtyCol = ref.current!.getColIndex('qty');
    const priceCol = ref.current!.getColIndex('price');
    const nameCol = ref.current!.getColIndex('name');
    const [amount] = groupCells(container, 'amount');
    fireEvent.pointerDown(amount!, { button: 0, pointerType: 'mouse', pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse', pointerId: 1 });
    expect(ref.current?.getSelection()).toEqual({ type: 'col', startCol: qtyCol, endCol: priceCol });
    expect(amount?.classList.contains('ssg-header-cell--selected')).toBe(true);

    const centerProduct = groupCells(container, 'product')[1];
    fireEvent.pointerDown(centerProduct!, { button: 0, pointerType: 'mouse', pointerId: 1, shiftKey: true });
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse', pointerId: 1 });
    const selection = ref.current?.getSelection();
    expect(selection?.type).toBe('col');
    if (selection?.type === 'col') {
      // 1.6.0 の実アプリの点検 G1-02: 左へ広げても、起点の「金額」(数量・単価)は丸ごと残す。
      expect([Math.min(selection.startCol, selection.endCol), Math.max(selection.startCol, selection.endCol)]).toEqual([
        nameCol,
        priceCol,
      ]);
    }

    // セルを押してから Shift+グループの見出し: そのセルの列からグループの遠い方の端までの列の選択。
    act(() => {
      ref.current?.selectCell(1, nameCol);
    });
    fireEvent.pointerDown(amount!, { button: 0, pointerType: 'mouse', pointerId: 1, shiftKey: true });
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse', pointerId: 1 });
    expect(ref.current?.getSelection()).toEqual({ type: 'col', startCol: nameCol, endCol: priceCol });
  });

  it('グループの見出しを押したまま動かしても中の列は選んだまま。外へ出ればグループを含めて広げる', () => {
    const { container, ref } = setup();
    const nameCol = ref.current!.getColIndex('name');
    const qtyCol = ref.current!.getColIndex('qty');
    const priceCol = ref.current!.getColIndex('price');
    const categoryCol = ref.current!.getColIndex('category');
    const [amount] = groupCells(container, 'amount');
    fireEvent.pointerDown(amount!, { button: 0, pointerType: 'mouse', pointerId: 1 });
    // グループの中の列見出しの上を通っても縮まない。
    fireEvent.pointerEnter(headerCell(container, 'qty')!, { pointerId: 1 });
    expect(ref.current?.getSelection()).toEqual({ type: 'col', startCol: qtyCol, endCol: priceCol });
    // 右へ出ると数量から右へ、左へ出ると単価から左へ広げる。
    fireEvent.pointerEnter(headerCell(container, 'category')!, { pointerId: 1 });
    expect(ref.current?.getSelection()).toEqual({ type: 'col', startCol: qtyCol, endCol: categoryCol });
    fireEvent.pointerEnter(headerCell(container, 'name')!, { pointerId: 1 });
    expect(ref.current?.getSelection()).toEqual({ type: 'col', startCol: priceCol, endCol: nameCol });
    fireEvent.pointerEnter(headerCell(container, 'price')!, { pointerId: 1 });
    expect(ref.current?.getSelection()).toEqual({ type: 'col', startCol: qtyCol, endCol: priceCol });
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse', pointerId: 1 });
    // 離した後に列見出しから始めた選択はいつもどおり。
    fireEvent.pointerDown(headerCell(container, 'name')!, { button: 0, pointerType: 'mouse', pointerId: 1 });
    fireEvent.pointerEnter(headerCell(container, 'qty')!, { pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse', pointerId: 1 });
    expect(ref.current?.getSelection()).toEqual({ type: 'col', startCol: nameCol, endCol: qtyCol });
  });

  it('renderHeader の中のボタンを押しても列を選ばない', () => {
    const onClick = vi.fn();
    const custom: GridColumnGroup[] = [
      {
        key: 'sales',
        title: '売上',
        renderHeader: () => (
          <button type="button" onClick={onClick}>
            詳細
          </button>
        ),
        children: ['qty', 'price'],
      },
    ];
    const { container, ref, getByRole } = setup({ columnGroups: custom });
    const button = getByRole('button', { name: '詳細' });
    fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse', pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse', pointerId: 1 });
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(ref.current?.getSelection()).toBeNull();
    // ボタンの外(グループの見出しの余白)を押せば選ぶ。
    fireEvent.pointerDown(groupCells(container, 'sales')[0]!, { button: 0, pointerType: 'mouse', pointerId: 1 });
    fireEvent.pointerUp(window, { button: 0, pointerType: 'mouse', pointerId: 1 });
    expect(ref.current?.getSelection()?.type).toBe('col');
  });

  it('右端を引くと中の見えている列の幅を今の比のまま変える', () => {
    const { container, ref } = setup();
    const [amount] = groupCells(container, 'amount');
    const handle = amount!.querySelector<HTMLElement>('.ssg-header-resize');
    expect(handle).not.toBeNull();
    fireEvent.pointerDown(handle!, { button: 0, pointerType: 'mouse', pointerId: 1, clientX: 500 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 600 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 600 });
    // 80 : 120 のまま 200 → 300。
    expect(ref.current?.getState().columnWidths).toMatchObject({ qty: 120, price: 180 });
  });
});

describe('列のグループ: エクスポート', () => {
  it('includeColumnGroups のときだけ段を出す(CSV はグループの最初の列にだけ名前)', () => {
    const { ref } = setup();
    expect(ref.current?.getExportData().columnGroups).toBeUndefined();
    const data = ref.current?.getExportData({ includeColumnGroups: true });
    expect(data?.columns.map((column) => column.title)).toEqual(['ID', '名前', '数量', '単価', 'カテゴリ', '状態']);
    expect(data?.columnGroups).toEqual([
      [
        { key: 'product', title: '商品', start: 0, span: 2 },
        { key: 'sales', title: '売上', start: 2, span: 3 },
      ],
      [{ key: 'amount', title: '金額', start: 2, span: 2 }],
    ]);
    const csv = ref.current?.exportCsv({ includeColumnGroups: true }) ?? '';
    expect(csv.split('\r\n').slice(0, 3)).toEqual(['商品,,売上,,,', ',,金額,,,', 'ID,名前,数量,単価,カテゴリ,状態']);
    expect((ref.current?.exportCsv() ?? '').split('\r\n')[0]).toBe('ID,名前,数量,単価,カテゴリ,状態');
  });
});

describe('列のグループ: 列の並べ替えとツールパネル', () => {
  it('onColumnsChange があるときだけ掴み手を出す', () => {
    const first = setup();
    expect(first.container.querySelector('.ssg-col-group-grip')).toBeNull();
    cleanup();
    const second = setup({ controlled: true });
    expect(groupCells(second.container, 'sales')[0]?.querySelector('.ssg-col-group-grip')).not.toBeNull();
  });

  it('「列」タブはグループごとにまとめ、グループのチェックで中の列をまとめて表示 / 非表示にする', async () => {
    const { ref, findByRole } = setup({ controlled: true });
    act(() => {
      ref.current?.openFilterManager();
    });
    fireEvent.click(await findByRole('tab', { name: '列' }));
    const panel = document.querySelector<HTMLElement>('.ssg-toolpanel');
    const salesGroup = await within(panel!).findByRole('group', { name: '売上' });
    const salesToggle = salesGroup.querySelector<HTMLElement>(':scope > .ssg-chooser-group-heading button');
    expect(salesToggle?.getAttribute('aria-pressed')).toBe('true');
    expect(within(salesGroup).getByRole('group', { name: '金額' })).toBeTruthy();
    fireEvent.click(salesToggle!);
    expect(ref.current?.getState().columns?.filter((column) => column.visible === false).map((column) => column.key)).toEqual([
      'qty',
      'price',
      'category',
    ]);
    expect(salesToggle?.getAttribute('aria-pressed')).toBe('false');
    // 中の 1 列を戻すと mixed、もう一度押すと全部表示。
    const amountGroup = within(salesGroup).getByRole('group', { name: '金額' });
    fireEvent.click(within(amountGroup).getAllByRole('button', { pressed: false })[1]!);
    expect(salesToggle?.getAttribute('aria-pressed')).toBe('mixed');
    fireEvent.click(salesToggle!);
    expect(ref.current?.getState().columns?.some((column) => column.visible === false)).toBe(false);
  });
});

describe('列のグループ: 英語の文言', () => {
  it('開閉のボタンの名前は localeText の expandColumnGroup / collapseColumnGroup', () => {
    const { container } = setup({ localeText: localeTextEn });
    const [sales] = groupCells(container, 'sales');
    const button = within(sales!).getByRole('button', { name: 'Collapse 売上' });
    fireEvent.click(button);
    expect(within(groupCells(container, 'sales')[0]!).getByRole('button', { name: 'Expand 売上' })).toBeTruthy();
  });
});