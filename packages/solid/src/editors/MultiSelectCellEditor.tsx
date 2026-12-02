// 追加(1.11.0 / 複数選択): select エディタの `multiple: true`(multiSelect の機能)。React 版の editors/MultiSelectCellEditor.tsx と
//   同じ DOM と class。状態とキーの扱いは core controllers/multiSelectEditorController(React 版と共通)で、ここは描画とイベントの
//   受け渡しだけです。
//   - コントローラのスナップショットは signal へ写して描きます。イベントの中で続けて読む値はコントローラから直接読みます。
//   - 打つ欄(検索のある列)の value は JSX の式では結ばず、今の値と違うときだけ書きます。
//   - エディタが外れるときのブラウザの blur では確定も取り消しもしません(ほかのエディタと同じ)。
import { For, Show, createEffect, createMemo, createRenderEffect, createSignal, createUniqueId, onCleanup, onSettled, untrack } from 'solid-js';
import { Portal } from '@solidjs/web';
import type {
  EditorCommitDirection,
  EditorCommitResult,
  EditorEnterMove,
  GridSelectEditorOption,
} from '@ishibashi0112/spreadsheet-grid-core';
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
import type { GridResolvedSlot } from '../model/gridTypes';
import { useFeatureLocaleText } from '../context/localeText';
import { useGridPortal } from '../context/portal';
import { outsideGraphApply } from '../primitives/effectApply';
import { createPortalTokens } from '../primitives/portalTokens';
import { px } from '../primitives/style';
import { toEditorKeyEvent } from '../primitives/eventKey';
import { CellEditorError } from './CellEditorErrorBubble';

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

function MatchedText(props: { text: string; range: SelectSearchRange | null }) {
  const parts = createMemo(() => splitSelectSearchText(props.text, props.range));
  return (
    <For each={parts()} keyed={false}>
      {(part) => (
        <Show when={part().match} fallback={part().text}>
          <mark class="ssg-select-editor-match">{part().text}</mark>
        </Show>
      )}
    </For>
  );
}

// React 版の <svg focusable="false">(Solid の型には focusable が無いので属性として渡す)。
const SVG_NOT_FOCUSABLE = { focusable: 'false' } as Record<string, string>;

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      {...SVG_NOT_FOCUSABLE}
    >
      <path d="M2.6 6.3 4.9 8.6 9.4 3.7" />
    </svg>
  );
}

export function MultiSelectCellEditor(props: MultiSelectCellEditorProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_MULTI_SELECT_LOCALE_TEXT>();
  const portal = useGridPortal();
  const [box, setBox] = createSignal<HTMLDivElement>();
  const [input, setInput] = createSignal<HTMLInputElement>();
  const [scroller, setScroller] = createSignal<HTMLDivElement>();
  const [popover, setPopover] = createSignal<HTMLDivElement>();
  const listId = createUniqueId();
  const pointerMoved = createPointerMoveFilter();
  const [error, setError] = createSignal<string | null>(null);
  const search = untrack(() => props.search);
  const commitWithResult = (committed: unknown, direction?: EditorCommitDirection) => {
    const result = props.onCommit(committed, direction);
    if (result && result.status === 'rejected') {
      setError(result.message);
    }
    return result;
  };
  const controller = untrack(() =>
    createMultiSelectEditorController({
      options: props.options,
      value: props.value,
      initialText: props.initialText,
      search,
      load: props.load ? (query, signal) => (props.load as SearchSelectLoad)(query, signal) : undefined,
      onCommit: commitWithResult,
      onCancel: () => props.onCancel(),
    }),
  );
  const [snapshot, setSnapshot] = createSignal(controller.getSnapshot(), { name: 'multiSelectSnapshot' });
  createEffect(
    () => props.options,
    outsideGraphApply((options) => controller.setOptions(options)),
    { name: 'multiSelectOptions' },
  );
  // 選びかけは、編集していた行が表から外れたときに確定します(フォーカスが外れたときと同じ。React 版と同じ)。
  props.onRegisterFlush?.(controller.flush);

  const rowHeight = resolveSelectOptionRowHeight();
  const [placement, setPlacement] = createSignal<SelectPopoverPlacement | null>(null);
  const [scrollTop, setScrollTop] = createSignal(0);
  const listRows = createMemo(() => Math.max(snapshot().results.length, 1));
  const visibleRows = createMemo(() => Math.min(listRows(), MULTI_SELECT_VISIBLE_ROWS));
  const viewportHeight = createMemo(() => visibleRows() * rowHeight);

  const measure = () => {
    const element = untrack(box);
    if (!element) {
      return;
    }
    setPlacement(
      withAnchorVisibility(
        element,
        computeSelectPopoverPlacement(
          element.getBoundingClientRect(),
          untrack(visibleRows) + 1,
          window.innerWidth,
          window.innerHeight,
          rowHeight,
          SELECT_SEARCH_POPOVER_MIN_WIDTH,
        ),
      ),
    );
  };
  const reveal = (element: HTMLDivElement | undefined, height: number) => {
    if (!element) {
      return;
    }
    const current = controller.getSnapshot().highlight;
    const next = current < 0 ? 0 : revealSelectListRow(current, element.scrollTop, height, rowHeight);
    if (next !== element.scrollTop) {
      element.scrollTop = next;
    }
    setScrollTop(next);
  };

  let disposed = false;
  onSettled(() => {
    const element = search ? untrack(input) : untrack(box);
    if (element) {
      element.focus();
      if (element instanceof HTMLInputElement) {
        element.setSelectionRange(element.value.length, element.value.length);
      }
    }
    setSnapshot(controller.getSnapshot());
    const unsubscribe = controller.subscribe(() => setSnapshot(controller.getSnapshot()));
    const detach = controller.attach();
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
      detach();
      unsubscribe();
    };
  });
  onCleanup(() => {
    disposed = true;
  });
  let measuredKey: string | undefined;
  createEffect(
    () => `${visibleRows()}:${props.cellTop ?? 0}:${props.cellLeft ?? 0}`,
    outsideGraphApply((key) => {
      const previous = measuredKey;
      measuredKey = key;
      if (previous !== undefined && previous !== key) {
        measure();
      }
    }),
    { name: 'multiSelectMeasure' },
  );
  createEffect(
    () => [snapshot().results, scroller(), viewportHeight()] as const,
    outsideGraphApply(([, element, height]) => reveal(element, height)),
    { name: 'multiSelectReveal' },
  );

  const handleKeyDown = (event: KeyboardEvent) => {
    if (isImeComposingKeyEvent(event)) {
      return;
    }
    if (props.onCommitToSelection !== undefined && isCommitToSelectionKey(event)) {
      event.preventDefault();
      const result = props.onCommitToSelection(controller.valueToCommit());
      if (result && result.status === 'rejected') {
        setError(result.message);
      }
      return;
    }
    const before = controller.getSnapshot();
    if (controller.keyDown(toEditorKeyEvent(event), props.enterMove)) {
      const after = controller.getSnapshot();
      if (after.selected !== before.selected) {
        setError(null);
      }
      if (after.highlight !== before.highlight) {
        reveal(untrack(scroller), untrack(viewportHeight));
      }
    }
  };
  const handleBlur = () => {
    if (!disposed) {
      controller.blur();
    }
  };

  const results = () => snapshot().results;
  const status = () => snapshot().status;
  const visible = createMemo(() => {
    const list = results();
    const window_ = resolveSelectListWindow(scrollTop(), viewportHeight(), rowHeight, list.length);
    return list.slice(window_.start, window_.end).map((result, offset) => ({ result, index: window_.start + offset }));
  });
  const listShown = () => placement() !== null && results().length > 0;
  const activeId = () => {
    const { highlight } = snapshot();
    return listShown() && highlight >= 0 && results()[highlight] ? `${listId}-${highlight}` : undefined;
  };
  const mount = () => (placement() !== null ? portal.container() : null);
  const initialText = untrack(() => snapshot().text);
  const justify = () =>
    props.align === 'right' ? 'flex-end' : props.align === 'center' ? 'center' : undefined;

  const view = (
    <>
      <div
        ref={setBox}
        class={[
          'ssg-cell-editor-input',
          'ssg-cell-editor-input--multi',
          {
            'ssg-cell-editor-input--multi-search': search,
            'ssg-cell-editor-input--multi-top': props.alignTop === true,
            'ssg-cell-editor-input--invalid': error() !== null,
          },
        ]}
        style={justify() ? { 'justify-content': justify() } : undefined}
        tabindex={search ? undefined : 0}
        role={search ? undefined : 'combobox'}
        aria-label={search ? undefined : props.ariaLabel}
        aria-expanded={search ? undefined : listShown() ? 'true' : 'false'}
        aria-controls={search ? undefined : listShown() ? listId : undefined}
        aria-activedescendant={search ? undefined : activeId()}
        aria-invalid={search ? undefined : error() !== null ? 'true' : undefined}
        onKeyDown={search ? undefined : handleKeyDown}
        onBlur={search ? undefined : handleBlur}
        onPointerDown={(event) => {
          // 入力欄の外(チップの間)を押したときもフォーカスを入力欄に保ちます。
          const field = untrack(input);
          if (search && event.target !== field) {
            event.preventDefault();
            field?.focus();
          }
        }}
      >
        <span class="ssg-multi-select-editor-chips">
          <For each={snapshot().chips} keyed={(chip) => chip.value}>
            {(chip) => (
              <span class="ssg-multi-select-chip">
                <span class="ssg-multi-select-chip-label">{chip().label}</span>
                <button
                  type="button"
                  tabindex={-1}
                  class="ssg-multi-select-chip-remove"
                  aria-label={chip().label}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setError(null);
                    controller.remove(untrack(chip).value);
                  }}
                >
                  ×
                </button>
              </span>
            )}
          </For>
        </span>
        <Show when={search}>
          <input
            ref={setInput}
            type="text"
            value={initialText}
            onInput={(event) => controller.input(event.currentTarget.value, event.isComposing)}
            onCompositionEnd={(event) => controller.input(event.currentTarget.value, false)}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            role="combobox"
            aria-autocomplete="list"
            aria-label={props.ariaLabel}
            aria-expanded={listShown() ? 'true' : 'false'}
            aria-controls={listShown() ? listId : undefined}
            aria-activedescendant={activeId()}
            aria-invalid={error() !== null ? 'true' : undefined}
            autocomplete="off"
            spellcheck="false"
            class="ssg-multi-select-editor-search"
          />
        </Show>
      </div>
      {/* 変更(1.11.0 / レビュー EB-4): 一覧を出している間は、検査で拒まれた知らせを一覧の下(操作の説明の所)に出します
          (セルの下の吹き出しは一覧に隠れていた)。一覧が隠れているときだけ吹き出し。React 版と同じ。 */}
      <CellEditorError message={mount() !== null && placement()?.hidden !== true ? null : error()} />
      <Show when={mount()}>
        {(container) => (
          <Portal mount={container()}>
            <div
              ref={setPopover}
              class={[
                'ssg-select-editor-popover',
                'ssg-select-editor-popover--search',
                'ssg-select-editor-popover--multi',
                { 'ssg-select-editor-popover--loading': status() === 'loading' && results().length > 0 },
                props.themeClassName,
                props.popoverSlot?.className,
              ]}
              style={{
                ...props.popoverSlot?.style,
                left: px(placement()?.left ?? 0),
                top: px(placement()?.top ?? 0),
                width: px(placement()?.width ?? 0),
                'max-height': px(placement()?.maxHeight ?? 0),
                visibility: placement()?.hidden ? 'hidden' : undefined,
              }}
              onPointerDown={(event) => event.preventDefault()}
            >
              <Show when={status() === 'error'}>
                <div class="ssg-select-editor-empty ssg-select-editor-error" role="alert">
                  <span class="ssg-select-editor-error-text" title={snapshot().errorMessage ?? undefined}>
                    {texts().multiSelectFailed}
                  </span>
                  <button type="button" class="ssg-select-editor-retry" tabindex={-1} onClick={() => controller.retry()}>
                    {texts().retry}
                  </button>
                </div>
              </Show>
              <Show when={status() !== 'error' && results().length === 0}>
                <div class="ssg-select-editor-empty" role="status">
                  {status() === 'loading'
                    ? texts().multiSelectLoading
                    : snapshot().filtered
                      ? texts().multiSelectNoMatch
                      : texts().noOptions}
                </div>
              </Show>
              <Show when={results().length > 0}>
                <div
                  ref={setScroller}
                  role="listbox"
                  id={listId}
                  aria-label={props.ariaLabel}
                  aria-multiselectable="true"
                  aria-busy={status() === 'loading' ? 'true' : undefined}
                  class="ssg-select-editor-scroller"
                  style={{ height: px(viewportHeight()) }}
                  onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
                >
                  <div class="ssg-select-editor-rows" role="presentation" style={{ height: px(results().length * rowHeight) }}>
                    <For each={visible()} keyed={false}>
                      {(item) => {
                        const checked = () => snapshot().selected.includes(item().result.option.value);
                        return (
                          <div
                            id={`${listId}-${item().index}`}
                            role="option"
                            aria-selected={checked() ? 'true' : 'false'}
                            aria-setsize={results().length}
                            aria-posinset={item().index + 1}
                            class={[
                              'ssg-select-editor-option',
                              {
                                'ssg-select-editor-option--highlighted': item().index === snapshot().highlight,
                                'ssg-select-editor-option--checked': checked(),
                              },
                            ]}
                            style={{ top: px(item().index * rowHeight) }}
                            onClick={() => {
                              setError(null);
                              controller.toggle(untrack(item).index);
                            }}
                            onPointerEnter={(event: PointerEvent & { currentTarget: HTMLDivElement }) =>
                              revealOverflowTitle(event.currentTarget)
                            }
                            onPointerMove={(event: PointerEvent) => {
                              if (pointerMoved(event)) {
                                controller.hover(untrack(item).index);
                              }
                            }}
                          >
                            <span class="ssg-multi-select-check" aria-hidden="true">
                              <Show when={checked()}>
                                <CheckIcon />
                              </Show>
                            </span>
                            <span class="ssg-select-editor-option-label">
                              <MatchedText text={item().result.option.label} range={item().result.labelMatch} />
                            </span>
                            <Show when={item().result.option.description}>
                              {(description) => (
                                <span class="ssg-select-editor-option-description">
                                  <MatchedText text={description()} range={item().result.descriptionMatch} />
                                </span>
                              )}
                            </Show>
                          </div>
                        );
                      }}
                    </For>
                  </div>
                </div>
              </Show>
              <Show
                when={error() === null}
                fallback={
                  <div class="ssg-multi-select-hint ssg-multi-select-hint--error" role="alert" style={{ 'min-height': px(rowHeight) }}>
                    {error()}
                  </div>
                }
              >
                <Show when={texts().multiSelectHint !== ''}>
                  <div
                    class="ssg-multi-select-hint"
                    aria-hidden="true"
                    title={texts().multiSelectHint}
                    style={{ height: px(rowHeight), 'line-height': px(rowHeight) }}
                  >
                    {texts().multiSelectHint}
                  </div>
                </Show>
              </Show>
            </div>
          </Portal>
        )}
      </Show>
    </>
  );
  createPortalTokens(popover, () => props.themeClassName, placement);
  createRenderEffect(
    () => [input(), snapshot().text] as const,
    ([element, text]) => {
      if (element && element.value !== text) {
        element.value = text;
      }
    },
    { name: 'multiSelectInputText' },
  );
  return view;
}