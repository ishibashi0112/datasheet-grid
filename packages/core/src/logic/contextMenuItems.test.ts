// 追加(1.18.0 / 右クリックの標準の項目): 既定の並び・区切りの詰め方・名前の広げ方・キーの表示のテストです。
import { describe, expect, it } from 'vitest';
import {
  collapseContextMenuSeparators,
  expandContextMenuEntries,
  formatContextMenuShortcut,
  hasActionableContextMenuItems,
  resolveDefaultContextMenuItems,
  type StandardContextMenuAvailability,
} from './contextMenuItems';
import type { GridContextMenuItem } from '../model/gridTypes.unbound';

const ALL: StandardContextMenuAvailability = {
  write: true,
  insertRows: true,
  deleteRows: true,
  note: true,
  filterByValue: true,
  sort: true,
  revert: true,
};

describe('resolveDefaultContextMenuItems', () => {
  it('セルの既定の並びは見本の A と同じ(区切りつき)', () => {
    expect(resolveDefaultContextMenuItems('cell', ALL)).toEqual([
      'cut',
      'copy',
      'paste',
      'separator',
      'insertRowAbove',
      'insertRowBelow',
      'deleteRows',
      'clearContents',
      'separator',
      'note',
      'separator',
      'filterByValue',
      'sortAscending',
      'sortDescending',
      'separator',
      'revertChanges',
    ]);
  });

  it('行番号ではメモ・絞り込み・並べ替えを出さない', () => {
    expect(resolveDefaultContextMenuItems('rowHeader', ALL)).toEqual([
      'cut',
      'copy',
      'paste',
      'separator',
      'insertRowAbove',
      'insertRowBelow',
      'deleteRows',
      'clearContents',
      'separator',
      'revertChanges',
    ]);
  });

  it('表として使えない項目は入れず、残った区切りを詰める(読み取り専用の表)', () => {
    const readOnly: StandardContextMenuAvailability = {
      write: false,
      insertRows: false,
      deleteRows: false,
      note: false,
      filterByValue: true,
      sort: true,
      revert: false,
    };
    expect(resolveDefaultContextMenuItems('cell', readOnly)).toEqual([
      'copy',
      'separator',
      'filterByValue',
      'sortAscending',
      'sortDescending',
    ]);
    expect(resolveDefaultContextMenuItems('rowHeader', readOnly)).toEqual(['copy']);
  });

  it('メモだけの表(書き込み口が無い)はコピーとメモ', () => {
    expect(
      resolveDefaultContextMenuItems('cell', {
        write: false,
        insertRows: false,
        deleteRows: false,
        note: true,
        filterByValue: false,
        sort: false,
        revert: false,
      }),
    ).toEqual(['copy', 'separator', 'note']);
  });
});

describe('collapseContextMenuSeparators', () => {
  it('先頭と末尾の区切り・続いた区切りを詰める(項目の区切りも名前の区切りも)', () => {
    expect(collapseContextMenuSeparators(['separator', 'copy', 'separator', 'separator', 'note', 'separator'])).toEqual([
      'copy',
      'separator',
      'note',
    ]);
    const a: GridContextMenuItem = { label: 'A', onSelect: () => {} };
    const sep: GridContextMenuItem = { kind: 'separator' };
    expect(collapseContextMenuSeparators([sep, a, sep, 'separator', a])).toEqual([a, sep, a]);
  });
});

describe('expandContextMenuEntries', () => {
  it('名前が無ければそのまま返す(1.17 までと同じ。区切りも詰めない)', () => {
    const sep: GridContextMenuItem = { kind: 'separator' };
    const items = [sep, sep];
    expect(expandContextMenuEntries(items, () => [])).toBe(items);
  });

  it('名前を項目へ広げ、出さない名前の後に残った区切りを詰める', () => {
    const mine: GridContextMenuItem = { id: 'mine', label: '自分の項目', onSelect: () => {} };
    const copy: GridContextMenuItem = { id: 'ssg-copy', label: 'コピー', onSelect: () => {} };
    const out = expandContextMenuEntries<GridContextMenuItem>(['copy', 'separator', 'deleteRows', 'separator', mine], (name) =>
      name === 'copy' ? [copy] : [],
    );
    expect(out).toEqual([copy, { kind: 'separator', id: undefined }, mine]);
  });

  it('項目が無ければ空(区切りだけでも)', () => {
    expect(hasActionableContextMenuItems([{ kind: 'separator' }, { kind: 'label', label: '見出し' }])).toBe(false);
    expect(hasActionableContextMenuItems([{ label: 'A', onSelect: () => {} }])).toBe(true);
  });
});

describe('formatContextMenuShortcut', () => {
  it('Windows / Linux は Ctrl+、Mac は ⌘(Delete はどちらも Delete)', () => {
    expect(formatContextMenuShortcut('copy', false)).toBe('Ctrl+C');
    expect(formatContextMenuShortcut('cut', true)).toBe('⌘X');
    expect(formatContextMenuShortcut('paste', true)).toBe('⌘V');
    expect(formatContextMenuShortcut('clear', true)).toBe('Delete');
    expect(formatContextMenuShortcut('note', false)).toBe('Shift+F2');
    expect(formatContextMenuShortcut('note', true)).toBe('⇧F2');
  });
});