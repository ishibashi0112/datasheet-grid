// 追加(1.12.0 / 検索と置換): 検索バーの置換の段の部品です(機能 findReplace。find={{ replace: true }})。
//   - GridFindReplaceToggle: 検索バーの左端の ▸(置換の段を開く / 閉じる)。
//   - GridFindReplaceSection: 置換後の入力欄・置換・すべて置換・「選んだ範囲だけ」・知らせの行。
//   - GridFindScopeOverlay: 「選んだ範囲だけ」の範囲の薄い色(選択の塗りと同じ座標系)。
//   状態は core controllers/findReplaceController(シェルがスナップショットを渡す)。キーは置換後の入力欄の Enter = 置換、
//   Esc = 検索バーを閉じる(変換中は何もしない)。グリッド本体へは伝えない。
import type { CSSProperties, ChangeEvent, KeyboardEvent } from 'react';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { formatLocaleText, type FeatureLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import { isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import type { DEFAULT_FIND_REPLACE_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type {
  FindReplaceNotice,
  FindReplaceSnapshot,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/findReplaceController';
import { useFeatureLocaleText } from '../hooks/useGridLocaleText';
import type { SelectionOverlayRect } from '../SelectionOverlay';

type FindReplaceTexts = FeatureLocaleText<typeof DEFAULT_FIND_REPLACE_LOCALE_TEXT>;

// 知らせの行の文字(置換の結果 / 今のセルを飛ばした / 範囲が要る)。
const describeFindReplaceNotice = (notice: FindReplaceNotice, texts: FindReplaceTexts): string => {
  if (notice.kind === 'cellSkipped') {
    // 変更(1.12.0 の実アプリの点検 RC1-06): 理由ごとの文(どれも「変更できない」だと列がロックされていると取り違えやすい)。
    switch (notice.reason) {
      case 'unsupported':
        return texts.findReplaceCellUnsupported;
      case 'notOption':
        return texts.findReplaceCellNotOption;
      case 'invalid':
        return formatLocaleText(texts.findReplaceCellInvalid, { message: notice.message ?? '' });
      case 'unchanged':
        return texts.findReplaceCellUnchanged;
      default:
        return texts.findReplaceCellSkipped;
    }
  }
  if (notice.kind === 'scopeNeedsRange') {
    return texts.findInSelectionNeedsRange;
  }
  if (notice.kind === 'interrupted') {
    return texts.findReplaceInterrupted;
  }
  if (notice.replaced === 0 && notice.skipped === 0) {
    return texts.findReplaceNothing;
  }
  return notice.skipped > 0
    ? formatLocaleText(texts.findReplacedSkipped, { replaced: notice.replaced, skipped: notice.skipped })
    : formatLocaleText(texts.findReplaced, { replaced: notice.replaced });
};

type GridFindReplaceToggleProps = {
  expanded: boolean;
  onToggle: () => void;
};

export function GridFindReplaceToggle({ expanded, onToggle }: GridFindReplaceToggleProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_FIND_REPLACE_LOCALE_TEXT>();
  return (
    <button
      type="button"
      className="ssg-find-bar-btn ssg-find-bar-toggle"
      aria-expanded={expanded}
      aria-label={expanded ? texts.findReplaceHide : texts.findReplaceShow}
      data-ssg-tooltip={texts.findReplaceToggleHint}
      onClick={onToggle}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="9 6 15 12 9 18" />
      </svg>
    </button>
  );
}

type GridFindReplaceSectionProps = {
  snapshot: FindReplaceSnapshot;
  // 今の検索の当たりの数(0 なら置換を止める)。
  matchCount: number;
  onReplacementChange: (text: string) => void;
  onReplace: () => void;
  onReplaceAll: () => void;
  onScopeChange: (enabled: boolean) => void;
  onClose: () => void;
};

export function GridFindReplaceSection({
  snapshot,
  matchCount,
  onReplacementChange,
  onReplace,
  onReplaceAll,
  onScopeChange,
  onClose,
}: GridFindReplaceSectionProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_FIND_REPLACE_LOCALE_TEXT>();
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposingKeyEvent(event.nativeEvent)) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!snapshot.running && matchCount > 0) {
        onReplace();
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'h') {
      // 置換の入力欄の Ctrl+H はブラウザの履歴を開かせない(検索の入力欄の Ctrl+H と同じく置換の段のまま)。
      event.preventDefault();
    }
    event.stopPropagation();
  };
  const message = snapshot.running
    ? texts.findReplacing
    : snapshot.notice
      ? describeFindReplaceNotice(snapshot.notice, texts)
      : '';
  const disabled = snapshot.running || matchCount === 0;
  return (
    <>
      <div className="ssg-find-bar-row">
        <span className="ssg-find-bar-indent" aria-hidden="true" />
        <input
          className="ssg-find-bar-input"
          type="text"
          value={snapshot.replacement}
          placeholder={texts.findReplacePlaceholder}
          aria-label={texts.findReplaceInput}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onReplacementChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        {/* 変更(1.12.0 の実アプリの点検 RC4-01): 使えないときは disabled ではなく aria-disabled(押したボタンが disabled に
            なるとフォーカスが body へ落ち、Esc で閉じる・Ctrl+Z で戻すができなかった。ダイアログの中では次の Esc でダイアログが
            閉じた)。押しても何もしません。 */}
        <button
          type="button"
          className="ssg-find-bar-text-btn"
          onClick={() => {
            // 当たりが無いときに押すと「置換するものがありません」を出します(前の知らせを残さない。RC3-13)。
            if (!snapshot.running) {
              onReplace();
            }
          }}
          aria-disabled={disabled ? 'true' : undefined}
          data-ssg-tooltip={texts.findReplaceHint}
        >
          {texts.findReplace}
        </button>
        <button
          type="button"
          className="ssg-find-bar-text-btn"
          onClick={() => {
            if (snapshot.running) {
              return;
            }
            if (matchCount === 0) {
              onReplace();
            } else {
              onReplaceAll();
            }
          }}
          aria-disabled={disabled ? 'true' : undefined}
        >
          {texts.findReplaceAll}
        </button>
      </div>
      <div className="ssg-find-bar-options">
        <label className="ssg-find-bar-check">
          <input type="checkbox" checked={snapshot.scope !== null} onChange={(event) => onScopeChange(event.target.checked)} />
          {texts.findInSelection}
        </label>
      </div>
      {/* 知らせのたびに文の要素を作り直します(同じ文が続いても読み上げに届く。RC4-07)。 */}
      <div className={cx('ssg-find-bar-message', message.length === 0 && 'ssg-find-bar-message--empty')} aria-live="polite">
        <span key={snapshot.noticeId}>{message}</span>
      </div>
    </>
  );
}

type GridFindScopeOverlayProps = {
  rect: SelectionOverlayRect;
  headerHeight: number;
  leadingWidth: number;
  baseOffset?: number;
};

export function GridFindScopeOverlay({ rect, headerHeight, leadingWidth, baseOffset = 0 }: GridFindScopeOverlayProps) {
  const style: CSSProperties = {
    position: 'absolute',
    left: leadingWidth + rect.left,
    top: headerHeight + rect.top - baseOffset,
    width: rect.width,
    height: rect.height,
  };
  return <div className="ssg-find-scope-overlay" style={style} data-ssg-find-scope="" />;
}