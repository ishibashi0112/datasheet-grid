// 追加(1.17.0 / 見出しのフィルター欄): 列見出しの下の欄の段です(3 ペインそれぞれに描きます)。
//
// 決めたこと(引き継ぎの文書のおすすめのまま):
//   - 欄は列フィルターの記述子をそのまま読み書きします(core controllers/headerFilterController。打ちかけ・300ms の待ち・IME・
//     読めない印・ほかの所で変わったときの書き直し・キー)。この部品は欄を描いてイベントを渡すだけです。
//   - 欄で表せない条件は読み取り専用の要約(押すとフィルター画面)、select / set の列は「すべて」/ 選んだ名前のボタン。
//   - 欄は Tab の順番に入れません(tabIndex=-1。表は 1 つのタブの止まりのまま)。表の 1 行目の ↑ で入り、欄の中の Tab / ↓ / Esc で
//     動きます(コントローラ)。
//   - 欄の中のキー・貼り付け・ポインタはシェルへ伝えません(シェルのキー操作・貼り付け・見出しの列の選択が反応するため)。
//   - 中央のペインでは、フォーカスのある欄の列を横の仮想化で外しません(外すと打ちかけと IME が消える)。
//   - 条件のボタン(B)は見た目の記号の上に透明な <select> を重ねます(押すとブラウザの一覧。キーでも選べる)。
// 配置(各ペインの relative ボックスの中): 列見出しの行の直後(通常フロー)の sticky の行。top = グループの段 + 列見出しの高さ。
import { memo, useMemo, useSyncExternalStore, type CSSProperties, type FocusEvent, type KeyboardEvent, type SyntheticEvent } from 'react';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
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
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type {
  DEFAULT_FILTERING_LOCALE_TEXT,
  DEFAULT_HEADER_FILTERS_LOCALE_TEXT,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { ColumnFilterValue, GridColumn, GridResolvedSlots } from '../model/gridTypes';
import type { GridPaneKind } from './GridHeaderRow';
import { useFeatureLocaleText } from '../hooks/useGridLocaleText';

type HeaderFilterTexts = ReturnType<
  typeof useFeatureLocaleText<typeof DEFAULT_HEADER_FILTERS_LOCALE_TEXT & typeof DEFAULT_FILTERING_LOCALE_TEXT>
>;

type GridHeaderFilterRowProps<T> = {
  pane: GridPaneKind;
  ownsRowHeader: boolean;
  leadingWidth: number;
  height: number;
  // sticky の top(グループの段 + 列見出しの高さ)。
  stickyTop: number;
  ariaRowIndex: number;
  rowHeaderCellStyle: CSSProperties;
  // 描いている列(中央は横の仮想化の部分集合)と、ペインのすべての列(フォーカスのある欄の列を描き続けるため)。
  renderEntries: PaneColumnEntry<T>[];
  paneEntries: PaneColumnEntry<T>[];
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
const stopPropagation = (event: SyntheticEvent) => {
  event.stopPropagation();
};

const ClearIcon = (
  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
    <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
  </svg>
);

const ChevronIcon = (
  <svg width="8" height="8" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
    <path d="M3 6l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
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

type HeaderFilterCellProps<T> = {
  column: GridColumn<T>;
  info: HeaderFilterColumnInfo;
  view: HeaderFilterFieldView;
  value: ColumnFilterValue | undefined;
  controller: HeaderFilterController;
  title: string;
  popoverOpen: boolean;
  texts: HeaderFilterTexts;
};

function HeaderFilterField<T>({ column, info, view, value, controller, title, popoverOpen, texts }: HeaderFilterCellProps<T>) {
  const key = column.key;
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    event.stopPropagation();
    controller.keyDown(key, {
      key: event.key,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      isComposing: event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229,
      preventDefault: () => event.preventDefault(),
    });
  };
  const clearButton = (show: boolean) =>
    show ? (
      <button
        type="button"
        tabIndex={-1}
        className="ssg-header-filter-clear"
        aria-label={formatLocaleText(texts.headerFilterClear, { column: title })}
        data-ssg-tooltip={formatLocaleText(texts.headerFilterClear, { column: title })}
        // 押してもフォーカスを動かしません(欄に打っていれば欄に残る)。
        onPointerDown={(event) => {
          event.stopPropagation();
          if (event.pointerType === 'mouse') event.preventDefault();
        }}
        onClick={(event) => {
          event.stopPropagation();
          controller.clear(key);
          // 欄の × は空にした欄へフォーカスを置きます(要約の × は要約が欄に変わるので同じ所)。
          const cell = event.currentTarget.closest<HTMLElement>('[data-ssg-header-filter-key]');
          requestAnimationFrame(() => cell?.querySelector<HTMLElement>('[data-ssg-header-filter-primary]')?.focus({ preventScroll: true }));
        }}
      >
        {ClearIcon}
      </button>
    ) : null;

  if (view.type === 'summary' || view.type === 'choice') {
    const text = describeHeaderFilterText(column, value, view.type, texts);
    return (
      <>
        <button
          type="button"
          tabIndex={-1}
          data-ssg-header-filter-primary=""
          className={cx('ssg-header-filter-summary', view.type === 'choice' && 'ssg-header-filter-summary--choice')}
          aria-label={`${formatLocaleText(texts.headerFilterLabel, { column: title })}: ${text}`}
          aria-haspopup="dialog"
          aria-expanded={popoverOpen}
          data-ssg-tooltip={view.type === 'summary' ? text : undefined}
          onKeyDown={(event) => {
            if ((event.key === 'Enter' || event.key === ' ') && !event.altKey && !event.ctrlKey && !event.metaKey) {
              event.stopPropagation();
              event.preventDefault();
              controller.keyDown(key, { key: 'ArrowDown', altKey: true, shiftKey: false, preventDefault: () => {} });
              return;
            }
            handleKeyDown(event);
          }}
          onClick={(event) => {
            event.stopPropagation();
            controller.keyDown(key, { key: 'ArrowDown', altKey: true, shiftKey: false, preventDefault: () => {} });
          }}
        >
          <span className="ssg-header-filter-summary-text">{text}</span>
          {view.type === 'choice' ? <span className="ssg-header-filter-chevron">{ChevronIcon}</span> : null}
        </button>
        {clearButton(view.active)}
      </>
    );
  }

  const operator = view.operator;
  const valueless = operator !== null && isValuelessHeaderFilterOperator(operator);
  const invalidMessage =
    view.invalid && info.field !== 'text'
      ? info.field === 'number'
        ? texts.headerFilterInvalidNumber
        : texts.headerFilterInvalidDate
      : undefined;
  const operatorLabel = (op: HeaderFilterOperator) => texts[HEADER_FILTER_OPERATOR_LABEL_KEYS[op]];
  return (
    <>
      {operator !== null && info.field !== 'choice' ? (
        <span className="ssg-header-filter-operator" data-ssg-tooltip={operatorLabel(operator)}>
          <span className="ssg-header-filter-operator-face" aria-hidden="true">
            {HEADER_FILTER_OPERATOR_SYMBOLS[operator] ?? operatorLabel(operator)}
          </span>
          <select
            tabIndex={-1}
            className="ssg-header-filter-operator-select"
            value={operator}
            aria-label={formatLocaleText(texts.headerFilterOperator, { column: title })}
            onKeyDown={(event) => {
              // ↑ ↓ はブラウザが条件を替えるのに使うので、Tab / Esc / Enter だけをコントローラへ渡します。
              if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.stopPropagation();
                return;
              }
              handleKeyDown(event);
            }}
            onChange={(event) => {
              const next = event.target.value as HeaderFilterOperator;
              controller.setOperator(key, next);
              // 値を打つ条件なら欄へ戻します(空白 / 空白でない は条件の選択に残る)。
              if (!isValuelessHeaderFilterOperator(next)) {
                const cell = event.currentTarget.closest<HTMLElement>('[data-ssg-header-filter-key]');
                requestAnimationFrame(() => cell?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true }));
              }
            }}
          >
            {headerFilterOperatorsFor(info.field).map((op) => (
              <option key={op} value={op}>
                {HEADER_FILTER_OPERATOR_SYMBOLS[op] ? `${HEADER_FILTER_OPERATOR_SYMBOLS[op]} ${operatorLabel(op)}` : operatorLabel(op)}
              </option>
            ))}
          </select>
        </span>
      ) : null}
      <input
        type="text"
        tabIndex={-1}
        data-ssg-header-filter-primary=""
        className={cx('ssg-header-filter-input', view.invalid && 'ssg-header-filter-input--invalid')}
        value={view.text}
        readOnly={valueless}
        placeholder={valueless ? operatorLabel(operator) : placeholderOf(info, operator, texts)}
        inputMode={info.field === 'number' && operator !== null ? 'decimal' : undefined}
        autoComplete="off"
        spellCheck={false}
        aria-label={formatLocaleText(texts.headerFilterLabel, { column: title })}
        aria-invalid={view.invalid || undefined}
        data-ssg-tooltip={invalidMessage}
        onKeyDown={handleKeyDown}
        onChange={(event) => {
          // IME の変換中の文字も打ちかけに入れます(適用は変換の確定の後。コントローラ)。
          controller.input(key, event.target.value);
        }}
        onCompositionStart={() => controller.compositionStart(key)}
        onCompositionEnd={(event) => controller.compositionEnd(key, event.currentTarget.value)}
      />
      {clearButton(view.text !== '' || valueless)}
    </>
  );
}

function GridHeaderFilterRowInner<T>({
  pane,
  ownsRowHeader,
  leadingWidth,
  height,
  stickyTop,
  ariaRowIndex,
  rowHeaderCellStyle,
  renderEntries,
  paneEntries,
  fields,
  columnFilters,
  controller,
  titleOf,
  openedPopoverColumnKey,
  slots,
}: GridHeaderFilterRowProps<T>) {
  const texts = useFeatureLocaleText<typeof DEFAULT_HEADER_FILTERS_LOCALE_TEXT & typeof DEFAULT_FILTERING_LOCALE_TEXT>();
  // 打ちかけの変化で描き直します(欄の段だけ。シェルは描き直さない)。
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const focusedKey = snapshot.focusedColumnKey;
  // 中央のペインでは、フォーカスのある欄の列が横の仮想化で外れても描き続けます。
  const entries = useMemo(() => {
    if (focusedKey === null || pane !== 'center' || renderEntries.some((entry) => entry.column.key === focusedKey)) {
      return renderEntries;
    }
    const focused = paneEntries.find((entry) => entry.column.key === focusedKey);
    return focused ? [...renderEntries, focused] : renderEntries;
  }, [focusedKey, pane, renderEntries, paneEntries]);

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    const key = event.currentTarget.dataset.ssgHeaderFilterKey;
    if (key !== undefined) controller.focus(key);
  };
  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    // 同じ欄の中(入力欄 ↔ 条件の選択 ↔ ×)で移ったときは離れたことにしません。
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
      return;
    }
    const key = event.currentTarget.dataset.ssgHeaderFilterKey;
    if (key !== undefined) controller.blur(key);
  };

  return (
    <div
      data-pane={pane}
      role="row"
      aria-rowindex={ariaRowIndex}
      className="ssg-header-filter-row"
      style={{ height, top: stickyTop }}
    >
      {ownsRowHeader && (
        <div
          role="columnheader"
          aria-colindex={1}
          className={cx('ssg-header-cell', 'ssg-corner-cell', 'ssg-header-filter-corner', slots?.rowHeaderCell?.className)}
          style={{ ...slots?.rowHeaderCell?.style, ...rowHeaderCellStyle, height }}
        />
      )}
      {entries.map((entry) => {
        const column = entry.column;
        const info = fields.get(column.key);
        const style: CSSProperties = {
          left: leadingWidth + entry.paneLocalStart,
          width: entry.paneLocalSize,
          minWidth: entry.paneLocalSize,
          height,
        };
        if (info === undefined) {
          // 欄の無い列(合成列・filterType の無い列・headerFilter: false)は空のセル。
          return (
            <div
              key={column.key}
              role="columnheader"
              aria-colindex={entry.logicalIndex + 2}
              className="ssg-header-cell ssg-header-filter-cell ssg-header-filter-cell--empty"
              style={style}
            />
          );
        }
        const value = columnFilters[column.key];
        const view = controller.viewOf(info, columnFilters);
        const title = titleOf(column);
        return (
          <div
            key={column.key}
            role="columnheader"
            aria-colindex={entry.logicalIndex + 2}
            data-ssg-header-filter-key={column.key}
            data-ssg-filter-active={view.active ? '' : undefined}
            className={cx(
              'ssg-header-cell',
              'ssg-header-filter-cell',
              info.withOperators && 'ssg-header-filter-cell--operators',
              focusedKey === column.key && 'ssg-header-filter-cell--focused',
            )}
            style={style}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onPointerDown={stopPropagation}
            onKeyDown={stopPropagation}
            onPaste={stopPropagation}
            onCopy={stopPropagation}
            onCut={stopPropagation}
            onContextMenu={stopPropagation}
            onDoubleClick={stopPropagation}
          >
            <HeaderFilterField
              column={column}
              info={info}
              view={view}
              value={value}
              controller={controller}
              title={title}
              popoverOpen={openedPopoverColumnKey === column.key}
              texts={texts}
            />
          </div>
        );
      })}
    </div>
  );
}

export const GridHeaderFilterRow = memo(GridHeaderFilterRowInner) as typeof GridHeaderFilterRowInner;
export default GridHeaderFilterRow;