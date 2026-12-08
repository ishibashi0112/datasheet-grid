// 1.18.0 で足した右クリックの標準の項目(enableContextMenu="standard"・params.defaultItems・項目の名前・項目の shortcut)と、画面で
//   書けるメモ(cellNotes / onCellNotesChange・ハンドルの openCellNote・エクスポートの includeNotes / notes)、/lite の
//   standardContextMenuFeature / cellNotesFeature の型。正しい書き方が通り、間違いが型エラーになることを確かめます
//   (`exactOptionalPropertyTypes` でも)。
import { useRef, useState } from 'react';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import {
  cellNotesFeature,
  contextMenuFeature,
  createSpreadsheetGrid,
  standardContextMenuFeature,
  standardFeatures,
  type GridFeature,
} from '@ishibashi0112/spreadsheet-grid/lite';
import type {
  GridCellNote,
  GridCellNoteChange,
  GridColumn,
  GridContextMenuEntry,
  GridContextMenuItem,
  GridContextMenuItemName,
  GridContextMenuParams,
  GridExportNote,
  GridRowKey,
  SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; name: string; qty: number };

declare const flag: boolean;

assertType<Equal<typeof standardContextMenuFeature, GridFeature<'standardContextMenu'>>>();
assertType<Equal<typeof cellNotesFeature, GridFeature<'cellNotes'>>>();

const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 160 },
  { key: 'qty', title: '数量', width: 100 },
];

export const names: GridContextMenuItemName[] = ['cut', 'copy', 'paste', 'separator', 'insertRowAbove', 'note', 'revertChanges'];
// @ts-expect-error 無い名前は入れられない
export const badName: GridContextMenuItemName = 'copyAll';

export const items = (params: GridContextMenuParams<Item>): (GridContextMenuItem | GridContextMenuItemName)[] => {
  assertType<Equal<typeof params.defaultItems, GridContextMenuItemName[] | undefined>>();
  return [
    ...(params.defaultItems ?? []),
    'separator',
    { label: '保存', shortcut: 'Ctrl+S', onSelect: () => undefined },
    { label: '印刷', shortcut: flag ? undefined : 'Ctrl+P', onSelect: () => undefined },
  ];
};
// @ts-expect-error shortcut は文字
export const badShortcut: GridContextMenuItem = { label: '保存', shortcut: true, onSelect: () => undefined };
// readonly の配列と、項目か名前の 1 つの型 GridContextMenuEntry(1.18.0 の点検 MN6-05)。
const FIXED_ITEMS: readonly GridContextMenuEntry[] = ['copy', 'separator', { label: '保存', onSelect: () => undefined }];
export const fixedItems = (): readonly GridContextMenuEntry[] => FIXED_ITEMS;
export const fixedGrid = () => <SpreadsheetGrid<Item> rows={[]} columns={columns} enableContextMenu getContextMenuItems={fixedItems} />;

export const notes: GridCellNote[] = [
  { rowKey: 1, columnKey: 'qty', text: '入荷待ち' },
  { rowKey: 'a', columnKey: 'name', text: '見るだけ', readOnly: true },
  { rowKey: 2, columnKey: 'name', text: '', readOnly: flag ? undefined : false },
];
// @ts-expect-error text は要る
export const badNote: GridCellNote = { rowKey: 1, columnKey: 'qty' };
// @ts-expect-error rowKey は行のキー(boolean は不可)
export const badNoteKey: GridCellNote = { rowKey: true, columnKey: 'qty', text: 'x' };

export function useMenuNotes() {
  const ref = useRef<SpreadsheetGridHandle<Item>>(null);
  const [cellNotes, setCellNotes] = useState<GridCellNote[]>(notes);
  const onCellNotesChange = (next: GridCellNote[], change: GridCellNoteChange) => {
    assertType<Equal<typeof change.type, 'add' | 'edit' | 'delete'>>();
    assertType<Equal<typeof change.rowKey, GridRowKey>>();
    assertType<Equal<typeof change.note, GridCellNote | null>>();
    assertType<Equal<typeof change.previous, GridCellNote | null>>();
    if (change.type === 'edit') {
      // type で分かれる(1.18.0 の点検 MN6-04)。
      assertType<Equal<typeof change.note, GridCellNote>>();
      assertType<Equal<typeof change.previous, GridCellNote>>();
    } else if (change.type === 'add') {
      assertType<Equal<typeof change.previous, null>>();
    } else {
      assertType<Equal<typeof change.note, null>>();
    }
    setCellNotes(next);
  };
  const open = () => {
    const opened = ref.current?.openCellNote();
    assertType<Equal<typeof opened, boolean | undefined>>();
    return ref.current?.openCellNote(0, 1) ?? false;
  };
  const read = () => {
    const data = ref.current?.getExportData({ includeNotes: flag ? undefined : true });
    assertType<Equal<NonNullable<typeof data>['notes'], GridExportNote[] | undefined>>();
    const first = data?.notes?.[0];
    return first ? `${first.row}:${first.col} ${first.text}` : '';
  };
  const grid = (
    <SpreadsheetGrid<Item>
      ref={ref}
      rows={[]}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      enableContextMenu="standard"
      getContextMenuItems={items}
      cellNotes={cellNotes}
      onCellNotesChange={onCellNotesChange}
    />
  );
  return { grid, open, read };
}

export const plain = <SpreadsheetGrid<Item> rows={[]} columns={columns} enableContextMenu={flag ? 'standard' : true} />;
// @ts-expect-error enableContextMenu は boolean か 'standard'
export const badEnable = <SpreadsheetGrid<Item> rows={[]} columns={columns} enableContextMenu="all" />;
// @ts-expect-error cellNotes はメモの配列
export const badNotes = <SpreadsheetGrid<Item> rows={[]} columns={columns} cellNotes={{ 1: 'x' }} />;

// /lite の機能の部品
const LiteGrid = createSpreadsheetGrid({
  features: { ...standardFeatures, contextMenu: contextMenuFeature, standardContextMenu: standardContextMenuFeature, cellNotes: cellNotesFeature },
});
export const lite = <LiteGrid rows={[] as Item[]} columns={columns} enableContextMenu="standard" cellNotes={notes} />;
// @ts-expect-error 違うキーへは入れられない
export const badLite = createSpreadsheetGrid({ features: { contextMenu: standardContextMenuFeature } });