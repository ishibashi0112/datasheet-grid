// 追加(1.17.0 / 見出しのフィルター欄): 列見出しの下の欄の段です(3 ペインそれぞれに描きます)。React 版の view/GridHeaderFilterRow.tsx と
//   同じ DOM と class。
//   - 欄は列フィルターの記述子をそのまま読み書きします(core controllers/headerFilterController。打ちかけ・300ms の待ち・IME・
//     読めない印・ほかの所で変わったときの書き直し・キー)。この部品は欄を描いてイベントを渡すだけです。
//   - 欄で表せない条件は読み取り専用の要約(押すとフィルター画面)、select / set の列は「すべて」/ 選んだ名前のボタン。
//   - 欄は Tab の順番に入れません(tabindex=-1。表は 1 つのタブの止まりのまま)。表の 1 行目の ↑ で入り、欄の中の Tab / ↓ / Esc で
//     動きます(コントローラ)。
//   - 欄の中のキー・貼り付け・ポインタはシェルへ伝えません(シェルのキー操作・貼り付け・見出しの列の選択が反応するため)。
//   - 中央のペインでは、フォーカスのある欄の列を横の仮想化で外しません(外すと打ちかけと IME が消える)。
//   - 条件のボタン(B)は見た目の記号の上に透明な <select> を重ねます(押すとブラウザの一覧。キーでも選べる)。
//   - 列のセルは列のキーで使い回します(打っている間に列の並びや欄の種類の表が作り直されても、入力欄を作り直さない =
//     フォーカスと変換中の文字を保つ)。入力欄の value は今の値と違うときだけ書きます(primitives/inputValue)。
// 配置(各ペインの relative ボックスの中): 列見出しの行の直後(通常フロー)の sticky の行。top = グループの段 + 列見出しの高さ。
import { For, Match, Show, Switch, createMemo, createRenderEffect, createSignal, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { PaneColumnEntry } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
import {
  HEADER_FILTER_OPERATOR_LABEL_KEYS,
  HEADER_FILTER_OPERATOR_SYMBOLS,
  describeHeaderFilterText,
  headerFilterOperatorsFor,
  isValuelessHeaderFilterOperator,
  type HeaderFilterOperator,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/headerFilter';
import type {
  HeaderFilterColumnInfo,
  HeaderFilterController,
  HeaderFilterFieldView,
} from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/headerFilterController';
import { formatLocaleText, type FeatureLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type {
  DEFAULT_FILTERING_LOCALE_TEXT,
  DEFAULT_HEADER_FILTERS_LOCALE_TEXT,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { ColumnFilterValue } from '@ishibashi0112/spreadsheet-grid-core';
import type { GridColumn as UnboundGridColumn } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridTypes.unbound';
import type { GridColumn, GridResolvedSlots } from '../model/gridTypes';
import type { GridPaneKind } from './GridHeaderRow';
import { useFeatureLocaleText } from '../context/localeText';
import { createExternalStoreSignal } from '../primitives/externalStore';
import { readEventKey } from '../primitives/eventKey';
import { px } from '../primitives/style';

type HeaderFilterTexts = FeatureLocaleText<typeof DEFAULT_HEADER_FILTERS_LOCALE_TEXT & typeof DEFAULT_FILTERING_LOCALE_TEXT>;

type GridHeaderFilterRowProps<T> = {
  pane: GridPaneKind;
  ownsRowHeader: boolean;
  leadingWidth: number;
  rowHeaderWidth: number;
  height: number;
  // sticky の top(グループの段 + 列見出しの高さ)。
  stickyTop: number;
  ariaRowIndex: number;
  // 描いている列(中央は横の仮想化の部分集合)と、ペインのすべての列(フォーカスのある欄の列を描き続けるため)。
  renderEntries: readonly PaneColumnEntry<T>[];
  paneEntries: readonly PaneColumnEntry<T>[];
  // 欄のある列(列のキー → 欄の種類)。
  fields: ReadonlyMap<string, HeaderFilterColumnInfo>;
  columnFilters: Record<string, ColumnFilterValue>;
  controller: HeaderFilterController;
  // 読み上げの名前に使う列の名前(同じ名前の列はグループの道筋つき)。
  titleOf: (column: GridColumn<T>) => string;
  // 列フィルターを開いている列(要約・選ぶ型のボタンの aria-expanded)。
  openedPopoverColumnKey: string | null;
  slots?: GridResolvedSlots | undefined;
};

// 欄の中のイベントをシェルへ伝えません(キー操作・貼り付け・見出しの列の選択・右クリックメニュー)。
const stopPropagation = (event: Event): void => {
  event.stopPropagation();
};

// React 版の <svg focusable="false">(Solid の型には focusable が無いので属性として渡す)。
const SVG_NOT_FOCUSABLE = { focusable: 'false' } as Record<string, string>;

const ClearIcon = () => (
  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" {...SVG_NOT_FOCUSABLE}>
    <path d="M4 4l8 8M12 4l-8 8" stroke-linecap="round" />
  </svg>
);

const ChevronIcon = () => (
  <svg width="8" height="8" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" {...SVG_NOT_FOCUSABLE}>
    <path d="M3 6l5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);

// 欄の文字の placeholder(A は書き方の例、B は値 / 範囲の例)。
const placeholderOf = (info: HeaderFilterColumnInfo, operator: HeaderFilterOperator | null, texts: HeaderFilterTexts): string => {
  if (info.field === 'choice') {
    return '';
  }
  if (operator === null) {
    return info.field === 'number'
      ? texts.headerFilterPlaceholderNumber
      : info.field === 'date'
        ? texts.headerFilterPlaceholderDate
        : texts.headerFilterPlaceholderText;
  }
  if (operator === 'between') {
    return texts.headerFilterPlaceholderNumberRange;
  }
  if (operator === 'range') {
    return texts.headerFilterPlaceholderDateRange;
  }
  return isValuelessHeaderFilterOperator(operator) ? '' : texts.headerFilterPlaceholderValue;
};

// 見え方が同じなら同じものとして扱います(打ちかけが変わるたびにほかの欄を描き直さない)。
const sameFieldView = (a: HeaderFilterFieldView | null, b: HeaderFilterFieldView | null): boolean => {
  if (a === b) {
    return true;
  }
  if (a === null || b === null || a.type !== b.type || a.active !== b.active) {
    return false;
  }
  return a.type !== 'input' || (b.type === 'input' && a.text === b.text && a.operator === b.operator && a.invalid === b.invalid);
};

// 押したセルの欄の主な要素(入力欄 / 要約のボタン)へフォーカスを置きます(次のフレーム)。
const focusPrimaryOf = (from: Element, selector = '[data-ssg-header-filter-primary]') => {
  const cell = from.closest<HTMLElement>('[data-ssg-header-filter-key]');
  requestAnimationFrame(() => cell?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));
};

type HeaderFilterFieldProps<T> = {
  column: GridColumn<T>;
  info: HeaderFilterColumnInfo;
  view: HeaderFilterFieldView;
  value: ColumnFilterValue | undefined;
  controller: HeaderFilterController;
  title: string;
  popoverOpen: boolean;
  texts: HeaderFilterTexts;
  // コントローラの今の状態(打ちかけが変わるたびに新しい値)。入力欄の value を書き直す合図に使う。
  revision: () => unknown;
};

// 入力欄 / 条件の選択の value を、コントローラの状態が変わるたびに見え方の値へそろえます(今の値と違うときだけ書く = IME の変換中の
//   文字を消さない)。打った文字と同じ見え方の値のままでも、Esc / × で打ちかけを戻したときに打った文字を残さないため、見え方の値の
//   変化ではなくコントローラの状態の変化で見直します(React 版の制御された入力欄と同じ結果)。select は候補を入れた後に書く。
function createSyncedValue<E extends HTMLInputElement | HTMLSelectElement>(
  value: () => string,
  revision: () => unknown,
): (element: E) => void {
  const [element, setElement] = createSignal<E>();
  createRenderEffect(
    () => {
      revision();
      return [element(), value()] as const;
    },
    ([target, next]) => {
      if (target && target.value !== next) {
        target.value = next;
      }
    },
    { name: 'headerFilterValue' },
  );
  return (target) => {
    setElement(() => target);
  };
}

function HeaderFilterField<T>(props: HeaderFilterFieldProps<T>) {
  // 列のセルは列のキーで使い回すので、キーは変わらない。
  const key = untrack(() => props.info.key);
  const handleKeyDown = (event: KeyboardEvent) => {
    event.stopPropagation();
    props.controller.keyDown(key, {
      key: readEventKey(event),
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      isComposing: event.isComposing || event.keyCode === 229,
      preventDefault: () => event.preventDefault(),
    });
  };
  const openPopover = () => {
    props.controller.keyDown(key, { key: 'ArrowDown', altKey: true, shiftKey: false, preventDefault: () => {} });
  };
  const clearLabel = () => formatLocaleText(props.texts.headerFilterClear, { column: props.title });
  const ClearButton = () => (
    <button
      type="button"
      tabindex={-1}
      class="ssg-header-filter-clear"
      aria-label={clearLabel()}
      data-ssg-tooltip={clearLabel()}
      // 押してもフォーカスを動かしません(欄に打っていれば欄に残る)。
      onPointerDown={(event) => {
        event.stopPropagation();
        if (event.pointerType === 'mouse') {
          event.preventDefault();
        }
      }}
      onClick={(event) => {
        event.stopPropagation();
        props.controller.clear(key);
        // 欄の × は空にした欄へフォーカスを置きます(要約の × は要約が欄に変わるので同じ所)。
        focusPrimaryOf(event.currentTarget as Element);
      }}
    >
      <ClearIcon />
    </button>
  );

  const inputView = createMemo(() => (props.view.type === 'input' ? props.view : null));
  const operator = () => inputView()?.operator ?? null;
  const valueless = () => {
    const op = operator();
    return op !== null && isValuelessHeaderFilterOperator(op);
  };
  const invalid = () => inputView()?.invalid === true;
  const invalidMessage = () =>
    invalid() && props.info.field !== 'text'
      ? props.info.field === 'number'
        ? props.texts.headerFilterInvalidNumber
        : props.texts.headerFilterInvalidDate
      : undefined;
  const operatorLabel = (op: HeaderFilterOperator) => props.texts[HEADER_FILTER_OPERATOR_LABEL_KEYS[op]];
  const bindInput = createSyncedValue<HTMLInputElement>(() => inputView()?.text ?? '', () => props.revision());
  const bindOperator = createSyncedValue<HTMLSelectElement>(() => operator() ?? '', () => props.revision());
  const summaryKind = () => (props.view.type === 'choice' ? 'choice' : 'summary');
  const summaryText = createMemo(() =>
    props.view.type === 'input'
      ? ''
      : describeHeaderFilterText(
          props.column as unknown as UnboundGridColumn<T>,
          props.value,
          summaryKind(),
          props.texts,
        ),
  );

  return (
    <Switch>
      <Match when={props.view.type !== 'input'}>
        <button
          type="button"
          tabindex={-1}
          data-ssg-header-filter-primary=""
          class={['ssg-header-filter-summary', { 'ssg-header-filter-summary--choice': props.view.type === 'choice' }]}
          aria-label={`${formatLocaleText(props.texts.headerFilterLabel, { column: props.title })}: ${summaryText()}`}
          aria-haspopup="dialog"
          aria-expanded={props.popoverOpen ? 'true' : 'false'}
          data-ssg-tooltip={props.view.type === 'summary' ? summaryText() : undefined}
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') && !event.altKey && !event.ctrlKey && !event.metaKey) {
              event.stopPropagation();
              event.preventDefault();
              openPopover();
              return;
            }
            handleKeyDown(event);
          }}
          onClick={(event) => {
            event.stopPropagation();
            openPopover();
          }}
        >
          <span class="ssg-header-filter-summary-text">{summaryText()}</span>
          <Show when={props.view.type === 'choice'}>
            <span class="ssg-header-filter-chevron">
              <ChevronIcon />
            </span>
          </Show>
        </button>
        <Show when={props.view.active}>
          <ClearButton />
        </Show>
      </Match>
      <Match when={props.view.type === 'input'}>
        <Show when={operator() !== null && props.info.field !== 'choice'}>
          <span class="ssg-header-filter-operator" data-ssg-tooltip={operator() !== null ? operatorLabel(operator()!) : undefined}>
            <span class="ssg-header-filter-operator-face" aria-hidden="true">
              {operator() !== null ? (HEADER_FILTER_OPERATOR_SYMBOLS[operator()!] ?? operatorLabel(operator()!)) : ''}
            </span>
            <select
              ref={bindOperator}
              tabindex={-1}
              class="ssg-header-filter-operator-select"
              aria-label={formatLocaleText(props.texts.headerFilterOperator, { column: props.title })}
              onKeyDown={(event) => {
                // ↑ ↓ はブラウザが条件を替えるのに使うので、Tab / Esc / Enter だけをコントローラへ渡します。
                if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                  event.stopPropagation();
                  return;
                }
                handleKeyDown(event);
              }}
              onChange={(event) => {
                const next = event.currentTarget.value as HeaderFilterOperator;
                props.controller.setOperator(key, next);
                // 値を打つ条件なら欄へ戻します(空白 / 空白でない は条件の選択に残る)。
                if (!isValuelessHeaderFilterOperator(next)) {
                  focusPrimaryOf(event.currentTarget, 'input');
                }
              }}
            >
              <For each={props.info.field === 'choice' ? [] : headerFilterOperatorsFor(props.info.field)}>
                {(op) => (
                  <option value={op}>
                    {HEADER_FILTER_OPERATOR_SYMBOLS[op] ? `${HEADER_FILTER_OPERATOR_SYMBOLS[op]} ${operatorLabel(op)}` : operatorLabel(op)}
                  </option>
                )}
              </For>
            </select>
          </span>
        </Show>
        <input
          ref={bindInput}
          type="text"
          tabindex={-1}
          data-ssg-header-filter-primary=""
          class={['ssg-header-filter-input', { 'ssg-header-filter-input--invalid': invalid() }]}
          readonly={valueless()}
          placeholder={valueless() ? operatorLabel(operator()!) : placeholderOf(props.info, operator(), props.texts)}
          inputmode={props.info.field === 'number' && operator() !== null ? 'decimal' : undefined}
          autocomplete="off"
          spellcheck="false"
          aria-label={formatLocaleText(props.texts.headerFilterLabel, { column: props.title })}
          aria-invalid={invalid() ? 'true' : undefined}
          data-ssg-tooltip={invalidMessage()}
          onKeyDown={handleKeyDown}
          // IME の変換中の文字も打ちかけに入れます(適用は変換の確定の後。コントローラ)。
          onInput={(event) => props.controller.input(key, event.currentTarget.value)}
          onCompositionStart={() => props.controller.compositionStart(key)}
          onCompositionEnd={(event) => props.controller.compositionEnd(key, event.currentTarget.value)}
        />
        <Show when={(inputView()?.text ?? '') !== '' || valueless()}>
          <ClearButton />
        </Show>
      </Match>
    </Switch>
  );
}

export function GridHeaderFilterRow<T>(props: GridHeaderFilterRowProps<T>) {
  const texts = useFeatureLocaleText<typeof DEFAULT_HEADER_FILTERS_LOCALE_TEXT & typeof DEFAULT_FILTERING_LOCALE_TEXT>();
  // 打ちかけの変化で欄を描き直します(欄の段だけ。シェルは描き直さない)。コントローラはシェルが 1 回だけ作るので変わらない。
  const controller = untrack(() => props.controller);
  const snapshot = createExternalStoreSignal(controller, 'headerFilterStore');
  const focusedKey = () => snapshot().focusedColumnKey;
  // 中央のペインでは、フォーカスのある欄の列が横の仮想化で外れても描き続けます。
  const entries = createMemo(() => {
    const focused = focusedKey();
    const renderEntries = props.renderEntries;
    if (focused === null || props.pane !== 'center' || renderEntries.some((entry) => entry.column.key === focused)) {
      return renderEntries;
    }
    const entry = props.paneEntries.find((candidate) => candidate.column.key === focused);
    return entry ? [...renderEntries, entry] : renderEntries;
  });

  const handleFocusIn = (event: FocusEvent) => {
    const key = (event.currentTarget as HTMLElement).dataset.ssgHeaderFilterKey;
    if (key !== undefined) {
      controller.focus(key);
    }
  };
  const handleFocusOut = (event: FocusEvent) => {
    // 同じ欄の中(入力欄 ↔ 条件の選択 ↔ ×)で移ったときは離れたことにしません。
    const cell = event.currentTarget as HTMLElement;
    if (event.relatedTarget instanceof Node && cell.contains(event.relatedTarget)) {
      return;
    }
    const key = cell.dataset.ssgHeaderFilterKey;
    if (key !== undefined) {
      controller.blur(key);
    }
  };

  return (
    <div
      data-pane={props.pane}
      role="row"
      aria-rowindex={props.ariaRowIndex}
      class="ssg-header-filter-row"
      style={{ height: px(props.height), top: px(props.stickyTop) }}
    >
      <Show when={props.ownsRowHeader}>
        <div
          role="columnheader"
          aria-colindex={1}
          class={['ssg-header-cell', 'ssg-corner-cell', 'ssg-header-filter-corner', props.slots?.rowHeaderCell?.className]}
          style={{
            ...props.slots?.rowHeaderCell?.style,
            width: px(props.rowHeaderWidth),
            'min-width': px(props.rowHeaderWidth),
            height: px(props.height),
          }}
        />
      </Show>
      <For each={entries()} keyed={(entry) => entry.column.key}>
        {(entry) => {
          const key = untrack(() => entry().column.key);
          const info = createMemo(() => props.fields.get(key));
          const style = (): JSX.CSSProperties => ({
            left: px(props.leadingWidth + entry().paneLocalStart),
            width: px(entry().paneLocalSize),
            'min-width': px(entry().paneLocalSize),
            height: px(props.height),
          });
          const view = createMemo<HeaderFilterFieldView | null>(
            () => {
              snapshot();
              const current = info();
              return current === undefined ? null : controller.viewOf(current, props.columnFilters);
            },
            { equals: sameFieldView },
          );
          return (
            <Show
              when={info()}
              fallback={
                // 欄の無い列(合成列・filterType の無い列・headerFilter: false)は空のセル。
                <div
                  role="columnheader"
                  aria-colindex={entry().logicalIndex + 2}
                  class="ssg-header-cell ssg-header-filter-cell ssg-header-filter-cell--empty"
                  style={style()}
                />
              }
            >
              {(currentInfo) => (
                <div
                  role="columnheader"
                  aria-colindex={entry().logicalIndex + 2}
                  data-ssg-header-filter-key={key}
                  data-ssg-filter-active={view()?.active ? '' : undefined}
                  class={[
                    'ssg-header-cell',
                    'ssg-header-filter-cell',
                    {
                      'ssg-header-filter-cell--operators': currentInfo().withOperators,
                      'ssg-header-filter-cell--focused': focusedKey() === key,
                    },
                  ]}
                  style={style()}
                  onFocusIn={handleFocusIn}
                  onFocusOut={handleFocusOut}
                  onPointerDown={stopPropagation}
                  onKeyDown={stopPropagation}
                  onPaste={stopPropagation}
                  onCopy={stopPropagation}
                  onCut={stopPropagation}
                  onContextMenu={stopPropagation}
                  onDblClick={stopPropagation}
                >
                  <Show when={view()}>
                    {(currentView) => (
                      <HeaderFilterField
                        column={entry().column as unknown as GridColumn<T>}
                        info={currentInfo()}
                        view={currentView()}
                        value={props.columnFilters[key]}
                        controller={controller}
                        title={props.titleOf(entry().column as unknown as GridColumn<T>)}
                        popoverOpen={props.openedPopoverColumnKey === key}
                        texts={texts()}
                        revision={snapshot}
                      />
                    )}
                  </Show>
                </div>
              )}
            </Show>
          );
        }}
      </For>
    </div>
  );
}