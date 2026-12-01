// 追加(1.9.0 / ツリーデータ): treeData の結合テストです。木の列の字下げと開閉の印・読み上げ(treegrid / aria-level ほか)・
//   印とキーとハンドルの開閉・onTreeRowOpenChange・子を持つ行の集計のセル(読み取り専用・renderCell の ctx)・絞り込み・
//   並べ替え・検索の移動で親を開く・エディタの字下げ・合計行・開発時の警告を固定します(行の並びの細かい決まりは core の
//   engine/treeData.integration.test.ts)。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { CellRenderContext, GridColumn, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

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

type Dept = { id: string; parentId: string | null; name: string; budget: number };
// 本社 ─ 営業部 ─ 第一課 / 第二課、本社 ─ 開発部 ─ 基盤課、監査室(子なし)。
const rows: Dept[] = [
  { id: 'a', parentId: null, name: '本社', budget: 0 },
  { id: 'b', parentId: 'a', name: '営業部', budget: 0 },
  { id: 'b1', parentId: 'b', name: '第一課', budget: 100 },
  { id: 'b2', parentId: 'b', name: '第二課', budget: 200 },
  { id: 'c', parentId: 'a', name: '開発部', budget: 0 },
  { id: 'c1', parentId: 'c', name: '基盤課', budget: 300 },
  { id: 'd', parentId: null, name: '監査室', budget: 50 },
];
const columns: GridColumn<Dept>[] = [
  { key: 'name', title: '部署', width: 200, editable: true },
  { key: 'budget', title: '予算', width: 120, editable: true, editor: { type: 'number' }, aggFunc: 'sum' },
];
const treeData = { getParentKey: (row: Dept) => row.parentId, column: 'name' };

const setup = (extra?: Partial<SpreadsheetGridProps<Dept>>) => {
  const ref = createRef<SpreadsheetGridHandle<Dept>>();
  const utils = render(
    <SpreadsheetGrid<Dept>
      ref={ref}
      rows={rows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      treeData={treeData}
      {...extra}
    />,
  );
  const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
  return { ...utils, ref, shell };
};

// 行は行番号の列(左のペイン)と中央のペインに 1 つずつ描かれるので、中央のペインの行で数えます。
const centerRows = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('.ssg-body-row')).filter((row) =>
    row.querySelector('[data-ssg-col-key="name"]'),
  );
const visibleKeys = (container: HTMLElement) => centerRows(container).map((row) => row.getAttribute('data-row-key'));
const rowOf = (container: HTMLElement, key: string) => centerRows(container).find((row) => row.getAttribute('data-row-key') === key);
const cellOf = (container: HTMLElement, key: string, column: string) =>
  rowOf(container, key)?.querySelector<HTMLElement>(`[data-ssg-col-key="${column}"]`) ?? null;
const toggleOf = (container: HTMLElement, key: string) => cellOf(container, key, 'name')?.querySelector<HTMLButtonElement>('.ssg-tree-toggle') ?? null;

describe('treeData: 描画と読み上げ', () => {
  it('本体は treegrid で、行に深さ・きょうだいの位置と数・開閉、木の列に字下げと印、子を持つ行の集計のセルに集計値', () => {
    const { container } = setup();
    expect(container.querySelector('[role="treegrid"]')).not.toBeNull();
    expect(container.querySelector('[role="grid"]')).toBeNull();
    expect(visibleKeys(container)).toEqual(['a', 'b', 'b1', 'b2', 'c', 'c1', 'd']);

    const a = rowOf(container, 'a')!;
    expect(a.getAttribute('aria-level')).toBe('1');
    expect(a.getAttribute('aria-expanded')).toBe('true');
    expect(a.getAttribute('aria-posinset')).toBe('1');
    expect(a.getAttribute('aria-setsize')).toBe('2');
    expect(a.getAttribute('data-ssg-tree-level')).toBe('0');
    const b1 = rowOf(container, 'b1')!;
    expect(b1.getAttribute('aria-level')).toBe('3');
    expect(b1.hasAttribute('aria-expanded')).toBe(false);
    expect(b1.getAttribute('aria-posinset')).toBe('1');
    expect(b1.getAttribute('aria-setsize')).toBe('2');
    expect(rowOf(container, 'd')!.getAttribute('aria-posinset')).toBe('2');

    // 木の列のセルだけ .ssg-tree-cell。字下げは深さぶん、子の無い行は印の代わりに同じ幅の空き。
    expect(cellOf(container, 'b1', 'name')!.classList.contains('ssg-tree-cell')).toBe(true);
    expect(cellOf(container, 'b1', 'budget')!.classList.contains('ssg-tree-cell')).toBe(false);
    expect(cellOf(container, 'b1', 'name')!.querySelector<HTMLElement>('.ssg-tree-indent')!.style.width).toBe(
      'calc(var(--ssg-tree-indent) * 2)',
    );
    expect(cellOf(container, 'a', 'name')!.querySelector('.ssg-tree-indent')).toBeNull();
    expect(toggleOf(container, 'b1')).toBeNull();
    expect(cellOf(container, 'b1', 'name')!.querySelector('.ssg-tree-spacer')).not.toBeNull();
    const toggle = toggleOf(container, 'a')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('本社 を閉じる');
    expect(toggle.getAttribute('tabindex')).toBe('-1');
    expect(cellOf(container, 'b1', 'name')!.textContent).toContain('第一課');

    // 子を持つ行の集計のある列は、下にある末端の行の合計(本社 = 100 + 200 + 300)。子の無い行は自分の値。
    expect(cellOf(container, 'a', 'budget')!.textContent).toBe('600');
    expect(cellOf(container, 'b', 'budget')!.textContent).toBe('300');
    expect(cellOf(container, 'd', 'budget')!.textContent).toBe('50');
  });

  it('defaultOpenDepth: 1 は一番上の行だけを開く', () => {
    const { container } = setup({ treeData: { ...treeData, defaultOpenDepth: 1 } });
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'd']);
    expect(rowOf(container, 'b')!.getAttribute('aria-expanded')).toBe('false');
    expect(toggleOf(container, 'b')!.getAttribute('aria-label')).toBe('営業部 を開く');
  });
});

describe('treeData: 開閉', () => {
  it('印を押すと開閉し、行ごとに onTreeRowOpenChange・getState().closedTreeRows・onStateChange', () => {
    const onTreeRowOpenChange = vi.fn();
    const onStateChange = vi.fn();
    const { container, ref } = setup({ onTreeRowOpenChange, onStateChange });
    fireEvent.click(toggleOf(container, 'b')!);
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'c1', 'd']);
    expect(onTreeRowOpenChange).toHaveBeenCalledTimes(1);
    expect(onTreeRowOpenChange).toHaveBeenLastCalledWith({ rowKey: 'b', open: false });
    expect(ref.current?.getState().closedTreeRows).toEqual(['b']);
    expect(onStateChange.mock.calls.at(-1)?.[0].closedTreeRows).toEqual(['b']);

    fireEvent.click(toggleOf(container, 'b')!);
    expect(visibleKeys(container)).toEqual(['a', 'b', 'b1', 'b2', 'c', 'c1', 'd']);
    expect(onTreeRowOpenChange).toHaveBeenLastCalledWith({ rowKey: 'b', open: true });
    expect(ref.current?.getState().closedTreeRows).toEqual([]);
  });

  it('印を押してもアクティブセルと選択は動かない(展開行の印と同じ。動かすと見せるスクロールで印がずれて click が届かなかった)', () => {
    const { container, ref } = setup({});
    act(() => ref.current?.setActiveCell({ row: 0, col: 1 }));
    const toggle = toggleOf(container, 'b')!;
    fireEvent.pointerDown(toggle, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(toggle, { button: 0, pointerId: 1 });
    fireEvent.click(toggle);
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'c1', 'd']);
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: 1 });
    expect(document.activeElement).toBe(container.querySelector('.ssg-shell'));
  });

  it('木の列のセルで Alt+Shift+↑ で閉じて Alt+Shift+↓ で開く(ほかの列では開閉しない)', () => {
    const { container, ref, shell } = setup();
    act(() => {
      ref.current?.setActiveCell({ row: 1, col: 1 });
    });
    fireEvent.keyDown(shell, { key: 'ArrowUp', altKey: true, shiftKey: true });
    expect(visibleKeys(container)).toHaveLength(7);
    act(() => {
      ref.current?.setActiveCell({ row: 1, col: 0 });
    });
    fireEvent.keyDown(shell, { key: 'ArrowUp', altKey: true, shiftKey: true });
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'c1', 'd']);
    fireEvent.keyDown(shell, { key: 'ArrowDown', altKey: true, shiftKey: true });
    expect(visibleKeys(container)).toHaveLength(7);
  });

  it('閉じて隠れた行にあったアクティブセルは閉じた親へ移る', () => {
    const { ref } = setup();
    act(() => {
      ref.current?.setActiveCell({ row: 3, col: 1 });
    });
    act(() => {
      ref.current?.setTreeRowOpen('b', false);
    });
    expect(ref.current?.getActiveCell()).toEqual({ row: 1, col: 1 });
  });

  it('ハンドル: collapseAllTreeRows / expandAllTreeRows は知らせず、revealRow は開いた親ごとに上から知らせる', () => {
    const onTreeRowOpenChange = vi.fn();
    const { container, ref } = setup({ onTreeRowOpenChange });
    act(() => {
      ref.current?.collapseAllTreeRows();
    });
    expect(visibleKeys(container)).toEqual(['a', 'd']);
    act(() => {
      ref.current?.revealRow('c1');
    });
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'c1', 'd']);
    expect(onTreeRowOpenChange.mock.calls.map(([params]) => params)).toEqual([
      { rowKey: 'a', open: true },
      { rowKey: 'c', open: true },
    ]);
    act(() => {
      ref.current?.expandAllTreeRows();
    });
    expect(visibleKeys(container)).toHaveLength(7);
    expect(onTreeRowOpenChange).toHaveBeenCalledTimes(2);
  });

  it('initialState の closedTreeRows で閉じた状態から始める', () => {
    const { container } = setup({ initialState: { closedTreeRows: ['b'] } });
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'c1', 'd']);
  });
});

describe('treeData: 子を持つ行の集計のセル', () => {
  it('子を持つ行の集計のセルは編集を始めない(子の無い行は今までどおり)', () => {
    const { container, ref, shell } = setup();
    act(() => {
      ref.current?.setActiveCell({ row: 0, col: 1 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    expect(container.querySelector('.ssg-cell-editor')).toBeNull();
    act(() => {
      ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    expect(container.querySelector('.ssg-cell-editor')).not.toBeNull();
  });

  it('renderCell の ctx.tree はツリーデータの行のどのセルにも入り、子を持つ行の集計のセルでは ctx.value が集計値', () => {
    const seen = new Map<string, Pick<CellRenderContext<Dept>, 'value' | 'tree'>>();
    const renderColumns: GridColumn<Dept>[] = columns.map((column) => ({
      ...column,
      renderCell: (ctx: CellRenderContext<Dept>) => {
        seen.set(`${String(ctx.rowKey)}:${column.key}`, { value: ctx.value, tree: ctx.tree });
        return <span className="custom">{String(ctx.value)}</span>;
      },
    }));
    const { container } = setup({ columns: renderColumns });
    expect(seen.get('a:budget')?.value).toBe(600);
    expect(seen.get('b1:budget')?.value).toBe(100);
    expect(seen.get('a:budget')?.tree).toMatchObject({ level: 0, hasChildren: true, open: true });
    expect(seen.get('b1:name')?.tree).toMatchObject({ level: 2, hasChildren: false, open: false });
    // 木の列は renderCell があってもグリッドが字下げと印を描く(renderCell は印の右の中身)。
    const nameCell = cellOf(container, 'b', 'name')!;
    expect(nameCell.querySelector('.ssg-tree-toggle')).not.toBeNull();
    expect(nameCell.querySelector('.custom')?.textContent).toBe('営業部');
    act(() => {
      seen.get('b:name')?.tree?.setOpen(false);
    });
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'c1', 'd']);
  });

  it('木の列に aggFunc を書いても子を持つ行は自分の名前で、編集できる(合計行には個数)', () => {
    const { container, ref, shell } = setup({
      totalRow: true,
      columns: [{ ...columns[0]!, aggFunc: 'count' }, columns[1]!],
    });
    expect(cellOf(container, 'a', 'name')!.textContent).toContain('本社');
    expect(container.querySelector('.ssg-total-row .ssg-total-cell[data-ssg-col-key="name"]')?.textContent).toContain('4');
    act(() => {
      ref.current?.setActiveCell({ row: 0, col: 0 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    expect(container.querySelector('.ssg-cell-editor-input')).not.toBeNull();
  });

  it('合計行は末端の行だけを集計する(親の集計と二重に数えない)', () => {
    const { container } = setup({ totalRow: true });
    expect(
      container.querySelector('.ssg-total-row .ssg-total-cell[data-ssg-col-key="budget"]')?.textContent,
    ).toContain('650');
  });
});

describe('treeData: 絞り込み・並べ替え・検索', () => {
  it('絞り込みは当たった行とそこまでの親を出し、当たっていない親は薄い文字で、親の集計は当たった行だけ', async () => {
    const { container, ref } = setup({ enableGlobalFilter: true });
    act(() => {
      ref.current?.applyState({ filters: { globalText: '第二' } });
    });
    await waitFor(() => {
      expect(visibleKeys(container)).toEqual(['a', 'b', 'b2']);
    });
    expect(rowOf(container, 'a')!.classList.contains('ssg-body-row--tree-unmatched')).toBe(true);
    expect(rowOf(container, 'b')!.classList.contains('ssg-body-row--tree-unmatched')).toBe(true);
    expect(rowOf(container, 'b2')!.classList.contains('ssg-body-row--tree-unmatched')).toBe(false);
    expect(cellOf(container, 'a', 'budget')!.textContent).toBe('200');
    // 絞り込みを外すと元の木に戻る。
    act(() => {
      ref.current?.applyState({ filters: { globalText: '' } });
    });
    await waitFor(() => {
      expect(visibleKeys(container)).toHaveLength(7);
    });
  });

  it('並べ替えはきょうだいの中で、子を持つ行は集計値で比べる', () => {
    const { container, ref } = setup();
    act(() => {
      ref.current?.applyState({ sort: [{ columnKey: 'budget', direction: 'desc' }] });
    });
    // 本社(600)> 監査室(50)、本社の下は 営業部(300)と 開発部(300)が同じなので rows の順、営業部の下は 第二課 > 第一課。
    expect(visibleKeys(container)).toEqual(['a', 'b', 'b2', 'b1', 'c', 'c1', 'd']);
  });

  it('検索は閉じた中の行にも当たり、その結果へ移るときに親を開く', async () => {
    const onTreeRowOpenChange = vi.fn();
    const { container, ref } = setup({ find: true, onTreeRowOpenChange });
    act(() => {
      ref.current?.collapseAllTreeRows();
    });
    expect(visibleKeys(container)).toEqual(['a', 'd']);
    act(() => {
      ref.current?.openFind('第二');
    });
    await act(async () => {
      for (let i = 0; i < 6; i += 1) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    });
    expect(visibleKeys(container)).toEqual(['a', 'b', 'b1', 'b2', 'c', 'd']);
    expect(ref.current?.getActiveCell()).toEqual({ row: 3, col: 0 });
    expect(container.querySelector('.ssg-find-mark')?.closest('.ssg-body-row')?.getAttribute('data-row-key')).toBe('b2');
    expect(onTreeRowOpenChange.mock.calls.map(([params]) => params)).toEqual([
      { rowKey: 'a', open: true },
      { rowKey: 'b', open: true },
    ]);
  });
});

describe('treeData: 編集の入力欄', () => {
  it('木の列のセルの入力欄は字下げと印の右から始まる(ほかの列はセルの左から)', () => {
    const { container, ref, shell } = setup();
    act(() => {
      ref.current?.setActiveCell({ row: 2, col: 0 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    const editor = container.querySelector<HTMLElement>('.ssg-cell-editor')!;
    expect(editor.style.left).toContain('var(--ssg-tree-indent) * 2');
    expect(editor.style.width).toContain('calc(');
    fireEvent.keyDown(container.querySelector('.ssg-cell-editor-input')!, { key: 'Escape' });
    act(() => {
      ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    expect(container.querySelector<HTMLElement>('.ssg-cell-editor')!.style.left).not.toContain('--ssg-tree-indent');
  });
});

describe('treeData: 一緒に使えないもの(開発時の警告)', () => {
  const treeWarnings = (warn: { mock: { calls: unknown[][] } }) =>
    warn.mock.calls.map(([message]) => String(message)).filter((message) => message.includes('treeData'));

  it('rowKeyGetter が無いときは平らな表のままで警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = setup({ rowKeyGetter: undefined });
    expect(container.querySelector('[role="treegrid"]')).toBeNull();
    expect(container.querySelectorAll('.ssg-tree-toggle')).toHaveLength(0);
    expect(treeWarnings(warn)).toHaveLength(1);
  });

  it('rowGroup と一緒のときはツリーデータが勝ち、警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = setup({
      columns: [{ ...columns[0]!, rowGroup: true }, columns[1]!],
    });
    expect(container.querySelector('[role="treegrid"]')).not.toBeNull();
    expect(container.querySelector('.ssg-group-toggle')).toBeNull();
    expect(visibleKeys(container)).toHaveLength(7);
    expect(treeWarnings(warn)).toHaveLength(1);
  });
});