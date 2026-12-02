// 追加(1.7.0 / 検索できる選択エディタ): select エディタの `search`(打って絞り込む)。React 版の editors/SearchSelectCellEditor.tsx と
//   同じ DOM と class。状態とキーの扱いは core controllers/searchSelectEditorController、探し方と並びは core logic/selectSearch
//   (React 版と共通)で、ここは入力欄と一覧の描画とイベントの受け渡しだけです。
//   - コントローラのスナップショットは signal へ写して描きます。Solid 2.0 は signal への書き込みが次のマイクロタスクまで読めない
//     ので、イベントの中で続けて読む値(ハイライト・一覧)はコントローラから直接読みます。
//   - 入力欄の value は JSX の式では結ばず、今の値と違うときだけ書きます(React 版の制御された入力欄と同じ。IME の変換中に
//     書き直さない)。
//   - 一覧は見えている分だけ描きます(行の高さは固定 = 28px、タッチが主の端末は 44px)。候補の要素は位置で使い回します。
//   - エディタが外れるときのブラウザの blur では確定も取り消しもしません(text エディタと同じ)。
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
import {
  createSearchSelectEditorController,
  type SearchSelectLoad,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/searchSelectEditorController';
import type { DEFAULT_SELECT_SEARCH_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import type { GridResolvedSlot } from '../model/gridTypes';
import { useFeatureLocaleText } from '../context/localeText';
import { useGridPortal } from '../context/portal';
import { outsideGraphApply } from '../primitives/effectApply';
import { createPortalTokens } from '../primitives/portalTokens';
import { createTopAlignedInput } from '../primitives/topAlignedInput';
import { px } from '../primitives/style';
import { isCommitToSelectionKey } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/editorKeys';
import { toEditorKeyEvent } from '../primitives/eventKey';
import { CellEditorError } from './CellEditorErrorBubble';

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

export function SearchSelectCellEditor(props: SearchSelectCellEditorProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_SELECT_SEARCH_LOCALE_TEXT>();
  const portal = useGridPortal();
  const [input, setInput] = createSignal<HTMLInputElement>();
  const [scroller, setScroller] = createSignal<HTMLDivElement>();
  const [popover, setPopover] = createSignal<HTMLDivElement>();
  createTopAlignedInput(input, () => props.alignTop ?? false, () => props.cellHeight ?? 0);
  const listId = createUniqueId();
  // 追加(実アプリの点検 S5-01 / S1-06): ハイライトはポインタが本当に動いたときだけ移す。
  const pointerMoved = createPointerMoveFilter();
  // 入力の検査の NG の文言(出ている間も選び直せる)。
  const [error, setError] = createSignal<string | null>(null);
  // 追加(1.10.0 / Excel のキー): Ctrl / ⌘ + Enter で始めた確定は一括入力へ回します(取得中に押したときは、結果が届いて確定する
  //   ときに回す。React 版と同じ)。
  let commitToSelectionPending = false;
  const commitWithResult = (
    committed: unknown,
    direction?: EditorCommitDirection,
    option?: GridSelectEditorOption,
    forwardText?: string,
  ) => {
    const toSelection = commitToSelectionPending ? props.onCommitToSelection : undefined;
    commitToSelectionPending = false;
    const result =
      toSelection !== undefined
        ? toSelection(committed)
        : props.onCommit(committed, direction, option, forwardText);
    if (result && result.status === 'rejected') {
      setError(result.message);
    }
    return result;
  };
  // コントローラは 1 回だけ作ります(確定 / 取り消し / 取得は props を読んだときの関数を呼ぶ)。
  const controller = untrack(() =>
    createSearchSelectEditorController({
      options: props.options,
      value: props.value,
      initialText: props.initialText,
      displayText: props.displayText,
      allowFreeText: props.allowFreeText,
      load: props.load ? (query, signal) => (props.load as SearchSelectLoad)(query, signal) : undefined,
      onCommit: commitWithResult,
      onCancel: () => props.onCancel(),
    }),
  );
  const [snapshot, setSnapshot] = createSignal(controller.getSnapshot(), { name: 'searchSelectSnapshot' });
  // 行で決まる候補が変わったら絞り直します。
  //   この effect と下の測り直し・ハイライトを見せる effect は、コントローラ(グラフの外の状態)と DOM を読んで書くので、apply を
  //   outsideGraphApply で包みます(Solid の開発時の EFFECT_RELAY_TEAR を出さない。primitives/effectApply。1.7.0 の実アプリの点検 S5-02)。
  createEffect(
    () => props.options,
    outsideGraphApply((options) => controller.setOptions(options)),
    { name: 'searchSelectOptions' },
  );
  // 打ちかけを預けるのは自由入力の列だけ(候補だけの列は、行が表から外れたら取り消し = 今までの select と同じ)。
  props.onRegisterFlush?.(untrack(() => props.allowFreeText) ? controller.flush : null);

  const rowHeight = resolveSelectOptionRowHeight();
  const [placement, setPlacement] = createSignal<SelectPopoverPlacement | null>(null);
  const [scrollTop, setScrollTop] = createSignal(0);
  // 一覧の行の数(0 件・取得中・失敗は 1 行の知らせ)と見える高さ(8 行まで)。
  const listRows = createMemo(() => Math.max(snapshot().results.length, 1));
  const viewportHeight = createMemo(() => Math.min(listRows(), 8) * rowHeight);

  // 測るのは描き終わった後 / ウィンドウのイベント / 候補の数とセルの位置が変わったときで、どれも追従させない読み取り(untrack)。
  const measure = () => {
    const element = untrack(input);
    if (!element) {
      return;
    }
    setPlacement(
      withAnchorVisibility(
        element,
        computeSelectPopoverPlacement(
          element.getBoundingClientRect(),
          untrack(listRows),
          window.innerWidth,
          window.innerHeight,
          rowHeight,
          SELECT_SEARCH_POPOVER_MIN_WIDTH,
        ),
      ),
    );
  };
  // ハイライトが見えるようにスクロールします。キーで動かしたときと一覧が変わったときだけで、ポインタを乗せただけでは動かしません。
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
  // 描き終わった後にフォーカスし、文字を全部選び(打ち始めの文字で開いたときは後ろへカーソル)、一覧の位置を測って、
  //   コントローラを付けます(loadOptions の最初の取得)。
  onSettled(() => {
    const element = untrack(input);
    if (element) {
      element.focus();
      if (untrack(() => props.initialText) === undefined) {
        element.select();
      } else {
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
  // 候補の数が変わったとき・開いたまま並びが変わってセルが動いたときは一覧を測り直します(React 版と同じ)。
  let measuredKey: string | undefined;
  createEffect(
    () => `${listRows()}:${props.cellTop ?? 0}:${props.cellLeft ?? 0}`,
    outsideGraphApply((key) => {
      const previous = measuredKey;
      measuredKey = key;
      if (previous !== undefined && previous !== key) {
        measure();
      }
    }),
    { name: 'searchSelectMeasure' },
  );
  // 一覧が変わったら(開いたときを含む)ハイライトを見せます。
  createEffect(
    () => [snapshot().results, scroller(), viewportHeight()] as const,
    outsideGraphApply(([, element, height]) => reveal(element, height)),
    { name: 'searchSelectReveal' },
  );

  const handleKeyDown = (event: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    if (isImeComposingKeyEvent(event)) {
      return;
    }
    const before = controller.getSnapshot().highlight;
    if (props.onCommitToSelection !== undefined && isCommitToSelectionKey(event)) {
      commitToSelectionPending = true;
    } else if (controller.getSnapshot().status !== 'loading') {
      commitToSelectionPending = false;
    }
    if (controller.keyDown(toEditorKeyEvent(event), props.enterMove) && controller.getSnapshot().highlight !== before) {
      setError(null);
      reveal(untrack(scroller), untrack(viewportHeight));
    }
  };

  const results = () => snapshot().results;
  const status = () => snapshot().status;
  // 描く分(見えている分と上下の余り)。
  const visible = createMemo(() => {
    const list = results();
    const window_ = resolveSelectListWindow(scrollTop(), viewportHeight(), rowHeight, list.length);
    return list.slice(window_.start, window_.end).map((result, offset) => ({ result, index: window_.start + offset }));
  });
  // 一覧(listbox)を出しているか。候補が 0 件・取得中・失敗のときは知らせの行だけです。
  const listShown = () => placement() !== null && results().length > 0;
  const activeId = () => {
    const { highlight } = snapshot();
    return listShown() && highlight >= 0 && results()[highlight] ? `${listId}-${highlight}` : undefined;
  };
  // 描く場所は開いている間だけ決めます。
  // 追加(1.7.0 / 実アプリの点検 S3-07): 自由入力の列で打った文字に合う候補が無いときは一覧を出しません(React 版と同じ)。
  const freeTextOnly = () => props.allowFreeText === true && status() === 'ready' && snapshot().filtered && results().length === 0;
  const mount = () => (placement() !== null && !freeTextOnly() ? portal.container() : null);
  const initialText = untrack(() => snapshot().text);

  const view = (
    <>
      <input
        ref={setInput}
        type="text"
        value={initialText}
        onInput={(event) => {
          setError(null);
          controller.input(event.currentTarget.value, event.isComposing);
        }}
        onCompositionEnd={(event) => controller.input(event.currentTarget.value, false)}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (!disposed) {
            controller.blur();
          }
        }}
        role="combobox"
        aria-autocomplete="list"
        aria-label={props.ariaLabel}
        aria-expanded={listShown() ? 'true' : 'false'}
        aria-controls={listShown() ? listId : undefined}
        aria-activedescendant={activeId()}
        aria-invalid={error() !== null ? 'true' : undefined}
        autocomplete="off"
        spellcheck="false"
        class={[
          'ssg-cell-editor-input',
          'ssg-cell-editor-input--search',
          { 'ssg-cell-editor-input--invalid': error() !== null },
        ]}
        style={props.align ? { 'text-align': props.align } : undefined}
      />
      <CellEditorError message={error()} />
      <Show when={mount()}>
        {(container) => (
          <Portal mount={container()}>
            <div
              ref={setPopover}
              class={[
                'ssg-select-editor-popover',
                'ssg-select-editor-popover--search',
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
              // 候補を押したときにセルの中の入力欄の blur が先に起きないよう、一覧の中の pointerdown はフォーカスを動かしません。
              onPointerDown={(event) => event.preventDefault()}
            >
              <Show when={status() === 'error'}>
                <div class="ssg-select-editor-empty ssg-select-editor-error" role="alert">
                  <span class="ssg-select-editor-error-text" title={snapshot().errorMessage ?? undefined}>
                    {texts().selectSearchFailed}
                  </span>
                  <button type="button" class="ssg-select-editor-retry" tabindex={-1} onClick={() => controller.retry()}>
                    {texts().retry}
                  </button>
                </div>
              </Show>
              <Show when={status() !== 'error' && results().length === 0}>
                <div class="ssg-select-editor-empty" role="status">
                  {status() === 'loading'
                    ? texts().selectSearchLoading
                    : snapshot().filtered
                      ? texts().selectSearchNoMatch
                      : texts().noOptions}
                </div>
              </Show>
              <Show when={results().length > 0}>
                <div
                  ref={setScroller}
                  role="listbox"
                  id={listId}
                  aria-label={props.ariaLabel}
                  aria-busy={status() === 'loading' ? 'true' : undefined}
                  class="ssg-select-editor-scroller"
                  style={{ height: px(viewportHeight()) }}
                  onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
                >
                  <div class="ssg-select-editor-rows" role="presentation" style={{ height: px(results().length * rowHeight) }}>
                    <For each={visible()} keyed={false}>
                      {(item) => (
                        <div
                          id={`${listId}-${item().index}`}
                          role="option"
                          aria-selected={item().index === snapshot().highlight ? 'true' : 'false'}
                          aria-setsize={results().length}
                          aria-posinset={item().index + 1}
                          class={[
                            'ssg-select-editor-option',
                            { 'ssg-select-editor-option--highlighted': item().index === snapshot().highlight },
                          ]}
                          style={{ top: px(item().index * rowHeight) }}
                          onClick={() => controller.choose(untrack(item).index)}
                          onPointerEnter={(event: PointerEvent & { currentTarget: HTMLDivElement }) =>
                            revealOverflowTitle(event.currentTarget)
                          }
                          onPointerMove={(event: PointerEvent) => {
                            if (pointerMoved(event)) {
                              controller.hover(untrack(item).index);
                            }
                          }}
                        >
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
                      )}
                    </For>
                  </div>
                </div>
              </Show>
            </div>
          </Portal>
        )}
      </Show>
    </>
  );
  // 表で決まったトークン(--ssg-*)を一覧へ写します(JSX を作った後に作る。今までの select と同じ)。
  createPortalTokens(popover, () => props.themeClassName, placement);
  // 入力欄の値はコントローラの文字。今の値と違うときだけ書きます。
  createRenderEffect(
    () => [input(), snapshot().text] as const,
    ([element, text]) => {
      if (element && element.value !== text) {
        element.value = text;
      }
    },
    { name: 'searchSelectInputText' },
  );
  return view;
}