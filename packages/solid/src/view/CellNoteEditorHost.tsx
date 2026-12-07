// 追加(1.18.0 / 画面で書けるメモ): メモの画面の部品(後から読むかたまり view/CellNoteEditor)を読んで描く小さな部品です(機能
//   cellNotes の NoteEditorHost。React 版の view/CellNoteEditorHost.tsx と同じ)。開いている間だけ読み(描いた後の暇なときにも
//   先に読む)、読めなければ閉じます。
import { Show, untrack } from 'solid-js';
import type {
  NoteEditorController,
  NoteEditorSnapshot,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/noteEditorController';
import { isMacPlatform } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/contextMenuItems';
import { cellNoteEditorModule, createLazyModuleSignal } from './lazyPopups';
import type { CellNoteEditorTexts } from './CellNoteEditor';
import type { GridResolvedSlots } from '../model/gridTypes';

export type CellNoteEditorHostProps = {
  controller: NoteEditorController;
  snapshot: NoteEditorSnapshot;
  texts: CellNoteEditorTexts;
  // メモを使える表か(使えるなら描いた後の暇なときに画面の部品を先に読む)。
  prefetch: boolean;
  themeClassName?: string | undefined;
  slots?: GridResolvedSlots | undefined;
};

export function CellNoteEditorHost(props: CellNoteEditorHostProps) {
  const controller = untrack(() => props.controller);
  const views = createLazyModuleSignal(
    cellNoteEditorModule,
    {
      needed: () => props.snapshot.target !== null,
      prefetch: () => props.prefetch,
      onLoadError: controller.cancel,
    },
    'cellNoteEditor',
  );
  return (
    <Show when={props.snapshot.target !== null ? views() : null}>
      {(loaded) => {
        // 読み込んだ部品は変わらない(1 回読めば同じもの)ので、追わずに読む。
        const CellNoteEditor = untrack(loaded).CellNoteEditor;
        return (
          <CellNoteEditor
            panelRef={controller.panelRef}
            inputRef={controller.inputRef}
            onSave={controller.save}
            onCancel={controller.cancel}
            onRemove={controller.remove}
            onMounted={controller.panelMounted}
            snapshot={props.snapshot}
            texts={props.texts}
            // 保存のキーの表示(Mac は ⌘)。
            saveKey={isMacPlatform() ? '⌘+Enter' : 'Ctrl+Enter'}
            themeClassName={props.themeClassName}
            slots={props.slots}
          />
        );
      }}
    </Show>
  );
}