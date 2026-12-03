// 追加(1.12.0 / 検索と置換): find={{ replace: true }} の結合テストです。Ctrl+H / ▸ で置換の段が開く・置換(1 件ずつ)と
//   すべて置換が履歴付きの onRowsChange へ 1 回で書く(元に戻すも 1 回)・変更できないセルを飛ばして数える・「選んだ範囲だけ」・
//   serverSide と読み取り専用では置換を出さない・ハンドルの replaceNext / replaceAll を固定します。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useState } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { createSpreadsheetGrid } from './createSpreadsheetGrid';
import { findFeature } from './features/find';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

type Row = { id: number; name: string; origin: string; client: string; price: number };
const ORIGINS = [
  { value: 'osaka', label: '大阪倉庫' },
  { value: 'kansai', label: '関西倉庫' },
];
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 160 },
  {
    key: 'origin',
    title: '出荷元',
    width: 120,
    editor: { type: 'select', options: ORIGINS },
    valueFormatter: ({ value }) => ORIGINS.find((option) => option.value === value)?.label ?? '',
  },
  { key: 'client', title: '取引先', width: 120, readOnly: true },
  { key: 'price', title: '単価', width: 90, editor: { type: 'number' } },
];
const seed: Row[] = [
  { id: 1, name: '大阪 たこ焼き', origin: 'osaka', client: '大阪商事', price: 480 },
  { id: 2, name: '北海道 じゃがいも', origin: 'kansai', client: '東京物産', price: 1280 },
  { id: 3, name: '大阪産 玉ねぎ', origin: 'osaka', client: '関西食品', price: 2350 },
];

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
});

const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 8; i += 1) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  });
};

type HarnessProps = Partial<SpreadsheetGridProps<Row>> & { onRows?: (rows: Row[]) => void };
const renderGrid = (props: HarnessProps = {}) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const latest: { rows: Row[] } = { rows: seed };
  function Harness() {
    const [rows, setRows] = useState(seed);
    latest.rows = rows;
    return (
      <SpreadsheetGrid<Row>
        ref={ref}
        rows={rows}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        find={{ replace: true }}
        enableUndoRedo
        onRowsChange={(next) => {
          props.onRows?.(next);
          setRows(next);
        }}
        {...props}
      />
    );
  }
  const view = render(<Harness />);
  return { ...view, ref, latest };
};

const root = (container: HTMLElement) => container.querySelector('.ssg-shell') as HTMLElement;

describe('1.12.0: 検索と置換(find.replace)', () => {
  it('Ctrl+H で置換の段も開き、Ctrl+F は閉じた形で開く。▸ で開閉する', async () => {
    const { container } = renderGrid();
    act(() => {
      fireEvent.keyDown(root(container), { key: 'f', ctrlKey: true });
    });
    const bar = container.querySelector('.ssg-find-bar');
    expect(bar?.classList.contains('ssg-find-bar--replace')).toBe(true);
    expect(container.querySelectorAll('.ssg-find-bar-input')).toHaveLength(1);
    const toggle = container.querySelector('.ssg-find-bar-toggle') as HTMLButtonElement;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      toggle.click();
    });
    expect(container.querySelectorAll('.ssg-find-bar-input')).toHaveLength(2);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    // 閉じてから Ctrl+H で開き直すと、置換の段も開いている。
    act(() => {
      fireEvent.keyDown(container.querySelector('.ssg-find-bar-input') as HTMLElement, { key: 'Escape' });
    });
    expect(container.querySelector('.ssg-find-bar')).toBeNull();
    act(() => {
      fireEvent.keyDown(root(container), { key: 'h', ctrlKey: true });
    });
    expect(container.querySelectorAll('.ssg-find-bar-input')).toHaveLength(2);
    // ⌘+H(macOS のアプリを隠す)は横取りしない。
    act(() => {
      fireEvent.keyDown(container.querySelector('.ssg-find-bar-input') as HTMLElement, { key: 'Escape' });
    });
    const metaH = fireEvent.keyDown(root(container), { key: 'h', metaKey: true });
    expect(metaH).toBe(true);
    expect(container.querySelector('.ssg-find-bar')).toBeNull();
  });

  it('「選んだ範囲だけ」のチェックボックスやボタンにフォーカスがあるときの Esc も検索バーを閉じる', () => {
    const { container } = renderGrid();
    act(() => {
      fireEvent.keyDown(root(container), { key: 'h', ctrlKey: true });
    });
    const checkbox = container.querySelector('.ssg-find-bar-check input') as HTMLInputElement;
    act(() => {
      fireEvent.keyDown(checkbox, { key: 'Escape' });
    });
    expect(container.querySelector('.ssg-find-bar')).toBeNull();
    act(() => {
      fireEvent.keyDown(root(container), { key: 'f', ctrlKey: true });
    });
    act(() => {
      fireEvent.keyDown(container.querySelector('.ssg-find-bar-toggle') as HTMLElement, { key: 'Escape' });
    });
    expect(container.querySelector('.ssg-find-bar')).toBeNull();
  });

  it('すべて置換は 1 回の onRowsChange で書き、変更できないセルは飛ばして数える。元に戻すは 1 回', async () => {
    const onRows = vi.fn();
    const { container, ref, latest } = renderGrid({ onRows });
    act(() => {
      ref.current?.openFind({ query: '大阪', replace: true });
    });
    await flush();
    const inputs = container.querySelectorAll<HTMLInputElement>('.ssg-find-bar-input');
    act(() => {
      fireEvent.change(inputs[1] as HTMLInputElement, { target: { value: '関西' } });
    });
    const replaceAll = Array.from(container.querySelectorAll<HTMLButtonElement>('.ssg-find-bar-text-btn')).find(
      (button) => button.textContent === 'すべて置換',
    );
    await act(async () => {
      replaceAll?.click();
    });
    await flush();
    expect(onRows).toHaveBeenCalledTimes(1);
    expect(latest.rows.map((row) => [row.name, row.origin, row.client])).toEqual([
      ['関西 たこ焼き', 'kansai', '大阪商事'],
      ['北海道 じゃがいも', 'kansai', '東京物産'],
      ['関西産 玉ねぎ', 'kansai', '関西食品'],
    ]);
    expect(container.querySelector('.ssg-find-bar-message')?.textContent).toBe('4 件を置換、1 件は置換できないため飛ばしました');
    // 残った当たりは飛ばしたセル(取引先)だけ。
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('1 / 1');
    act(() => {
      ref.current?.undo();
    });
    expect(latest.rows).toEqual(seed);
  });

  it('置換(1 件ずつ)は置換後の欄の Enter で今の当たりを置き換えて次へ。ハンドルの replaceNext / replaceAll', async () => {
    const { container, ref, latest } = renderGrid();
    act(() => {
      ref.current?.openFind({ query: '大阪', replace: true });
    });
    await flush();
    const replacement = container.querySelectorAll<HTMLInputElement>('.ssg-find-bar-input')[1] as HTMLInputElement;
    act(() => {
      fireEvent.change(replacement, { target: { value: '神戸' } });
    });
    act(() => {
      fireEvent.keyDown(replacement, { key: 'Enter' });
    });
    await flush();
    expect(latest.rows[0]?.name).toBe('神戸 たこ焼き');
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: 1 });
    // 出荷元の「大阪倉庫」→「神戸倉庫」は候補に無いので飛ばす。
    let result: { replaced: number; skipped: number } | undefined;
    act(() => {
      result = ref.current?.replaceNext('神戸');
    });
    expect(result).toEqual({ replaced: 0, skipped: 1 });
    expect(container.querySelector('.ssg-find-bar-message')?.textContent).toBe('候補に無い名前になるため飛ばしました');
    let all: Promise<{ replaced: number; skipped: number }> | undefined;
    act(() => {
      all = ref.current?.replaceAll('関西');
    });
    await flush();
    await expect(all).resolves.toEqual({ replaced: 3, skipped: 1 });
    expect(latest.rows.map((row) => row.origin)).toEqual(['kansai', 'kansai', 'kansai']);
  });

  it('「選んだ範囲だけ」は 2 つ以上のセルの選択が要り、範囲の中だけを置換する(範囲は色で見える)', async () => {
    const { container, ref, latest } = renderGrid();
    act(() => {
      ref.current?.openFind({ query: '大阪', replace: true });
    });
    await flush();
    const scope = container.querySelector<HTMLInputElement>('.ssg-find-bar-check input') as HTMLInputElement;
    act(() => {
      scope.click();
    });
    expect(scope.checked).toBe(false);
    expect(container.querySelector('.ssg-find-bar-message')?.textContent).toBe('先に表で 2 つ以上のセルを選んでください');
    act(() => {
      ref.current?.selectRange({ start: { row: 1, col: 0 }, end: { row: 2, col: 0 } });
    });
    act(() => {
      scope.click();
    });
    expect(scope.checked).toBe(true);
    expect(container.querySelector('.ssg-find-scope-overlay')).not.toBeNull();
    await flush();
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('1 / 1');
    let all: Promise<{ replaced: number; skipped: number }> | undefined;
    act(() => {
      all = ref.current?.replaceAll('関西');
    });
    await flush();
    await expect(all).resolves.toEqual({ replaced: 1, skipped: 0 });
    expect(latest.rows.map((row) => row.name)).toEqual(['大阪 たこ焼き', '北海道 じゃがいも', '関西産 玉ねぎ']);
    // 並べ替えで表の見え方が変わったら範囲を外す。
    act(() => {
      ref.current?.applyState({ sort: [{ columnKey: 'price', direction: 'desc' }] });
    });
    expect(container.querySelector('.ssg-find-scope-overlay')).toBeNull();
  });

  it('「選んだ範囲だけ」を入れたらアクティブセルが範囲の中の当たりへ、外したら全体の当たりへ移る(1.12.0 の実アプリの点検 RC6-03)', async () => {
    const { container, ref } = renderGrid();
    act(() => {
      ref.current?.openFind({ query: '大阪', replace: true });
    });
    await flush();
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: 0 });
    act(() => {
      ref.current?.selectRange({ start: { row: 1, col: 0 }, end: { row: 2, col: 0 } });
    });
    const scope = container.querySelector<HTMLInputElement>('.ssg-find-bar-check input') as HTMLInputElement;
    act(() => {
      scope.click();
    });
    await flush();
    expect(scope.checked).toBe(true);
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('1 / 1');
    expect(ref.current?.getActiveCell()).toEqual({ row: 2, col: 0 });
    act(() => {
      scope.click();
    });
    await flush();
    expect(scope.checked).toBe(false);
    // 全体の当たり(大阪 たこ焼き / 大阪倉庫 / 大阪商事 / 大阪産 玉ねぎ / 大阪倉庫)の今の当たり = 範囲の中で選んでいた当たりのまま。
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('4 / 5');
    expect(ref.current?.getActiveCell()).toEqual({ row: 2, col: 0 });
  });

  it('範囲は行で覚え、置換した行が絞り込みから外れても下の行を範囲に入れない(1.12.0 のレビュー)', async () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const latest: { rows: Row[] } = { rows: [] };
    const start: Row[] = [
      { id: 1, name: '大阪 A', origin: 'osaka', client: '', price: 1 },
      { id: 2, name: '大阪 B', origin: 'osaka', client: '', price: 2 },
      { id: 3, name: '大阪 C', origin: 'osaka', client: '', price: 3 },
    ];
    function Harness() {
      const [rows, setRows] = useState(start);
      latest.rows = rows;
      return (
        <SpreadsheetGrid<Row>
          ref={ref}
          rows={rows}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          find={{ replace: true }}
          enableColumnFilter
          onRowsChange={setRows}
        />
      );
    }
    const { container } = render(<Harness />);
    act(() => {
      ref.current?.applyState({ filters: { columnFilters: { name: { kind: 'text', value: '大阪' } } } });
    });
    act(() => {
      ref.current?.openFind({ query: '大阪', replace: true });
    });
    await flush();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    const scope = container.querySelector<HTMLInputElement>('.ssg-find-bar-check input') as HTMLInputElement;
    act(() => {
      scope.click();
    });
    await flush();
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('1 / 2');
    act(() => {
      ref.current?.replaceNext('神戸');
    });
    await flush();
    // id 1 は絞り込みから外れ、範囲は id 2 の 1 行(id 3 は範囲の外のまま)。範囲は外れない。
    expect(scope.checked).toBe(true);
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('1 / 1');
    let all: Promise<{ replaced: number; skipped: number }> | undefined;
    act(() => {
      all = ref.current?.replaceAll('神戸');
    });
    await flush();
    await expect(all).resolves.toEqual({ replaced: 1, skipped: 0 });
    expect(latest.rows.map((row) => row.name)).toEqual(['神戸 A', '神戸 B', '大阪 C']);
  });

  it('絞り込みの中で範囲の当たりを使い切っても範囲は外れず、範囲の外を置換しない(1.12.0 の実アプリの点検 RC3-09 / RC3-13)', async () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const latest: { rows: Row[] } = { rows: [] };
    const start: Row[] = [
      { id: 1, name: '大阪 A', origin: 'osaka', client: '', price: 1 },
      { id: 2, name: '大阪 B', origin: 'osaka', client: '', price: 2 },
      { id: 3, name: '大阪 C', origin: 'osaka', client: '', price: 3 },
    ];
    function Harness() {
      const [rows, setRows] = useState(start);
      latest.rows = rows;
      return (
        <SpreadsheetGrid<Row>
          ref={ref}
          rows={rows}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          find={{ replace: true }}
          enableGlobalFilter
          onRowsChange={setRows}
        />
      );
    }
    const { container } = render(<Harness />);
    act(() => {
      ref.current?.applyState({ filters: { globalText: '大阪' } });
    });
    act(() => {
      ref.current?.openFind({ query: '大阪', replace: true });
    });
    await flush();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    const scope = container.querySelector<HTMLInputElement>('.ssg-find-bar-check input') as HTMLInputElement;
    act(() => {
      scope.click();
    });
    await flush();
    for (let i = 0; i < 2; i += 1) {
      act(() => {
        ref.current?.replaceNext('神戸');
      });
      await flush();
    }
    expect(latest.rows.map((row) => row.name)).toEqual(['神戸 A', '神戸 B', '大阪 C']);
    expect(container.querySelectorAll('.ssg-center-pane .ssg-body-row[data-row-key]').length).toBe(1);
    // 範囲の行はどちらも絞り込みから外れたが、範囲は外れず当たりは 0 件。
    expect(scope.checked).toBe(true);
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('0 件');
    let result: { replaced: number; skipped: number } | undefined;
    act(() => {
      result = ref.current?.replaceNext('神戸');
    });
    await flush();
    expect(result).toEqual({ replaced: 0, skipped: 0 });
    expect(latest.rows[2]?.name).toBe('大阪 C');
    expect(container.querySelector('.ssg-find-bar-message')?.textContent).toBe('置換するものがありません');
  });

  it('打つ前に選んだ範囲を「選んだ範囲だけ」に使う・値の変わらない置換は飛ばす・同じ知らせも読み上げ直す(1.12.0 の実アプリの点検)', async () => {
    const { container, ref, latest } = renderGrid();
    act(() => {
      ref.current?.selectRange({ start: { row: 1, col: 0 }, end: { row: 2, col: 0 } });
    });
    act(() => {
      fireEvent.keyDown(root(container), { key: 'h', ctrlKey: true });
    });
    await flush();
    const [query, replacement] = Array.from(container.querySelectorAll<HTMLInputElement>('.ssg-find-bar-input'));
    act(() => {
      fireEvent.change(query as HTMLInputElement, { target: { value: '大阪' } });
    });
    await flush();
    // 打つと最初の当たりへ移って選択は 1 セルになるが、打つ前の 2 行の範囲を使う。
    const scope = container.querySelector<HTMLInputElement>('.ssg-find-bar-check input') as HTMLInputElement;
    act(() => {
      scope.click();
    });
    await flush();
    expect(scope.checked).toBe(true);
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('1 / 1');
    act(() => {
      scope.click();
    });
    act(() => {
      fireEvent.change(query as HTMLInputElement, { target: { value: '倉庫' } });
      fireEvent.change(replacement as HTMLInputElement, { target: { value: '倉庫' } });
    });
    await flush();
    let result: { replaced: number; skipped: number } | undefined;
    act(() => {
      result = ref.current?.replaceNext('倉庫');
    });
    expect(result).toEqual({ replaced: 0, skipped: 1 });
    const message = () => container.querySelector('.ssg-find-bar-message');
    expect(message()?.textContent).toBe('置き換えても値が変わらないため飛ばしました');
    const first = message()?.firstElementChild;
    act(() => {
      ref.current?.replaceNext('倉庫');
    });
    // 同じ文でも読み上げに届くよう、知らせの中の要素を作り直す。
    expect(message()?.textContent).toBe('置き換えても値が変わらないため飛ばしました');
    expect(message()?.firstElementChild).not.toBe(first);
    expect(latest.rows).toEqual(seed);
  });

  it('最後の当たりを置換してもボタンはフォーカスを持ったまま止まる。開いたまま Ctrl+F で検索の欄へ戻る(1.12.0 の実アプリの点検)', async () => {
    const { container, ref, latest } = renderGrid();
    act(() => {
      ref.current?.openFind({ query: 'じゃがいも', replace: true });
    });
    await flush();
    const replacement = container.querySelectorAll<HTMLInputElement>('.ssg-find-bar-input')[1] as HTMLInputElement;
    act(() => {
      fireEvent.change(replacement, { target: { value: 'さつまいも' } });
    });
    const replaceButton = Array.from(container.querySelectorAll<HTMLButtonElement>('.ssg-find-bar-text-btn')).find(
      (button) => button.textContent === '置換',
    ) as HTMLButtonElement;
    replaceButton.focus();
    await act(async () => {
      replaceButton.click();
    });
    await flush();
    expect(latest.rows[1]?.name).toBe('北海道 さつまいも');
    expect(replaceButton.getAttribute('aria-disabled')).toBe('true');
    expect(replaceButton.disabled).toBe(false);
    expect(document.activeElement).toBe(replaceButton);
    await act(async () => {
      replaceButton.click();
    });
    await flush();
    expect(latest.rows[1]?.name).toBe('北海道 さつまいも');
    // 開いたままグリッドへ戻ってから Ctrl+F で検索の欄へ。
    const query = container.querySelector<HTMLInputElement>('.ssg-find-bar-input') as HTMLInputElement;
    act(() => {
      ref.current?.focus();
    });
    expect(document.activeElement).not.toBe(query);
    act(() => {
      ref.current?.openFind();
    });
    await flush();
    expect(document.activeElement).toBe(query);
  });

  it('読み取り専用・serverSide・機能が無い構成では置換の段を出さず、replaceAll は何もしない', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container, ref } = renderGrid({ readOnly: true });
    act(() => {
      ref.current?.openFind({ query: '大阪', replace: true });
    });
    expect(container.querySelector('.ssg-find-bar')?.classList.contains('ssg-find-bar--replace')).toBe(false);
    await expect(ref.current?.replaceAll('x')).resolves.toEqual({ replaced: 0, skipped: 0 });
    cleanup();
    const FindOnlyGrid = createSpreadsheetGrid({ features: { find: findFeature } });
    const ref2 = createRef<SpreadsheetGridHandle<Row>>();
    const view = render(
      <FindOnlyGrid<Row> ref={ref2} rows={seed} columns={columns} rowKeyGetter={(row) => row.id} find={{ replace: true }} onRowsChange={() => {}} />,
    );
    act(() => {
      ref2.current?.openFind({ query: '大阪', replace: true });
    });
    expect(view.container.querySelector('.ssg-find-bar')).not.toBeNull();
    expect(view.container.querySelector('.ssg-find-bar-toggle')).toBeNull();
    expect(warn.mock.calls.some(([message]) => String(message).includes('findReplace: findReplaceFeature'))).toBe(true);
    warn.mockRestore();
  });
});