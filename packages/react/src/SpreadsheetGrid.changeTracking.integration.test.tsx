// 追加(1.8.0 / 変更の追跡): trackChanges の結合テストです。セルの左上の三角(.ssg-body-cell--unsaved)・行番号の点
//   (.ssg-row-header-cell--unsaved)・説明(data-ssg-tooltip / aria-description)・下部バーの件数・onChangesChange・
//   ハンドルの getChanges / markChangesSaved / revertChanges・右クリックの params.revertItems・外からの差し替えを固定します。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, StrictMode, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type {
  GridColumn,
  GridContextMenuActionItem,
  GridContextMenuParams,
  SpreadsheetGridHandle,
  SpreadsheetGridProps,
} from './model/gridTypes';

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

type Row = { id: number; name: string; qty: number; done: boolean };
const initialRows = (): Row[] => [
  { id: 1, name: 'alpha', qty: 5, done: false },
  { id: 2, name: 'beta', qty: 12, done: true },
  { id: 3, name: 'gamma', qty: 30, done: false },
];
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160, editable: true },
  { key: 'qty', title: '数量', width: 100, editable: true, editor: { type: 'number' }, valueFormatter: ({ value }) => `${String(value)} 個` },
  { key: 'done', title: '完了', width: 80, editable: true, editor: { type: 'checkbox' } },
];

let currentRows: Row[] = [];
let replaceRows: (next: Row[]) => void = () => {};

function Harness({
  gridRef,
  extra,
}: {
  gridRef: Ref<SpreadsheetGridHandle<Row>>;
  extra?: Partial<SpreadsheetGridProps<Row>>;
}) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  useEffect(() => {
    currentRows = rows;
    replaceRows = setRows;
  }, [rows]);
  return (
    <SpreadsheetGrid
      ref={gridRef}
      columns={columns}
      rows={rows}
      onRowsChange={setRows}
      rowKeyGetter={(row) => row.id}
      trackChanges
      {...extra}
    />
  );
}

const setup = (extra?: Partial<SpreadsheetGridProps<Row>>) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const utils = render(<Harness gridRef={ref} extra={extra} />);
  const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
  return { ...utils, ref, shell };
};

const editorInput = (container: HTMLElement) => container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');

// 既定の行(id 順)の n 番目のセルの列を打ち直します(F2 → 値 → Enter)。
const typeInto = (utils: ReturnType<typeof setup>, row: number, col: number, value: string) => {
  act(() => {
    utils.ref.current?.setActiveCell({ row, col });
  });
  fireEvent.keyDown(utils.shell, { key: 'F2' });
  const input = editorInput(utils.container)!;
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: 'Enter' });
};

const unsavedCells = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.ssg-body-cell--unsaved')).map(
    (el) => `${el.closest('.ssg-body-row')?.getAttribute('data-row-key')}:${el.getAttribute('data-ssg-col-key')}`,
  );
const unsavedRowHeaders = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.ssg-row-header-cell--unsaved')).map((el) =>
    el.closest('.ssg-body-row')?.getAttribute('data-row-key'),
  );
const cellOf = (container: HTMLElement, rowKey: number, columnKey: string) =>
  container.querySelector<HTMLElement>(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${columnKey}"]`);
const barText = (container: HTMLElement) => container.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null;

describe('trackChanges: セルの印と件数', () => {
  it('打ち直したセルに三角・行番号に点・説明・バーの件数。元の値へ戻すと消える', () => {
    const onChangesChange = vi.fn();
    const utils = setup({ onChangesChange });
    expect(unsavedCells(utils.container)).toEqual([]);
    expect(barText(utils.container)).toBeNull();

    typeInto(utils, 1, 1, '20');
    expect(currentRows[1]?.qty).toBe(20);
    expect(unsavedCells(utils.container)).toEqual(['2:qty']);
    expect(unsavedRowHeaders(utils.container)).toEqual(['2']);
    const cell = cellOf(utils.container, 2, 'qty')!;
    expect(cell.getAttribute('data-ssg-tooltip')).toBe('未保存(変更前: 12 個)');
    expect(cell.getAttribute('aria-description')).toBe('未保存(変更前: 12 個)');
    expect(cell.querySelector('.ssg-unsaved-mark')).not.toBeNull();
    expect(utils.container.querySelector('.ssg-row-header-cell--unsaved')?.getAttribute('aria-description')).toBe(
      '未保存の変更あり',
    );
    expect(barText(utils.container)).toBe('未保存 1 行・1 セル');
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 1, cellCount: 1 });

    // チェックボックス(Space)も追う。変更前は「オン」。
    act(() => {
      utils.ref.current?.setActiveCell({ row: 1, col: 2 });
    });
    fireEvent.keyDown(utils.shell, { key: ' ' });
    expect(cellOf(utils.container, 2, 'done')?.getAttribute('data-ssg-tooltip')).toBe('未保存(変更前: オン)');
    expect(barText(utils.container)).toBe('未保存 1 行・2 セル');

    // 元の値へ打ち直すと印が消える。
    typeInto(utils, 1, 1, '12');
    act(() => {
      utils.ref.current?.setActiveCell({ row: 1, col: 2 });
    });
    fireEvent.keyDown(utils.shell, { key: ' ' });
    expect(unsavedCells(utils.container)).toEqual([]);
    expect(unsavedRowHeaders(utils.container)).toEqual([]);
    expect(barText(utils.container)).toBeNull();
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 0, cellCount: 0 });
  });

  it('元に戻す(Ctrl+Z)とやり直す(Ctrl+Y)で印も戻る', () => {
    const utils = setup();
    typeInto(utils, 0, 0, 'ALPHA');
    expect(unsavedCells(utils.container)).toEqual(['1:name']);
    fireEvent.keyDown(utils.shell, { key: 'z', ctrlKey: true });
    expect(currentRows[0]?.name).toBe('alpha');
    expect(unsavedCells(utils.container)).toEqual([]);
    fireEvent.keyDown(utils.shell, { key: 'y', ctrlKey: true });
    expect(unsavedCells(utils.container)).toEqual(['1:name']);
  });

  it('外からの差し替えは印を付けず、打ち直した列は保存済みの値を残す', () => {
    const utils = setup();
    typeInto(utils, 0, 1, '9');
    act(() => {
      replaceRows(currentRows.map((row) => (row.id === 1 ? { ...row, name: 'server' } : row.id === 3 ? { ...row, qty: 31 } : row)));
    });
    expect(unsavedCells(utils.container)).toEqual(['1:qty']);
    const changes = utils.ref.current!.getChanges();
    expect(changes.rows).toEqual([
      { rowKey: 1, row: { id: 1, name: 'server', qty: 9, done: false }, original: { id: 1, name: 'server', qty: 5, done: false }, columnKeys: ['qty'] },
    ]);
  });

  it('trackChanges が無ければ印も件数も出さず、getChanges は空', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const utils = setup({ trackChanges: false });
    typeInto(utils, 0, 0, 'x');
    expect(unsavedCells(utils.container)).toEqual([]);
    expect(barText(utils.container)).toBeNull();
    expect(utils.ref.current!.getChanges()).toEqual({ rows: [], rowCount: 0, cellCount: 0 });
    expect(warn.mock.calls.some(([message]) => String(message).includes('getChanges: trackChanges'))).toBe(true);
  });

  it('rowKeyGetter が無ければ開発時に警告して何もしない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    function NoKey() {
      const [rows, setRows] = useState(initialRows);
      return <SpreadsheetGrid ref={ref} rows={rows} columns={columns} onRowsChange={setRows} trackChanges />;
    }
    const { container } = render(<NoKey />);
    expect(warn.mock.calls.some(([message]) => String(message).includes('trackChanges には rowKeyGetter が要ります'))).toBe(true);
    act(() => {
      ref.current?.applyRows((prev) => prev.map((row) => ({ ...row, qty: 0 })));
    });
    expect(unsavedCells(container)).toEqual([]);
  });

  it('onRowsChange が無ければ開発時に 1 回だけ警告する(StrictMode でも)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <StrictMode>
        <SpreadsheetGrid rows={initialRows()} columns={columns} rowKeyGetter={(row) => row.id} trackChanges />
      </StrictMode>,
    );
    const calls = warn.mock.calls.filter(([message]) => String(message).includes('trackChanges には onRowsChange が要ります'));
    expect(calls).toHaveLength(1);
  });
});

describe('trackChanges: ハンドル', () => {
  it('getChanges → markChangesSaved(送った一覧)で印が消え、送った後に打ち直したセルは残る', () => {
    const utils = setup();
    typeInto(utils, 0, 1, '6');
    typeInto(utils, 2, 0, 'GAMMA');
    const sent = utils.ref.current!.getChanges();
    expect(sent.rowCount).toBe(2);
    expect(sent.rows.map((entry) => entry.rowKey)).toEqual([1, 3]);
    // 保存を待つ間にもう一度打ち直した。
    typeInto(utils, 0, 1, '7');
    act(() => {
      utils.ref.current!.markChangesSaved(sent);
    });
    expect(unsavedCells(utils.container)).toEqual(['1:qty']);
    expect(cellOf(utils.container, 1, 'qty')?.getAttribute('data-ssg-tooltip')).toBe('未保存(変更前: 6 個)');
    act(() => {
      utils.ref.current!.markChangesSaved();
    });
    expect(unsavedCells(utils.container)).toEqual([]);
  });

  it('revertChanges は保存済みの値へ戻し、元に戻すで取り消せる', () => {
    const utils = setup();
    typeInto(utils, 0, 1, '6');
    typeInto(utils, 1, 0, 'BETA');
    act(() => {
      utils.ref.current!.revertChanges([2]);
    });
    expect(currentRows[1]?.name).toBe('beta');
    expect(unsavedCells(utils.container)).toEqual(['1:qty']);
    act(() => {
      utils.ref.current!.revertChanges();
    });
    expect(currentRows).toEqual(initialRows());
    act(() => {
      utils.ref.current!.undo();
    });
    expect(unsavedCells(utils.container)).toEqual(['1:qty']);
  });
});

describe('trackChanges: 右クリックの params.revertItems', () => {
  it('未保存のセルで「このセルの変更を取り消す」、選ぶと戻る', () => {
    let received: GridContextMenuParams<Row> | null = null;
    const utils = setup({
      enableContextMenu: true,
      getContextMenuItems: (params) => {
        received = params;
        return [...(params.revertItems ?? []), { label: '何か', onSelect: () => {} }];
      },
    });
    typeInto(utils, 0, 0, 'A');
    typeInto(utils, 0, 1, '1');
    fireEvent.contextMenu(cellOf(utils.container, 1, 'name')!, { button: 2, clientX: 10, clientY: 10 });
    const items = ((received as GridContextMenuParams<Row> | null)?.revertItems ?? []) as GridContextMenuActionItem[];
    expect(items.map((item) => item.label)).toEqual(['このセルの変更を取り消す', 'この行の変更を取り消す']);
    act(() => {
      items[0]?.onSelect();
    });
    expect(currentRows[0]?.name).toBe('alpha');
    expect(unsavedCells(utils.container)).toEqual(['1:qty']);
    // 保存済みのセル(ほかの行)では空。
    fireEvent.contextMenu(cellOf(utils.container, 3, 'name')!, { button: 2, clientX: 10, clientY: 10 });
    expect((received as GridContextMenuParams<Row> | null)?.revertItems).toEqual([]);
  });
});

// 1.8.0 の別視点のレビュー(CT-R1〜R5)で直したところ。
describe('trackChanges: 別視点のレビュー', () => {
  it('親が rows を採らなかった変更は印も件数も出さず、getChanges() にも入れない(CT-R2)', () => {
    const utils = setup({ onRowsChange: () => {} });
    typeInto(utils, 1, 1, '20');
    expect(currentRows[1]?.qty).toBe(12);
    expect(unsavedCells(utils.container)).toEqual([]);
    expect(barText(utils.container)).toBeNull();
    expect(utils.ref.current?.getChanges().cellCount).toBe(0);
  });

  it('送った後に元に戻してから markChangesSaved(送ったもの) → 画面の値は送った値と違うので印が残る(CT-R1)', () => {
    const utils = setup();
    typeInto(utils, 0, 1, '9');
    const sent = utils.ref.current!.getChanges();
    fireEvent.keyDown(utils.shell, { key: 'z', ctrlKey: true });
    expect(currentRows[0]?.qty).toBe(5);
    expect(unsavedCells(utils.container)).toEqual([]);
    act(() => {
      utils.ref.current!.markChangesSaved(sent);
    });
    expect(unsavedCells(utils.container)).toEqual(['1:qty']);
    expect(utils.ref.current!.getChanges().rows[0]?.original.qty).toBe(9);
  });

  it('readOnly の間は params.revertItems が空(CT-R5)', () => {
    let received: GridContextMenuParams<Row> | null = null;
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const extra: Partial<SpreadsheetGridProps<Row>> = {
      enableContextMenu: true,
      getContextMenuItems: (params) => {
        received = params;
        return [...(params.revertItems ?? []), { label: '何か', onSelect: () => {} }];
      },
    };
    const utils = render(<Harness gridRef={ref} extra={extra} />);
    const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
    typeInto({ ...utils, ref, shell }, 0, 0, 'A');
    utils.rerender(<Harness gridRef={ref} extra={{ ...extra, readOnly: true }} />);
    fireEvent.contextMenu(cellOf(utils.container, 1, 'name')!, { button: 2, clientX: 10, clientY: 10 });
    expect((received as GridContextMenuParams<Row> | null)?.revertItems).toEqual([]);
    expect(unsavedCells(utils.container)).toEqual(['1:name']);
  });

  it('StrictMode でも印と件数が出て、外したグリッドのハンドルの getChanges() は外したときの値(CT-R4)', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onChangesChange = vi.fn();
    const utils = render(
      <StrictMode>
        <Harness gridRef={ref} extra={{ onChangesChange }} />
      </StrictMode>,
    );
    const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
    typeInto({ ...utils, ref, shell }, 0, 1, '9');
    expect(unsavedCells(utils.container)).toEqual(['1:qty']);
    expect(barText(utils.container)).toBe('未保存 1 行・1 セル');
    expect(onChangesChange.mock.calls).toEqual([[{ rowCount: 1, cellCount: 1 }]]);
    const handle = ref.current!;
    utils.unmount();
    expect(handle.getChanges().rows.map((row) => row.columnKeys)).toEqual([['qty']]);
    // 外したら 0 件を知らせる(作り直したグリッドは 0 件から。C1-03)。
    expect(onChangesChange.mock.calls).toEqual([[{ rowCount: 1, cellCount: 1 }], [{ rowCount: 0, cellCount: 0 }]]);
  });
});

describe('trackChanges: applyRows の asSaved', () => {
  it('届いた行を保存済みの値にし、未保存のセルは今の値を残す(取り消すと届いた値・履歴に積まない)', () => {
    const utils = setup();
    typeInto(utils, 0, 1, '9');
    const server = initialRows().map((row) => (row.id === 1 ? { ...row, qty: 50, name: 'ALPHA' } : row));
    act(() => {
      utils.ref.current!.applyRows(server, { asSaved: true });
    });
    expect(currentRows[0]).toMatchObject({ name: 'ALPHA', qty: 9 });
    expect(unsavedCells(utils.container)).toEqual(['1:qty']);
    expect(cellOf(utils.container, 1, 'qty')?.getAttribute('aria-description')).toBe('未保存(変更前: 50 個)');
    act(() => {
      utils.ref.current!.revertChanges();
    });
    expect(currentRows[0]).toMatchObject({ name: 'ALPHA', qty: 50 });
    expect(unsavedCells(utils.container)).toEqual([]);
  });

  it('trackChanges が無いときは undoable: false と同じ', () => {
    const utils = setup({ trackChanges: false });
    typeInto(utils, 0, 1, '9');
    act(() => {
      utils.ref.current!.applyRows(initialRows(), { asSaved: true });
    });
    expect(currentRows[0]?.qty).toBe(5);
    expect(utils.ref.current!.canUndo()).toBe(true);
  });
});