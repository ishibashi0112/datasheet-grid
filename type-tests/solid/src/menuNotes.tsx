// 1.18.0 で足した右クリックの標準の項目(enableContextMenu="standard"・params.defaultItems・項目の名前・項目の shortcut)と、画面で
//   書けるメモ(cellNotes / onCellNotesChange・ハンドルの openCellNote・エクスポートの includeNotes / notes)の Solid 版の型。
//   React 版と同じ書き方が通り、間違いが型エラーになることを確かめます。
import { createSignal } from 'solid-js';
import {
  SpreadsheetGrid,
  cellNotesFeature,
  contextMenuFeature,
  createSpreadsheetGrid,
  standardContextMenuFeature,
} from '@ishibashi0112/spreadsheet-grid-solid';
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
} from '@ishibashi0112/spreadsheet-grid-solid';
import { assertType, type Equal } from './expect.js';

type Item = { id: number; name: string; qty: number };

declare const flag: boolean;

let handle: SpreadsheetGridHandle<Item> | undefined;

const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 160 },
  { key: 'qty', title: '数量', width: 100 },
];

export const names: GridContextMenuItemName[] = ['cut', 'copy', 'paste', 'separator', 'deleteRows', 'note', 'sortAscending'];
// @ts-expect-error 無い名前は入れられない
export const badName: GridContextMenuItemName = 'copyAll';

export const items = (params: GridContextMenuParams<Item>): (GridContextMenuItem | GridContextMenuItemName)[] => {
  assertType<Equal<typeof params.defaultItems, GridContextMenuItemName[] | undefined>>();
  return [...(params.defaultItems ?? []), 'separator', { label: '保存', shortcut: flag ? undefined : 'Ctrl+S', onSelect: () => undefined }];
};
// @ts-expect-error shortcut は文字
export const badShortcut: GridContextMenuItem = { label: '保存', shortcut: 1, onSelect: () => undefined };
// readonly の配列と、項目か名前の 1 つの型 GridContextMenuEntry(1.18.0 の点検 MN6-05)。
const FIXED_ITEMS: readonly GridContextMenuEntry[] = ['copy', 'separator', { label: '保存', onSelect: () => undefined }];
export const fixedItems = (): readonly GridContextMenuEntry[] => FIXED_ITEMS;
export const fixedGrid = () => <SpreadsheetGrid<Item> rows={[]} columns={columns} enableContextMenu getContextMenuItems={fixedItems} />;

// @ts-expect-error text は要る
export const badNote: GridCellNote = { rowKey: 1, columnKey: 'qty' };

export const read = () => {
  const opened = handle?.openCellNote(0, 1);
  assertType<Equal<typeof opened, boolean | undefined>>();
  const data = handle?.getExportData({ includeNotes: flag ? undefined : true });
  assertType<Equal<NonNullable<typeof data>['notes'], GridExportNote[] | undefined>>();
};

export const grid = () => {
  const [notes, setNotes] = createSignal<GridCellNote[]>([{ rowKey: 1, columnKey: 'qty', text: '入荷待ち', readOnly: flag ? undefined : true }]);
  const onCellNotesChange = (next: GridCellNote[], change: GridCellNoteChange) => {
    assertType<Equal<typeof change.type, 'add' | 'edit' | 'delete'>>();
    assertType<Equal<typeof change.rowKey, GridRowKey>>();
    assertType<Equal<typeof change.note, GridCellNote | null>>();
    if (change.type === 'edit') {
      // type で分かれる(1.18.0 の点検 MN6-04)。
      assertType<Equal<typeof change.note, GridCellNote>>();
      assertType<Equal<typeof change.previous, GridCellNote>>();
    } else if (change.type === 'add') {
      assertType<Equal<typeof change.previous, null>>();
    } else {
      assertType<Equal<typeof change.note, null>>();
    }
    setNotes(next);
  };
  return (
    <SpreadsheetGrid<Item>
      ref={(value) => {
        handle = value;
      }}
      rows={[]}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      enableContextMenu="standard"
      getContextMenuItems={items}
      cellNotes={notes()}
      onCellNotesChange={onCellNotesChange}
    />
  );
};

// @ts-expect-error enableContextMenu は boolean か 'standard'
export const badEnable = () => <SpreadsheetGrid<Item> rows={[]} columns={columns} enableContextMenu="all" />;

const LiteGrid = createSpreadsheetGrid({
  features: { contextMenu: contextMenuFeature, standardContextMenu: standardContextMenuFeature, cellNotes: cellNotesFeature },
});
export const lite = () => <LiteGrid rows={[] as Item[]} columns={columns} enableContextMenu="standard" />;
// @ts-expect-error 違うキーへは入れられない
export const badLite = createSpreadsheetGrid({ features: { cellNotes: standardContextMenuFeature } });