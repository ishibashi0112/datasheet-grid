// 追加(1.9.0 / ツリーデータ): treeData の結合テストです。木の列の字下げと開閉の印・読み上げ(treegrid / aria-level ほか)・
//   印とキーとハンドルの開閉・onTreeRowOpenChange・子を持つ行の集計のセル(読み取り専用・renderCell の ctx)・絞り込み・
//   並べ替え・検索の移動で親を開く・エディタの字下げ・合計行・開発時の警告を固定します(行の並びの細かい決まりは core の
//   engine/treeData.integration.test.ts)。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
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

  it('親の名前で絞り込むと、その下の行もすべて当たった行として出し、親の集計も下の行すべて(案 A。T1-02 / T3-03 / T4-06)', async () => {
    let filteredNames: string[] = [];
    const { container, ref } = setup({
      enableGlobalFilter: true,
      enableRowSelection: true,
      renderBottomBar: (context) => {
        filteredNames = context.filteredRows.map((row) => row.name);
        return null;
      },
    });
    act(() => {
      ref.current?.applyState({ filters: { globalText: '営業' } });
    });
    await waitFor(() => {
      expect(visibleKeys(container)).toEqual(['a', 'b', 'b1', 'b2']);
    });
    expect(rowOf(container, 'a')!.classList.contains('ssg-body-row--tree-unmatched')).toBe(true);
    for (const key of ['b', 'b1', 'b2']) {
      expect(rowOf(container, key)!.classList.contains('ssg-body-row--tree-unmatched')).toBe(false);
    }
    // 営業部の下の行(第一課 100 + 第二課 200)を、営業部と本社の両方で集計する。
    expect(cellOf(container, 'b', 'budget')!.textContent).toBe('300');
    expect(cellOf(container, 'a', 'budget')!.textContent).toBe('300');
    // バーの件数・slotContext.filteredRows は当たった行(見せる親の本社は入れない)。
    expect(filteredNames).toEqual(['営業部', '第一課', '第二課']);
    // 見出しのチェックボックスは当たった行だけを選ぶ。
    const corner = container.querySelector<HTMLElement>('.ssg-corner-cell')!;
    fireEvent.pointerDown(corner, { button: 0 });
    expect(ref.current?.getSelectedRowKeys()).toEqual(['b', 'b1', 'b2']);
    expect(corner.querySelector('[aria-checked]')?.getAttribute('aria-checked')).toBe('true');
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
    // 枠はセルの左の余白 + 字下げ + 印の右から(印を隠さない。中の文字は余白なしで印の右。点検 T1-05)。
    expect(editor.style.left).toContain('var(--ssg-cell-pad-x) + var(--ssg-tree-indent) * 2 + 18px');
    expect(editor.style.width).toContain('calc(');
    expect(editor.classList.contains('ssg-cell-editor--tree-inset')).toBe(true);
    fireEvent.keyDown(container.querySelector('.ssg-cell-editor-input')!, { key: 'Escape' });
    act(() => {
      ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    expect(container.querySelector<HTMLElement>('.ssg-cell-editor')!.style.left).not.toContain('--ssg-tree-indent');
  });
});

describe('treeData: 見直しで直したもの', () => {
  it('今と同じ開閉では知らせない(開いている行の setTreeRowOpen(key, true)・Alt+Shift+↓。TDA-4)', () => {
    const onTreeRowOpenChange = vi.fn();
    const { ref, shell } = setup({ onTreeRowOpenChange });
    act(() => {
      ref.current?.setTreeRowOpen('a', true);
    });
    act(() => {
      ref.current?.setActiveCell({ row: 0, col: 0 });
    });
    fireEvent.keyDown(shell, { key: 'ArrowDown', altKey: true, shiftKey: true });
    expect(onTreeRowOpenChange).not.toHaveBeenCalled();
  });

  it('revealRow は閉じている親だけを開いて知らせる(閉じた親の下で開いたまま隠れていた親は知らせない。TDA-4)', () => {
    const onTreeRowOpenChange = vi.fn();
    const { container, ref } = setup({ onTreeRowOpenChange });
    act(() => {
      ref.current?.setTreeRowOpen('a', false);
    });
    onTreeRowOpenChange.mockClear();
    act(() => {
      ref.current?.revealRow('b1');
    });
    expect(visibleKeys(container)).toContain('b1');
    expect(onTreeRowOpenChange.mock.calls.map(([params]) => params)).toEqual([{ rowKey: 'a', open: true }]);
  });

  it('同じ操作の中で閉じた直後の revealRow でもその行が見える(TDA-1)', () => {
    const { container, ref } = setup();
    act(() => {
      ref.current?.collapseAllTreeRows();
      ref.current?.revealRow('b1');
    });
    expect(visibleKeys(container)).toContain('b1');
    act(() => {
      ref.current?.setTreeRowOpen('a', false);
      ref.current?.revealRow('c1');
    });
    expect(visibleKeys(container)).toContain('c1');
    act(() => {
      ref.current?.applyState({ closedTreeRows: ['a', 'b'] });
      ref.current?.revealRow('b2');
    });
    expect(visibleKeys(container)).toContain('b2');
  });

  it('子を持つ行の集計のセルには入力の検査の印・条件付き書式を付けず、cellClassName の value は集計値(TDA-2)', () => {
    const seen = new Map<string, unknown>();
    // 親の自分の値(5000)は見えないので、データバーの最大にも数えない。
    const cfRows = rows.map((row) => (row.id === 'a' ? { ...row, budget: 5000 } : row));
    const { container, ref } = setup({
      rows: cfRows,
      columns: [
        columns[0]!,
        {
          ...columns[1]!,
          editor: { type: 'number', max: 1000 },
          conditionalFormat: { dataBar: { color: 'red' }, colorScale: {} },
          cellClassName: (ctx) => {
            seen.set(String(ctx.rowKey), ctx.value);
            return undefined;
          },
        },
      ],
    });
    const parentCell = cellOf(container, 'a', 'budget')!;
    expect(parentCell.textContent).toContain('600');
    expect(parentCell.classList.contains('ssg-body-cell--invalid')).toBe(false);
    expect(parentCell.querySelector('.ssg-cf-bar')).toBeNull();
    expect(parentCell.getAttribute('style') ?? '').not.toContain('color-mix');
    // 葉で一番大きい c1(300)が帯いっぱい。
    expect(cellOf(container, 'c1', 'budget')!.querySelector<HTMLElement>('.ssg-cf-bar')!.style.width).toBe('100%');
    expect(seen.get('a')).toBe(600);
    expect(seen.get('c1')).toBe(300);
    expect((ref.current?.getInvalidCells() ?? []).map((cell) => cell.rowKey)).not.toContain('a');
  });

  it('行のオブジェクトの親を書き換えて新しい配列で渡すと木が付け替わる(TDA-5)', () => {
    const local = rows.map((row) => ({ ...row }));
    const view = (list: Dept[]) => (
      <SpreadsheetGrid<Dept> rows={list} columns={columns} rowKeyGetter={(row) => row.id} treeData={treeData} />
    );
    const { container, rerender } = render(view(local));
    expect(rowOf(container, 'd')!.getAttribute('aria-level')).toBe('1');
    local[6]!.parentId = 'c';
    rerender(view([...local]));
    expect(rowOf(container, 'd')!.getAttribute('aria-level')).toBe('3');
  });

  it('閉じた親の中の行の変更を元に戻すと、アクティブセルは閉じた親へ(閉じた後にその位置へ来た別の行ではない。点検 T1-03 / T4-01)', () => {
    const ref = createRef<SpreadsheetGridHandle<Dept>>();
    function Harness() {
      const [list, setList] = useState(rows);
      return (
        <SpreadsheetGrid<Dept>
          ref={ref}
          rows={list}
          onRowsChange={setList}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          treeData={treeData}
        />
      );
    }
    const { container } = render(<Harness />);
    const shell = container.querySelector<HTMLElement>('.ssg-shell')!;
    // 第二課(表示 3 行目)の予算を 999 にする。
    act(() => {
      ref.current?.setActiveCell({ row: 3, col: 1 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    const input = container.querySelector<HTMLInputElement>('.ssg-cell-editor-input')!;
    fireEvent.change(input, { target: { value: '999' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(cellOf(container, 'b2', 'budget')!.textContent).toBe('999');
    // 営業部を閉じ、ほかのセル(監査室)を選んでから元に戻す。
    act(() => {
      ref.current?.setTreeRowOpen('b', false);
    });
    act(() => {
      ref.current?.setActiveCell({ row: 4, col: 1 });
    });
    fireEvent.keyDown(shell, { key: 'z', ctrlKey: true });
    // 表示 3 行目は閉じた後の基盤課。アクティブセルは閉じた営業部(表示 1 行目)へ。
    expect(ref.current?.getState().closedTreeRows).toEqual(['b']);
    expect(ref.current?.getActiveCell()).toEqual({ row: 1, col: 1 });
    // やり直すと、元に戻したときにいたセル(監査室)へ。
    fireEvent.keyDown(shell, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(ref.current?.getActiveCell()).toEqual({ row: 4, col: 1 });
    act(() => {
      ref.current?.setTreeRowOpen('b', true);
    });
    expect(cellOf(container, 'b2', 'budget')!.textContent).toBe('999');
  });

  it('getParentKey を替えたときは rows の配列も作り直すと木が付け替わる(同じ配列のままでは作り直さない。TDA-3)', () => {
    type Alt = Dept & { altParent: string | null };
    const altRows: Alt[] = rows.map((row) => ({ ...row, altParent: row.id === 'c1' ? 'b' : row.parentId }));
    const altColumns: GridColumn<Alt>[] = [
      { key: 'name', title: '部署', width: 200 },
      { key: 'budget', title: '予算', width: 120, aggFunc: 'sum' },
    ];
    const view = (list: Alt[], getParentKey: (row: Alt) => string | null) => (
      <SpreadsheetGrid<Alt>
        rows={list}
        columns={altColumns}
        rowKeyGetter={(row) => row.id}
        treeData={{ getParentKey, column: 'name' }}
      />
    );
    const { container, rerender } = render(view(altRows, (row) => row.parentId));
    expect(rowOf(container, 'c1')!.getAttribute('aria-level')).toBe('3');
    rerender(view([...altRows], (row) => row.altParent));
    // altParent では c1 の親は b(営業部)。
    expect(visibleKeys(container).indexOf('c1')).toBe(visibleKeys(container).indexOf('b2') + 1);
  });
});

describe('treeData: 実アプリの点検で直したもの', () => {
  // 本社(a)の下に 40 行、その後ろに監査室(d)。すべて閉じると a・d の 2 行。
  const tallRows: Dept[] = [
    { id: 'a', parentId: null, name: '本社', budget: 0 },
    ...Array.from({ length: 40 }, (_, i) => ({ id: `a${i}`, parentId: 'a', name: `課${i}`, budget: i })),
    { id: 'd', parentId: null, name: '監査室', budget: 50 },
    ...Array.from({ length: 60 }, (_, i) => ({ id: `z${i}`, parentId: null, name: `支店${i}`, budget: i })),
  ];
  // スクロール要素への書き込み(scrollTop の代入と scrollTo)を記録します(jsdom は書いても 0 のまま)。
  const spyScroll = (container: HTMLElement) => {
    const scroller = container.querySelector<HTMLElement>('[role="treegrid"]')!;
    const writes: number[] = [];
    let top = 0;
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => 100_000 });
    Object.defineProperty(scroller, 'scrollTop', {
      configurable: true,
      get: () => top,
      set: (value: number) => {
        top = value;
        writes.push(value);
      },
    });
    scroller.scrollTo = ((options: ScrollToOptions) => {
      top = options.top ?? top;
      writes.push(top);
    }) as typeof scroller.scrollTo;
    return writes;
  };

  it('開閉の印を押しても、下にあるアクティブセルの行まで表をスクロールしない(T2-01)', () => {
    const { container, ref } = setup({ rows: tallRows, treeData: { ...treeData, defaultOpenDepth: 0 } });
    act(() => {
      ref.current?.setActiveCell({ row: 1, col: 1 });
    });
    const writes = spyScroll(container);
    const toggle = rowOf(container, 'a')!.querySelector<HTMLElement>('.ssg-tree-toggle')!;
    fireEvent.click(toggle);
    // アクティブセルは監査室に付いていく(41 行下)が、表は動かない。
    expect(ref.current?.getActiveCell()).toEqual({ row: 41, col: 1 });
    expect(writes.filter((value) => value > 0)).toEqual([]);
  });

  it('アクティブセルが開く親より下にあっても、revealRow はその行までスクロールする(T2-02)', () => {
    const { container, ref } = setup({ rows: tallRows, treeData: { ...treeData, defaultOpenDepth: 0 } });
    act(() => {
      ref.current?.setActiveCell({ row: 1, col: 1 });
    });
    const writes = spyScroll(container);
    act(() => {
      ref.current?.revealRow('a30');
    });
    expect(ref.current?.getViewRowIndex('a30')).toBe(31);
    expect(ref.current?.getActiveCell()).toEqual({ row: 41, col: 1 });
    // 最後の書き込みは課30 が見える位置(監査室の行まで行かない)。
    const rowHeight = rowOf(container, 'a')!.getBoundingClientRect().height || 32;
    const last = writes.at(-1) ?? 0;
    expect(last).toBeGreaterThan(0);
    expect(last).toBeLessThan(31 * Math.max(rowHeight, 32));
  });

  it('行を別の親へ移しても、defaultOpenDepth で決まった開閉はその行に残る(移した先の深さで開閉しない。T6-01)', () => {
    const view = (list: Dept[]) => (
      <SpreadsheetGrid<Dept>
        rows={list}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        treeData={{ ...treeData, defaultOpenDepth: 1 }}
      />
    );
    const { container, rerender } = render(view(rows));
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'd']);
    // 閉じていた開発部(深さ 1)を根へ移しても閉じたまま。
    const moved = rows.map((row) => (row.id === 'c' ? { ...row, parentId: null } : row));
    rerender(view(moved));
    expect(visibleKeys(container)).toEqual(['a', 'b', 'c', 'd']);
    // 開いていた本社を監査室の下へ移しても開いたまま(子を持つ行になった監査室は今の深さ 0 で開く)。
    rerender(view(moved.map((row) => (row.id === 'a' ? { ...row, parentId: 'd' } : row))));
    expect(visibleKeys(container)).toEqual(['c', 'd', 'a', 'b']);
  });

  it('絞り込みの間に閉じた行は、絞り込みを外して同じ条件をもう一度入れたときには開いて出る(T6-03)', async () => {
    const { container, ref } = setup({ enableGlobalFilter: true });
    act(() => {
      ref.current?.applyState({ filters: { globalText: '第二' } });
    });
    await waitFor(() => {
      expect(visibleKeys(container)).toEqual(['a', 'b', 'b2']);
    });
    act(() => {
      ref.current?.setTreeRowOpen('b', false);
    });
    expect(visibleKeys(container)).toEqual(['a', 'b']);
    act(() => {
      ref.current?.applyState({ filters: { globalText: '' } });
    });
    await waitFor(() => {
      expect(visibleKeys(container)).toHaveLength(7);
    });
    act(() => {
      ref.current?.applyState({ filters: { globalText: '第二' } });
    });
    await waitFor(() => {
      expect(visibleKeys(container)).toEqual(['a', 'b', 'b2']);
    });
  });

  it('行を足したのと同じ処理の revealRow でも、足した行を見せて選ぶ(T6-07)', () => {
    const ref = createRef<SpreadsheetGridHandle<Dept>>();
    let setList: (next: Dept[]) => void = () => {};
    function Harness() {
      const [list, set] = useState(rows);
      setList = set;
      return (
        <SpreadsheetGrid<Dept>
          ref={ref}
          rows={list}
          onRowsChange={set}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          treeData={{ ...treeData, defaultOpenDepth: 0 }}
        />
      );
    }
    const { container } = render(<Harness />);
    expect(visibleKeys(container)).toEqual(['a', 'd']);
    act(() => {
      setList([...rows, { id: 'b3', parentId: 'b', name: '第三課', budget: 10 }]);
      ref.current?.revealRow('b3', { columnKey: 'name' });
    });
    expect(visibleKeys(container)).toEqual(['a', 'b', 'b1', 'b2', 'b3', 'c', 'd']);
    expect(ref.current?.getActiveCell()).toEqual({ row: 4, col: 0 });
    // 足していないキーは何もしない(1 度やり直して終わり)。
    act(() => {
      ref.current?.revealRow('nope');
    });
    act(() => {
      setList([...rows]);
    });
    expect(ref.current?.getActiveCell()).toEqual({ row: 4, col: 0 });
  });

  it('revealRow の columnKey: 親を開いてからそのセルを選ぶ(T1-01)', () => {
    const { ref } = setup({ treeData: { ...treeData, defaultOpenDepth: 0 } });
    act(() => {
      ref.current?.revealRow('c1', { columnKey: 'budget' });
    });
    // 本社・開発部を開いて a, b, c, c1, d。
    expect(ref.current?.getViewRowIndex('c1')).toBe(3);
    expect(ref.current?.getActiveCell()).toEqual({ row: 3, col: 1 });
  });

  it("activeCellFollows: 'row' でも、上の親を開いたときにアクティブセルは同じ行のまま(二重にずれない。T2-03)", () => {
    const { ref } = setup({
      rows: tallRows,
      activeCellFollows: 'row',
      treeData: { ...treeData, defaultOpenDepth: 0 },
    });
    // 閉じた表の 5 行目 = 支店2。
    act(() => {
      ref.current?.setActiveCell({ row: 4, col: 1 });
    });
    act(() => {
      ref.current?.setTreeRowOpen('a', true);
    });
    expect(ref.current?.getActiveCell()?.row).toBe(ref.current?.getViewRowIndex('z2'));
    act(() => {
      ref.current?.setTreeRowOpen('a', false);
    });
    expect(ref.current?.getActiveCell()?.row).toBe(4);
    act(() => {
      ref.current?.revealRow('a3');
    });
    expect(ref.current?.getActiveCell()?.row).toBe(ref.current?.getViewRowIndex('z2'));
  });
});

describe('treeData: 点検の後に決めたもの(集計のセルの目印・閉じた親の未保存の点)', () => {
  it('子を持つ行の集計のセルに .ssg-body-cell--tree-aggregate、cellClassName / renderCell の ctx.tree に aggregate(T1-06 / T4-12)', () => {
    const styleSeen: Record<string, unknown> = {};
    const renderSeen: Record<string, unknown> = {};
    const { container } = setup({
      columns: [
        {
          ...columns[0]!,
          cellClassName: (ctx) => {
            styleSeen[`${String(ctx.rowKey)}:name`] = ctx.tree;
            return undefined;
          },
        },
        {
          ...columns[1]!,
          cellClassName: (ctx) => {
            styleSeen[`${String(ctx.rowKey)}:budget`] = ctx.tree;
            return undefined;
          },
          renderCell: (ctx) => {
            renderSeen[String(ctx.rowKey)] = ctx.tree?.aggregate;
            return String(ctx.value);
          },
        },
      ],
    });
    const aggregateCells = Array.from(container.querySelectorAll('.ssg-body-cell--tree-aggregate')).map(
      (el) => `${el.closest('.ssg-body-row')?.getAttribute('data-row-key')}:${el.getAttribute('data-ssg-col-key')}`,
    );
    expect(aggregateCells).toEqual(['a:budget', 'b:budget', 'c:budget']);
    expect(styleSeen['a:budget']).toEqual({ level: 0, hasChildren: true, open: true, aggregate: true });
    expect(styleSeen['a:name']).toEqual({ level: 0, hasChildren: true, open: true, aggregate: false });
    expect(styleSeen['b1:budget']).toEqual({ level: 2, hasChildren: false, open: false, aggregate: false });
    expect(renderSeen).toMatchObject({ a: true, b: true, b1: false, d: false });
  });

  it('開閉の印の名前は木の列の値の前後の空白を除き、空なら「行 3」(T4-10)', () => {
    const { container } = setup({
      rows: rows.map((row) => (row.id === 'a' ? { ...row, name: '   ' } : row.id === 'b' ? { ...row, name: ' 営業部 ' } : row)),
    });
    expect(toggleOf(container, 'a')?.getAttribute('aria-label')).toBe('行 1 を閉じる');
    expect(toggleOf(container, 'b')?.getAttribute('aria-label')).toBe('営業部 を閉じる');
  });

  it('閉じた親の中に未保存の行があると、その親の行番号に点と説明(開くと点は直した行へ。T1-04 / T3-05)', () => {
    const ref = createRef<SpreadsheetGridHandle<Dept>>();
    function Harness() {
      const [list, set] = useState(rows);
      return (
        <SpreadsheetGrid<Dept>
          ref={ref}
          rows={list}
          onRowsChange={set}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          treeData={treeData}
          trackChanges
        />
      );
    }
    const { container } = render(<Harness />);
    const shell = container.querySelector<HTMLElement>('.ssg-shell')!;
    const unsavedHeaders = () =>
      Array.from(container.querySelectorAll('.ssg-row-header-cell--unsaved')).map((el) => [
        el.closest('.ssg-body-row')?.getAttribute('data-row-key'),
        el.getAttribute('aria-description'),
      ]);
    // 第一課(3 行目)の予算を打ち直す。
    act(() => {
      ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    const input = container.querySelector<HTMLInputElement>('.ssg-cell-editor-input')!;
    fireEvent.change(input, { target: { value: '150' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(unsavedHeaders()).toEqual([['b1', '未保存の変更あり']]);
    // 営業部を閉じると営業部に、本社も閉じると本社に点(営業部は隠れる)。
    act(() => {
      ref.current?.setTreeRowOpen('b', false);
    });
    expect(unsavedHeaders()).toEqual([['b', '閉じた中に未保存の変更あり']]);
    act(() => {
      ref.current?.setTreeRowOpen('a', false);
    });
    expect(unsavedHeaders()).toEqual([['a', '閉じた中に未保存の変更あり']]);
    // 本社を開くと、閉じたままの営業部へ点が移る。
    act(() => {
      ref.current?.setTreeRowOpen('a', true);
    });
    expect(unsavedHeaders()).toEqual([['b', '閉じた中に未保存の変更あり']]);
    // 取り消すと点は消える。
    act(() => {
      ref.current?.revertChanges();
    });
    expect(unsavedHeaders()).toEqual([]);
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

  it('treeData.column の列が columns に無いときは警告する(点検 T4-02 / T5-07)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setup({ treeData: { ...treeData, column: 'title' } });
    const messages = treeWarnings(warn);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('treeData.column の列「title」が columns にありません');
  });
});

describe('treeData + 入力行(1.14.0 の実アプリの点検 AT3-04)', () => {
  function EntryHarness({ gridRef }: { gridRef: React.RefObject<SpreadsheetGridHandle<Dept> | null> }) {
    const [data, setData] = useState(rows);
    return (
      <SpreadsheetGrid<Dept>
        ref={gridRef}
        rows={data}
        onRowsChange={setData}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        treeData={{ ...treeData, defaultOpenDepth: 0 }}
        newRow={{}}
        createRow={() => ({ id: `n${String(Math.random())}`, parentId: null, name: '', budget: 0 })}
      />
    );
  }

  it('閉じた親を選んで「すべて開く」と、選んでいた行に付いていく(入力行へ飛ばない)', () => {
    const ref = createRef<SpreadsheetGridHandle<Dept>>();
    render(<EntryHarness gridRef={ref} />);
    // 閉じた表示: 本社 / 監査室 / 入力行。
    expect(ref.current!.getViewRowIndex('d')).toBe(1);
    act(() => {
      ref.current!.selectCell(1, 0);
    });
    act(() => {
      ref.current!.expandAllTreeRows();
    });
    expect(ref.current!.getActiveCell()).toEqual({ row: ref.current!.getViewRowIndex('d'), col: 0 });
    expect(ref.current!.getViewRowIndex('d')).toBe(6);
  });

  it('入力行にいて「すべて開く」と、開いた後も入力行にいる', () => {
    const ref = createRef<SpreadsheetGridHandle<Dept>>();
    render(<EntryHarness gridRef={ref} />);
    act(() => {
      ref.current!.focusNewRow();
    });
    expect(ref.current!.getActiveCell()?.row).toBe(2);
    act(() => {
      ref.current!.expandAllTreeRows();
    });
    expect(ref.current!.getActiveCell()?.row).toBe(7);
    act(() => {
      ref.current!.collapseAllTreeRows();
    });
    expect(ref.current!.getActiveCell()?.row).toBe(2);
  });
});