// 追加(1.18.0 / 画面で書けるメモ): メモの画面の部品(後から読むかたまり view/CellNoteEditor)を読んで描く小さな部品です(機能
//   cellNotes の NoteEditorHost)。開いている間だけ読み(マウントの後の暇なときにも先に読む)、読めなければ閉じます。
import type {
  NoteEditorController,
  NoteEditorSnapshot,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/noteEditorController';
import { isMacPlatform } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuItems';
import { cellNoteEditorModule, useLazyModule } from './lazyPopups';
import type { CellNoteEditorTexts } from './CellNoteEditor';
import type { GridResolvedSlots } from '../model/gridTypes';

export type CellNoteEditorHostProps = {
  controller: NoteEditorController;
  snapshot: NoteEditorSnapshot;
  texts: CellNoteEditorTexts;
  // メモを使える表か(使えるならマウントの後の暇なときに画面の部品を先に読む)。
  prefetch: boolean;
  themeClassName?: string | undefined;
  slots?: GridResolvedSlots | undefined;
};

export function CellNoteEditorHost({ controller, snapshot, prefetch, texts, themeClassName, slots }: CellNoteEditorHostProps) {
  const { panelRef, inputRef, save, cancel, remove, panelMounted } = controller;
  const views = useLazyModule(cellNoteEditorModule, {
    needed: snapshot.target !== null,
    prefetch,
    onLoadError: cancel,
  });
  if (views === null) {
    return null;
  }
  const { CellNoteEditor } = views;
  return (
    <CellNoteEditor
      panelRef={panelRef}
      inputRef={inputRef}
      onSave={save}
      onCancel={cancel}
      onRemove={remove}
      onMounted={panelMounted}
      snapshot={snapshot}
      texts={texts}
      // 保存のキーの表示(Mac は ⌘)。
      saveKey={isMacPlatform() ? '⌘+Enter' : 'Ctrl+Enter'}
      themeClassName={themeClassName}
      slots={slots}
    />
  );
}