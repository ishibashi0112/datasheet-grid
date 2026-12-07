// 追加(1.18.0): 右クリックの標準の項目(enableContextMenu="standard" / params.defaultItems)と、画面で書けるメモ(cellNotes /
//   onCellNotesChange / Shift+F2 / openCellNote / getExportData の notes)の結合テストです(全部入りの表)。
// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { render, cleanup, act, fireEvent, screen } from '@testing-library/react';
import { createRef, useEffect, useState, type Ref } from 'react';

import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type {
  GridCellNote,
  GridCellNoteChange,
  GridColumn,
  GridContextMenuItem,
  GridContextMenuItemName,
  GridContextMenuParams,
  ServerSideDataSource,
  SpreadsheetGridHandle,
  SpreadsheetGridProps,
} from './model/gridTypes';

type Row = { id: number; name: string; qty: number };

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 160, filterType: 'text', editor: { type: 'text' } },
  { key: 'qty', title: '数量', width: 100, filterType: 'number', editor: { type: 'number' } },
];
const INITIAL: Row[] = [
  { id: 1, name: 'alpha', qty: 10 },
  { id: 2, name: 'beta', qty: 20 },
  { id: 3, name: 'gamma', qty: 30 },
];

let restore: () => void;
let clipboardText = '';
let writeText: ReturnType<typeof vi.fn>;
let readText: ReturnType<typeof vi.fn>;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
  writeText = vi.fn((text: string) => {
    clipboardText = text;
    return Promise.resolve();
  });
  readText = vi.fn(() => Promise.resolve(clipboardText));
  Object.defineProperty(navigator, 'clipboard', { value: { writeText, readText }, configurable: true });
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  writeText.mockClear();
  readText.mockReset();
  readText.mockImplementation(() => Promise.resolve(clipboardText));
  clipboardText = '';
  vi.restoreAllMocks();
});

let currentRows: Row[] = [];
let currentNotes: GridCellNote[] = [];
let nextId = 100;

function Harness({
  gridRef,
  extra,
  initialNotes = [],
  onNotesChange,
}: {
  gridRef: Ref<SpreadsheetGridHandle<Row>>;
  extra?: Partial<SpreadsheetGridProps<Row>>;
  initialNotes?: GridCellNote[];
  onNotesChange?: (next: GridCellNote[], change: GridCellNoteChange) => void;
}) {
  const [rows, setRows] = useState<Row[]>(INITIAL);
  const [notes, setNotes] = useState<GridCellNote[]>(initialNotes);
  useEffect(() => {
    currentRows = rows;
    currentNotes = notes;
  }, [rows, notes]);
  return (
    <SpreadsheetGrid<Row>
      ref={gridRef}
      rows={rows}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      onRowsChange={setRows}
      createRow={() => ({ id: nextId++, name: '', qty: 0 })}
      enableContextMenu="standard"
      cellNotes={notes}
      onCellNotesChange={(next, change) => {
        setNotes(next);
        onNotesChange?.(next, change);
      }}
      {...extra}
    />
  );
}

const setup = (props: Parameters<typeof Harness>[0] extends infer P ? Omit<P & object, 'gridRef'> : never = {}) => {
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const view = render(<Harness gridRef={ref} {...props} />);
  const shell = view.container.querySelector<HTMLElement>('.ssg-shell');
  if (!shell) {
    throw new Error('shell が見つかりません');
  }
  return { ...view, ref, shell };
};

const cellOf = (container: HTMLElement, row: number, key: string) =>
  container.querySelector<HTMLElement>(`[data-row-index="${row}"] [data-ssg-col-key="${key}"]`) as HTMLElement;
const menuItems = () => Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
const menuLabels = () => menuItems().map((item) => item.querySelector('.ssg-menu-label')?.textContent ?? '');
const menuItem = (label: string) => {
  const item = menuItems().find((element) => element.querySelector('.ssg-menu-label')?.textContent === label);
  if (!item) {
    throw new Error(`項目「${label}」がありません: ${menuLabels().join(' / ')}`);
  }
  return item;
};
const openMenu = (container: HTMLElement, row: number, key: string) => {
  const cell = cellOf(container, row, key);
  const rect = cell.getBoundingClientRect();
  return fireEvent.contextMenu(cell, { clientX: rect.left + 4, clientY: rect.top + 4, button: 2 });
};
const flush = async () => {
  await act(async () => {
    for (let i = 0; i < 4; i += 1) {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  });
};
const noteDialog = () => document.querySelector<HTMLElement>('.ssg-note-editor');
const noteInput = () => document.querySelector<HTMLTextAreaElement>('.ssg-note-editor-input');

describe('右クリックの標準の項目(enableContextMenu="standard")', () => {
  it('セルを右クリックすると、標準の項目がおすすめの並びとキーの表示で出る', () => {
    const { container } = setup({ extra: { cellNotes: undefined, onCellNotesChange: undefined } });
    expect(openMenu(container, 0, 'name')).toBe(false);
    expect(menuLabels()).toEqual([
      '切り取り',
      'コピー',
      '貼り付け',
      '上に行を挿入',
      '下に行を挿入',
      '行を削除',
      '内容を消す',
      '「alpha」で絞り込む',
      '昇順で並び替え',
      '降順で並び替え',
    ]);
    const shortcuts = menuItems().map((item) => item.querySelector('.ssg-menu-shortcut')?.textContent ?? null);
    expect(shortcuts.slice(0, 3)).toEqual(['Ctrl+X', 'Ctrl+C', 'Ctrl+V']);
    expect(document.querySelectorAll('[role="menu"] [role="separator"]').length).toBeGreaterThan(0);
    // キーの表示は読み上げの名前に入れず、aria-keyshortcuts で渡す(名前だけで項目を取れる)。
    const copy = screen.getByRole('menuitem', { name: 'コピー' });
    expect(copy.getAttribute('aria-keyshortcuts')).toBe('Control+C');
    expect(screen.getByRole('menuitem', { name: '内容を消す' }).getAttribute('aria-keyshortcuts')).toBe('Delete');
    expect(screen.getByRole('menuitem', { name: '上に行を挿入' }).hasAttribute('aria-keyshortcuts')).toBe(false);
  });

  it('メニューを開いている間に読み込みが始まったら閉じる(1.18.0 の点検 MN4-04)', async () => {
    const { container, rerender, ref } = setup({ extra: { cellNotes: undefined, onCellNotesChange: undefined } });
    openMenu(container, 0, 'name');
    expect(document.querySelector('[role="menu"]')).not.toBeNull();
    rerender(<Harness gridRef={ref} extra={{ cellNotes: undefined, onCellNotesChange: undefined, loading: true }} />);
    await flush();
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });

  it('読み取り専用の表は書き換える項目を出さない(コピー・絞り込み・並び替えは出る)', () => {
    const { container } = setup({ extra: { readOnly: true, cellNotes: undefined, onCellNotesChange: undefined } });
    openMenu(container, 0, 'name');
    expect(menuLabels()).toEqual(['コピー', '「alpha」で絞り込む', '昇順で並び替え', '降順で並び替え']);
  });

  it('下に行を挿入は createRow の行を対象の行の下に足し、元に戻す 1 回で消える', async () => {
    const { container, shell } = setup();
    openMenu(container, 0, 'name');
    act(() => {
      menuItem('下に行を挿入').click();
    });
    await flush();
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', '', 'beta', 'gamma']);
    expect(document.querySelector('[role="menu"]')).toBeNull();
    act(() => {
      fireEvent.keyDown(shell, { key: 'z', ctrlKey: true });
    });
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('選んだ範囲の中を右クリックすると、行の挿入と削除は範囲の行の数になる', async () => {
    const { container, ref } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 1 } });
    });
    openMenu(container, 1, 'qty');
    expect(menuLabels()).toContain('上に 2 行を挿入');
    act(() => {
      menuItem('2 行を削除').click();
    });
    await flush();
    expect(currentRows.map((row) => row.name)).toEqual(['gamma']);
  });

  it('選んだ範囲の外を右クリックすると、そのセルだけに効き、選択は変えない', async () => {
    const { container, ref } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 0, col: 1 } });
    });
    openMenu(container, 2, 'name');
    act(() => {
      menuItem('内容を消す').click();
    });
    await flush();
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', 'beta', '']);
    expect(currentRows[0]?.qty).toBe(10);
    // 選択はそのまま(右クリックしたセルへ動かさない)。
    expect(ref.current?.getSelection()).toMatchObject({ type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 0, col: 1 } } });
  });

  it('この値で絞り込むはその列の条件を「に等しい」で置き換え、並び替えは列メニューと同じ', () => {
    const { container, ref } = setup();
    openMenu(container, 1, 'name');
    act(() => {
      menuItem('「beta」で絞り込む').click();
    });
    expect(container.querySelectorAll('.ssg-body-row[data-row-key]').length).toBeGreaterThan(0);
    expect(cellOf(container, 0, 'name').textContent).toBe('beta');
    expect(cellOf(container, 1, 'name')).toBeNull();
    expect(ref.current?.getState().filters.columnFilters.name).toMatchObject({ kind: 'text', value: 'beta' });
    act(() => {
      ref.current?.applyState({ filters: { columnFilters: {} } });
    });
    openMenu(container, 0, 'qty');
    act(() => {
      menuItem('降順で並び替え').click();
    });
    expect(ref.current?.getState().sort).toEqual([{ columnKey: 'qty', direction: 'desc' }]);
    expect(cellOf(container, 0, 'name').textContent).toBe('gamma');
  });

  it('コピーはそのセルの文字をクリップボードへ、貼り付けはクリップボードの文字をそのセルへ書く', async () => {
    const { container } = setup();
    openMenu(container, 1, 'qty');
    await act(async () => {
      menuItem('コピー').click();
      await Promise.resolve();
    });
    expect(writeText).toHaveBeenCalledWith('20');
    clipboardText = '42';
    openMenu(container, 0, 'qty');
    await act(async () => {
      menuItem('貼り付け').click();
      await Promise.resolve();
    });
    await flush();
    expect(currentRows[0]?.qty).toBe(42);
  });

  it('クリップボードを読めなかったときは右クリックしたセルを選んでから近くに案内を出す', async () => {
    readText.mockImplementation(() => Promise.reject(new Error('denied')));
    const { container, ref } = setup();
    act(() => {
      ref.current?.selectCell(2, 1);
    });
    openMenu(container, 0, 'name');
    await act(async () => {
      menuItem('貼り付け').click();
      await Promise.resolve();
      await Promise.resolve();
    });
    await flush();
    const notice = container.querySelector('.ssg-grid-notice');
    expect(notice?.getAttribute('role')).toBe('status');
    expect(notice?.textContent).toBe('クリップボードを読めませんでした。Ctrl+V で貼り付けてください');
    expect(currentRows[0]?.name).toBe('alpha');
    // 案内のとおりに押す Ctrl+V は右クリックしたセルへ(前のアクティブセル 3 行目ではなく)。
    expect(ref.current?.getActiveCell()).toEqual({ row: 0, col: 0 });
  });

  it('getContextMenuItems は params.defaultItems を広げて自分の項目と混ぜられる', () => {
    const onSelect = vi.fn();
    const getContextMenuItems = vi.fn(
      (params: GridContextMenuParams<Row>): (GridContextMenuItem | GridContextMenuItemName)[] => [
        'copy',
        'separator',
        { kind: 'action', id: 'mine', label: '自分の項目', onSelect },
        'separator',
        ...(params.defaultItems ?? []).filter((name) => name.startsWith('sort') || name === 'separator'),
      ],
    );
    const { container } = setup({ extra: { enableContextMenu: true, getContextMenuItems } });
    openMenu(container, 0, 'name');
    expect(menuLabels()).toEqual(['コピー', '自分の項目', '昇順で並び替え', '降順で並び替え']);
    expect(getContextMenuItems.mock.calls[0]?.[0].defaultItems).toContain('insertRowBelow');
  });
});

describe('画面で書けるメモ(cellNotes)', () => {
  const NOTE: GridCellNote = { rowKey: 2, columnKey: 'qty', text: '入荷待ち' };

  it('メモのあるセルに印が付き、Shift+F2 でメモの画面が開き、Ctrl+Enter で書く', async () => {
    const onNotesChange = vi.fn();
    const { container, ref, shell } = setup({ initialNotes: [NOTE], onNotesChange });
    expect(cellOf(container, 1, 'qty').classList.contains('ssg-body-cell--has-note')).toBe(true);
    expect(cellOf(container, 0, 'qty').classList.contains('ssg-body-cell--has-note')).toBe(false);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    act(() => {
      fireEvent.keyDown(shell, { key: 'F2', shiftKey: true });
    });
    await flush();
    const dialog = noteDialog();
    expect(dialog?.getAttribute('role')).toBe('dialog');
    expect(dialog?.getAttribute('aria-label')).toBe('メモ(B1)');
    const input = noteInput();
    expect(document.activeElement).toBe(input);
    expect(input?.value).toBe('');
    fireEvent.change(input as HTMLTextAreaElement, { target: { value: '確認する' } });
    (input as HTMLTextAreaElement).value = '確認する';
    act(() => {
      fireEvent.keyDown(input as HTMLTextAreaElement, { key: 'Enter', ctrlKey: true });
    });
    await flush();
    expect(noteDialog()).toBeNull();
    expect(onNotesChange).toHaveBeenCalledTimes(1);
    const [next, change] = onNotesChange.mock.calls[0] as [GridCellNote[], GridCellNoteChange];
    expect(next).toEqual([NOTE, { rowKey: 1, columnKey: 'qty', text: '確認する' }]);
    expect(change).toMatchObject({ type: 'add', rowKey: 1, columnKey: 'qty', previous: null });
    expect(cellOf(container, 0, 'qty').classList.contains('ssg-body-cell--has-note')).toBe(true);
  });

  it('Esc は書かずに閉じる', async () => {
    const onNotesChange = vi.fn();
    const { ref } = setup({ initialNotes: [NOTE], onNotesChange });
    act(() => {
      expect(ref.current?.openCellNote(1, 1)).toBe(true);
    });
    await flush();
    const input = noteInput() as HTMLTextAreaElement;
    expect(input.value).toBe('入荷待ち');
    input.value = '変えた';
    act(() => {
      fireEvent.keyDown(input, { key: 'Escape' });
    });
    await flush();
    expect(noteDialog()).toBeNull();
    expect(onNotesChange).not.toHaveBeenCalled();
  });

  it('右クリックのメモの項目は、メモの無いセルでは「メモを追加」、あるセルでは「メモを編集」と「メモを削除」', async () => {
    const onNotesChange = vi.fn();
    const { container } = setup({ initialNotes: [NOTE], onNotesChange });
    openMenu(container, 0, 'qty');
    expect(menuLabels()).toContain('メモを追加');
    expect(menuLabels()).not.toContain('メモを削除');
    act(() => {
      fireEvent.keyDown(document.querySelector('[role="menu"]') as HTMLElement, { key: 'Escape' });
    });
    openMenu(container, 1, 'qty');
    expect(menuLabels()).toEqual(expect.arrayContaining(['メモを編集', 'メモを削除']));
    act(() => {
      menuItem('メモを削除').click();
    });
    expect(onNotesChange).toHaveBeenCalledTimes(1);
    expect(onNotesChange.mock.calls[0]?.[0]).toEqual([]);
    expect(onNotesChange.mock.calls[0]?.[1]).toMatchObject({ type: 'delete', note: null, previous: NOTE });
    expect(currentNotes).toEqual([]);
  });

  it('onCellNotesChange の無い表は見るだけ(メモの無いセルの「メモを見る」は押せない形、メモの画面は読み取り専用)', async () => {
    const { container, ref } = setup({ initialNotes: [NOTE], extra: { onCellNotesChange: undefined } });
    openMenu(container, 0, 'qty');
    expect(menuItem('メモを見る').disabled).toBe(true);
    act(() => {
      fireEvent.keyDown(document.querySelector('[role="menu"]') as HTMLElement, { key: 'Escape' });
    });
    act(() => {
      expect(ref.current?.openCellNote(0, 1)).toBe(false);
      expect(ref.current?.openCellNote(1, 1)).toBe(true);
    });
    await flush();
    expect(noteInput()?.readOnly).toBe(true);
    expect(document.querySelector('.ssg-note-editor .ssg-filter-btn-primary')).toBeNull();
  });

  it('getExportData({ includeNotes: true }) はメモを位置と一緒に返す', () => {
    const { ref } = setup({ initialNotes: [NOTE] });
    const data = ref.current?.getExportData({ includeNotes: true });
    expect(data?.notes).toEqual([{ row: 1, col: 1, text: '入荷待ち' }]);
    expect(ref.current?.getExportData().notes).toBeUndefined();
  });

  it('serverSide でも読み込んだ行にメモが付き、標準の項目は行の挿入と削除を出さない', async () => {
    const onCellNotesChange = vi.fn();
    const dataSource: ServerSideDataSource<Row> = {
      getRows: (params) =>
        Promise.resolve({ rows: INITIAL.slice(params.startIndex, params.endIndex), totalRowCount: INITIAL.length }),
      updateRows: () => Promise.resolve(),
    };
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <SpreadsheetGrid<Row>
        ref={ref}
        columns={columns}
        dataSource={dataSource}
        rowKeyGetter={(row) => row.id}
        enableContextMenu="standard"
        cellNotes={[NOTE]}
        onCellNotesChange={onCellNotesChange}
      />,
    );
    await flush();
    expect(cellOf(container, 1, 'qty').classList.contains('ssg-body-cell--has-note')).toBe(true);
    openMenu(container, 0, 'name');
    expect(menuLabels()).toEqual(expect.arrayContaining(['切り取り', 'コピー', '貼り付け', '内容を消す', 'メモを追加']));
    expect(menuLabels().some((label) => label.includes('行を'))).toBe(false);
    act(() => {
      menuItem('メモを追加').click();
    });
    await flush();
    const input = noteInput() as HTMLTextAreaElement;
    input.value = '要確認';
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    });
    await flush();
    expect(onCellNotesChange).toHaveBeenCalledTimes(1);
    expect(onCellNotesChange.mock.calls[0]?.[1]).toMatchObject({ type: 'add', rowKey: 1, columnKey: 'name' });
  });

  it('rowKeyGetter が無ければメモは出ず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container, ref } = setup({ initialNotes: [NOTE], extra: { rowKeyGetter: undefined } });
    expect(container.querySelector('.ssg-body-cell--has-note')).toBeNull();
    expect(ref.current?.openCellNote(1, 1)).toBe(false);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('cellNotes には rowKeyGetter'))).toHaveLength(1);
  });
});