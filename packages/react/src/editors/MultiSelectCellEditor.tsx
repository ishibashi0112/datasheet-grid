// 追加(1.11.0 / 複数選択): select エディタの `multiple: true` です(multiSelect の機能)。セルに選んだ値のチップを並べ、下に候補の
//   一覧(チェックつき)を出します。検索のある列(`search` / loadOptions)はチップの後ろに打って絞る入力欄を置きます。状態とキーの
//   扱いは core controllers/multiSelectEditorController(React 版と Solid 版で共通)。ここは描画とイベントの受け渡しだけです。
//   - 一覧は検索できる選択エディタと同じポータル(.ssg-select-editor-popover)で、見えている分だけ描きます。下に操作の案内の 1 行。
//   - 一覧の中とチップの「×」の pointerdown はフォーカスを動かしません(押したときに入力欄の blur が先に起きないように)。
//   - 読み上げは WAI-ARIA の combobox + listbox(aria-multiselectable)。候補の aria-selected は印、ハイライトは
//     aria-activedescendant で指します。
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
import { createMultiSelectEditorController } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/multiSelectEditorController';
import type { SearchSelectLoad } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/searchSelectEditorController';
import type { DEFAULT_MULTI_SELECT_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { MULTI_SELECT_VISIBLE_ROWS } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiSelect';
import { isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import { isCommitToSelectionKey } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/editorKeys';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';

export type MultiSelectCellEditorProps = {
  ariaLabel?: string | undefined;
  options: readonly GridSelectEditorOption[];
  // 編集を始めたときのセルの値。
  value: unknown;
  // 打って絞る入力欄を置くか(search。書いていなければ loadOptions があるとき)。
  search: boolean;
  load?: SearchSelectLoad | undefined;
  onCommit: (value: unknown, direction?: EditorCommitDirection) => EditorCommitResult | void;
  onCancel: () => void;
  onCommitToSelection?: ((value: unknown) => EditorCommitResult | void) | undefined;
  onRegisterFlush?: ((flush: (() => void) | null) => void) | undefined;
  align?: 'left' | 'center' | 'right' | undefined;
  themeClassName?: string | undefined;
  popoverSlot?: GridResolvedSlot | undefined;
  enterMove?: EditorEnterMove | undefined;
  initialText?: string | undefined;
  cellTop?: number | undefined;
  cellLeft?: number | undefined;
  cellHeight?: number | undefined;
  alignTop?: boolean | undefined;
};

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

const CHECK_ICON = (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false">
    <path d="M2.6 6.3 4.9 8.6 9.4 3.7" />
  </svg>
);

export function MultiSelectCellEditor({
  ariaLabel,
  options,
  value,
  search,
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
  alignTop = false,
}: MultiSelectCellEditorProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_MULTI_SELECT_LOCALE_TEXT>();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const [pointerMoved] = useState(createPointerMoveFilter);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const commitWithResult = (committed: unknown, direction?: EditorCommitDirection) => {
    const result = onCommit(committed, direction);
    if (result && result.status === 'rejected') {
      setErrorMessage(result.message);
    }
    return result;
  };
  const [controller] = useState(() =>
    createMultiSelectEditorController({ options, value, initialText, search, load, onCommit: commitWithResult, onCancel }),
  );
  useIsomorphicLayoutEffect(() => {
    controller.setHandlers({ onCommit: commitWithResult, onCancel, load });
  });
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  useEffect(() => controller.attach(), [controller]);
  useIsomorphicLayoutEffect(() => {
    controller.setOptions(options);
  }, [controller, options]);
  // 選びかけは、編集していた行が表から外れたときに確定します(フォーカスが外れたときと同じ)。
  useIsomorphicLayoutEffect(() => {
    onRegisterFlush?.(controller.flush);
  }, [onRegisterFlush, controller]);

  const [rowHeight] = useState(resolveSelectOptionRowHeight);
  const [placement, setPlacement] = useState<SelectPopoverPlacement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const { results, highlight, status, selected, chips } = snapshot;
  usePortalTokens(popoverRef, placement !== null, themeClassName, { layout: placement });
  const popupContainer = usePopupContainer(placement !== null);

  // 一覧の行の数(0 件・取得中・失敗は 1 行の知らせ)と、見せる行の数(下に案内の 1 行を足して 8 行まで)。
  const listRows = Math.max(results.length, 1);
  const visibleRows = Math.min(listRows, MULTI_SELECT_VISIBLE_ROWS);
  const measure = (element: HTMLElement): SelectPopoverPlacement =>
    withAnchorVisibility(
      element,
      computeSelectPopoverPlacement(
        element.getBoundingClientRect(),
        visibleRows + 1,
        window.innerWidth,
        window.innerHeight,
        rowHeight,
        SELECT_SEARCH_POPOVER_MIN_WIDTH,
      ),
    );

  const focusTarget = () => (search ? inputRef.current : boxRef.current);
  const boxRefCallback = useCallback((element: HTMLDivElement | null) => {
    boxRef.current = element;
  }, []);
  // 描いた後にフォーカスします(打ち始めの文字で開いたときは文字の後ろへカーソル)。
  useIsomorphicLayoutEffect(() => {
    const element = search ? inputRef.current : boxRef.current;
    element?.focus();
    if (element instanceof HTMLInputElement) {
      element.setSelectionRange(element.value.length, element.value.length);
    }
  }, [search]);
  const lastMeasured = useRef<string | null>(null);
  useIsomorphicLayoutEffect(() => {
    const key = `${visibleRows}:${rowHeight}:${cellTop}:${cellLeft}`;
    const element = boxRef.current;
    if (lastMeasured.current === key || !element) {
      return;
    }
    lastMeasured.current = key;
    setPlacement(measure(element));
  });
  useEffect(() => {
    const update = () => {
      const element = boxRef.current;
      if (element) {
        setPlacement(
          withAnchorVisibility(
            element,
            computeSelectPopoverPlacement(
              element.getBoundingClientRect(),
              visibleRows + 1,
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
  }, [visibleRows, rowHeight]);

  const opened = placement !== null;
  const viewportHeight = visibleRows * rowHeight;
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
    setScrollTop(next);
  }, [controller, rowHeight, viewportHeight]);
  useIsomorphicLayoutEffect(() => {
    revealHighlight();
  }, [revealHighlight, results, opened]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isImeComposingKeyEvent(event.nativeEvent)) {
      return;
    }
    if (onCommitToSelection !== undefined && isCommitToSelectionKey(event)) {
      event.preventDefault();
      const result = onCommitToSelection(controller.valueToCommit());
      if (result && result.status === 'rejected') {
        setErrorMessage(result.message);
      }
      return;
    }
    const before = controller.getSnapshot();
    if (controller.keyDown(event, enterMove)) {
      const after = controller.getSnapshot();
      if (after.selected !== before.selected) {
        setErrorMessage(null);
      }
      if (after.highlight !== before.highlight) {
        revealHighlight();
      }
    }
  };

  const window_ = resolveSelectListWindow(scrollTop, viewportHeight, rowHeight, results.length);
  const visible = results.slice(window_.start, window_.end);
  const listShown = placement !== null && results.length > 0;
  const activeId = listShown && highlight >= 0 && results[highlight] ? `${listId}-${highlight}` : undefined;
  const statusRow =
    status === 'error' ? (
      <div className="ssg-select-editor-empty ssg-select-editor-error" role="alert">
        <span className="ssg-select-editor-error-text" title={snapshot.errorMessage ?? undefined}>
          {texts.multiSelectFailed}
        </span>
        <button type="button" className="ssg-select-editor-retry" tabIndex={-1} onClick={() => controller.retry()}>
          {texts.retry}
        </button>
      </div>
    ) : results.length > 0 ? null : (
      <div className="ssg-select-editor-empty" role="status">
        {status === 'loading' ? texts.multiSelectLoading : snapshot.filtered ? texts.multiSelectNoMatch : texts.noOptions}
      </div>
    );
  const comboboxProps = {
    role: 'combobox' as const,
    'aria-label': ariaLabel,
    'aria-expanded': listShown,
    'aria-controls': listShown ? listId : undefined,
    'aria-activedescendant': activeId,
    'aria-invalid': errorMessage !== null || undefined,
    onKeyDown: handleKeyDown,
    onBlur: () => controller.blur(),
  };

  return (
    <>
      <div
        ref={boxRefCallback}
        className={cx(
          'ssg-cell-editor-input ssg-cell-editor-input--multi',
          search && 'ssg-cell-editor-input--multi-search',
          alignTop && 'ssg-cell-editor-input--multi-top',
          errorMessage !== null && 'ssg-cell-editor-input--invalid',
        )}
        style={
          align === 'right' ? { justifyContent: 'flex-end' } : align === 'center' ? { justifyContent: 'center' } : undefined
        }
        tabIndex={search ? undefined : 0}
        {...(search ? {} : comboboxProps)}
        onPointerDown={(event) => {
          // 入力欄の外(チップの間)を押したときもフォーカスを入力欄に保ちます。
          if (search && event.target !== inputRef.current) {
            event.preventDefault();
            focusTarget()?.focus();
          }
        }}
      >
        <span className="ssg-multi-select-editor-chips">
          {chips.map((chip) => (
            <span key={chip.value} className="ssg-multi-select-chip">
              <span className="ssg-multi-select-chip-label">{chip.label}</span>
              <button
                type="button"
                tabIndex={-1}
                className="ssg-multi-select-chip-remove"
                aria-label={chip.label}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => {
                  setErrorMessage(null);
                  controller.remove(chip.value);
                }}
              >
                ×
              </button>
            </span>
          ))}
        </span>
        {search ? (
          <input
            ref={inputRef}
            type="text"
            value={snapshot.text}
            onChange={(event) => {
              controller.input(event.target.value, (event.nativeEvent as InputEvent).isComposing === true);
            }}
            onCompositionEnd={(event) => controller.input(event.currentTarget.value, false)}
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            className="ssg-multi-select-editor-search"
            {...comboboxProps}
          />
        ) : null}
      </div>
      {/* 変更(1.11.0 / レビュー EB-4): 一覧を出している間は、検査で拒まれた知らせを一覧の下(操作の説明の所)に出します
          (セルの下の吹き出しは一覧に隠れていた)。一覧が隠れているときだけ吹き出し。 */}
      {errorMessage !== null && (!placement || placement.hidden || !popupContainer) ? (
        <CellEditorErrorBubble message={errorMessage} />
      ) : null}
      {placement && popupContainer
        ? createPortal(
            <div
              ref={popoverRef}
              className={cx(
                'ssg-select-editor-popover ssg-select-editor-popover--search ssg-select-editor-popover--multi',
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
                  aria-multiselectable="true"
                  aria-busy={status === 'loading' || undefined}
                  className="ssg-select-editor-scroller"
                  style={{ height: viewportHeight }}
                  onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
                >
                  <div className="ssg-select-editor-rows" role="presentation" style={{ height: results.length * rowHeight }}>
                    {visible.map((result, offset) => {
                      const index = window_.start + offset;
                      const { option } = result;
                      const checked = selected.includes(option.value);
                      return (
                        <div
                          key={`${option.value}-${index}`}
                          id={`${listId}-${index}`}
                          role="option"
                          aria-selected={checked}
                          aria-setsize={results.length}
                          aria-posinset={index + 1}
                          className={cx(
                            'ssg-select-editor-option',
                            index === highlight && 'ssg-select-editor-option--highlighted',
                            checked && 'ssg-select-editor-option--checked',
                          )}
                          style={{ top: index * rowHeight }}
                          onClick={() => {
                            setErrorMessage(null);
                            controller.toggle(index);
                          }}
                          onPointerEnter={(event) => revealOverflowTitle(event.currentTarget)}
                          onPointerMove={(event) => {
                            if (pointerMoved(event)) {
                              controller.hover(index);
                            }
                          }}
                        >
                          <span className="ssg-multi-select-check" aria-hidden="true">
                            {checked ? CHECK_ICON : null}
                          </span>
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
              {errorMessage !== null ? (
                <div className="ssg-multi-select-hint ssg-multi-select-hint--error" role="alert" style={{ minHeight: rowHeight }}>
                  {errorMessage}
                </div>
              ) : texts.multiSelectHint !== '' ? (
                <div
                  className="ssg-multi-select-hint"
                  aria-hidden="true"
                  title={texts.multiSelectHint}
                  style={{ height: rowHeight, lineHeight: `${rowHeight}px` }}
                >
                  {texts.multiSelectHint}
                </div>
              ) : null}
            </div>,
            popupContainer,
          )
        : null}
    </>
  );
}