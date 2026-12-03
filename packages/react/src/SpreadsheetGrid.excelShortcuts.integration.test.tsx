// 追加(1.10.0 / Excel のキー): excelShortcuts の結合テストです。切り取り(既定で効く)と、書いた表だけで効く 6 つ(下へコピー・
//   右へコピー・一括入力・今日の日付・行を選ぶ・列を選ぶ)。書き込みは 1 回の onRowsChange(元に戻すも 1 回)であること、既定の
//   表では 6 つが今までどおり(何もしない / Enter と同じ)であることも固定します。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useEffect, useState } from 'react';
import type { Ref } from 'react';
import { SpreadsheetGrid } from './SpreadsheetGrid';
import { installJsdomLayoutStubs } from './testing';
import type {
  GridColumn,
  ServerSideDataSource,
  ServerSideUpdateRowsParams,
  SpreadsheetGridHandle,
  SpreadsheetGridProps,
} from './model/gridTypes';

type Row = { id: number; name: string; note: string; qty: number | null; kind: string };

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '名前', width: 100, editable: true },
  { key: 'note', title: 'メモ', width: 100, editable: true },
  { key: 'qty', title: '数量', width: 80, editable: true, editor: { type: 'number' } },
  {
    key: 'kind',
    title: '種類',
    width: 80,
    editable: true,
    editor: { type: 'select', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
  },
];

const INITIAL: Row[] = [
  { id: 1, name: 'alpha', note: 'n1', qty: 1, kind: 'a' },
  { id: 2, name: 'beta', note: 'n2', qty: 2, kind: 'b' },
  { id: 3, name: 'gamma', note: 'n3', qty: 3, kind: 'a' },
];

let restore: () => void;
let clipboardText = '';
let writeText: ReturnType<typeof vi.fn>;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
  writeText = vi.fn((text: string) => {
    clipboardText = text;
    return Promise.resolve();
  });
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  writeText.mockClear();
  clipboardText = '';
  vi.useRealTimers();
});

let currentRows: Row[] = [];
let rowsChanges = 0;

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
      {...extra}
    />
  );
}

const setup = (extra?: Partial<SpreadsheetGridProps<Row>>) => {
  currentRows = INITIAL;
  rowsChanges = 0;
  const ref = createRef<SpreadsheetGridHandle<Row>>();
  const { container } = render(<Harness gridRef={ref} extra={extra} />);
  const shell = container.querySelector('.ssg-shell') as HTMLElement;
  return { ref, shell, container };
};

const key = (shell: HTMLElement, init: Parameters<typeof fireEvent.keyDown>[1]) => {
  let notPrevented = true;
  act(() => {
    notPrevented = fireEvent.keyDown(shell, init);
  });
  return notPrevented;
};

const cut = async (shell: HTMLElement) => {
  await act(async () => {
    fireEvent.keyDown(shell, { key: 'x', ctrlKey: true });
    await Promise.resolve();
    await Promise.resolve();
  });
};

const paste = (shell: HTMLElement, text: string) => {
  act(() => {
    fireEvent.paste(shell, { clipboardData: { getData: () => text } });
  });
};

const names = () => currentRows.map((row) => row.name);
const notes = () => currentRows.map((row) => row.note);

describe('切り取り(Ctrl / ⌘ + X。既定で効く)', () => {
  it('切り取った時点では値を変えず、このグリッドへ同じ文字を貼ると元を空にする(1 回の変更・元に戻すも 1 回)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    expect(writeText).toHaveBeenCalledWith('alpha\nbeta');
    expect(rowsChanges).toBe(0);
    expect(document.querySelectorAll('.ssg-copy-range-overlay').length).toBeGreaterThan(0);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, clipboardText);
    expect(rowsChanges).toBe(1);
    expect(names()).toEqual(['', '', 'gamma']);
    expect(notes()).toEqual(['alpha', 'beta', 'n3']);
    // 貼り終えたら点線は消える(切り取りは 1 回だけ)。
    expect(document.querySelectorAll('.ssg-copy-range-overlay')).toHaveLength(0);
    act(() => {
      ref.current?.undo();
    });
    expect(names()).toEqual(['alpha', 'beta', 'gamma']);
    expect(notes()).toEqual(['n1', 'n2', 'n3']);
  });

  it('showCopyRange={false} でも切り取りの点線は出す(コピーの点線だけ止まる。E2-05)', async () => {
    const { ref, shell } = setup({ showCopyRange: false });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await act(async () => {
      fireEvent.keyDown(shell, { key: 'c', ctrlKey: true });
      await Promise.resolve();
    });
    expect(document.querySelectorAll('.ssg-copy-range-overlay')).toHaveLength(0);
    await cut(shell);
    expect(document.querySelectorAll('.ssg-copy-range-overlay').length).toBeGreaterThan(0);
  });

  it('⌘ + X(Mac)でも切り取る', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(2, 0);
    });
    await act(async () => {
      fireEvent.keyDown(shell, { key: 'x', metaKey: true });
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => {
      ref.current?.selectCell(2, 1);
    });
    paste(shell, 'gamma');
    expect(currentRows[2]).toMatchObject({ name: '', note: 'gamma' });
  });

  it('元と貼り付け先が重なるときは、重ならない元のセルだけ空にする(Excel の移動と同じ)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(1, 0);
    });
    paste(shell, clipboardText);
    expect(names()).toEqual(['', 'alpha', 'beta']);
    expect(rowsChanges).toBe(1);
  });

  it('Windows の改行(CRLF)で届いても同じ文字とみなす', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, 'alpha\r\nbeta\r\n');
    expect(names()).toEqual(['', '', 'gamma']);
  });

  it('ほかの文字を貼ったとき・Esc の後・元のセルを変えた後はふつうの貼り付け(元を空にしない)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, 'other');
    expect(currentRows[0]).toMatchObject({ name: 'alpha', note: 'other' });

    // Esc で切り取りをやめる。
    act(() => {
      ref.current?.selectCell(1, 0);
    });
    await cut(shell);
    key(shell, { key: 'Escape' });
    act(() => {
      ref.current?.selectCell(1, 1);
    });
    paste(shell, 'beta');
    expect(currentRows[1]).toMatchObject({ name: 'beta', note: 'beta' });

    // 元のセルを Delete で変えた後。
    act(() => {
      ref.current?.selectCell(2, 0);
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(2, 0);
    });
    key(shell, { key: 'Delete' });
    expect(currentRows[2].name).toBe('');
    act(() => {
      ref.current?.selectCell(2, 1);
    });
    paste(shell, 'gamma');
    expect(currentRows[2]).toMatchObject({ name: '', note: 'gamma' });
  });

  it('並べ替えると切り取りをやめる(点線が消える条件と同じ)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    await cut(shell);
    act(() => {
      ref.current?.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] });
    });
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, 'alpha');
    expect(currentRows.find((row) => row.id === 1)?.name).toBe('alpha');
  });

  it('編集できないセルは残す(Delete と同じ決まり)', async () => {
    const { ref, shell } = setup({ canEditCell: (_row, _col, row, column) => !(row.id === 1 && column.key === 'name') });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, clipboardText);
    expect(names()).toEqual(['alpha', '', 'gamma']);
    expect(notes()).toEqual(['alpha', 'beta', 'n3']);
  });

  it('貼り付け先に書けないセルがあると元を空にしない(読み取り専用の列・検査で拒む列。RA-1)', async () => {
    const onPasteSkipped = vi.fn();
    const { ref, shell } = setup({
      canEditCell: (_row, _col, _r, column) => column.key !== 'note',
      onPasteSkipped,
    });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, clipboardText);
    expect(names()).toEqual(['alpha', 'beta', 'gamma']);
    expect(notes()).toEqual(['n1', 'n2', 'n3']);
    expect(rowsChanges).toBe(0);
    expect(onPasteSkipped).toHaveBeenCalledTimes(1);
  });

  it('検査で拒んだセルが 1 つでもあれば、書けたセルは書き、元は残す(RA-1)', async () => {
    // メモの列は "beta" を拒む。
    const { ref, shell } = setup({
      columns: columns.map((column) =>
        column.key === 'note'
          ? { ...column, validate: ({ value }) => value !== 'beta', validationMode: 'reject' as const }
          : column,
      ),
    });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, clipboardText);
    expect(notes()).toEqual(['alpha', 'n2', 'n3']);
    expect(names()).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('行を足せない表で末尾からはみ出すときは元を空にしない(RA-1)', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(2, 1);
    });
    paste(shell, clipboardText);
    // 書けた 1 行目は書き、はみ出した "beta" は書く先が無いので元も残す。
    expect(notes()).toEqual(['n1', 'n2', 'alpha']);
    expect(names()).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('文字から同じ値に戻らない値(formatClipboardValue で形を変えた値など)は元を空にしない(RA-5)', async () => {
    const { ref, shell } = setup({
      columns: columns.map((column) =>
        column.key === 'note' ? { ...column, formatClipboardValue: (value) => `[${String(value)}]` } : column,
      ),
    });
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    await cut(shell);
    expect(clipboardText).toBe('[n1]');
    act(() => {
      ref.current?.selectCell(2, 1);
    });
    paste(shell, clipboardText);
    expect(notes()).toEqual(['n1', 'n2', '[n1]']);
  });

  it('貼り付け先がすでに同じ値でも、元は空にする', async () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectCell(0, 3);
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(2, 3);
    });
    paste(shell, clipboardText);
    expect(currentRows.map((row) => row.kind)).toEqual(['', 'b', 'a']);
    expect(rowsChanges).toBe(1);
  });

  it('excelShortcuts={false} では Ctrl+X は何もしない(ブラウザの既定のまま)', async () => {
    const { ref, shell } = setup({ excelShortcuts: false });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    expect(key(shell, { key: 'x', ctrlKey: true })).toBe(true);
    await act(async () => {
      await Promise.resolve();
    });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('excelShortcuts={{ cut: false }} でも切り取りだけ止まる', async () => {
    const { ref, shell } = setup({ excelShortcuts: { cut: false } });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    expect(key(shell, { key: 'x', ctrlKey: true })).toBe(true);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('readOnly の表ではコピーと同じ(元を控えない)', async () => {
    const { ref, shell } = setup({ readOnly: true });
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    await cut(shell);
    expect(writeText).toHaveBeenCalledWith('alpha');
  });
});

describe('既定の表(excelShortcuts を書かない)では 6 つは今までどおり', () => {
  it('Ctrl+D / Ctrl+R / Ctrl+; / Ctrl+Space は何もせず、既定の動きも止めない', () => {
    const { ref, shell } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 1 } });
    });
    expect(key(shell, { key: 'd', ctrlKey: true })).toBe(true);
    expect(key(shell, { key: 'r', ctrlKey: true })).toBe(true);
    expect(key(shell, { key: ';', ctrlKey: true })).toBe(true);
    expect(key(shell, { key: ' ', ctrlKey: true })).toBe(true);
    expect(rowsChanges).toBe(0);
    expect(ref.current?.getSelection()).toMatchObject({ type: 'cell' });
  });

  it('編集中の Ctrl+Enter は Enter と同じ(確定して下へ)', () => {
    const { ref, shell, container } = setup();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    key(shell, { key: 'X' });
    const input = container.querySelector('.ssg-cell-editor-input') as HTMLInputElement;
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    });
    expect(names()).toEqual(['X', 'beta', 'gamma']);
  });
});

describe('excelShortcuts で効かせる 6 つ', () => {
  it('Ctrl+D: 何行か選んでいれば一番上の行の値を下の行へ(1 回の変更)', () => {
    const { ref, shell } = setup({ excelShortcuts: true });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 2, col: 1 } });
    });
    expect(key(shell, { key: 'd', ctrlKey: true })).toBe(false);
    expect(rowsChanges).toBe(1);
    expect(names()).toEqual(['alpha', 'alpha', 'alpha']);
    expect(notes()).toEqual(['n1', 'n1', 'n1']);
    act(() => {
      ref.current?.undo();
    });
    expect(names()).toEqual(['alpha', 'beta', 'gamma']);
  });

  it('Ctrl+D: 配列(複数選択の値)は行ごとに別の配列を書く(1.11.0 / レビュー EA-9)', () => {
    const tagColumns = [
      ...columns,
      {
        key: 'tags',
        title: 'タグ',
        width: 120,
        editable: true,
        editor: { type: 'select', multiple: true, options: [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }] },
      },
    ] as GridColumn<Row>[];
    const { ref, shell } = setup({ excelShortcuts: true, columns: tagColumns });
    act(() => {
      ref.current?.applyRows((prev) => prev.map((row, index) => ({ ...row, tags: index === 0 ? ['x', 'y'] : [] })), { undoable: false });
    });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 4 }, end: { row: 2, col: 4 } });
    });
    key(shell, { key: 'd', ctrlKey: true });
    const tags = currentRows.map((row) => (row as Row & { tags: string[] }).tags);
    expect(tags).toEqual([['x', 'y'], ['x', 'y'], ['x', 'y']]);
    expect(tags[1]).not.toBe(tags[0]);
    expect(tags[2]).not.toBe(tags[1]);
  });

  it('Ctrl+D / Ctrl+Enter: editorForRow の列で行のエディタの種類が違えば、貼り付けと同じく文字から読む(1.11.0 の点検 ED4-01)', () => {
    // 種類 b の行のメモは複数選択(候補 x / y)、ほかの行は文字。
    const MULTI = { type: 'select', multiple: true, options: [{ value: 'x', label: 'X' }, { value: 'y', label: 'Y' }] } as const;
    const rowColumns = columns.map((column) =>
      column.key === 'note' ? { ...column, editorForRow: (row: Row) => (row.kind === 'b' ? MULTI : undefined) } : column,
    ) as GridColumn<Row>[];
    const { ref, shell, container } = setup({ excelShortcuts: true, columns: rowColumns });
    act(() => {
      ref.current?.applyRows((prev) => prev.map((row, index) => (index === 0 ? { ...row, note: 'x、y' } : row)), {
        undoable: false,
      });
    });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 1 }, end: { row: 2, col: 1 } });
    });
    key(shell, { key: 'd', ctrlKey: true });
    // 複数選択の行は文字を区切りで分けた配列、文字の行は文字のまま(1.11.0 の候補では文字がそのまま入っていた)。
    expect(notes()).toEqual(['x、y', ['x', 'y'], 'x、y']);
    // 複数選択の行(2 行目)で開いて Ctrl+Enter: 文字の行へは配列ではなくつないだ文字。
    act(() => {
      ref.current?.applyRows((prev) => prev.map((row, index) => (index === 2 ? { ...row, note: 'zzz' } : row)), {
        undoable: false,
      });
    });
    act(() => {
      ref.current?.selectRange({ start: { row: 1, col: 1 }, end: { row: 2, col: 1 } });
    });
    key(shell, { key: 'F2' });
    const box = container.querySelector('.ssg-cell-editor-input') as HTMLElement;
    act(() => {
      fireEvent.keyDown(box, { key: 'Enter', ctrlKey: true });
    });
    expect(notes()).toEqual(['x、y', ['x', 'y'], 'x、y']);
    expect(Array.isArray(currentRows[2]?.note)).toBe(false);
  });

  it('Ctrl+D: 1 行だけなら上の行の値。先頭の行では何もしない', () => {
    const { ref, shell } = setup({ excelShortcuts: true });
    act(() => {
      ref.current?.selectCell(2, 2);
    });
    key(shell, { key: 'd', ctrlKey: true });
    expect(currentRows[2].qty).toBe(2);
    act(() => {
      ref.current?.selectCell(0, 2);
    });
    key(shell, { key: 'd', ctrlKey: true });
    expect(rowsChanges).toBe(1);
  });

  it('Ctrl+R: 一番左の列の値を右の列へ。列の種類が違えば入れる列のパーサで読む', () => {
    const { ref, shell } = setup({ excelShortcuts: true });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 2 }, end: { row: 0, col: 3 } });
    });
    key(shell, { key: 'r', ctrlKey: true });
    // 数量の 1 を種類(select)へ = '1'(候補に無い値もそのまま。貼り付けと同じ)。
    expect(currentRows[0].kind).toBe('1');
    act(() => {
      ref.current?.selectCell(1, 1);
    });
    key(shell, { key: 'r', ctrlKey: true });
    expect(currentRows[1].note).toBe('beta');
  });

  it('Ctrl+;: アクティブセルへ今日の日付(YYYY-MM-DD)。number / select の列には入れない', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 2, 9, 30));
    const { ref, shell } = setup({ excelShortcuts: true });
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    key(shell, { key: ';', ctrlKey: true });
    expect(currentRows[0].note).toBe('2026-12-02');
    act(() => {
      ref.current?.selectCell(0, 2);
    });
    key(shell, { key: ';', ctrlKey: true });
    act(() => {
      ref.current?.selectCell(0, 3);
    });
    key(shell, { key: ';', ctrlKey: true });
    expect(currentRows[0]).toMatchObject({ qty: 1, kind: 'a' });
    expect(rowsChanges).toBe(1);
  });

  it('Shift+Space は選択範囲の行の全体、Ctrl+Space は列の全体を選ぶ(アクティブセルはそのまま)', () => {
    const { ref, shell } = setup({ excelShortcuts: true });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 1 }, end: { row: 1, col: 1 } });
    });
    const active = ref.current?.getActiveCell();
    key(shell, { key: ' ', shiftKey: true });
    expect(ref.current?.getSelection()).toEqual({ type: 'row', startRow: 0, endRow: 1 });
    expect(ref.current?.getActiveCell()).toEqual(active);
    key(shell, { key: ' ', ctrlKey: true });
    expect(ref.current?.getSelection()).toEqual({ type: 'col', startCol: 0, endCol: 3 });
    // 編集は始まらない。
    expect(document.querySelector('.ssg-cell-editor-input')).toBeNull();
  });

  it('Ctrl+Enter: 打った値を選択範囲の全部のセルへ入れ、動かず選択も残す', () => {
    const { ref, shell, container } = setup({ excelShortcuts: true });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 2, col: 1 } });
    });
    key(shell, { key: 'Z' });
    const input = container.querySelector('.ssg-cell-editor-input') as HTMLInputElement;
    act(() => {
      fireEvent.change(input, { target: { value: 'Zed' } });
    });
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    });
    expect(rowsChanges).toBe(1);
    expect(names()).toEqual(['Zed', 'Zed', 'Zed']);
    expect(notes()).toEqual(['Zed', 'Zed', 'Zed']);
    expect(container.querySelector('.ssg-cell-editor-input')).toBeNull();
    expect(ref.current?.getSelection()).toMatchObject({
      type: 'cell',
      range: { start: { row: 0, col: 0 }, end: { row: 2, col: 1 } },
    });
  });

  it('Ctrl+Enter: 範囲が 1 セルならふつうの確定(動かない)', () => {
    const { ref, shell, container } = setup({ excelShortcuts: true });
    act(() => {
      ref.current?.selectCell(1, 0);
    });
    key(shell, { key: 'Q' });
    const input = container.querySelector('.ssg-cell-editor-input') as HTMLInputElement;
    act(() => {
      fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true });
    });
    expect(names()).toEqual(['alpha', 'Q', 'gamma']);
    expect(ref.current?.getActiveCell()).toEqual({ row: 1, col: 0 });
  });

  it('1 つずつ外せる(fillDown: false)', () => {
    const { ref, shell } = setup({ excelShortcuts: { fillDown: false } });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    expect(key(shell, { key: 'd', ctrlKey: true })).toBe(true);
    expect(rowsChanges).toBe(0);
    key(shell, { key: 'r', ctrlKey: true });
    expect(rowsChanges).toBe(0);
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 0, col: 1 } });
    });
    key(shell, { key: 'r', ctrlKey: true });
    expect(rowsChanges).toBe(1);
  });

  it('readOnly の表では書かない(行と列を選ぶキーは効く)', () => {
    const { ref, shell } = setup({ excelShortcuts: true, readOnly: true });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    key(shell, { key: 'd', ctrlKey: true });
    expect(rowsChanges).toBe(0);
    key(shell, { key: ' ', shiftKey: true });
    expect(ref.current?.getSelection()).toMatchObject({ type: 'row' });
  });
});

describe('serverSide(書き戻し)', () => {
  type ServerRow = { id: number; name: string; note: string };
  const serverRows: ServerRow[] = [
    { id: 1, name: 'alpha', note: 'n1' },
    { id: 2, name: 'beta', note: 'n2' },
    { id: 3, name: 'gamma', note: 'n3' },
  ];
  const serverColumns: GridColumn<ServerRow>[] = [
    { key: 'name', title: 'Name', width: 100 },
    { key: 'note', title: 'Note', width: 100 },
  ];
  const renderServer = async (extra?: Partial<SpreadsheetGridProps<ServerRow>>) => {
    const updates: ServerSideUpdateRowsParams<ServerRow>[] = [];
    const dataSource: ServerSideDataSource<ServerRow> = {
      getRows: (params) =>
        Promise.resolve({ rows: serverRows.slice(params.startIndex, params.endIndex), totalRowCount: serverRows.length }),
      updateRows: (params) => {
        updates.push(params);
        return Promise.resolve();
      },
    };
    const ref = createRef<SpreadsheetGridHandle<ServerRow>>();
    const { container } = render(
      <SpreadsheetGrid<ServerRow>
        ref={ref}
        columns={serverColumns}
        dataSource={dataSource}
        rowKeyGetter={(row) => row.id}
        {...extra}
      />,
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    return { ref, shell: container.querySelector('.ssg-shell') as HTMLElement, updates };
  };

  it('切り取りの貼り付けは元を空にする書き込みと 1 回の updateRows にまとめる', async () => {
    const { ref, shell, updates } = await renderServer();
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, clipboardText);
    expect(updates).toHaveLength(1);
    const changes = updates[0].updates.map((update) => [update.rowKey, update.changes.map((change) => [change.columnKey, change.newValue])]);
    expect(changes).toEqual([
      [1, [['name', ''], ['note', 'alpha']]],
      [2, [['name', ''], ['note', 'beta']]],
    ]);
  });

  it('貼り付け先に書けないときは元を空にする書き込みも送らない(RA-1)', async () => {
    const { ref, shell, updates } = await renderServer({ canEditCell: (_row, _col, _r, column) => column.key !== 'note' });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    await cut(shell);
    act(() => {
      ref.current?.selectCell(0, 1);
    });
    paste(shell, clipboardText);
    expect(updates).toHaveLength(0);
  });

  it('Ctrl+D も書き戻しの道を通る', async () => {
    const { ref, shell, updates } = await renderServer({ excelShortcuts: true });
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 1 }, end: { row: 2, col: 1 } });
    });
    key(shell, { key: 'd', ctrlKey: true });
    expect(updates).toHaveLength(1);
    expect(updates[0].updates.map((update) => [update.rowKey, update.changes[0]?.newValue])).toEqual([
      [2, 'n1'],
      [3, 'n1'],
    ]);
  });
});