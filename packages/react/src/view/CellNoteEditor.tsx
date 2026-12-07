// 追加(1.18.0 / 画面で書けるメモ): セルのメモの画面です(後から読むかたまり。view/lazyPopups の cellNoteEditorModule)。
//   開閉・位置・キー(Ctrl+Enter / Esc / Tab の行き来)・外を押したら保存は core controllers/noteEditorController が持ち、ここは
//   描くだけです。入力欄は uncontrolled(打つたびにシェルを描き直さない)で、閉じるときにコントローラが文を読みます。
//   見た目はポップアップの外装(.ssg-popover)と同じトークン(ダーク・テーマ・ダイアログの中の描く場所も同じ)。
import { useEffect, useId, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { formatLocaleText, type FeatureLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { DEFAULT_CELL_NOTES_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { NoteEditorSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/noteEditorController';
import type { GridResolvedSlots } from '../model/gridTypes';
import { usePopupContainer, usePortalTokens } from '../hooks/usePortalTokens';

export type CellNoteEditorTexts = FeatureLocaleText<typeof DEFAULT_CELL_NOTES_LOCALE_TEXT>;

// コントローラ(core controllers/noteEditorController)の口を 1 つずつ受け取ります(ref とメソッドを 1 つのオブジェクトで渡すと、
//   React Compiler の lint がメソッドの参照まで ref の読み出しとして扱うため)。
export type CellNoteEditorProps = {
  panelRef: RefObject<HTMLDivElement | null>;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onSave: () => void;
  onCancel: () => void;
  onRemove: () => void;
  // 描いた(セルが替わった)とき。位置を測り直し、入力欄へフォーカスを移します。
  onMounted: () => void;
  snapshot: NoteEditorSnapshot;
  texts: CellNoteEditorTexts;
  // Ctrl+Enter / ⌘+Enter(案内の文に入れるキーの表示)。
  saveKey: string;
  themeClassName?: string | undefined;
  slots?: GridResolvedSlots | undefined;
};

// 押したこと・キーをグリッド(React の木の親)へ伝えません(ポータルの中の操作がセルの選択やキーの処理にならないように)。
const stopPointer = (event: PointerEvent<HTMLDivElement>) => {
  event.stopPropagation();
};
const stopKey = (event: KeyboardEvent<HTMLDivElement>) => {
  event.stopPropagation();
};

export function CellNoteEditor({
  panelRef,
  inputRef,
  onSave,
  onCancel,
  onRemove,
  onMounted,
  snapshot,
  texts,
  saveKey,
  themeClassName,
  slots,
}: CellNoteEditorProps) {
  const { target, layout } = snapshot;
  const open = target !== null;
  usePortalTokens(panelRef, open, themeClassName, { layout });
  const popupContainer = usePopupContainer(open);
  // 追加(1.18.0 の見直し): 入力欄の説明 = キーの案内(aria-describedby)。
  const hintId = useId();
  // 描いたら位置を測り直し、入力欄へフォーカスを移します(部品の読み込みが開いた後に終わったときも)。
  const targetKey = target === null ? null : `${String(target.rowKey)}\u0000${target.columnKey}`;
  useEffect(() => {
    if (targetKey !== null) {
      onMounted();
    }
  }, [onMounted, targetKey]);
  if (target === null || popupContainer === null) {
    return null;
  }
  const style: CSSProperties = {
    ...slots?.popover?.style,
    position: 'fixed',
    // 最初の 1 回は位置を測る前なので、見えない所に置きます(次のフレームで決まる)。
    top: layout?.top ?? -10000,
    left: layout?.left ?? -10000,
    width: layout?.width,
    zIndex: 1000,
    ...(layout?.maxHeight !== undefined ? { maxHeight: layout.maxHeight, overflowY: 'auto' as const } : null),
  };
  const hasNote = target.original !== '';
  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-label={formatLocaleText(texts.noteEditorLabel, { cell: target.cellLabel })}
      className={cx('ssg-popover', 'ssg-note-editor', themeClassName, slots?.popover?.className)}
      style={style}
      onPointerDown={stopPointer}
      onKeyDown={stopKey}
      onContextMenu={(event) => event.stopPropagation()}
    >
      <div className="ssg-note-editor-header">
        <span className="ssg-popover-title">{texts.noteEditorTitle}</span>
        <span className="ssg-note-editor-cell" aria-hidden="true">
          {target.cellLabel}
        </span>
      </div>
      <textarea
        // セルが替わったら作り直します(uncontrolled の初期値を替える)。
        key={targetKey ?? ''}
        ref={inputRef}
        className="ssg-note-editor-input"
        aria-label={texts.noteEditorInput}
        aria-describedby={hintId}
        rows={4}
        defaultValue={target.original}
        readOnly={target.readOnly}
        spellCheck={false}
      />
      <div className="ssg-note-editor-actions">
        <span id={hintId} className="ssg-note-editor-hint">
          {target.readOnly ? texts.noteEditorReadOnlyHint : formatLocaleText(texts.noteEditorHint, { key: saveKey })}
        </span>
        {target.readOnly ? (
          <button type="button" className="ssg-filter-btn-secondary" onClick={onCancel}>
            {texts.noteEditorClose}
          </button>
        ) : (
          <>
            {hasNote ? (
              <button type="button" className="ssg-filter-btn-secondary" onClick={onRemove}>
                {texts.noteEditorDelete}
              </button>
            ) : null}
            <button type="button" className="ssg-filter-btn-primary" onClick={onSave}>
              {texts.noteEditorSave}
            </button>
          </>
        )}
      </div>
    </div>,
    popupContainer,
  );
}

export default CellNoteEditor;