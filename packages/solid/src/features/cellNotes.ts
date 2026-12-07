// 追加(1.18.0 / 画面で書けるメモ): 利用者が画面で書くセルのメモ(cellNotes / onCellNotesChange)の機能です(React 版の
//   features/cellNotes.ts と同じ)。中身は core の engine/cellNotesController(メモの表・開く口・書く口。メモの画面のコントローラも
//   持つ)と、メモの画面の部品(後から読むかたまり view/CellNoteEditor)を読む小さな部品(view/CellNoteEditorHost)です。シェルは
//   コントローラを 1 つ作り(機能が無ければ作らない)、セルの印とツールチップ・Shift+F2・右クリックの「メモを追加 / 編集 / 削除」・
//   ハンドルの openCellNote・エクスポートの notes につなぎます。機能セットに無い構成では cellNotes を渡してもメモは出ません
//   (開発時に警告)。
import { createCellNotesController } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/cellNotesController';
import { DEFAULT_CELL_NOTES_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { CellNoteEditorHost } from '../view/CellNoteEditorHost';
import type { GridFeature, GridFeatureParts } from './types';

export const cellNotesFeature = {
  localeText: DEFAULT_CELL_NOTES_LOCALE_TEXT,
  createCellNotesController,
  NoteEditorHost: CellNoteEditorHost,
} satisfies GridFeatureParts<'cellNotes'> as unknown as GridFeature<'cellNotes'>;