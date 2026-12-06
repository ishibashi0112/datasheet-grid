// 追加(1.15.0 / ページ送り・読み込み中の表示): pagination と loading の結合テストです。ページに分けて描く行と通し番号
//   (行番号・aria-rowindex・ハンドル・通知)、ページ送りの部品(前 / 次・番号・表示件数・読み上げ)、ハンドルと状態、
//   絞り込みで 1 ページ目、ページの中の全選択とコピー、エクスポートの 'page'、ほかのページの行を選ぶとページを替える、
//   下部バーを出さない表の帯 / renderBottomBar の ctx、入力行は最後のページだけ、読み込み中の骨組みと面と編集の止めを固定します。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, GridPageInfo, ServerSideDataSource, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

type Row = { id: number; name: string; qty: number };

const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 60, readOnly: true },
  { key: 'name', title: '名前', width: 120, filterType: 'text' },
  { key: 'qty', title: '数量', width: 80, editor: { type: 'number' } },
];

const makeRows = (count: number): Row[] =>
  Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `row-${index + 1}`, qty: index + 1 }));

let restore: () => void;
let clipboardText = '';
beforeAll(() => {
  restore = installJsdomLayoutStubs();
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      writeText: (text: string) => {
        clipboardText = text;
        return Promise.resolve();
      },
    },
    configurable: true,
  });
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  clipboardText = '';
  vi.restoreAllMocks();
});

function Harness({
  gridRef,
  initialRows = makeRows(45),
  extra,
}: {
  gridRef?: Ref<SpreadsheetGridHandle<Row>>;
  initialRows?: Row[];
  extra?: Partial<SpreadsheetGridProps<Row>>;
}) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  return (
    <SpreadsheetGrid<Row>
      ref={gridRef}
      rows={rows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      onRowsChange={setRows}
      pagination={{ pageSize: 20 }}
      {...extra}
    />
  );
}

// 中央のペインに描いた行のキー(描いた順)。
const drawnRowKeys = (container: HTMLElement): string[] =>
  Array.from(container.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')).map(
    (row) => row.getAttribute('data-row-key') ?? '',
  );

const pager = (container: HTMLElement) => container.querySelector('.ssg-pager') as HTMLElement | null;

const grid = (container: HTMLElement) => container.querySelector('[role="grid"]') as HTMLElement;

describe('pagination: 行をページに分けて描く', () => {
  it('1 ページ目は先頭の 20 行だけを描き、行番号と aria-rowindex は通し番号', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} />);
    const keys = drawnRowKeys(container);
    expect(keys[0]).toBe('1');
    expect(keys).toHaveLength(20);
    expect(keys.at(-1)).toBe('20');
    expect(ref.current?.getPageInfo()).toEqual({ page: 0, pageCount: 3, pageSize: 20, rowCount: 45, firstRow: 0 });
    // 読み上げの行の数は全ページの行(見出し行 + 45 行)。
    expect(grid(container).getAttribute('aria-rowcount')).toBe('46');
  });

  it('2 ページ目へ替えると 21 行目から描き、行番号と aria-rowindex は続きの番号', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} />);
    act(() => {
      ref.current?.setPage(1);
    });
    const keys = drawnRowKeys(container);
    expect(keys[0]).toBe('21');
    expect(keys.at(-1)).toBe('40');
    const firstRow = container.querySelector('.ssg-body-row[data-pane="left"][data-row-key="21"]');
    expect(firstRow?.getAttribute('aria-rowindex')).toBe('22');
    expect(firstRow?.querySelector('[role="rowheader"]')?.textContent).toContain('21');
    act(() => {
      ref.current?.setPage(2);
    });
    expect(drawnRowKeys(container)).toHaveLength(5);
  });

  it('範囲の外のページは端へ寄せる', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<Harness gridRef={ref} />);
    act(() => {
      ref.current?.setPage(99);
    });
    expect(ref.current?.getPageInfo()?.page).toBe(2);
    act(() => {
      ref.current?.setPage(-3);
    });
    expect(ref.current?.getPageInfo()?.page).toBe(0);
  });

  it('pagination を渡さなければ getPageInfo() は null で、ページ送りの部品も出さない', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} extra={{ pagination: undefined }} />);
    expect(ref.current?.getPageInfo()).toBeNull();
    expect(pager(container)).toBeNull();
  });
});

describe('pagination: ページ送りの部品', () => {
  it('下部バーの右に行の範囲・番号のボタン・表示件数を出し、今のページに aria-current', () => {
    const { container } = render(<Harness />);
    const nav = pager(container);
    expect(nav?.closest('.ssg-bar--bottom')).not.toBeNull();
    expect(nav?.tagName).toBe('NAV');
    expect(nav?.getAttribute('aria-label')).toBe('ページ');
    expect(nav?.querySelector('.ssg-pager-range')?.textContent).toBe('1–20 / 45 行');
    expect(Array.from(nav?.querySelectorAll('.ssg-pager-button--page') ?? []).map((button) => button.textContent)).toEqual([
      '1',
      '2',
      '3',
    ]);
    expect(nav?.querySelector('[aria-current="page"]')?.textContent).toBe('1');
    expect((nav?.querySelector('.ssg-pager-button--prev') as HTMLButtonElement).disabled).toBe(true);
    const select = nav?.querySelector('.ssg-pager-size-select') as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['20', '50', '100']);
  });

  it('番号のボタンと次のボタンでページを替え、行の範囲を読み上げる(最初の描画では読まない)', () => {
    const onPageChange = vi.fn<(info: GridPageInfo) => void>();
    const { container } = render(<Harness extra={{ onPageChange }} />);
    const live = () => pager(container)?.querySelector('[aria-live="polite"]')?.textContent;
    expect(live()).toBe('');
    expect(onPageChange).not.toHaveBeenCalled();
    act(() => {
      fireEvent.click(pager(container)?.querySelectorAll('.ssg-pager-button--page')[2] as Element);
    });
    expect(drawnRowKeys(container)[0]).toBe('41');
    expect(live()).toBe('41–45 / 45 行');
    expect(onPageChange).toHaveBeenLastCalledWith({ page: 2, pageCount: 3, pageSize: 20, rowCount: 45, firstRow: 40 });
    expect((pager(container)?.querySelector('.ssg-pager-button--next') as HTMLButtonElement).disabled).toBe(true);
    act(() => {
      fireEvent.click(pager(container)?.querySelector('.ssg-pager-button--prev') as Element);
    });
    expect(drawnRowKeys(container)[0]).toBe('21');
    expect(onPageChange).toHaveBeenCalledTimes(2);
  });

  it('表示件数を替えると、今のページの先頭の行が入るページへ', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} initialRows={makeRows(250)} />);
    act(() => {
      ref.current?.setPage(3);
    });
    expect(drawnRowKeys(container)[0]).toBe('61');
    act(() => {
      fireEvent.change(pager(container)?.querySelector('.ssg-pager-size-select') as Element, { target: { value: '50' } });
    });
    // 61 行目は 50 行ずつの 2 ページ目(51〜100 行)。
    expect(ref.current?.getPageInfo()).toEqual({ page: 1, pageCount: 5, pageSize: 50, rowCount: 250, firstRow: 50 });
  });

  it('pageSizeOptions: false なら表示件数を出さない。選択肢に無い pageSize は足して小さい順', () => {
    const { container, rerender } = render(<Harness extra={{ pagination: { pageSize: 20, pageSizeOptions: false } }} />);
    expect(pager(container)?.querySelector('.ssg-pager-size')).toBeNull();
    rerender(<Harness extra={{ pagination: { pageSize: 25 } }} />);
    const select = pager(container)?.querySelector('.ssg-pager-size-select') as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.value)).toEqual(['20', '25', '50', '100']);
  });

  it('pagination={true} は 1 ページ 50 行', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<Harness gridRef={ref} initialRows={makeRows(120)} extra={{ pagination: true }} />);
    expect(ref.current?.getPageInfo()).toEqual({ page: 0, pageCount: 3, pageSize: 50, rowCount: 120, firstRow: 0 });
  });

  it('下部バーを出さない表は、表の下の帯にページ送りを出す。renderBottomBar のときは出さず ctx.pagination を渡す', () => {
    const { container, rerender } = render(<Harness extra={{ showBottomBar: false }} />);
    expect(container.querySelector('.ssg-pager-band .ssg-pager--band')).not.toBeNull();
    let seen: { page: number; pageCount: number } | null = null;
    rerender(
      <Harness
        extra={{
          renderBottomBar: (ctx) => {
            seen = ctx.pagination == null ? null : { page: ctx.pagination.page, pageCount: ctx.pagination.pageCount };
            return <button type="button" onClick={() => ctx.pagination?.setPage(1)}>次へ</button>;
          },
        }}
      />,
    );
    expect(pager(container)).toBeNull();
    expect(seen).toEqual({ page: 0, pageCount: 3 });
  });
});

describe('pagination: 状態と絞り込み', () => {
  it('getState() / applyState() / initialState でページと 1 ページの行の数を持ち運ぶ', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<Harness gridRef={ref} extra={{ initialState: { page: 1 } }} />);
    expect(ref.current?.getPageInfo()?.page).toBe(1);
    expect(ref.current?.getState()).toMatchObject({ page: 1, pageSize: 20 });
    act(() => {
      ref.current?.applyState({ page: 0, pageSize: 50 });
    });
    expect(ref.current?.getPageInfo()).toMatchObject({ page: 0, pageSize: 50, pageCount: 1 });
  });

  it('絞り込みを変えると 1 ページ目へ戻る', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<Harness gridRef={ref} />);
    act(() => {
      ref.current?.setPage(2);
    });
    act(() => {
      ref.current?.applyState({ filters: { globalText: 'row-1' } });
    });
    // row-1, row-10〜19 = 11 行。
    expect(ref.current?.getPageInfo()).toMatchObject({ page: 0, rowCount: 11, pageCount: 1 });
  });

  it('行が減って今のページが無くなったら、最後のページへ寄せる', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const Plain = ({ rows }: { rows: Row[] }) => (
      <SpreadsheetGrid<Row> ref={ref} rows={rows} columns={columns} rowKeyGetter={(row) => row.id} pagination={{ pageSize: 20 }} />
    );
    const { rerender } = render(<Plain rows={makeRows(45)} />);
    act(() => {
      ref.current?.setPage(2);
    });
    rerender(<Plain rows={makeRows(30)} />);
    expect(ref.current?.getPageInfo()).toMatchObject({ page: 1, pageCount: 2 });
    // 行が増えてもページはそのまま。
    rerender(<Plain rows={makeRows(80)} />);
    expect(ref.current?.getPageInfo()).toMatchObject({ page: 1, pageCount: 4 });
  });
});

describe('pagination: 選択・コピー・ほかのページへの移動', () => {
  it('ハンドルの行は通し番号。ほかのページの行を選ぶとそのページへ替える', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onActiveCellChange = vi.fn();
    const { container } = render(<Harness gridRef={ref} extra={{ onActiveCellChange }} />);
    act(() => {
      ref.current?.selectCell(25, 1);
    });
    expect(ref.current?.getPageInfo()?.page).toBe(1);
    expect(drawnRowKeys(container)[0]).toBe('21');
    expect(onActiveCellChange).toHaveBeenLastCalledWith(expect.objectContaining({ rowIndex: 25, rowKey: 26 }));
    expect(ref.current?.getViewRowIndex(26)).toBe(25);
    expect(ref.current?.getRowKey(44)).toBe(45);
  });

  it('全選択(Ctrl+A)とコピーは今のページの行だけ', async () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} />);
    act(() => {
      ref.current?.setPage(2);
    });
    act(() => {
      ref.current?.selectCell(40, 1);
    });
    const shell = container.querySelector('.ssg-shell') as HTMLElement;
    act(() => {
      fireEvent.keyDown(shell, { key: 'a', ctrlKey: true });
    });
    await act(async () => {
      fireEvent.keyDown(shell, { key: 'c', ctrlKey: true });
      await Promise.resolve();
    });
    const lines = clipboardText.split(/\r?\n/).filter((line) => line !== '');
    expect(lines).toHaveLength(5);
    expect(lines[0]).toBe('41\trow-41\t41');
  });

  it("エクスポートの scope 'view' は全ページ、'page' は今のページの行", () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<Harness gridRef={ref} />);
    act(() => {
      ref.current?.setPage(1);
    });
    expect(ref.current?.getExportData({ scope: 'view' }).rows).toHaveLength(45);
    const page = ref.current?.getExportData({ scope: 'page' }).rows ?? [];
    expect(page).toHaveLength(20);
    expect(page[0]?.[0]?.text).toBe('21');
  });

  it('検索はすべてのページを探し、当たったセルのページへ替える', async () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} extra={{ find: true }} />);
    act(() => {
      ref.current?.openFind('row-3');
    });
    await act(async () => {
      for (let i = 0; i < 6; i += 1) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    });
    // 当たり: row-3, row-30〜39(11 件)。最初は 1 ページ目の row-3。
    expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('1 / 11');
    expect(ref.current?.getActiveCell()).toEqual({ row: 2, col: 1 });
    act(() => {
      ref.current?.findNext();
    });
    expect(ref.current?.getPageInfo()?.page).toBe(1);
    expect(ref.current?.getActiveCell()).toEqual({ row: 29, col: 1 });
    expect(drawnRowKeys(container)[0]).toBe('21');
  });

  it('元に戻すと、直したセルのページへ戻る', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} />);
    act(() => {
      ref.current?.selectCell(24, 1);
    });
    act(() => {
      ref.current?.setCellValues([{ rowKey: 25, columnKey: 'name', value: '直した' }]);
    });
    act(() => {
      ref.current?.setPage(0);
    });
    act(() => {
      ref.current?.undo();
    });
    expect(ref.current?.getPageInfo()?.page).toBe(1);
    expect(ref.current?.getActiveCell()).toEqual({ row: 24, col: 1 });
    expect(container.querySelector('.ssg-body-row[data-pane="center"][data-row-key="25"]')?.textContent).toContain('row-25');
  });

  it('行のホバーの通知は通し番号', () => {
    const onHoveredRowChange = vi.fn();
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} extra={{ onHoveredRowChange }} />);
    act(() => {
      ref.current?.setPage(1);
    });
    act(() => {
      fireEvent.pointerEnter(
        container.querySelector('.ssg-body-row[data-pane="center"][data-row-key="23"] .ssg-body-cell') as Element,
      );
    });
    expect(onHoveredRowChange).toHaveBeenLastCalledWith(22, { source: 'pointer' });
  });

  it('入力行は最後のページにだけ出す', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <Harness gridRef={ref} extra={{ newRow: true, createRow: () => ({ id: 999, name: '', qty: 0 }) }} />,
    );
    expect(container.querySelector('[data-ssg-new-row]')).toBeNull();
    act(() => {
      ref.current?.setPage(2);
    });
    expect(container.querySelector('[data-ssg-new-row]')).not.toBeNull();
    // ページの行の数(5)には数えない。
    expect(ref.current?.getPageInfo()).toMatchObject({ rowCount: 45, pageCount: 3 });
  });
});

describe('pagination: レビューの指摘(1.15.0)', () => {
  const paste = (container: HTMLElement, text: string) => {
    const shell = container.querySelector('.ssg-shell') as HTMLElement;
    act(() => {
      fireEvent.paste(shell, { clipboardData: { getData: () => text } });
    });
  };

  it('途中のページの下端から貼っても行を足さず、ページの中で止める(最後のページでは今までどおり足す)', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onRowsChange = vi.fn();
    function Paged() {
      const [rows, setRows] = useState<Row[]>(makeRows(45));
      return (
        <SpreadsheetGrid<Row>
          ref={ref}
          rows={rows}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          onRowsChange={(next) => {
            onRowsChange(next);
            setRows(next);
          }}
          createRow={() => ({ id: 1000 + Math.floor(Math.random() * 1000), name: '', qty: 0 })}
          pagination={{ pageSize: 20 }}
        />
      );
    }
    const { container } = render(<Paged />);
    act(() => {
      ref.current?.selectCell(19, 1);
    });
    paste(container, 'A\nB\nC');
    const written = onRowsChange.mock.lastCall?.[0] as Row[];
    expect(written).toHaveLength(45);
    expect(written[19]?.name).toBe('A');
    // 次のページの行(21 行目)は書かない。
    expect(written[20]?.name).toBe('row-21');
    act(() => {
      ref.current?.selectCell(44, 1);
    });
    paste(container, 'X\nY');
    const appended = onRowsChange.mock.lastCall?.[0] as Row[];
    expect(appended).toHaveLength(46);
    expect(appended[44]?.name).toBe('X');
    expect(appended[45]?.name).toBe('Y');
  });

  it('onStateChange にページと 1 ページの行の数が入る(最初の描画では呼ばない)', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onStateChange = vi.fn();
    render(<Harness gridRef={ref} extra={{ onStateChange }} />);
    expect(onStateChange).not.toHaveBeenCalled();
    act(() => {
      ref.current?.setPage(1);
    });
    expect(onStateChange).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, pageSize: 20 }));
  });

  it('serverSide の読み込み中の行の行番号も通し番号', async () => {
    const pending = new Promise<never>(() => {});
    let calls = 0;
    const dataSource: ServerSideDataSource<Row> = {
      getRows: (params) => {
        calls += 1;
        if (calls > 1) {
          return pending;
        }
        return Promise.resolve({
          rows: makeRows(400).slice(params.startIndex, params.endIndex),
          totalRowCount: 400,
        });
      },
    };
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <SpreadsheetGrid<Row>
        ref={ref}
        rows={[]}
        columns={columns}
        dataSource={dataSource}
        rowKeyGetter={(row) => row.id}
        pagination={{ pageSize: 20 }}
      />,
    );
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      ref.current?.setPage(15);
    });
    const header = container.querySelector('[data-skeleton-row] .ssg-row-header-cell');
    expect(header?.textContent).toBe('301');
  });
});

describe('loading: 読み込み中の表示', () => {
  it('行が無い間は本体の高さぶんの骨組み(読み上げない)と「読み込み中」を出し、空の表の文は出さない', () => {
    const { container } = render(
      <SpreadsheetGrid<Row> rows={[]} columns={columns} rowKeyGetter={(row) => row.id} loading />,
    );
    const placeholders = container.querySelectorAll('.ssg-body-row--placeholder[data-pane="center"]');
    expect(placeholders.length).toBeGreaterThan(5);
    expect(placeholders[0]?.getAttribute('aria-hidden')).toBe('true');
    expect(placeholders[0]?.getAttribute('role')).toBeNull();
    expect(container.querySelector('.ssg-empty-state')).toBeNull();
    expect(container.querySelector('.ssg-root--loading')).not.toBeNull();
    expect(container.querySelector('.ssg-refetch-veil')).toBeNull();
    expect(container.querySelector('.ssg-bar--bottom .ssg-bar-chip--loading')?.textContent).toBe('読み込み中');
    expect(grid(container).getAttribute('aria-busy')).toBe('true');
    // 骨組みの行は押しても何も起きない(アクティブセルを作らない)。
    act(() => {
      fireEvent.pointerDown(placeholders[0]?.querySelector('.ssg-body-cell') as Element, { button: 0, pointerId: 1 });
    });
    expect(container.querySelector('.ssg-body-cell--active')).toBeNull();
  });

  it('行があるときは前の行を薄くする面と動く線を出し、編集を止める(読み取り専用の印は変えない)', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Harness gridRef={ref} extra={{ loading: true, pagination: undefined }} />);
    expect(container.querySelector('.ssg-root--loading')).not.toBeNull();
    expect(container.querySelector('.ssg-refetch-veil')).not.toBeNull();
    expect(container.querySelector('.ssg-refetch-bar')).not.toBeNull();
    expect(grid(container).getAttribute('aria-busy')).toBe('true');
    expect(grid(container).getAttribute('aria-readonly')).toBeNull();
    expect(ref.current?.startEditing(0, 1)).toBe(false);
  });

  it('loading を外すと面と線を消し、編集できる', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container, rerender } = render(<Harness gridRef={ref} extra={{ loading: true }} />);
    rerender(<Harness gridRef={ref} extra={{ loading: false }} />);
    expect(container.querySelector('.ssg-root--loading')).toBeNull();
    expect(container.querySelector('.ssg-refetch-veil')).toBeNull();
    expect(grid(container).getAttribute('aria-busy')).toBeNull();
    let started = false;
    act(() => {
      started = ref.current?.startEditing(0, 1) ?? false;
    });
    expect(started).toBe(true);
  });
});

describe('実アプリの点検の修正(1.15.0)', () => {
  it('読み込みが始まったときに開いていたエディタは閉じず、確定すると書く(PG1-01 / PG2-02 / PG5-01)', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onRowsChange = vi.fn();
    const rows = makeRows(10);
    const props = {
      rows,
      columns,
      rowKeyGetter: (row: Row) => row.id,
      onRowsChange,
    };
    const { container, rerender } = render(<SpreadsheetGrid<Row> ref={ref} {...props} />);
    act(() => {
      ref.current?.startEditing(2, 1);
    });
    const editor = container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
    expect(editor).not.toBeNull();
    rerender(<SpreadsheetGrid<Row> ref={ref} {...props} loading />);
    // 読み込み中でもエディタは開いたまま。新しい編集は始めない。
    expect(container.querySelector('.ssg-cell-editor-input')).toBe(editor);
    act(() => {
      fireEvent.change(editor as HTMLInputElement, { target: { value: '直した' } });
      fireEvent.keyDown(editor as HTMLInputElement, { key: 'Enter' });
    });
    expect(onRowsChange).toHaveBeenCalledTimes(1);
    expect((onRowsChange.mock.calls[0]?.[0] as Row[])[2]?.name).toBe('直した');
    let started = true;
    act(() => {
      started = ref.current?.startEditing(3, 1) ?? false;
    });
    expect(started).toBe(false);
  });

  it('行が無いまま読み込んでいる間は、上部バーの件数とページ送りの行の範囲も「読み込み中」で、読み上げない', () => {
    const { container } = render(
      <SpreadsheetGrid<Row>
        rows={[]}
        columns={columns}
        rowKeyGetter={(row) => row.id}
        pagination={{ pageSize: 20 }}
        loading
      />,
    );
    expect(container.querySelector('.ssg-bar--top .ssg-bar-chip--loading')?.textContent).toBe('読み込み中');
    expect(pager(container)?.querySelector('.ssg-pager-range > span')?.textContent).toBe('読み込み中');
    expect(pager(container)?.querySelector('[aria-live="polite"]')?.textContent).toBe('');
  });

  it('読み込み前の initialState のページは、行が届いてそのページへ移っても onPageChange / onStateChange を呼ばず読み上げない', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onPageChange = vi.fn<(info: GridPageInfo) => void>();
    const onStateChange = vi.fn();
    const props = {
      columns,
      rowKeyGetter: (row: Row) => row.id,
      pagination: { pageSize: 20 },
      initialState: { page: 2 },
      onPageChange,
      onStateChange,
    };
    const { container, rerender } = render(<SpreadsheetGrid<Row> ref={ref} rows={[]} loading {...props} />);
    expect(ref.current?.getState().page).toBe(2);
    expect(ref.current?.getPageInfo()?.page).toBe(0);
    rerender(<SpreadsheetGrid<Row> ref={ref} rows={makeRows(45)} loading={false} {...props} />);
    expect(ref.current?.getPageInfo()?.page).toBe(2);
    expect(drawnRowKeys(container)[0]).toBe('41');
    expect(onPageChange).not.toHaveBeenCalled();
    expect(onStateChange).not.toHaveBeenCalled();
    expect(pager(container)?.querySelector('[aria-live="polite"]')?.textContent).toBe('');
  });

  it('グループ行の行番号も全ページの通し番号(PG6-02)', () => {
    type GroupRow = Row & { team: string };
    const groupColumns: GridColumn<GroupRow>[] = [
      { key: 'team', title: 'チーム', width: 80, rowGroup: true },
      { key: 'name', title: '名前', width: 120 },
    ];
    const rows: GroupRow[] = makeRows(30).map((row) => ({ ...row, team: `t${Math.ceil(row.id / 3)}` }));
    const ref = createRef<SpreadsheetGridHandle<GroupRow>>();
    const { container } = render(
      <SpreadsheetGrid<GroupRow> ref={ref} rows={rows} columns={groupColumns} rowKeyGetter={(row) => row.id} pagination={{ pageSize: 10 }} />,
    );
    act(() => {
      ref.current?.setPage(1);
    });
    // 1 グループ = グループ行 + 3 行。2 ページ目(見た目の行 10〜19)のグループ行は 12 と 16 番目(0 始まり)。
    const groupNumbers = Array.from(container.querySelectorAll('[data-ssg-group-row][data-pane="left"]')).map((row) =>
      row.textContent?.trim(),
    );
    expect(groupNumbers).toEqual(['13', '17']);
  });

  it('‹ / › で端のページへ移ってボタンが押せなくなったら、ページ送りのボタンへフォーカスを移す(PG4-03)', async () => {
    const { container } = render(<Harness />);
    act(() => {
      fireEvent.click(pager(container)?.querySelectorAll('.ssg-pager-button--page')[1] as Element);
    });
    const next = pager(container)?.querySelector('.ssg-pager-button--next') as HTMLButtonElement;
    next.focus();
    act(() => {
      fireEvent.click(next);
    });
    expect(next.disabled).toBe(true);
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    });
    const active = document.activeElement as HTMLElement;
    expect(active).not.toBe(next);
    expect(active.classList.contains('ssg-pager-button')).toBe(true);
    expect((active as HTMLButtonElement).disabled).toBe(false);
  });
});
