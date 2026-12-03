// 追加(F-2 / セル内検索): グリッド右上に浮く検索バーです(find prop)。入力 → findController.setQuery、Enter / ↓ で次、
//   Shift+Enter / ↑ で前、Esc / × で閉じる(閉じたらグリッド本体へフォーカスを戻す)。件数は aria-live で読み上げ。
//   位置はヘッダー直下の右端(top はヘッダー高 + 6px をインライン)。
import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type ChangeEvent, type ReactNode } from 'react';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import type { FindSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/findController';
import type { GridResolvedSlot } from '../model/gridTypes';
import { isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import { useFeatureLocaleText } from '../hooks/useGridLocaleText';
import type { DEFAULT_FIND_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';

type GridFindBarProps = {
  snapshot: FindSnapshot;
  headerHeight: number;
  onQueryChange: (query: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
  slot?: GridResolvedSlot;
  // 追加(1.12.0 / 検索と置換): 置換が使えるときだけ(機能 findReplace の部品)。toggle = 左端の ▸、section = 開いたときの
  //   置換の段、onShortcut = 入力欄の Ctrl+H(置換の段を開く)。無いときの DOM は 1.11 までと同じ。
  replace?: { toggle: ReactNode; section: ReactNode; onShortcut: () => void } | undefined;
};

export function GridFindBar({ snapshot, headerHeight, onQueryChange, onNext, onPrev, onClose, slot, replace }: GridFindBarProps) {
  // 追加(英語対応): 文言(localeText)。
  const texts = useFeatureLocaleText<typeof DEFAULT_FIND_LOCALE_TEXT>();
  const inputRef = useRef<HTMLInputElement | null>(null);
  // 開いたときに入力へフォーカス(再描画では奪わない)。変更(1.12.0 の実アプリの点検 RC4-02): 開いたままもう一度開いたとき
  //   (Ctrl+F / Ctrl+H / openFind。focusRequest が増える)も入力へ戻します(グリッドへ戻った後に検索の欄へ戻れなかった)。
  const focusRequest = snapshot.focusRequest;
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [focusRequest]);

  const count = snapshot.matches.length;
  const countLabel =
    snapshot.query.length === 0
      ? ''
      : snapshot.scanning
        ? texts.findSearching
        : count === 0
          ? texts.findNoResults
          : `${(snapshot.currentIndex ?? 0) + 1} / ${count}${snapshot.truncated ? '+' : ''}`;

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposingKeyEvent(event.nativeEvent)) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (event.shiftKey) {
        onPrev();
      } else {
        onNext();
      }
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      onNext();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      onPrev();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (replace && event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'h') {
      event.preventDefault();
      replace.onShortcut();
    }
    // グリッド本体のショートカット(矢印でのセル移動等)へ伝播させない。
    event.stopPropagation();
  };

  const style: CSSProperties = { ...slot?.style, top: headerHeight + 6 };

  const main = (
    <>
      {replace?.toggle}
      <span className="ssg-find-bar-icon" aria-hidden="true">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.5" y2="16.5" />
        </svg>
      </span>
      <input
        ref={inputRef}
        className="ssg-find-bar-input"
        type="text"
        value={snapshot.query}
        placeholder={texts.findPlaceholder}
        aria-label={texts.findInput}
        onChange={(event: ChangeEvent<HTMLInputElement>) => onQueryChange(event.target.value)}
        onKeyDown={handleKeyDown}
      />
      <span
        className={cx('ssg-find-bar-count', snapshot.query.length > 0 && !snapshot.scanning && count === 0 && 'ssg-find-bar-count--none')}
        aria-live="polite"
      >
        {countLabel}
      </span>
      <button type="button" className="ssg-find-bar-btn" onClick={onPrev} disabled={count === 0} aria-label={texts.findPrevious} data-ssg-tooltip={texts.findPreviousHint}>
        ↑
      </button>
      <button type="button" className="ssg-find-bar-btn" onClick={onNext} disabled={count === 0} aria-label={texts.findNext} data-ssg-tooltip={texts.findNextHint}>
        ↓
      </button>
      <button type="button" className="ssg-find-bar-btn" onClick={onClose} aria-label={texts.findClose} data-ssg-tooltip={texts.findCloseHint}>
        ×
      </button>
    </>
  );

  return (
    <div
      className={cx('ssg-find-bar', replace && 'ssg-find-bar--replace', slot?.className)}
      style={style}
      role="search"
      aria-label={texts.findLabel}
      // 検索バー内のポインタ操作をグリッド本体(選択開始 / 外側クリック判定)へ伝播させない。
      onPointerDown={(event) => event.stopPropagation()}
      // 追加(1.12.0): ボタンや「選んだ範囲だけ」のチェックボックスにフォーカスがあるときの Esc も検索バーを閉じる
      //   (入力欄の Esc と同じ。入力欄のキーはそこで止まるので、ここへ来るのはそれ以外の要素から)。
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !isImeComposingKeyEvent(event.nativeEvent)) {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        } else if (replace && event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'h') {
          // 追加(1.12.0 の実アプリの点検 RC1-11): ボタンやチェックボックスの Ctrl+H もブラウザの履歴を開かせず、置換の段を開く。
          event.preventDefault();
          event.stopPropagation();
          replace.onShortcut();
        }
      }}
      data-ssg-find-bar=""
    >
      {replace ? (
        <>
          <div className="ssg-find-bar-row">{main}</div>
          {replace.section}
        </>
      ) : (
        main
      )}
    </div>
  );
}

export default GridFindBar;
