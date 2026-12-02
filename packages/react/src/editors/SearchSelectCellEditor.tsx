// 追加(1.7.0 / 検索できる選択エディタ): select エディタの `search`(打って絞り込む)です。セルがそのまま入力欄になり、下に候補の
//   一覧が出ます(プレビュー 1-1「セルに打ち、下に候補」)。状態とキーの扱いは core controllers/searchSelectEditorController、
//   探し方と並びは core logic/selectSearch(React 版と Solid 版で共通)。ここは入力欄と一覧の描画とイベントの受け渡しだけです。
//   - 一覧は今までの select と同じポータル(.ssg-select-editor-popover。テーマの修飾子とトークンを写す。z-index 1000)で、
//     見えている分だけ描きます(行の高さは固定 = 28px、タッチが主の端末は 44px)。候補が数千あっても描く要素は十数個。
//   - 一覧の中の pointerdown はフォーカスを動かしません(候補を押したときに入力欄の blur が先に起きないように)。
//   - 読み上げは WAI-ARIA の combobox(list autocomplete)。入力欄は role="combobox" + aria-autocomplete="list"、一覧は listbox、
//     候補は option(aria-setsize / aria-posinset で全体の数と位置)。ハイライト中の候補を aria-activedescendant で指します。
//   - 開いたときに今の値の名前を全部選んだ状態にし(そのまま打つと置き換わる)、打ち始めの文字で開いたときは文字の後ろに
//     カーソルを置きます。
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import type {
  EditorCommitDirection,
  EditorCommitResult,
  EditorEnterMove,
  GridResolvedSlot,
  GridSelectEditorOption,
} from '../model/gridTypes';
import { CellEditorErrorBubble } from './CellEditorErrorBubble';
import { useTopAlignedInput } from './useTopAlignedInput';
import { usePopupContainer, usePortalTokens } from '../hooks/usePortalTokens';
import { useIsomorphicLayoutEffect } from '../hooks/useController';
import { useFeatureLocaleText } from '../hooks/useGridLocaleText';
import {
  computeSelectPopoverPlacement,
  resolveSelectOptionRowHeight,
  SELECT_SEARCH_POPOVER_MIN_WIDTH,
  type SelectPopoverPlacement,
  createPointerMoveFilter,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectEditorState';
import { withAnchorVisibility } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/editorVisibleBounds';
import { revealOverflowTitle } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/overflowTitle';
import {
  resolveSelectListWindow,
  revealSelectListRow,
  splitSelectSearchText,
  type SelectSearchRange,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/selectSearch';
import {
  createSearchSelectEditorController,
  type SearchSelectLoad,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/searchSelectEditorController';
import type { DEFAULT_SELECT_SEARCH_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import { isCommitToSelectionKey } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/editorKeys';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';

export type SearchSelectCellEditorProps = {
  ariaLabel?: string | undefined;
  options: readonly GridSelectEditorOption[];
  // 編集を始めたときのセルの値。
  value: unknown;
  // 今の値が候補に無いときに入力欄へ出す文字(列の valueFormatter の文字)。
  displayText?: string | undefined;
  allowFreeText: boolean;
  // loadOptions(行と列を結んだもの)。
  load?: SearchSelectLoad | undefined;
  onCommit: (
    value: unknown,
    direction?: EditorCommitDirection,
    option?: GridSelectEditorOption,
    forwardText?: string,
  ) => EditorCommitResult | void;
  onCancel: () => void;
  // 追加(1.10.0 / Excel のキー): Ctrl / ⌘ + Enter の一括入力(確定する値を選択範囲の全部のセルへ)。未指定は Enter と同じ。
  onCommitToSelection?: ((value: unknown) => EditorCommitResult | void) | undefined;
  onRegisterFlush?: ((flush: (() => void) | null) => void) | undefined;
  align?: 'left' | 'center' | 'right' | undefined;
  themeClassName?: string | undefined;
  popoverSlot?: GridResolvedSlot | undefined;
  enterMove?: EditorEnterMove | undefined;
  // 印字キー / IME の確定で開いたときの文字。
  initialText?: string | undefined;
  cellTop?: number | undefined;
  cellLeft?: number | undefined;
  cellHeight?: number | undefined;
  alignTop?: boolean | undefined;
};

// 一致した所を太字(<mark>)にした文字。
function MatchedText({ text, range }: { text: string; range: SelectSearchRange | null }) {
  return (
    <>
      {splitSelectSearchText(text, range).map((part, index) =>
        part.match ? (
          <mark key={index} className="ssg-select-editor-match">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  );
}

// 追加(1.10.0 / Excel のキー): 立てて、確定のときに 1 回だけ取る印(Ctrl / ⌘ + Enter で始めた確定か)。
const createPendingFlag = () => {
  let pending = false;
  return {
    set: (next: boolean) => {
      pending = next;
    },
    take: () => {
      const was = pending;
      pending = false;
      return was;
    },
  };
};

export function SearchSelectCellEditor({
  ariaLabel,
  options,
  value,
  displayText,
  allowFreeText,
  load,
  onCommit,
  onCancel,
  onCommitToSelection,
  onRegisterFlush,
  align,
  themeClassName,
  popoverSlot,
  enterMove,
  initialText,
  cellTop = 0,
  cellLeft = 0,
  cellHeight = 0,
  alignTop = false,
}: SearchSelectCellEditorProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_SELECT_SEARCH_LOCALE_TEXT>();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  useTopAlignedInput(inputRef, alignTop, cellHeight);
  const listId = useId();
  // 追加(実アプリの点検 S5-01 / S1-06): ハイライトはポインタが本当に動いたときだけ移す。
  const [pointerMoved] = useState(createPointerMoveFilter);
  // 入力の検査の NG の文言(出ている間も選び直せる)。
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // 追加(1.10.0 / Excel のキー): Ctrl / ⌘ + Enter で始めた確定は一括入力へ回します(取得中に押したときは、結果が届いて確定する
  //   ときに回す)。
  //   ref だと最初のコントローラへ渡す関数が描く途中で ref を読む形になるので、関数で包んだ印にします。
  const [commitToSelectionPending] = useState(createPendingFlag);
  const commitWithResult = (
    committed: unknown,
    direction?: EditorCommitDirection,
    option?: GridSelectEditorOption,
    forwardText?: string,
  ) => {
    const toSelection = commitToSelectionPending.take() && onCommitToSelection !== undefined;
    const result = toSelection
      ? onCommitToSelection(committed)
      : onCommit(committed, direction, option, forwardText);
    if (result && result.status === 'rejected') {
      setErrorMessage(result.message);
    }
    return result;
  };
  // コントローラは 1 回だけ作り、確定 / 取り消し / 取得は描いたときの関数へ差し替えます。
  const [controller] = useState(() =>
    createSearchSelectEditorController({
      options,
      value,
      initialText,
      displayText,
      allowFreeText,
      load,
      onCommit: commitWithResult,
      onCancel,
    }),
  );
  useIsomorphicLayoutEffect(() => {
    controller.setHandlers({ onCommit: commitWithResult, onCancel, load });
  });
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  useEffect(() => controller.attach(), [controller]);
  useIsomorphicLayoutEffect(() => {
    controller.setOptions(options);
  }, [controller, options]);
  // 打ちかけを預けるのは自由入力の列だけ(候補だけの列は、行が表から外れたら取り消し = 今までの select と同じ)。
  useIsomorphicLayoutEffect(() => {
    onRegisterFlush?.(allowFreeText ? controller.flush : null);
  }, [onRegisterFlush, allowFreeText, controller]);

  const [rowHeight] = useState(resolveSelectOptionRowHeight);
  const [placement, setPlacement] = useState<SelectPopoverPlacement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const { results, highlight, status } = snapshot;
  // 追加(1.7.0 / 実アプリの点検 S3-07): 自由入力の列で打った文字に合う候補が無いときは一覧を出しません(「一致する候補はありません」
  //   が、打った文字を入れられないように見えていた。Enter / Tab で打った文字を書く)。
  const freeTextOnly = allowFreeText && status === 'ready' && snapshot.filtered && results.length === 0;
  usePortalTokens(popoverRef, placement !== null && !freeTextOnly, themeClassName, { layout: placement });
  const popupContainer = usePopupContainer(placement !== null);

  // 一覧の行の数(0 件・取得中・失敗は 1 行の知らせ)。
  const listRows = Math.max(results.length, 1);
  const measurePlacement = (element: HTMLInputElement): SelectPopoverPlacement =>
    withAnchorVisibility(
      element,
      computeSelectPopoverPlacement(
        element.getBoundingClientRect(),
        listRows,
        window.innerWidth,
        window.innerHeight,
        rowHeight,
        SELECT_SEARCH_POPOVER_MIN_WIDTH,
      ),
    );

  // 描いた後にフォーカスし、文字を全部選ぶ(打ち始めの文字で開いたときは後ろへカーソル。打ち始めの文字はセッションの間
  //   変わらない)。
  const anchorRefCallback = useCallback(
    (element: HTMLInputElement | null) => {
      inputRef.current = element;
      if (element) {
        element.focus();
        if (initialText === undefined) {
          element.select();
        } else {
          element.setSelectionRange(element.value.length, element.value.length);
        }
      }
    },
    [initialText],
  );
  // 一覧の位置は、開いたとき・候補の数が変わったとき・セルが動いたとき(並びが変わった)に測り、ウィンドウの大きさとスクロール
  //   (capture: グリッドの中のスクロールにも)でも測り直します。
  const lastMeasured = useRef<string | null>(null);
  useIsomorphicLayoutEffect(() => {
    const key = `${listRows}:${rowHeight}:${cellTop}:${cellLeft}`;
    const element = inputRef.current;
    if (lastMeasured.current === key || !element) {
      return;
    }
    lastMeasured.current = key;
    setPlacement(measurePlacement(element));
  });
  useEffect(() => {
    const update = () => {
      const element = inputRef.current;
      if (element) {
        setPlacement(
          withAnchorVisibility(
            element,
            computeSelectPopoverPlacement(
              element.getBoundingClientRect(),
              listRows,
              window.innerWidth,
              window.innerHeight,
              rowHeight,
              SELECT_SEARCH_POPOVER_MIN_WIDTH,
            ),
          ),
        );
      }
    };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [listRows, rowHeight]);

  // ハイライトが見えるようにスクロールします。キーで動かしたときと一覧が変わったときだけで、ポインタを乗せただけでは動かしません
  //   (端の候補に乗せると一覧が動いて、別の候補に乗り直すのを繰り返さないため)。
  const opened = placement !== null;
  // 一覧の見える高さ(8 行まで)。
  const viewportHeight = Math.min(listRows, 8) * rowHeight;
  const revealHighlight = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const current = controller.getSnapshot().highlight;
    const next = current < 0 ? 0 : revealSelectListRow(current, scroller.scrollTop, viewportHeight, rowHeight);
    if (next !== scroller.scrollTop) {
      scroller.scrollTop = next;
    }
    // 描く範囲はここで決めた位置から(スクロールの知らせを待たない。scrollTop が効かない環境でもハイライトを描く)。
    setScrollTop(next);
  }, [controller, rowHeight, viewportHeight]);
  useIsomorphicLayoutEffect(() => {
    revealHighlight();
  }, [revealHighlight, results, opened]);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isImeComposingKeyEvent(event.nativeEvent)) {
      return;
    }
    const before = controller.getSnapshot().highlight;
    if (onCommitToSelection !== undefined && isCommitToSelectionKey(event)) {
      commitToSelectionPending.set(true);
    } else if (controller.getSnapshot().status !== 'loading') {
      commitToSelectionPending.set(false);
    }
    if (controller.keyDown(event, enterMove) && controller.getSnapshot().highlight !== before) {
      setErrorMessage(null);
      revealHighlight();
    }
  };

  const window_ = resolveSelectListWindow(scrollTop, viewportHeight, rowHeight, results.length);
  const visible = results.slice(window_.start, window_.end);
  // 一覧(listbox)を出しているか。候補が 0 件・取得中・失敗のときは知らせの行だけで、一覧は出しません(読み上げは「展開していない」)。
  const listShown = placement !== null && results.length > 0;
  const activeId = listShown && highlight >= 0 && results[highlight] ? `${listId}-${highlight}` : undefined;
  const statusRow =
    status === 'error' ? (
      <div className="ssg-select-editor-empty ssg-select-editor-error" role="alert">
        <span className="ssg-select-editor-error-text" title={snapshot.errorMessage ?? undefined}>
          {texts.selectSearchFailed}
        </span>
        <button type="button" className="ssg-select-editor-retry" tabIndex={-1} onClick={() => controller.retry()}>
          {texts.retry}
        </button>
      </div>
    ) : results.length > 0 ? null : (
      <div className="ssg-select-editor-empty" role="status">
        {status === 'loading'
          ? texts.selectSearchLoading
          : snapshot.filtered
            ? texts.selectSearchNoMatch
            : texts.noOptions}
      </div>
    );

  return (
    <>
      <input
        ref={anchorRefCallback}
        type="text"
        value={snapshot.text}
        onChange={(event) => {
          setErrorMessage(null);
          controller.input(event.target.value, (event.nativeEvent as InputEvent).isComposing === true);
        }}
        onCompositionEnd={(event) => controller.input(event.currentTarget.value, false)}
        onKeyDown={handleKeyDown}
        onBlur={() => controller.blur()}
        role="combobox"
        aria-autocomplete="list"
        aria-label={ariaLabel}
        aria-expanded={listShown}
        aria-controls={listShown ? listId : undefined}
        aria-activedescendant={activeId}
        aria-invalid={errorMessage !== null || undefined}
        autoComplete="off"
        spellCheck={false}
        className={cx(
          'ssg-cell-editor-input ssg-cell-editor-input--search',
          errorMessage !== null && 'ssg-cell-editor-input--invalid',
        )}
        style={align ? { textAlign: align } : undefined}
      />
      {errorMessage !== null ? <CellEditorErrorBubble message={errorMessage} /> : null}
      {placement && popupContainer && !freeTextOnly
        ? createPortal(
            <div
              ref={popoverRef}
              className={cx(
                'ssg-select-editor-popover ssg-select-editor-popover--search',
                status === 'loading' && results.length > 0 && 'ssg-select-editor-popover--loading',
                themeClassName,
                popoverSlot?.className,
              )}
              style={{
                ...popoverSlot?.style,
                left: placement.left,
                top: placement.top,
                width: placement.width,
                maxHeight: placement.maxHeight,
                visibility: placement.hidden ? 'hidden' : undefined,
              }}
              onPointerDown={(event) => event.preventDefault()}
            >
              {statusRow}
              {results.length > 0 ? (
                <div
                  ref={scrollerRef}
                  role="listbox"
                  id={listId}
                  aria-label={ariaLabel}
                  aria-busy={status === 'loading' || undefined}
                  className="ssg-select-editor-scroller"
                  style={{ height: viewportHeight }}
                  onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
                >
                  <div className="ssg-select-editor-rows" role="presentation" style={{ height: results.length * rowHeight }}>
                    {visible.map((result, offset) => {
                      const index = window_.start + offset;
                      const { option } = result;
                      return (
                        <div
                          key={`${option.value}-${index}`}
                          id={`${listId}-${index}`}
                          role="option"
                          aria-selected={index === highlight}
                          aria-setsize={results.length}
                          aria-posinset={index + 1}
                          className={cx(
                            'ssg-select-editor-option',
                            index === highlight && 'ssg-select-editor-option--highlighted',
                          )}
                          style={{ top: index * rowHeight }}
                          onClick={() => controller.choose(index)}
                          onPointerEnter={(event) => revealOverflowTitle(event.currentTarget)}
                          onPointerMove={(event) => {
                            if (pointerMoved(event)) {
                              controller.hover(index);
                            }
                          }}
                        >
                          <span className="ssg-select-editor-option-label">
                            <MatchedText text={option.label} range={result.labelMatch} />
                          </span>
                          {option.description ? (
                            <span className="ssg-select-editor-option-description">
                              <MatchedText text={option.description} range={result.descriptionMatch} />
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>,
            popupContainer,
          )
        : null}
    </>
  );
}

export default SearchSelectCellEditor;