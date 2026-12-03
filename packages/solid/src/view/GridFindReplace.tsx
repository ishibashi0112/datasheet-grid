// 追加(1.12.0 / 検索と置換): 検索バーの置換の段の部品です(機能 features/findReplace。find={{ replace: true }})。React 版の
//   view/GridFindReplace.tsx と同じ DOM と class。
//   - GridFindReplaceToggle: 検索バーの左端の ▸(置換の段を開く / 閉じる)。
//   - GridFindReplaceSection: 置換後の入力欄・置換・すべて置換・「選んだ範囲だけ」・知らせの行。
//   - GridFindScopeOverlay: 「選んだ範囲だけ」の範囲の薄い色(選択の塗りと同じ座標系)。
//   入力欄の値は置換後の文字(ハンドルの replaceNext(text) でも変わる)。今の値と違うときだけ書きます(変換中の文字を消さない。
//   検索の入力欄と同じ)。チェックボックスは状態から決めた値で書き直します(範囲が無くて入れられないときは外れたまま)。
import { Show, createRenderEffect, createSignal, untrack } from 'solid-js';
import type {
  FindReplaceNotice,
  FindReplaceSnapshot,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/findReplaceController';
import { formatLocaleText, type FeatureLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import { isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import type { DEFAULT_FIND_REPLACE_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { useFeatureLocaleText } from '../context/localeText';
import { px } from '../primitives/style';
import type { OverlayRect } from './Overlay';

type FindReplaceTexts = FeatureLocaleText<typeof DEFAULT_FIND_REPLACE_LOCALE_TEXT>;

// 知らせの行の文字(React 版と同じ)。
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

export function GridFindReplaceToggle(props: { expanded: boolean; onToggle: () => void }) {
  const texts = useFeatureLocaleText<typeof DEFAULT_FIND_REPLACE_LOCALE_TEXT>();
  return (
    <button
      type="button"
      class="ssg-find-bar-btn ssg-find-bar-toggle"
      aria-expanded={props.expanded ? 'true' : 'false'}
      aria-label={props.expanded ? texts().findReplaceHide : texts().findReplaceShow}
      data-ssg-tooltip={texts().findReplaceToggleHint}
      onClick={() => props.onToggle()}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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

export function GridFindReplaceSection(props: GridFindReplaceSectionProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_FIND_REPLACE_LOCALE_TEXT>();
  const [input, setInput] = createSignal<HTMLInputElement>();
  const initialReplacement = untrack(() => props.snapshot.replacement);
  createRenderEffect(
    () => [input(), props.snapshot.replacement] as const,
    ([element, replacement]) => {
      if (element && element.value !== replacement) {
        element.value = replacement;
      }
    },
    { name: 'findReplaceInput' },
  );
  const handleKeyDown = (event: KeyboardEvent) => {
    if (isImeComposingKeyEvent(event)) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!props.snapshot.running && props.matchCount > 0) {
        props.onReplace();
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      props.onClose();
    } else if (event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'h') {
      // 置換の入力欄の Ctrl+H はブラウザの履歴を開かせない(検索の入力欄の Ctrl+H と同じく置換の段のまま。React 版と同じ)。
      event.preventDefault();
    }
    event.stopPropagation();
  };
  const message = () => {
    const snapshot = props.snapshot;
    if (snapshot.running) {
      return texts().findReplacing;
    }
    return snapshot.notice ? describeFindReplaceNotice(snapshot.notice, texts()) : '';
  };
  const disabled = () => props.snapshot.running || props.matchCount === 0;
  return (
    <>
      <div class="ssg-find-bar-row">
        <span class="ssg-find-bar-indent" aria-hidden="true" />
        <input
          ref={setInput}
          class="ssg-find-bar-input"
          type="text"
          value={initialReplacement}
          placeholder={texts().findReplacePlaceholder}
          aria-label={texts().findReplaceInput}
          onInput={(event) => props.onReplacementChange(event.currentTarget.value)}
          onKeyDown={handleKeyDown}
        />
        {/* 使えないときは disabled ではなく aria-disabled(押したボタンのフォーカスを body へ落とさない。React 版と同じ)。 */}
        <button
          type="button"
          class="ssg-find-bar-text-btn"
          onClick={() => {
            // 当たりが無いときに押すと「置換するものがありません」を出します(前の知らせを残さない。RC3-13)。
            if (!props.snapshot.running) {
              props.onReplace();
            }
          }}
          aria-disabled={disabled() ? 'true' : undefined}
          data-ssg-tooltip={texts().findReplaceHint}
        >
          {texts().findReplace}
        </button>
        <button
          type="button"
          class="ssg-find-bar-text-btn"
          onClick={() => {
            if (props.snapshot.running) {
              return;
            }
            if (props.matchCount === 0) {
              props.onReplace();
            } else {
              props.onReplaceAll();
            }
          }}
          aria-disabled={disabled() ? 'true' : undefined}
        >
          {texts().findReplaceAll}
        </button>
      </div>
      <div class="ssg-find-bar-options">
        <label class="ssg-find-bar-check">
          <input
            type="checkbox"
            checked={props.snapshot.scope !== null}
            onChange={(event) => {
              const target = event.currentTarget;
              const wanted = target.checked;
              // 状態から決めた値で書き直します(入れられなかったら外れたまま)。
              target.checked = !wanted;
              props.onScopeChange(wanted);
            }}
          />
          {texts().findInSelection}
        </label>
      </div>
      {/* 知らせのたびに文の要素を作り直します(同じ文が続いても読み上げに届く。React 版と同じ)。 */}
      <div class={['ssg-find-bar-message', { 'ssg-find-bar-message--empty': message().length === 0 }]} aria-live="polite">
        <Show when={props.snapshot.noticeId + 1} keyed>
          {(noticeKey) => {
            // 番号は要素を作り直す合図だけに使います。
            void noticeKey;
            return <span>{message()}</span>;
          }}
        </Show>
      </div>
    </>
  );
}

export function GridFindScopeOverlay(props: {
  rect: OverlayRect | null;
  headerHeight: number;
  leadingWidth: number;
  baseOffset: number;
}) {
  return (
    <Show when={props.rect}>
      {(rect) => (
        <div
          class="ssg-find-scope-overlay"
          style={{
            position: 'absolute',
            left: px(props.leadingWidth + rect().left),
            top: px(props.headerHeight + rect().top - props.baseOffset),
            width: px(rect().width),
            height: px(rect().height),
          }}
          data-ssg-find-scope=""
        />
      )}
    </Show>
  );
}