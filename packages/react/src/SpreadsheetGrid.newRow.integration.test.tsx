// 追加(1.10.0 / 入力行): newRow の結合テストです。空の入力行の見た目(印・文字)、createRow を呼ぶ時、下書きを行にする時
//   (Enter・最後の列の Tab・アクティブセルが出た)、Escape で捨てる、入力行からの貼り付け、範囲の選択と全選択が入力行を
//   含まないこと、focusNewRow()、出す条件(足りなければ出さない)を固定します。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type { GridColumn, SpreadsheetGridHandle, SpreadsheetGridProps } from './model/gridTypes';

type Row = { id: number; name: string; qty: number | null; note: string };

const columns: GridColumn<Row>[] = [
  { key: 'id', title: 'ID', width: 60, readOnly: true },
  { key: 'name', title: '名前', width: 120 },
  { key: 'qty', title: '数量', width: 80, editor: { type: 'number' } },
  { key: 'note', title: 'メモ', width: 120 },
];

const INITIAL: Row[] = [
  { id: 1, name: 'alpha', qty: 1, note: '' },
  { id: 2, name: 'beta', qty: 2, note: '' },
];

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

let currentRows: Row[] = [];
let rowsChanges = 0;
let nextId = 100;
const createRow = vi.fn(() => ({ id: (nextId += 1), name: '', qty: null, note: '' }));

function Harness({ gridRef, extra }: { gridRef: Ref<SpreadsheetGridHandle<Row>>; extra?: Partial<SpreadsheetGridProps<Row>> }) {
  const [rows, setRows] = useState<Row[]>(INITIAL);
  useEffect(() => {
    currentRows = rows;
  }, [rows]);
  return (
    <SpreadsheetGrid
      ref={gridRef}
      rows={rows}
      onRowsChange={(next) => {
        rowsChanges += 1;
        setRows(next);
      }}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      createRow={createRow}
      newRow
      {...extra}
    />
  );
}

const setup = (extra?: Partial<SpreadsheetGridProps<Row>>) => {
  currentRows = INITIAL;
  rowsChanges = 0;
  nextId = 100;
  createRow.mockClear();
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const utils = render(<Harness gridRef={ref} extra={extra} />);
  const shell = utils.container.querySelector<HTMLElement>('.ssg-shell')!;
  return { ...utils, ref, shell };
};

const flush = async () => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
};
const entryRows = (container: HTMLElement) => Array.from(container.querySelectorAll<HTMLElement>('.ssg-body-row--new'));
const entryState = (container: HTMLElement) => entryRows(container)[0]?.getAttribute('data-ssg-new-row') ?? null;
const editorInput = (container: HTMLElement) => container.querySelector<HTMLInputElement>('.ssg-cell-editor-input');
const startEdit = (utils: ReturnType<typeof setup>, row: number, col: number) => {
  act(() => {
    utils.ref.current?.setActiveCell({ row, col });
  });
  fireEvent.keyDown(utils.shell, { key: 'F2' });
  return editorInput(utils.container)!;
};
const typeAndKey = (utils: ReturnType<typeof setup>, row: number, col: number, value: string, keyName: string) => {
  const input = startEdit(utils, row, col);
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: keyName });
};

describe('newRow: 空の入力行', () => {
  it('データの最後の行の次に 1 行。行番号は ＊(読み上げは「新しい行」)、最初の編集できる列に文字。createRow はまだ呼ばない', () => {
    const { container } = setup();
    const entries = entryRows(container);
    // 左と中央のペインに 1 行ずつ(行番号は左のペイン)。
    expect(entries.length).toBeGreaterThan(0);
    expect(entryState(container)).toBe('empty');
    const header = container.querySelector('.ssg-row-header-cell--new');
    expect(header?.querySelector('[aria-hidden="true"]')?.textContent).toBe('＊');
    expect(header?.querySelector('.ssg-visually-hidden')?.textContent).toBe('新しい行');
    const placeholders = Array.from(container.querySelectorAll('.ssg-new-row-placeholder')).map((el) => [
      el.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key'),
      el.textContent,
    ]);
    expect(placeholders).toEqual([['name', 'ここに入力して行を追加']]);
    expect(createRow).not.toHaveBeenCalled();
    expect(entries[0]?.getAttribute('aria-rowindex')).toBe('4');
  });

  it('placeholder は文字なら最初の編集できる列だけ、関数なら列ごと、空文字なら出さない', () => {
    const { container, unmount } = setup({ newRow: { placeholder: '新規' } });
    expect(Array.from(container.querySelectorAll('.ssg-new-row-placeholder')).map((el) => el.textContent)).toEqual(['新規']);
    unmount();
    const second = setup({ newRow: { placeholder: (column) => (column.key === 'id' ? '自動' : column.key === 'note' ? '任意' : null) } });
    expect(Array.from(second.container.querySelectorAll('.ssg-new-row-placeholder')).map((el) => el.textContent)).toEqual([
      '自動',
      '任意',
    ]);
    second.unmount();
    const third = setup({ newRow: { placeholder: '' } });
    expect(third.container.querySelectorAll('.ssg-new-row-placeholder')).toHaveLength(0);
  });

  it('localeText の newRowPlaceholder / newRowHeader で文言を変えられる', () => {
    const { container } = setup({ localeText: { newRowPlaceholder: 'Add…', newRowHeader: 'New' } });
    expect(container.querySelector('.ssg-new-row-placeholder')?.textContent).toBe('Add…');
    expect(container.querySelector('.ssg-row-header-cell--new .ssg-visually-hidden')?.textContent).toBe('New');
  });
});

describe('newRow: 打って行を足す', () => {
  it('Enter で確定すると rows の末尾に 1 行足し(onRowsChange 1 回)、新しい入力行の同じ列へ移る。元に戻すで消える', async () => {
    const utils = setup();
    typeAndKey(utils, 2, 1, 'gamma', 'Enter');
    expect(createRow).toHaveBeenCalledTimes(1);
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', 'beta', 'gamma']);
    expect(currentRows[2]).toEqual({ id: 101, name: 'gamma', qty: null, note: '' });
    await flush();
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 3, col: 1 });
    expect(entryState(utils.container)).toBe('empty');
    act(() => {
      utils.ref.current?.undo();
    });
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', 'beta']);
  });

  it('Tab で次の列へ移る間は下書き(✎)。アクティブセルがほかの行へ移ったら行にする', async () => {
    const utils = setup();
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    expect(rowsChanges).toBe(0);
    expect(entryState(utils.container)).toBe('draft');
    expect(utils.container.querySelector('.ssg-row-header-cell--new [aria-hidden="true"]')?.textContent).toBe('✎');
    expect(utils.container.querySelector('.ssg-row-header-cell--new .ssg-visually-hidden')?.textContent).toBe('新しい行(下書き)');
    // 下書きのセルは値を描く(空の入力行の文字は出ない)。
    expect(utils.container.querySelector('.ssg-body-row--new [data-ssg-col-key="name"]')?.textContent).toBe('gamma');
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 2, col: 2 });
    fireEvent.keyDown(utils.shell, { key: 'ArrowUp' });
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('最後の列の Tab で行にし、新しい入力行の最初の編集できる列へ移る', async () => {
    const utils = setup();
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    typeAndKey(utils, 2, 3, 'memo', 'Tab');
    await flush();
    expect(rowsChanges).toBe(1);
    expect(currentRows[2]).toMatchObject({ name: 'gamma', note: 'memo' });
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 3, col: 1 });
  });

  it('下書きのまま Alt+↓ で列メニューを開いても行にしない(Escape で閉じても下書きのまま。E4-10)', async () => {
    const utils = setup();
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    expect(entryState(utils.container)).toBe('draft');
    fireEvent.keyDown(utils.shell, { key: 'ArrowDown', altKey: true });
    await flush();
    expect(document.querySelector('.ssg-menu-panel')).not.toBeNull();
    expect(rowsChanges).toBe(0);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await flush();
    expect(document.querySelector('.ssg-menu-panel')).toBeNull();
    expect(rowsChanges).toBe(0);
    expect(entryState(utils.container)).toBe('draft');
  });

  it('newRow.onDraftChange は下書きの変化を描いた後に知らせる(書いた = 下書きの行、行にした = null。同じなら呼ばない)', async () => {
    const onDraftChange = vi.fn();
    const utils = setup({ newRow: { onDraftChange } });
    await flush();
    expect(onDraftChange).not.toHaveBeenCalled();
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    expect(onDraftChange).toHaveBeenCalledTimes(1);
    expect(onDraftChange.mock.calls[0]?.[0]).toMatchObject({ name: 'gamma' });
    typeAndKey(utils, 2, 2, '7', 'Enter');
    await flush();
    // Enter は書いてすぐ行にするので、次の知らせは null だけ(描いた後の下書きを知らせる)。
    expect(onDraftChange).toHaveBeenCalledTimes(2);
    expect(onDraftChange.mock.calls[1]?.[0]).toBeNull();
    expect(rowsChanges).toBe(1);
  });

  it('右に編集できる列が無いとき(読み取り専用の列が最後)の Tab も行にする(E2-04)', async () => {
    const lastReadOnly: GridColumn<Row>[] = [...columns.slice(1), { key: 'id', title: 'ID', width: 60, readOnly: true }];
    const utils = setup({ columns: lastReadOnly });
    typeAndKey(utils, 2, 0, 'gamma', 'Tab');
    await flush();
    typeAndKey(utils, 2, 2, 'memo', 'Tab');
    await flush();
    expect(rowsChanges).toBe(1);
    expect(currentRows[2]).toMatchObject({ name: 'gamma', note: 'memo' });
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 3, col: 0 });
  });

  it('何も書かずに閉じても createRow の行を使い回す(呼ぶのは 1 回)。空のまま確定しても下書きにしない', async () => {
    const utils = setup();
    const input = startEdit(utils, 2, 1);
    fireEvent.keyDown(input, { key: 'Escape' });
    await flush();
    startEdit(utils, 2, 1);
    fireEvent.keyDown(editorInput(utils.container)!, { key: 'Enter' });
    await flush();
    expect(createRow).toHaveBeenCalledTimes(1);
    expect(rowsChanges).toBe(0);
    expect(entryState(utils.container)).toBe('empty');
  });

  it('下書きがある間の元に戻すは、下書きの行を消す(やり直すで戻り、その前の履歴も残る。RA-6)', async () => {
    const utils = setup();
    typeAndKey(utils, 0, 1, 'ALPHA', 'Enter');
    await flush();
    expect(rowsChanges).toBe(1);
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    expect(entryState(utils.container)).toBe('draft');
    act(() => {
      utils.ref.current?.undo();
    });
    await flush();
    expect(currentRows.map((row) => row.name)).toEqual(['ALPHA', 'beta']);
    expect(entryState(utils.container)).toBe('empty');
    act(() => {
      utils.ref.current?.redo();
    });
    await flush();
    expect(currentRows.map((row) => row.name)).toEqual(['ALPHA', 'beta', 'gamma']);
    // その前の編集もまだ元に戻せる。
    act(() => {
      utils.ref.current?.undo();
    });
    act(() => {
      utils.ref.current?.undo();
    });
    await flush();
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', 'beta']);
  });

  it('下書きの最後の列で(編集せずに)Tab を押すと、行にして次の入力行の最初の編集できる列へ(外へ出さない。E4-03)', async () => {
    const utils = setup();
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 3 });
    });
    let notPrevented = true;
    act(() => {
      notPrevented = fireEvent.keyDown(utils.shell, { key: 'Tab' });
    });
    await flush();
    expect(notPrevented).toBe(false);
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', 'beta', 'gamma']);
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 3, col: 1 });
    // 空の入力行の最後の列の Tab は今までどおり外へ(既定の動きを止めない)。
    act(() => {
      utils.ref.current?.setActiveCell({ row: 3, col: 3 });
    });
    act(() => {
      notPrevented = fireEvent.keyDown(utils.shell, { key: 'Tab' });
    });
    expect(notPrevented).toBe(true);
  });

  it('入力行の Ctrl+D は上のデータ行の値、Ctrl+R は左の列の値を下書きへ書く(E4-05)', async () => {
    const utils = setup({ excelShortcuts: true });
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    fireEvent.keyDown(utils.shell, { key: 'd', ctrlKey: true });
    await flush();
    expect(entryState(utils.container)).toBe('draft');
    expect(utils.container.querySelector('.ssg-body-row--new [data-ssg-col-key="name"]')?.textContent).toBe('beta');
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 3 });
    });
    fireEvent.keyDown(utils.shell, { key: 'r', ctrlKey: true });
    await flush();
    expect(rowsChanges).toBe(0);
    fireEvent.keyDown(utils.shell, { key: 'ArrowUp' });
    expect(rowsChanges).toBe(1);
    // 数量(null)の右のメモは空のまま(空は書かない)。名前は上の行から。
    expect(currentRows[2]).toMatchObject({ name: 'beta', note: '' });
  });

  it('編集していない入力行の Escape は下書きを捨てる(利用側には何も届かない)', async () => {
    const utils = setup();
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    expect(entryState(utils.container)).toBe('draft');
    fireEvent.keyDown(utils.shell, { key: 'Escape' });
    expect(entryState(utils.container)).toBe('empty');
    fireEvent.keyDown(utils.shell, { key: 'ArrowUp' });
    expect(rowsChanges).toBe(0);
  });

  it('入力行で打ち始める(印字キー)と編集を始め、Delete は下書きのセルを空にする(ほかに値が無ければ空の入力行へ戻る。E2-07)', async () => {
    const utils = setup();
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    fireEvent.keyDown(utils.shell, { key: 'g' });
    const input = editorInput(utils.container)!;
    expect(input).not.toBeNull();
    fireEvent.change(input, { target: { value: 'gamma' } });
    fireEvent.keyDown(input, { key: 'Tab' });
    await flush();
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    fireEvent.keyDown(utils.shell, { key: 'Delete' });
    expect(utils.container.querySelector('.ssg-body-row--new [data-ssg-col-key="name"]')?.textContent).not.toContain('gamma');
    expect(entryState(utils.container)).toBe('empty');
    // ほかの行へ移っても空の行は足さない。
    fireEvent.keyDown(utils.shell, { key: 'ArrowUp' });
    await flush();
    expect(rowsChanges).toBe(0);
    // 2 つの列に書いてから片方だけ消したときは下書きのまま。
    typeAndKey(utils, 2, 1, 'delta', 'Tab');
    await flush();
    typeAndKey(utils, 2, 2, '5', 'Tab');
    await flush();
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    fireEvent.keyDown(utils.shell, { key: 'Delete' });
    expect(entryState(utils.container)).toBe('draft');
  });

  it('読み取り専用の列では createRow を呼ばず、編集も始めない', () => {
    const utils = setup();
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 0 });
    });
    fireEvent.keyDown(utils.shell, { key: 'F2' });
    expect(editorInput(utils.container)).toBeNull();
    expect(createRow).not.toHaveBeenCalled();
  });
});

describe('newRow: 貼り付けと選択', () => {
  it('入力行から貼ると、貼った行数だけすぐ行になる(onRowsChange 1 回)', () => {
    const utils = setup();
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    act(() => {
      fireEvent.paste(utils.shell, { clipboardData: { getData: () => 'gamma\t3\ndelta\t4' } });
    });
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => [row.name, row.qty])).toEqual([
      ['alpha', 1],
      ['beta', 2],
      ['gamma', 3],
      ['delta', 4],
    ]);
    expect(createRow).toHaveBeenCalledTimes(2);
    expect(entryState(utils.container)).toBe('empty');
  });

  it('範囲の選択と全選択は入力行を含まない。全体のコピーに入力行は入らない', async () => {
    const utils = setup();
    act(() => {
      utils.ref.current?.selectRange({ start: { row: 0, col: 1 }, end: { row: 2, col: 1 } });
    });
    expect(utils.ref.current?.getSelection()).toMatchObject({ type: 'cell', range: { end: { row: 1 } } });
    fireEvent.keyDown(utils.shell, { key: 'a', ctrlKey: true });
    await act(async () => {
      fireEvent.keyDown(utils.shell, { key: 'c', ctrlKey: true });
      await Promise.resolve();
    });
    expect(clipboardText.split('\n')).toHaveLength(2);
  });
});

describe('newRow: focusNewRow() と出す条件', () => {
  it('focusNewRow() は入力行の最初の編集できる列へ移る(出していなければ false)', () => {
    const utils = setup();
    let moved = false;
    act(() => {
      moved = utils.ref.current?.focusNewRow() ?? false;
    });
    expect(moved).toBe(true);
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 2, col: 1 });
    // 入力行のセルも aria-activedescendant で指す(E4-04)。
    const descendant = utils.shell.getAttribute('aria-activedescendant');
    expect(descendant).not.toBeNull();
    expect(utils.container.querySelector(`.ssg-body-row--new [id="${descendant}"]`)).not.toBeNull();
    utils.unmount();
    const off = setup({ newRow: false });
    let result = true;
    act(() => {
      result = off.ref.current?.focusNewRow() ?? true;
    });
    expect(result).toBe(false);
  });

  it('範囲を選んでいる間の setActiveCell(入力行)も入力行へ移り、選択は 1 セルになる(RA-7)', () => {
    const utils = setup();
    act(() => {
      utils.ref.current?.selectRange({ start: { row: 0, col: 1 }, end: { row: 1, col: 2 } });
    });
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 2, col: 1 });
    expect(utils.ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 2, col: 1 }, end: { row: 2, col: 1 } } });
  });

  it('入力行にいる間の setActiveCell(データの行)はその行へ移る(E5-03)', async () => {
    const utils = setup();
    act(() => {
      utils.ref.current?.focusNewRow();
    });
    act(() => {
      utils.ref.current?.setActiveCell({ row: 0, col: 2 });
    });
    await flush();
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 0, col: 2 });
    expect(utils.ref.current?.getSelection()).toEqual({ type: 'cell', range: { start: { row: 0, col: 2 }, end: { row: 0, col: 2 } } });
    // 下書きがあるとき: 行にしてから移る。
    typeAndKey(utils, 2, 1, 'delta', 'Tab');
    await flush();
    expect(entryState(utils.container)).toBe('draft');
    act(() => {
      utils.ref.current?.setActiveCell({ row: 1, col: 1 });
    });
    await flush();
    expect(utils.ref.current?.getActiveCell()).toEqual({ row: 1, col: 1 });
    expect(rowsChanges).toBe(1);
  });

  it('下書きのまま readOnly にすると、下書きを行にする(保存の間だけ readOnly にする書き方。RB-3)', async () => {
    const utils = setup();
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    expect(entryState(utils.container)).toBe('draft');
    utils.rerender(<Harness gridRef={utils.ref} extra={{ readOnly: true }} />);
    await flush();
    expect(rowsChanges).toBe(1);
    expect(currentRows.map((row) => row.name)).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('createRow が無い・readOnly のときは出さない(createRow が無ければ開発時に 1 回警告)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const noCreate = setup({ createRow: undefined });
    expect(entryRows(noCreate.container)).toHaveLength(0);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('newRow'))).toHaveLength(1);
    noCreate.unmount();
    const readOnly = setup({ readOnly: true });
    expect(entryRows(readOnly.container)).toHaveLength(0);
  });
});

// 追加(1.10.0 / trackChanges={{ rows: true }}): 入力行・貼り付け・applyRows で足した行と消した行の追跡。
describe('trackChanges={{ rows: true }}: 行の追加と削除', () => {
  const addedHeaders = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>('.ssg-row-header-cell--added')).map((el) => el.textContent);
  const barText = (container: HTMLElement) => container.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null;

  it('入力行で足した行は「追加」(行番号に縦の線・読み上げの説明)。セルの三角は付けず、件数は「未保存 追加 1 行」', async () => {
    const onChangesChange = vi.fn();
    const utils = setup({ trackChanges: { rows: true }, onChangesChange });
    typeAndKey(utils, 2, 1, 'gamma', 'Enter');
    await flush();
    expect(addedHeaders(utils.container)).toEqual(['3']);
    const header = utils.container.querySelector('.ssg-row-header-cell--added');
    expect(header?.getAttribute('aria-description')).toBe('追加した行(未保存)');
    expect(utils.container.querySelectorAll('.ssg-body-row--added').length).toBeGreaterThan(0);
    expect(utils.container.querySelectorAll('.ssg-unsaved-mark')).toHaveLength(0);
    expect(barText(utils.container)).toBe('未保存 追加 1 行');
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 0, cellCount: 0, addedCount: 1, removedCount: 0 });
    expect(utils.ref.current?.getChanges()).toEqual({
      rows: [],
      rowCount: 0,
      cellCount: 0,
      added: [{ rowKey: 101, row: { id: 101, name: 'gamma', qty: null, note: '' } }],
      removed: [],
      addedCount: 1,
      removedCount: 0,
    });
  });

  it('下書きは数えない。足した後に直したセルも三角を付けず、added の row に今の値', async () => {
    const utils = setup({ trackChanges: { rows: true } });
    typeAndKey(utils, 2, 1, 'gamma', 'Tab');
    await flush();
    expect(barText(utils.container)).toBeNull();
    expect(utils.ref.current?.getChanges().addedCount).toBe(0);
    fireEvent.keyDown(utils.shell, { key: 'ArrowUp' });
    await flush();
    typeAndKey(utils, 2, 3, 'memo', 'Enter');
    await flush();
    expect(utils.container.querySelectorAll('.ssg-unsaved-mark')).toHaveLength(0);
    expect(utils.ref.current?.getChanges().added?.[0]?.row).toMatchObject({ name: 'gamma', note: 'memo' });
  });

  it('入力行からの貼り付けで足した行と applyRows で消した行を数え、下部バーは「未保存 2 行・… 」の形でつなぐ', async () => {
    const utils = setup({ trackChanges: { rows: true } });
    typeAndKey(utils, 0, 1, 'ALPHA', 'Enter');
    act(() => {
      utils.ref.current?.setActiveCell({ row: 2, col: 1 });
    });
    act(() => {
      fireEvent.paste(utils.shell, { clipboardData: { getData: () => 'gamma\t3\ndelta\t4' } });
    });
    act(() => {
      utils.ref.current?.applyRows((prev) => prev.filter((row) => row.id !== 2));
    });
    await flush();
    expect(barText(utils.container)).toBe('未保存 1 行・1 セル・追加 2 行・削除 1 行');
    expect(utils.ref.current?.getChanges().removed).toEqual([{ rowKey: 2, row: { id: 2, name: 'beta', qty: 2, note: '' } }]);
  });

  it('revertChanges() は足した行を消し、消した行を元の場所へ戻す(元に戻すで取り消せる)', async () => {
    const utils = setup({ trackChanges: { rows: true } });
    act(() => {
      utils.ref.current?.applyRows((prev) => prev.filter((row) => row.id !== 1));
    });
    typeAndKey(utils, 1, 1, 'gamma', 'Enter');
    await flush();
    expect(currentRows.map((row) => row.id)).toEqual([2, 101]);
    act(() => {
      utils.ref.current?.revertChanges();
    });
    await flush();
    expect(currentRows.map((row) => row.id)).toEqual([1, 2]);
    expect(barText(utils.container)).toBeNull();
    act(() => {
      utils.ref.current?.undo();
    });
    await flush();
    expect(currentRows.map((row) => row.id)).toEqual([2, 101]);
    expect(utils.ref.current?.getChanges()).toMatchObject({ addedCount: 1, removedCount: 1 });
  });

  it('markChangesSaved(getChanges()) で行の追加と削除も保存済みになる。外からの差し替えは数えない', async () => {
    const utils = setup({ trackChanges: { rows: true } });
    typeAndKey(utils, 2, 1, 'gamma', 'Enter');
    await flush();
    act(() => {
      utils.ref.current?.markChangesSaved(utils.ref.current.getChanges());
    });
    await flush();
    expect(addedHeaders(utils.container)).toEqual([]);
    expect(utils.ref.current?.getChanges()).toMatchObject({ addedCount: 0, removedCount: 0 });
    act(() => {
      utils.ref.current?.applyRows([...currentRows, { id: 500, name: 'x', qty: 0, note: '' }], { undoable: false });
    });
    await flush();
    expect(utils.ref.current?.getChanges()).toMatchObject({ addedCount: 0 });
  });

  it('trackChanges が true のときは行を追わない(1.9 と同じ形)', async () => {
    const onChangesChange = vi.fn();
    const utils = setup({ trackChanges: true, onChangesChange });
    typeAndKey(utils, 2, 1, 'gamma', 'Enter');
    typeAndKey(utils, 0, 1, 'ALPHA', 'Enter');
    await flush();
    expect(addedHeaders(utils.container)).toEqual([]);
    expect(utils.ref.current?.getChanges()).toEqual({
      rows: [expect.objectContaining({ rowKey: 1 })],
      rowCount: 1,
      cellCount: 1,
    });
    expect(onChangesChange).toHaveBeenLastCalledWith({ rowCount: 1, cellCount: 1 });
  });
});