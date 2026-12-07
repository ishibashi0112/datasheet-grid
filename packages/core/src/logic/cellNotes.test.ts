// 追加(1.18.0 / 画面で書けるメモ): メモの表と、追加・直す・消すの次の配列のテストです。
import { describe, expect, it } from 'vitest';
import { buildCellNoteIndex, resolveCellNoteEdit, EMPTY_CELL_NOTE_INDEX } from './cellNotes';
import type { GridCellNote } from '../model/gridTypes.unbound';

const notes: GridCellNote[] = [
  { rowKey: 1, columnKey: 'name', text: '確認中' },
  { rowKey: 2, columnKey: 'qty', text: '在庫を数え直す', readOnly: true },
  { rowKey: 1, columnKey: 'qty', text: ' ' },
];

describe('buildCellNoteIndex', () => {
  it('行のキー × 列のキーで引け、空白だけのメモは数えない', () => {
    const index = buildCellNoteIndex(notes);
    expect(index.active).toBe(true);
    expect(index.get(1, 'name')?.text).toBe('確認中');
    expect(index.get(2, 'qty')?.readOnly).toBe(true);
    expect(index.get(1, 'qty')).toBeUndefined();
    // 行のキーは === で比べる。
    expect(index.get('1', 'name')).toBeUndefined();
    expect(buildCellNoteIndex([])).toBe(EMPTY_CELL_NOTE_INDEX);
    expect(buildCellNoteIndex(undefined).active).toBe(false);
  });

  it('メモのある列のキーを持つ(空白だけのメモの列は入れない)', () => {
    expect([...buildCellNoteIndex(notes).columnKeys].sort()).toEqual(['name', 'qty']);
    expect([...buildCellNoteIndex([{ rowKey: 1, columnKey: 'qty', text: ' ' }]).columnKeys]).toEqual([]);
    expect(EMPTY_CELL_NOTE_INDEX.columnKeys.size).toBe(0);
  });

  it('同じセルに 2 つあれば後のもの', () => {
    const index = buildCellNoteIndex([...notes, { rowKey: 1, columnKey: 'name', text: '済み' }]);
    expect(index.get(1, 'name')?.text).toBe('済み');
  });

  it('メモの変わらない行は前の行の表をそのまま使う', () => {
    const first = buildCellNoteIndex(notes);
    const next = buildCellNoteIndex(
      notes.map((note) => (note.rowKey === 2 ? { ...note, text: '数えた' } : note)),
      first,
    );
    expect(next.getRow(1)).toBe(first.getRow(1));
    expect(next.getRow(2)).not.toBe(first.getRow(2));
  });
});

describe('resolveCellNoteEdit', () => {
  it('無いセルに書くと末尾に足す(add)', () => {
    const result = resolveCellNoteEdit(notes, 3, 'name', '新しい');
    expect(result?.next).toHaveLength(4);
    expect(result?.next[3]).toEqual({ rowKey: 3, columnKey: 'name', text: '新しい' });
    expect(result?.change).toEqual({
      type: 'add',
      rowKey: 3,
      columnKey: 'name',
      note: { rowKey: 3, columnKey: 'name', text: '新しい' },
      previous: null,
    });
  });

  it('直すとほかの項目を残して text だけ替える(edit)', () => {
    const withExtra = [{ ...notes[0]!, author: '佐藤' } as GridCellNote, ...notes.slice(1)];
    const result = resolveCellNoteEdit(withExtra, 1, 'name', '済み');
    expect(result?.change.type).toBe('edit');
    expect(result?.next[0]).toEqual({ rowKey: 1, columnKey: 'name', text: '済み', author: '佐藤' });
    expect(result?.change.previous).toBe(withExtra[0]);
    expect(result?.next[1]).toBe(withExtra[1]);
  });

  it('空(空白だけ)にすると抜く(delete)。同じ文・空のままは null', () => {
    const result = resolveCellNoteEdit(notes, 1, 'name', '  ');
    expect(result?.change).toMatchObject({ type: 'delete', note: null, previous: notes[0] });
    expect(result?.next).toEqual(notes.slice(1));
    expect(resolveCellNoteEdit(notes, 1, 'name', '確認中')).toBeNull();
    expect(resolveCellNoteEdit(notes, 9, 'name', '')).toBeNull();
    // 空白だけのメモ(数えない)のセルに書くと add。
    expect(resolveCellNoteEdit(notes, 1, 'qty', 'x')?.change.type).toBe('add');
  });
});