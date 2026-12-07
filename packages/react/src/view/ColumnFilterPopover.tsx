import { createPortal } from 'react-dom';
import { isEscapePreventedInside } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/escapeClaimController';
import { keepFocusAfterPress } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/popoverSupport';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { resolveFocusWrapTarget } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/focusCycle';
// 追加(filter-ext E): 'auto' を解決した後の実効フィルター種別です。
// 追加(date-input): FilterDateInputContext は日付入力スロットの公開契約です(columnKey の
//   付与は親 SpreadsheetGrid の責務のため、本 view は columnKey 抜きの部分型で受けます)。
import type {
  ColumnFilterUiType,
  FilterDateInputContext,
} from '../model/gridTypes';

// 追加(date-input): popover 内部で扱う日付入力スロットです(columnKey は親が enrich 済み)。
export type ColumnFilterDateInputRenderer = (
  ctx: Omit<FilterDateInputContext, 'columnKey'>,
) => ReactNode;
// 変更(12-A): set フィルター(検索 + Select All + チェックボックス一覧)用に
//             hooks と useVirtualizer を追加 import します。
//             候補リストは品番のように 5,000 件規模になり得るため、
//             本体グリッドと同じ @tanstack/virtual-core(useVirtualizerCore)で行仮想化します。
import {
  useDeferredValue,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
// 追加(ime-fix): 複合列の条件 draft 編集オプション(IME 変換中は commit: false で dispatch 保留)です。
import type { ConditionDraftChangeOptions } from '@ishibashi0112/spreadsheet-grid-core/internal/engine/filterPopoverCommands';
// 追加(1.17.0 / 2 つの条件): 2 つ目の条件の下書きと、2 つの下書きを合わせた条件(候補の絞り込み)。
import {
  composeDateConditions,
  composeNumberConditions,
  composeTextConditions,
  type FilterConditionEditorKind,
  type FilterSecondConditionDraft,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/filterConditionDrafts';
// 追加(async-options): 候補の状態('loading' / 'error' を含む)。
import type { ColumnSelectOptionsStatus } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/selectOptionsCollector';
import { useVirtualizerCore } from '../hooks/useVirtualizerCore';
import { useControllerLifecycle } from '../hooks/useController';
import { createDateRolloverStore } from '@ishibashi0112/spreadsheet-grid-core/internal/controllers/dateRolloverStore';
// 追加(SF-ENTER): set フィルター検索の一致関数と Enter 確定の振る舞い判定です(純関数)。
//   view ファイルからの非コンポーネント export は react-refresh 制約(eslint baseline)に
//   触れるため、logic/setFilterSearch.ts に置いて共有しています。
import {
  filterSetOptionsBySearch,
  resolveSetFilterEnterAction,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/setFilterSearch';
// 追加(LINT-1): set 選択状態 { mode, values } 型と mode 判定ヘルパです。react-refresh 制約
//   (view からの非コンポーネント export)解消のため logic/setFilterSelection.ts へ移設しました。
import {
  isSetValueSelected,
  type ColumnFilterSetSelection,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/setFilterSelection';
// 追加(filter-ext A): number フィルターの演算子セレクト UI 用の純ロジックです
//   (演算子一覧 / 値入力の個数 / 既定 draft)。draft の合成・復元は親(SpreadsheetGrid /
//   useFilterPopoverController)側の責務で、本 view は draft の表示と編集通知だけを行います。
// 変更(filter-ext B): numberSet(条件 AND 選択)の候補連動 ── 条件 draft から parsed を
//   合成し、Set 候補一覧を絞る ── のためのヘルパを追加 import します。
import {
  DEFAULT_NUMBER_FILTER_DRAFT,
  NUMBER_FILTER_OPERATOR_OPTIONS,
  filterOptionsByNumberCondition,
  numberFilterOperandCount,
  type NumberFilterConditionDraft,
  type NumberFilterOperator,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/numberFilterCondition';
// 追加(filter-ext C): textSet のテキスト条件エディタ用の純ロジックです(数値版と同型)。
import {
  DEFAULT_TEXT_FILTER_DRAFT,
  TEXT_FILTER_OPERATOR_OPTIONS,
  filterOptionsByTextCondition,
  textFilterOperandCount,
  type TextFilterConditionDraft,
  type TextFilterOperator,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/textFilterCondition';
// 追加(filter-ext D): dateSet の日付条件エディタ(プリセットチップ含む)用の純ロジックです。
import {
  DATE_FILTER_OPERATOR_OPTIONS,
  DEFAULT_DATE_FILTER_DRAFT,
  dateFilterOperandCount,
  filterOptionsByDateCondition,
  normalizeFilterDateInputValue,
  resolveComboReferenceDate,
  type DateFilterConditionDraft,
  type DateFilterOperator,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/dateFilterCondition';
// 追加(preset-opt): プリセットチップの構成(正規形)です。列定義 dateFilterPresets の正規化は
//   親(SpreadsheetGrid)の責務で、本 view は受け取った構成の描画と評価連動だけを行います。
import {
  normalizeDateFilterPresets,
  type NormalizedDateFilterPreset,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/dateFilterPresets';
// 追加(date-picker B): 内製日付フィールド(自由入力 + ドリルアップカレンダー)です。
//   ネイティブ <input type="date"> を置き換える既定 UI で、renderFilterDateInput
//   (利用側スロット)指定時はそちらが優先されます。
import { FilterDateField } from './FilterDateField';
import { usePopupContainer, usePortalTokens } from '../hooks/usePortalTokens';
// 追加(filter-ext D): dateSet の年月日ツリー(平坦化された可視行)です。
import {
  buildDateTreeRows,
  type DateTreeRow,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/dateFilterTree';
import type { GridResolvedSlot } from '../model/gridTypes';
import { isImeComposingKeyEvent } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import { usePopupLocaleText } from '../hooks/usePopupLocaleText';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import { DEFAULT_FILTER_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFilters';

// 追加: popover のレイアウト情報です。
// 追加(FIT-1): maxHeight(viewport 内へ収める上限)。指定時は popover の flex 化と併せて
//   候補リストが縮んで内部スクロールになります(画面外はみ出しの防止)。
export type ColumnFilterPopoverLayout = {
  top: number;
  left: number;
  width: number;
  maxHeight?: number;
};

// 追加: select / set フィルター候補の最小型です。
export type ColumnFilterPopoverOption = {
  label: string;
  value: string;
};

type ColumnFilterPopoverProps = {
  isOpen: boolean;
  // 追加(TH-DK-2): ダークテーマ修飾子クラス('ssg-theme-dark' | 'ssg-theme-class' | undefined)。ポータルは
  //   .ssg-root 外のため、root と同じ修飾子を自身の root 要素へ直接付与します。
  themeClassName?: string;
  // 追加(slot-props): classNames.popover の解決済みスロット(パネル root へ)。
  popoverSlot?: GridResolvedSlot;
  title: string;
  // 変更(12-A): 'set' を追加します。
  // 変更(filter-ext E): 'auto' を含まない「解決済み」種別を受けます(解決は controller の責務)。
  filterType: ColumnFilterUiType;
  draftValue: string;
  // 追加(filter-ext A): number 列の構造化条件 draft です(number / numberSet 以外は null)。
  //   旧「>=10」式テキストに代わり、演算子セレクト + 値入力(0〜2 個)で編集します。
  numberConditionDraft: NumberFilterConditionDraft | null;
  // 変更(ime-fix): options.commit === false は IME 変換中の打鍵(draft 反映のみ・記述子 dispatch 保留)。
  onNumberConditionDraftChange: (
    draft: NumberFilterConditionDraft,
    options?: ConditionDraftChangeOptions,
  ) => void;
  // 追加(filter-ext C): textSet のテキスト条件 draft です(textSet 以外は null)。
  textConditionDraft: TextFilterConditionDraft | null;
  onTextConditionDraftChange: (
    draft: TextFilterConditionDraft,
    options?: ConditionDraftChangeOptions,
  ) => void;
  // 追加(filter-ext D): dateSet の日付条件 draft です(dateSet 以外は null)。
  dateConditionDraft: DateFilterConditionDraft | null;
  onDateConditionDraftChange: (draft: DateFilterConditionDraft) => void;
  // 追加(preset-opt): dateSet のプリセットチップ構成です(正規化済み。空配列 = チップ行
  //   非表示)。未指定はビルトイン 3 種(従来挙動)へフォールバックします。
  datePresets?: readonly NormalizedDateFilterPreset[];
  // 追加(date-input): 日付入力の差し替えスロットです(columnKey は親が enrich 済み)。
  renderDateInput?: ColumnFilterDateInputRenderer;
  // 追加(filter-ext B/C): 複合(numberSet / textSet)の個別クリアです(条件のみ / 値のみ。
  //   フッターの「クリア」は全消し ── クリアの 3 粒度は合意仕様 §4-2)。
  onComboConditionClear: () => void;
  onComboSelectionClear: () => void;
  // 追加(filter-ext B/C): 複合のフッター上に出すサマリーです
  //   (「10 以上 かつ 3 件を選択」。即時適用のため適用済み記述子から親が生成します)。
  comboSummaryText: string;
  currentValueText: string;
  layout: ColumnFilterPopoverLayout | null;
  selectOptions: ColumnFilterPopoverOption[];
  // 追加(DS-4 #1): 候補収集の状態です。'collecting' の間は universe(総数 / 全値集合)が未確定の
  //   ため、set / select の操作 UI を出さず「収集中」を表示します(部分集合での誤確定を防ぐ)。
  // 変更(async-options): 'loading'(getFilterOptions で取得中)/ 'error'(取得失敗)を追加。
  optionsStatus: ColumnSelectOptionsStatus;
  optionsProgress: number;
  // 追加(async-options): 候補が件数上限で打ち切られた(一覧下のメタ行に注記)。
  optionsTruncated?: boolean;
  // 追加(async-options): status === 'error' の表示用メッセージ。
  optionsErrorMessage?: string;
  // 追加(async-options): 失敗時の「再試行」(同じ列を取り直す)。
  onOptionsRetry?: () => void;
  // 変更(反転set): set 選択状態を { mode, values }(小さい側のみ)で受けます。null = 全選択。
  setSelection: ColumnFilterSetSelection | null;
  popoverRef: RefObject<HTMLDivElement | null>;
  // 注記(12-A): set フィルターでは検索ボックスへこの ref を割り当て、
  //             useFilterPopoverController の autofocus をそのまま流用します。
  textInputRef: RefObject<HTMLInputElement | null>;
  selectRef: RefObject<HTMLSelectElement | null>;
  onRequestClose: () => void;
  onDraftChange: (value: string) => void;
  onApply: () => void;
  onClear: () => void;
  // 追加(12-A): set フィルターのチェックボックス 1 件トグルです(即時適用)。
  onSetValueToggle: (value: string) => void;
  // 追加(12-A): (Select All) の一括トグルです。検索中は「表示中の候補のみ」を
  //             対象にするため、対象 values を popover 側から渡します(AG Grid と同挙動)。
  // 変更(反転set): scope='all'(非検索=全候補) か 表示中候補の values(検索中=小さい側)。
  //   非検索の全選択/全解除で 30 万件配列を作らないため 'all' を区別します。
  onSetSelectAllChange: (
    scope: 'all' | string[],
    nextSelected: boolean,
  ) => void;
  // 追加(12-A): set フィルターの「クリア」です。popover を閉じずに全選択へ戻します
  //             (即時適用のため、結果を見ながら操作を続けられるようにします)。
  onSetClear: () => void;
  // 追加(SF-ENTER): 検索 Enter 確定です。選択を「検索一致値のみ」へ置換します
  //   (Excel の検索 → OK 相当。0 件一致は popover 側で no-op 済みです)。
  onSetReplaceSelection: (values: string[]) => void;
  // 追加(1.17.0 / 2 つの条件): 列に置ける条件の数(2 なら条件の下に「＋ 条件を追加」)と、2 つ目の条件の下書き(無ければ null。
  //   記述子に 2 つ目があれば、条件の数が 1 の列でも出す = 消せるように)。2 つ目は 1 つ目と同じ種類の条件の欄です。
  filterConditions?: 1 | 2;
  secondConditionDraft?: FilterSecondConditionDraft | null;
  onSecondConditionAdd?: () => void;
  onSecondConditionChange?: (second: FilterSecondConditionDraft, options?: ConditionDraftChangeOptions) => void;
  onSecondConditionRemove?: () => void;
  // 追加(stage ②): serverSide か否か。set/select で候補が空のとき、空表示の文言を
  //   「検索ヒット無し」と「候補未供給(serverSide では filterOptions / サーバ供給が必要)」で
  //   出し分けるために使います(既定 false = clientSide で従来表示)。
  isServerSide?: boolean;
};

// 追加(12-A): set フィルター候補リストの行高です(仮想化の estimateSize と一致させます)。
// 変更(DENS-B): 28 → 24(compact 化。CSS 側の .ssg-filter-selectall 高さとも揃えます)。
const SET_FILTER_OPTION_ROW_HEIGHT = 24;
// 追加(1.2.0 / 2026-11-09 実アプリの総点検 L-12): タッチが主の端末(pointer: coarse)では 40px にします(指で押しやすく。
//   CSS の (pointer: coarse) の .ssg-filter-selectall と同じ)。開いたときに 1 回だけ決めます。
const SET_FILTER_OPTION_ROW_HEIGHT_COARSE = 40;
const resolveSetFilterOptionRowHeight = (): number =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: coarse)').matches
    ? SET_FILTER_OPTION_ROW_HEIGHT_COARSE
    : SET_FILTER_OPTION_ROW_HEIGHT;

// 追加(英語対応): 集めた候補の空白(値が空で、ラベルが既定の「(空白)」)は文言の表の blank で出します(候補は core が
//   既定の文言で作るため。利用側が filterOptions で渡したラベルはそのまま)。
const displayOptionLabel = (value: string, label: string, blank: string): string =>
  value === '' && label === DEFAULT_FILTER_LOCALE_TEXT.blank ? blank : label;

// 追加(英語対応の見直し): 候補の検索は画面に出すラベルで見ます(英語の「(Blank)」を blank で見つけ、「空白」では見つけない)。
//   既定の日本語のままなら同じ配列を返します。
const withDisplayBlankLabel = (options: ColumnFilterPopoverOption[], blank: string): ColumnFilterPopoverOption[] =>
  blank === DEFAULT_FILTER_LOCALE_TEXT.blank
    ? options
    : options.map((option) => (option.value === '' && option.label === DEFAULT_FILTER_LOCALE_TEXT.blank ? { ...option, label: blank } : option));

// ── set フィルター本体 ──────────────────────────────────
// 追加(12-A): set フィルターの検索 state / 仮想化は popover 全体とライフサイクルが
//             異なる(開閉でリセットしたい・親 SpreadsheetGrid を再レンダーさせたくない)
//             ため、独立した子 component に切り出して hooks を持たせます。
//             検索テキストはこのローカル state に閉じるため、タイピングしても
//             再レンダーは popover 内部のみで完結します(本体 5,000 行は無関係)。
type SetFilterBodyProps = {
  options: ColumnFilterPopoverOption[];
  // 変更(反転set): { mode, values }(小さい側のみ)。null = 全選択(フィルターなし)です。
  setSelection: ColumnFilterSetSelection | null;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onValueToggle: (value: string) => void;
  onSelectAllChange: (scope: 'all' | string[], nextSelected: boolean) => void;
  // 追加(SF-ENTER): 検索 Enter 確定です。選択を「一致値のみ」へ置換します(親側で
  //   include 集合として commit され、全候補一致は clear へ正規化されます)。
  onReplaceSelection: (values: string[]) => void;
  onRequestClose: () => void;
  // 追加(stage ②): 候補空時の空表示文言を出し分けるために親から受けます。
  isServerSide: boolean;
  // 追加(filter-ext B): (すべて選択) を常に明示リスト(表示中候補の values)で通知します。
  //   numberSet では options が条件絞り後のため、'all'(universe)スコープだと候補外の値の
  //   選択保持(合意仕様 §4-1)が壊れます。set 列は従来どおり非検索時 'all'
  //   (30 万件規模で巨大配列を作らない反転set 最適化)を使います。
  selectAllUsesExplicitScope?: boolean;
  // 追加(async-options): 候補が打ち切られている(メタ行に「先頭のみ」の注記)。
  truncated?: boolean;
};

function SetFilterBody({
  options,
  setSelection,
  searchInputRef,
  onValueToggle,
  onSelectAllChange,
  onReplaceSelection,
  onRequestClose,
  isServerSide,
  selectAllUsesExplicitScope = false,
  truncated = false,
}: SetFilterBodyProps) {
  const texts = usePopupLocaleText();
  const [searchText, setSearchText] = useState('');
  // 追加(12-A): 候補 5,000 件規模での連続タイピングに備え、絞り込み計算は
  //             低優先度レンダーへ遅延します(11-B7 のグローバルフィルタと同型)。
  const deferredSearchText = useDeferredValue(searchText);

  // 変更(SF-ENTER): 絞り込みを filterSetOptionsBySearch へ共通化します(Enter 確定の
  //   再マッチと一致基準を共有するため。挙動は従来と同一です)。
  const searchOptions = useMemo(() => withDisplayBlankLabel(options, texts.blank), [options, texts.blank]);
  const visibleOptions = useMemo(
    () => filterSetOptionsBySearch(searchOptions, deferredSearchText),
    [searchOptions, deferredSearchText],
  );

  const isSearching = deferredSearchText.trim().length > 0;

  // 追加(12-A): 候補リストの行仮想化です。表示領域ぶん + overscan のみ DOM 化します。
  const listScrollRef = useRef<HTMLDivElement | null>(null);
  // 追加(1.2.0 / L-12): 行の高さ(タッチが主の端末では 40px)。
  const [optionRowHeight] = useState(resolveSetFilterOptionRowHeight);
  const optionVirtualizer = useVirtualizerCore({
    count: visibleOptions.length,
    getScrollElement: () => listScrollRef.current,
    estimateSize: () => optionRowHeight,
    overscan: 10,
  });

  // ── (Select All) の 3 状態判定(表示中候補が対象) ──
  const visibleSelectedCount = useMemo(() => {
    if (setSelection === null) {
      return visibleOptions.length;
    }
    let count = 0;
    for (const option of visibleOptions) {
      if (isSetValueSelected(setSelection, option.value)) {
        count += 1;
      }
    }
    return count;
  }, [setSelection, visibleOptions]);

  const isAllVisibleSelected =
    visibleOptions.length > 0 && visibleSelectedCount === visibleOptions.length;
  const isSomeVisibleSelected =
    visibleSelectedCount > 0 && !isAllVisibleSelected;

  // 変更(反転set): mode から算出します(巨大側を materialize しません)。
  // 変更(filter-ext B): 候補連動で options が絞られている場合、selection.values には候補外の
  //   値(保持中の選択状態)が含まれ得るため、「現在の候補に含まれる値」だけを数えます。
  //   values は常に小さい側の規約なので O(values)。set 列(options = universe)では
  //   従来の O(1) 計算と同値です。
  const optionValueSet = useMemo(
    () => new Set(options.map((option) => option.value)),
    [options],
  );
  const totalSelectedCount = useMemo(() => {
    if (setSelection === null) {
      return options.length;
    }
    let inListCount = 0;
    for (const value of setSelection.values) {
      if (optionValueSet.has(value)) {
        inListCount += 1;
      }
    }
    return setSelection.mode === 'include'
      ? inListCount
      : options.length - inListCount;
  }, [setSelection, optionValueSet, options.length]);

  const handleSelectAllToggle = () => {
    // 変更(反転set): 非検索時は scope='all' を渡し、30 万件の values 配列を作りません。
    //   検索中のみ表示中候補(=小さい側)の values を渡します。
    // 変更(filter-ext B): 明示スコープ指定時(numberSet)は常に表示中候補を渡します。
    onSelectAllChange(
      isSearching || selectAllUsesExplicitScope
        ? visibleOptions.map((option) => option.value)
        : 'all',
      !isAllVisibleSelected,
    );
  };

  return (
    <>
      <input
        ref={searchInputRef}
        type="text"
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
        onKeyDown={(event) => {
          // 追加: 検索ボックス内入力を grid 側へ伝播させません。
          event.stopPropagation();
          if (event.key === 'Escape') {
            event.preventDefault();
            onRequestClose();
          }
          // 追加(SF-ENTER): Enter で「検索一致値のみ」へ置換確定して閉じます
          //   (Excel の検索 → OK と同挙動。積み増しは(検索結果をすべて選択)チェックで)。
          if (event.key === 'Enter') {
            // IME 変換確定の Enter では発火させません(日本語入力で必須のガードです)。
            if (isImeComposingKeyEvent(event.nativeEvent)) {
              return;
            }
            event.preventDefault();
            // 注記: visibleOptions は useDeferredValue 由来で高速タイプ直後は古い結果を
            //   指しうるため、確定は「現在の searchText」からの同期再マッチで行います
            //   (全候補走査は Enter 1 回きりのため、候補数が大きくても許容します)。
            const action = resolveSetFilterEnterAction(searchOptions, searchText);
            if (action.kind === 'none') {
              return;
            }
            if (action.kind === 'replace') {
              onReplaceSelection(action.values);
            }
            onRequestClose();
          }
        }}
        placeholder={texts.filterSearchPlaceholder}
        // 追加(1.0.1 / AP-32): 読み上げの名前(これまでは placeholder だけ)。
        aria-label={texts.filterSearchPlaceholder}
        className="ssg-filter-input"
      />

      {/* (Select All) 行: 検索中は表示中候補のみが対象です(AG Grid と同挙動) */}
      <label className="ssg-filter-selectall">
        <input
          type="checkbox"
          checked={isAllVisibleSelected}
          ref={(element) => {
            // 追加(12-A): 一部のみ選択中は indeterminate 表示にします。
            if (element) {
              element.indeterminate = isSomeVisibleSelected;
            }
          }}
          onChange={handleSelectAllToggle}
        />
        <span className="ssg-filter-selectall-label">
          {isSearching ? texts.filterSelectAllResults : texts.filterSelectAll}
        </span>
      </label>

      {/* 候補リスト(仮想化) */}
      <div ref={listScrollRef} className="ssg-filter-list">
        {visibleOptions.length === 0 ? (
          <div className="ssg-filter-empty">
            {options.length === 0
              ? isServerSide
                ? texts.filterNoOptionsSource
                : texts.noOptions
              : texts.filterNoMatches}
          </div>
        ) : (
          <div
            className="ssg-filter-virt"
            style={{ height: optionVirtualizer.getTotalSize() }}
          >
            {optionVirtualizer.getVirtualItems().map((virtualItem) => {
              const option = visibleOptions[virtualItem.index];
              if (!option) {
                return null;
              }
              const isChecked = isSetValueSelected(setSelection, option.value);
              return (
                <label
                  key={option.value}
                  className="ssg-filter-option"
                  style={{
                    transform: `translateY(${virtualItem.start}px)`,
                    height: virtualItem.size,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onValueToggle(option.value)}
                  />
                  <span className="ssg-filter-option-label">
                    {displayOptionLabel(option.value, option.label, texts.blank)}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      <div className="ssg-filter-meta">
        {formatLocaleText(texts.filterSelectedCount, { selected: totalSelectedCount, total: options.length })}
        {isSearching ? formatLocaleText(texts.filterShownCount, { count: visibleOptions.length }) : ''}
        {truncated && <TruncatedNote />}
      </div>
    </>
  );
}

// 追加(dogfood DF-05): ポップオーバーの中のボタンのキーはグリッド側へ流しません(ルートでも止めます)。Escape だけは
//   ルートへ通し、ルートがポップオーバーを閉じます(ボタンにフォーカスがあると Escape で閉じなかったため)。
const stopButtonKeyPropagation = (event: KeyboardEvent<HTMLElement>) => {
  if (event.key !== 'Escape') {
    event.stopPropagation();
  }
};

// ── number 条件エディタ(filter-ext A/B 共有) ──────────
// 追加(filter-ext B): 演算子セレクト + 値入力(0〜2 個)です。kind:'number' の popover と
//   numberSet の条件セクションが共有します。Enter / Escape の意味づけ(適用 or 閉じる)は
//   親が onKeyDown で渡します。
// 追加(ime-fix): input イベントが IME 変換中(isComposing)かを判定します。React の onChange の
//   nativeEvent は input イベント(InputEvent)で、変換中の 1 打鍵ごとに isComposing=true で届きます。
//   変換中は draft(表示)だけ更新し、記述子の dispatch は compositionend まで保留します
//   (変換中の文字で絞り込み / onStateChange が走らないようにするため)。
const isComposingChangeEvent = (event: ChangeEvent<HTMLInputElement>): boolean =>
  (event.nativeEvent as Partial<InputEvent>).isComposing === true;

// 変換中は commit: false 付き、それ以外は従来どおり draft だけ(第 2 引数なし)で通知します。
const notifyDraftChange = <D,>(
  onDraftChange: (draft: D, options?: ConditionDraftChangeOptions) => void,
  draft: D,
  event: ChangeEvent<HTMLInputElement>,
): void => {
  if (isComposingChangeEvent(event)) {
    onDraftChange(draft, { commit: false });
    return;
  }
  onDraftChange(draft);
};

type NumberConditionEditorProps = {
  // 追加(1.17.0 / 2 つの条件): 出したときに条件の選択へフォーカスを置く(「＋ 条件を追加」で出した 2 つ目)。
  operatorAutoFocus?: boolean;
  draft: NumberFilterConditionDraft;
  // autofocus 対象(controller の textInputRef)。値入力なしの演算子では未割り当てになります。
  valueInputRef: RefObject<HTMLInputElement | null>;
  onDraftChange: (
    draft: NumberFilterConditionDraft,
    options?: ConditionDraftChangeOptions,
  ) => void;
  onKeyDown: (
    event: KeyboardEvent<HTMLSelectElement | HTMLInputElement>,
  ) => void;
};

function NumberConditionEditor({
  draft,
  valueInputRef,
  onDraftChange,
  onKeyDown,
  operatorAutoFocus,
}: NumberConditionEditorProps) {
  const texts = usePopupLocaleText();
  const operandCount = numberFilterOperandCount(draft.operator);
  return (
    <>
      <select
        value={draft.operator}
        onChange={(event) =>
          onDraftChange({
            ...draft,
            operator: event.target.value as NumberFilterOperator,
          })
        }
        onKeyDown={onKeyDown}
        className="ssg-filter-select"
        aria-label={texts.filterOperator}
        // 追加(1.17.0): 押した「＋ 条件を追加」の代わりに、出た 2 つ目の条件へ移します。
        autoFocus={operatorAutoFocus}
      >
        {NUMBER_FILTER_OPERATOR_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {texts[option.labelKey]}
          </option>
        ))}
      </select>
      {operandCount > 0 ? (
        <div className="ssg-filter-cond-values">
          {/* 注記: type="number" ではなく text + inputMode を使います(controller の
              autofocus が setSelectionRange を呼ぶため。number input は例外を投げます)。
              数値化は commit 時の parse(buildParsedNumberFilterFromDraft)の責務です。 */}
          <input
            ref={valueInputRef}
            type="text"
            inputMode="decimal"
            value={draft.value1}
            onChange={(event) =>
              notifyDraftChange(
                onDraftChange,
                { ...draft, value1: event.target.value },
                event,
              )
            }
            // 追加(ime-fix): 変換確定時に確定文字列で commit します(変換中は上の onChange が保留)。
            onCompositionEnd={(event) =>
              onDraftChange({ ...draft, value1: event.currentTarget.value })
            }
            onKeyDown={onKeyDown}
            placeholder={operandCount === 2 ? texts.filterMin : texts.filterValuePlaceholder}
            className="ssg-filter-input"
            aria-label={operandCount === 2 ? texts.filterMin : texts.filterValue}
          />
          {operandCount === 2 && (
            <>
              <span className="ssg-filter-cond-tilde">{texts.filterRangeSeparator}</span>
              <input
                type="text"
                inputMode="decimal"
                value={draft.value2}
                onChange={(event) =>
                  notifyDraftChange(
                    onDraftChange,
                    { ...draft, value2: event.target.value },
                    event,
                  )
                }
                onCompositionEnd={(event) =>
                  onDraftChange({ ...draft, value2: event.currentTarget.value })
                }
                onKeyDown={onKeyDown}
                placeholder={texts.filterMax}
                className="ssg-filter-input"
                aria-label={texts.filterMax}
              />
            </>
          )}
        </div>
      ) : (
        <div className="ssg-filter-meta">{texts.filterNoValue}</div>
      )}
    </>
  );
}

// ── text 条件エディタ(filter-ext C) ────────────────────
// 追加(filter-ext C): 演算子セレクト + テキスト入力(0〜1 個)です。textSet の条件セクションが
//   使います(数値版 NumberConditionEditor と同型。値入力は最大 1 個なので範囲行はありません)。
type TextConditionEditorProps = {
  // 追加(1.17.0 / 2 つの条件): 出したときに条件の選択へフォーカスを置く(「＋ 条件を追加」で出した 2 つ目)。
  operatorAutoFocus?: boolean;
  draft: TextFilterConditionDraft;
  valueInputRef: RefObject<HTMLInputElement | null>;
  onDraftChange: (
    draft: TextFilterConditionDraft,
    options?: ConditionDraftChangeOptions,
  ) => void;
  onKeyDown: (
    event: KeyboardEvent<HTMLSelectElement | HTMLInputElement>,
  ) => void;
};

function TextConditionEditor({
  draft,
  valueInputRef,
  onDraftChange,
  onKeyDown,
  operatorAutoFocus,
}: TextConditionEditorProps) {
  const texts = usePopupLocaleText();
  const operandCount = textFilterOperandCount(draft.operator);
  return (
    <>
      <select
        value={draft.operator}
        onChange={(event) =>
          onDraftChange({
            ...draft,
            operator: event.target.value as TextFilterOperator,
          })
        }
        onKeyDown={onKeyDown}
        className="ssg-filter-select"
        aria-label={texts.filterOperator}
        // 追加(1.17.0): 押した「＋ 条件を追加」の代わりに、出た 2 つ目の条件へ移します。
        autoFocus={operatorAutoFocus}
      >
        {TEXT_FILTER_OPERATOR_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {texts[option.labelKey]}
          </option>
        ))}
      </select>
      {operandCount > 0 ? (
        <div className="ssg-filter-cond-values">
          <input
            ref={valueInputRef}
            type="text"
            value={draft.value}
            onChange={(event) =>
              notifyDraftChange(
                onDraftChange,
                { ...draft, value: event.target.value },
                event,
              )
            }
            // 追加(ime-fix): 変換確定時に確定文字列で commit します(変換中は上の onChange が保留)。
            onCompositionEnd={(event) =>
              onDraftChange({ ...draft, value: event.currentTarget.value })
            }
            onKeyDown={onKeyDown}
            placeholder={texts.filterValuePlaceholder}
            className="ssg-filter-input"
            aria-label={texts.filterValue}
          />
        </div>
      ) : (
        <div className="ssg-filter-meta">{texts.filterNoValue}</div>
      )}
    </>
  );
}

// ── 日付条件エディタ(filter-ext D) ─────────────────────
// 追加(filter-ext D): 演算子セレクト + <input type="date">(0〜2 個)+ 相対プリセットチップ
//   (今日 / 今月 / 過去 30 日)です。プリセット選択中は演算子・値より優先され(値入力は
//   非表示)、演算子や値を編集するとプリセットは解除されます。プリセットは相対のまま
//   保存され、フィルター評価のたびに解決されます(合意済み仕様)。
type DateConditionEditorProps = {
  // 追加(1.17.0 / 2 つの条件): 出したときに条件の選択へフォーカスを置く(「＋ 条件を追加」で出した 2 つ目)。
  operatorAutoFocus?: boolean;
  draft: DateFilterConditionDraft;
  valueInputRef: RefObject<HTMLInputElement | null>;
  onDraftChange: (draft: DateFilterConditionDraft) => void;
  onKeyDown: (
    event: KeyboardEvent<HTMLSelectElement | HTMLInputElement>,
  ) => void;
  // 追加(preset-opt): チップ構成です(正規化済み。空配列ならチップ行を描画しません)。
  presets: readonly NormalizedDateFilterPreset[];
  // 追加(date-input): 日付入力の差し替えスロットです(未指定は内製 FilterDateField)。
  renderDateInput?: ColumnFilterDateInputRenderer;
  // 追加(date-picker B): 内製フィールドの Escape(カレンダー非表示時)を popover close へ
  //   配線します(ネイティブ input 時代の Escape 挙動の踏襲)。
  onRequestClose: () => void;
};

function DateConditionEditor({
  draft,
  valueInputRef,
  onDraftChange,
  onKeyDown,
  operatorAutoFocus,
  presets,
  renderDateInput,
  onRequestClose,
}: DateConditionEditorProps) {
  const texts = usePopupLocaleText();
  const operandCount =
    draft.preset !== null ? 0 : dateFilterOperandCount(draft.operator);

  // 追加(date-input): スロット経由の値変更です。string | Date | null を 'YYYY-MM-DD' / '' へ
  //   正規化して draft へ反映します(ネイティブ input と同じくプリセットは解除)。
  const handleSlotChange = (
    key: 'value1' | 'value2',
    value: string | Date | null,
  ) => {
    onDraftChange({
      ...draft,
      [key]: normalizeFilterDateInputValue(value),
      preset: null,
    });
  };

  return (
    <>
      <select
        value={draft.operator}
        onChange={(event) =>
          onDraftChange({
            ...draft,
            operator: event.target.value as DateFilterOperator,
            preset: null,
          })
        }
        onKeyDown={onKeyDown}
        className="ssg-filter-select"
        aria-label={texts.filterOperator}
        // 追加(1.17.0): 押した「＋ 条件を追加」の代わりに、出た 2 つ目の条件へ移します。
        autoFocus={operatorAutoFocus}
      >
        {DATE_FILTER_OPERATOR_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {texts[option.labelKey]}
          </option>
        ))}
      </select>
      {operandCount > 0 ? (
        <div className="ssg-filter-cond-values">
          {/* 変更(date-input): スロット指定時は利用側コンポーネント(Mantine DatePickerInput 等)を
              描画します。値の正規化は handleSlotChange。
              変更(date-picker B): 既定はネイティブ <input type="date"> に代わり内製
              FilterDateField(自由入力 + ドリルアップカレンダー)です。確定値は同じ
              'YYYY-MM-DD' / '' のため、draft / 評価系への影響はありません。 */}
          {renderDateInput ? (
            renderDateInput({
              value: draft.value1,
              onChange: (value) => handleSlotChange('value1', value),
              ariaLabel: operandCount === 2 ? texts.filterStartDate : texts.filterDate,
              slot: operandCount === 2 ? 'from' : 'single',
            })
          ) : (
            <FilterDateField
              value={draft.value1}
              onCommit={(value) =>
                onDraftChange({ ...draft, value1: value, preset: null })
              }
              ariaLabel={operandCount === 2 ? texts.filterStartDate : texts.filterDate}
              inputRef={valueInputRef}
              onRequestClose={onRequestClose}
            />
          )}
          {operandCount === 2 && (
            <>
              <span className="ssg-filter-cond-tilde">{texts.filterRangeSeparator}</span>
              {renderDateInput ? (
                renderDateInput({
                  value: draft.value2,
                  onChange: (value) => handleSlotChange('value2', value),
                  ariaLabel: texts.filterEndDate,
                  slot: 'to',
                })
              ) : (
                <FilterDateField
                  value={draft.value2}
                  onCommit={(value) =>
                    onDraftChange({ ...draft, value2: value, preset: null })
                  }
                  ariaLabel={texts.filterEndDate}
                  onRequestClose={onRequestClose}
                  align="right"
                />
              )}
            </>
          )}
        </div>
      ) : draft.preset === null ? (
        <div className="ssg-filter-meta">{texts.filterNoValue}</div>
      ) : null}
      {/* 変更(preset-opt): チップは列ごとの構成(dateFilterPresets)から描画します。
          空構成(false / [])ではチップ行そのものを出しません(オプトアウト)。 */}
      {presets.length > 0 && (
        <div className="ssg-filter-presets">
          {presets.map((option) => (
            <button
              key={option.id}
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                // 同じチップの再クリックは解除(トグル)です。
                onDraftChange({
                  ...draft,
                  preset: draft.preset === option.id ? null : option.id,
                });
                // 追加(1.3.0 / S5-02): プリセットにすると日付の入力欄が消える(フォーカスがあれば body へ落ちる)ので、チップへ置く。
                keepFocusAfterPress(event.currentTarget);
              }}
              onKeyDown={(event) => {
                stopButtonKeyPropagation(event);
                // 追加(audit V-02): pointerdown 専用だったためキーボード(Enter / Space)で押せなかった。
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onDraftChange({
                    ...draft,
                    preset: draft.preset === option.id ? null : option.id,
                  });
                }
              }}
              className={cx(
                'ssg-filter-preset-chip',
                draft.preset === option.id && 'ssg-filter-preset-chip--active',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// ── 2 つ目の条件(1.17.0 / filterConditions: 2) ───────────
// 追加(1.17.0 / 2 つの条件): 1 つ目の条件の下に置く「＋ 条件を追加」と、2 つ目の条件(つなぎの「かつ / または」+ 1 つ目と同じ
//   種類の条件の欄 + 右の × で消す)です。下書きと適用は親(engine/filterPopoverCommands)が持ちます。
type SecondConditionSectionProps = {
  kind: FilterConditionEditorKind;
  second: FilterSecondConditionDraft | null;
  // 「＋ 条件を追加」を出すか(列の条件の数が 2)。
  canAdd: boolean;
  onAdd: () => void;
  onChange: (second: FilterSecondConditionDraft, options?: ConditionDraftChangeOptions) => void;
  onRemove: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLSelectElement | HTMLInputElement>) => void;
  presets: readonly NormalizedDateFilterPreset[];
  renderDateInput?: ColumnFilterDateInputRenderer;
  onRequestClose: () => void;
};

// ポップオーバーの中のボタン(押してもフォーカスを動かさず、Enter / Space でも押せる)。
const pressHandlers = (onPress: (target: HTMLElement) => void) => ({
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    onPress(event.currentTarget);
  },
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
    stopButtonKeyPropagation(event);
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onPress(event.currentTarget);
    }
  },
});

function SecondConditionSection({
  kind,
  second,
  canAdd,
  onAdd,
  onChange,
  onRemove,
  onKeyDown,
  presets,
  renderDateInput,
  onRequestClose,
}: SecondConditionSectionProps) {
  const texts = usePopupLocaleText();
  const secondValueInputRef = useRef<HTMLInputElement | null>(null);
  // 「＋ 条件を追加」で出したときだけ、出た条件の選択へフォーカスを移します(開いたときに記述子から出す 2 つ目では移さない)。
  const [justAdded, setJustAdded] = useState(false);
  const panelOf = (target: HTMLElement) => target.closest<HTMLElement>('.ssg-filter-popover');
  if (second === null) {
    return canAdd ? (
      <button
        type="button"
        {...pressHandlers(() => {
          setJustAdded(true);
          onAdd();
        })}
        className="ssg-filter-add-cond"
      >
        {texts.filterAddCondition}
      </button>
    ) : null;
  }
  const editor =
    kind === 'number' ? (
      <NumberConditionEditor
        draft={second.number ?? DEFAULT_NUMBER_FILTER_DRAFT}
        valueInputRef={secondValueInputRef}
        onDraftChange={(draft, options) => onChange({ ...second, number: draft }, options)}
        onKeyDown={onKeyDown}
        operatorAutoFocus={justAdded}
      />
    ) : kind === 'text' ? (
      <TextConditionEditor
        draft={second.text ?? DEFAULT_TEXT_FILTER_DRAFT}
        valueInputRef={secondValueInputRef}
        onDraftChange={(draft, options) => onChange({ ...second, text: draft }, options)}
        onKeyDown={onKeyDown}
        operatorAutoFocus={justAdded}
      />
    ) : (
      <DateConditionEditor
        draft={second.date ?? DEFAULT_DATE_FILTER_DRAFT}
        valueInputRef={secondValueInputRef}
        onDraftChange={(draft) => onChange({ ...second, date: draft })}
        onKeyDown={onKeyDown}
        operatorAutoFocus={justAdded}
        presets={presets}
        renderDateInput={renderDateInput}
        onRequestClose={onRequestClose}
      />
    );
  return (
    <div className="ssg-filter-second" role="group" aria-label={texts.filterSecondCondition}>
      <div className="ssg-filter-second-head">
        <div className="ssg-filter-join" role="group" aria-label={texts.filterJoin}>
          {(['and', 'or'] as const).map((join) => (
            <button
              key={join}
              type="button"
              {...pressHandlers(() => {
                if (second.join !== join) {
                  onChange({ ...second, join });
                }
              })}
              className={cx('ssg-filter-join-btn', second.join === join && 'ssg-filter-join-btn--active')}
              aria-pressed={second.join === join}
            >
              {join === 'and' ? texts.filterJoinAnd : texts.filterJoinOr}
            </button>
          ))}
        </div>
        <button
          type="button"
          {...pressHandlers((target) => {
            const panel = panelOf(target);
            setJustAdded(false);
            onRemove();
            // 消した後は「＋ 条件を追加」(無ければパネル)へフォーカスを置きます(押したボタンが消えて body へ落ちないように)。
            if (panel !== null) {
              requestAnimationFrame(() => {
                const active = panel.ownerDocument.activeElement;
                if (active === null || active === panel.ownerDocument.body || !panel.contains(active)) {
                  (panel.querySelector<HTMLElement>('.ssg-filter-add-cond') ?? panel).focus({ preventScroll: true });
                }
              });
            }
          })}
          className="ssg-filter-second-remove"
          aria-label={texts.filterRemoveCondition}
          title={texts.filterRemoveCondition}
        >
          ×
        </button>
      </div>
      {editor}
    </div>
  );
}

// ── dateSet の年月日ツリー本体(filter-ext D) ───────────
// 追加(filter-ext D): SetFilterBody のフラット一覧に代わる 3 階層ツリーです(日付は
//   ユニーク値が行数に比例するため。Excel と同じ構造)。検索中はフラット表示に切り替え、
//   一致関数・Enter 確定は SetFilterBody と共有します。親(年 / 月)は 3 状態チェックで、
//   トグルは配下リーフの一括選択 / 解除(onSelectAllChange の明示スコープ)として通知します。
type DateSetFilterBodyProps = {
  // 正規化済み日付キー候補です(normalizeDateSetOptions 済み・条件絞り後)。
  options: ColumnFilterPopoverOption[];
  setSelection: ColumnFilterSetSelection | null;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onValueToggle: (value: string) => void;
  onSelectAllChange: (scope: 'all' | string[], nextSelected: boolean) => void;
  onReplaceSelection: (values: string[]) => void;
  onRequestClose: () => void;
  isServerSide: boolean;
  // 追加(async-options): 候補が打ち切られている(メタ行に「先頭のみ」の注記)。
  truncated?: boolean;
};

function DateSetFilterBody({
  options,
  setSelection,
  searchInputRef,
  onValueToggle,
  onSelectAllChange,
  onReplaceSelection,
  onRequestClose,
  isServerSide,
  truncated = false,
}: DateSetFilterBodyProps) {
  const texts = usePopupLocaleText();
  const [searchText, setSearchText] = useState('');
  const deferredSearchText = useDeferredValue(searchText);
  // 展開状態(年 / 月ノードのキー集合)。既定は全て畳み(年のみ表示)です。
  const [expandedKeys, setExpandedKeys] = useState<ReadonlySet<string>>(
    () => new Set<string>(),
  );

  const isSearching = deferredSearchText.trim().length > 0;
  const searchOptions = useMemo(() => withDisplayBlankLabel(options, texts.blank), [options, texts.blank]);
  const flatMatches = useMemo(
    () => filterSetOptionsBySearch(searchOptions, deferredSearchText),
    [searchOptions, deferredSearchText],
  );
  const treeRows = useMemo(
    () => buildDateTreeRows(options, expandedKeys, texts),
    [options, expandedKeys, texts],
  );

  const listScrollRef = useRef<HTMLDivElement | null>(null);
  const rowCount = isSearching ? flatMatches.length : treeRows.length;
  // 追加(1.2.0 / L-12): 行の高さ(タッチが主の端末では 40px)。
  const [optionRowHeight] = useState(resolveSetFilterOptionRowHeight);
  const rowVirtualizer = useVirtualizerCore({
    count: rowCount,
    getScrollElement: () => listScrollRef.current,
    estimateSize: () => optionRowHeight,
    overscan: 10,
  });

  // (すべて選択) の 3 状態(対象 = 検索中は一致リーフ / 非検索は全リーフ)。
  const selectAllScopeValues = useMemo(
    () =>
      (isSearching ? flatMatches : options).map((option) => option.value),
    [isSearching, flatMatches, options],
  );
  const selectAllSelectedCount = useMemo(() => {
    let count = 0;
    for (const value of selectAllScopeValues) {
      if (isSetValueSelected(setSelection, value)) {
        count += 1;
      }
    }
    return count;
  }, [selectAllScopeValues, setSelection]);
  const isAllVisibleSelected =
    selectAllScopeValues.length > 0 &&
    selectAllSelectedCount === selectAllScopeValues.length;
  const isSomeVisibleSelected =
    selectAllSelectedCount > 0 && !isAllVisibleSelected;

  // 選択中メタ(SetFilterBody と同じ規則: 候補内の選択数を数えます)。
  const optionValueSet = useMemo(
    () => new Set(options.map((option) => option.value)),
    [options],
  );
  const totalSelectedCount = useMemo(() => {
    if (setSelection === null) {
      return options.length;
    }
    let inListCount = 0;
    for (const value of setSelection.values) {
      if (optionValueSet.has(value)) {
        inListCount += 1;
      }
    }
    return setSelection.mode === 'include'
      ? inListCount
      : options.length - inListCount;
  }, [setSelection, optionValueSet, options.length]);

  const toggleExpanded = (key: string) => {
    setExpandedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // group(年 / 月)行の 3 状態と一括トグルです(配下リーフ基準)。
  const countSelectedLeaves = (leafKeys: string[]): number => {
    let count = 0;
    for (const key of leafKeys) {
      if (isSetValueSelected(setSelection, key)) {
        count += 1;
      }
    }
    return count;
  };

  // 追加(1.0.2 / 2026-11-09 実アプリの総点検 G-11): 木の行のチェックの切り替え(チェックボックスと、行の文字 / 余白の
  //   クリックで共通)。リーフはその値、親は配下リーフの一括トグル(全選択なら解除 / それ以外は全選択)。
  const toggleTreeRow = (row: DateTreeRow) => {
    if (row.type === 'leaf') {
      onValueToggle(row.key);
      return;
    }
    const checked = row.leafKeys.length > 0 && countSelectedLeaves(row.leafKeys) === row.leafKeys.length;
    onSelectAllChange(row.leafKeys, !checked);
  };

  const renderTreeRow = (row: DateTreeRow) => {
    const selectedLeafCount = countSelectedLeaves(row.leafKeys);
    const isChecked =
      row.leafKeys.length > 0 && selectedLeafCount === row.leafKeys.length;
    const isIndeterminate = selectedLeafCount > 0 && !isChecked;
    return (
      <>
        {row.type === 'group' ? (
          <button
            type="button"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              toggleExpanded(row.key);
            }}
            onKeyDown={(event) => {
              stopButtonKeyPropagation(event);
              // 追加(audit V-02): キーボード(Enter / Space)でも開閉できるようにする。
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                toggleExpanded(row.key);
              }
            }}
            className="ssg-filter-tree-toggle"
            aria-label={row.expanded ? texts.treeCollapse : texts.treeExpand}
          >
            {row.expanded ? '▾' : '▸'}
          </button>
        ) : (
          <span className="ssg-filter-tree-toggle ssg-filter-tree-toggle--placeholder" />
        )}
        <input
          type="checkbox"
          checked={isChecked}
          ref={(element) => {
            if (element) {
              element.indeterminate = isIndeterminate;
            }
          }}
          // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-34): 木の行は label で包まない(開閉ボタンを含む)ので、名前を付けます。
          aria-label={displayOptionLabel(row.key, row.label, texts.blank)}
          onChange={() => toggleTreeRow(row)}
        />
        <span className="ssg-filter-option-label">{displayOptionLabel(row.key, row.label, texts.blank)}</span>
      </>
    );
  };

  return (
    <>
      <input
        ref={searchInputRef}
        type="text"
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') {
            event.preventDefault();
            onRequestClose();
          }
          // 検索 Enter 確定(SetFilterBody と同じ規則。IME 変換確定ガード付き)。
          if (event.key === 'Enter') {
            if (isImeComposingKeyEvent(event.nativeEvent)) {
              return;
            }
            event.preventDefault();
            const action = resolveSetFilterEnterAction(searchOptions, searchText);
            if (action.kind === 'none') {
              return;
            }
            if (action.kind === 'replace') {
              onReplaceSelection(action.values);
            }
            onRequestClose();
          }
        }}
        placeholder={texts.filterSearchPlaceholder}
        // 追加(1.0.1 / AP-32): 読み上げの名前(これまでは placeholder だけ)。
        aria-label={texts.filterSearchPlaceholder}
        className="ssg-filter-input"
      />

      <label className="ssg-filter-selectall">
        <input
          type="checkbox"
          checked={isAllVisibleSelected}
          ref={(element) => {
            if (element) {
              element.indeterminate = isSomeVisibleSelected;
            }
          }}
          onChange={() =>
            onSelectAllChange(selectAllScopeValues, !isAllVisibleSelected)
          }
        />
        <span className="ssg-filter-selectall-label">
          {isSearching ? texts.filterSelectAllResults : texts.filterSelectAll}
        </span>
      </label>

      <div ref={listScrollRef} className="ssg-filter-list">
        {rowCount === 0 ? (
          <div className="ssg-filter-empty">
            {options.length === 0
              ? isServerSide
                ? texts.filterNoOptionsSource
                : texts.noOptions
              : texts.filterNoMatches}
          </div>
        ) : (
          <div
            className="ssg-filter-virt"
            style={{ height: rowVirtualizer.getTotalSize() }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualItem) => {
              if (isSearching) {
                const option = flatMatches[virtualItem.index];
                if (!option) {
                  return null;
                }
                return (
                  <label
                    key={option.value}
                    className="ssg-filter-option"
                    style={{
                      transform: `translateY(${virtualItem.start}px)`,
                      height: virtualItem.size,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isSetValueSelected(setSelection, option.value)}
                      onChange={() => onValueToggle(option.value)}
                    />
                    <span className="ssg-filter-option-label">
                      {displayOptionLabel(option.value, option.label, texts.blank)}
                    </span>
                  </label>
                );
              }
              const row = treeRows[virtualItem.index];
              if (!row) {
                return null;
              }
              return (
                // 変更(1.0.2 / G-11): 行の文字(「2 日」「11 月」)や余白を押してもチェックを切り替えます(set の一覧は行全体が
                //   label で、文字を押しても切り替わるのにそろえる)。開閉ボタンとチェックボックスそのものは除く。
                <div
                  key={row.key}
                  className="ssg-filter-option"
                  style={{
                    transform: `translateY(${virtualItem.start}px)`,
                    height: virtualItem.size,
                    paddingLeft: 8 + row.depth * 16,
                  }}
                  onClick={(event) => {
                    const target = event.target as Element;
                    if (target.closest('button, input')) {
                      return;
                    }
                    toggleTreeRow(row);
                  }}
                >
                  {renderTreeRow(row)}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="ssg-filter-meta">
        {formatLocaleText(texts.filterSelectedCount, { selected: totalSelectedCount, total: options.length })}
        {isSearching ? formatLocaleText(texts.filterShownCount, { count: flatMatches.length }) : ''}
        {truncated && <TruncatedNote />}
      </div>
    </>
  );
}

// ── 複合フィルター(条件 AND 選択)の共通レイアウト(filter-ext B/C/D) ──
// 追加(filter-ext C): numberSet / textSet / dateSet が共有するセクション構造です
//   (条件ヘッダ + エディタ + 区切り + 値ヘッダ + Set 本体 + サマリー)。
//   条件エディタと Set 本体(フラット一覧 / 日付ツリー)が型ごとに異なるため、
//   エディタは ReactNode、Set 本体は children で受けます。
type ComboFilterLayoutProps = {
  conditionEditor: ReactNode;
  conditionActive: boolean;
  onConditionClear: () => void;
  // 条件絞り後の候補です(候補連動 §2.3。conditionActive で「一致 / 全」表示を切替)。
  options: ColumnFilterPopoverOption[];
  setSelection: ColumnFilterSetSelection | null;
  onSelectionClear: () => void;
  summaryText: string;
  children: ReactNode;
  // 追加(async-options): 候補の取得中 / 失敗時に「一致 N 件 / 全 N 件」の代わりに出す文言。
  optionsMeta?: string;
};

// 追加(async-options): 候補の取得中 / 失敗の本体です(Set 一覧の位置に表示)。複合列では条件エディタは
//   そのまま使えます(条件は候補に依存しないため)。失敗時は「再試行」で同じ列を取り直します。
function OptionsPendingBody({
  status,
  errorMessage,
  onRetry,
}: {
  status: 'loading' | 'error';
  errorMessage?: string;
  onRetry?: () => void;
}) {
  const texts = usePopupLocaleText();
  if (status === 'loading') {
    return <div className="ssg-filter-collecting">{texts.filterOptionsLoading}</div>;
  }
  return (
    <div className="ssg-filter-error" role="alert">
      <div>{texts.filterOptionsFailed}</div>
      {errorMessage ? (
        <div className="ssg-filter-error-detail" title={errorMessage}>
          {errorMessage}
        </div>
      ) : null}
      {onRetry ? (
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRetry();
          }}
          onKeyDown={(event) => {
            stopButtonKeyPropagation(event);
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onRetry();
            }
          }}
          className="ssg-filter-btn-secondary"
        >
          {texts.retry}
        </button>
      ) : null}
    </div>
  );
}

// 追加(async-options): 候補打ち切りの注記(メタ行の末尾)。
function TruncatedNote() {
  const texts = usePopupLocaleText();
  return <span className="ssg-filter-truncated">{texts.filterOptionsTruncated}</span>;
}

function ComboFilterLayout({
  conditionEditor,
  conditionActive,
  onConditionClear,
  options,
  setSelection,
  onSelectionClear,
  summaryText,
  children,
  optionsMeta,
}: ComboFilterLayoutProps) {
  const texts = usePopupLocaleText();
  return (
    <>
      <div className="ssg-filter-sec-head">
        <span className="ssg-filter-sec-label">{texts.filterConditionSection}</span>
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onConditionClear();
          }}
          onKeyDown={(event) => {
            stopButtonKeyPropagation(event);
            // 追加(audit V-02): キーボード(Enter / Space)でも押せるようにする。
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onConditionClear();
            }
          }}
          className="ssg-filter-sec-clear"
          disabled={!conditionActive}
        >
          {texts.clear}
        </button>
      </div>
      {conditionEditor}
      <div className="ssg-filter-sep" />
      <div className="ssg-filter-sec-head">
        <span className="ssg-filter-sec-label">{texts.filterValuesSection}</span>
        <span className="ssg-filter-sec-meta">
          {optionsMeta ??
            formatLocaleText(conditionActive ? texts.filterMatchCount : texts.filterTotalCount, { count: options.length })}
        </span>
        <button
          type="button"
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onSelectionClear();
          }}
          onKeyDown={(event) => {
            stopButtonKeyPropagation(event);
            // 追加(audit V-02): キーボード(Enter / Space)でも押せるようにする。
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onSelectionClear();
            }
          }}
          className="ssg-filter-sec-clear"
          disabled={setSelection === null}
        >
          {texts.clear}
        </button>
      </div>
      {children}
      <div className="ssg-filter-summary">🔽 {summaryText}</div>
    </>
  );
}

// 追加: 列フィルター popover の view component です。
export function ColumnFilterPopover({
  isOpen,
  themeClassName,
  popoverSlot,
  title,
  filterType,
  draftValue,
  numberConditionDraft,
  onNumberConditionDraftChange,
  textConditionDraft,
  onTextConditionDraftChange,
  dateConditionDraft,
  onDateConditionDraftChange,
  datePresets,
  renderDateInput,
  onComboConditionClear,
  onComboSelectionClear,
  comboSummaryText,
  currentValueText,
  layout,
  selectOptions,
  optionsStatus,
  optionsProgress,
  optionsTruncated = false,
  optionsErrorMessage,
  onOptionsRetry,
  setSelection,
  popoverRef,
  textInputRef,
  selectRef,
  onRequestClose,
  onDraftChange,
  onApply,
  onClear,
  onSetValueToggle,
  onSetSelectAllChange,
  onSetClear,
  onSetReplaceSelection,
  filterConditions = 1,
  secondConditionDraft = null,
  onSecondConditionAdd,
  onSecondConditionChange,
  onSecondConditionRemove,
  isServerSide = false,
}: ColumnFilterPopoverProps) {
  const texts = usePopupLocaleText();
  // 追加(filter-ext B/C): 複合(numberSet / textSet / dateSet)の検索ボックス用ローカル ref です。
  //   複合では controller の textInputRef(autofocus 対象)を条件の値入力へ割り当てるため、
  //   Set 本体の検索ボックスにはこちらを渡します(early return より前に置くこと)。
  const comboSearchInputRef = useRef<HTMLInputElement | null>(null);
  // 追加(filter-ext D): 相対プリセットの候補絞り(表示)用の解決基準時刻です。マウント時に
  //   1 回だけ確保します(表示用途のみ。行の判定本体は filtering 側が再計算のたびに解決します)。
  // 変更(1.3.0 / S8-03): 日付の条件が相対の期間の間は日付の変わり目を見張り、開いたまま 0 時をまたいだら新しい日で
  //   絞り直します(core controllers/dateRolloverStore + logic/dateFilterCondition の resolveComboReferenceDate)。
  const [comboOpenedAt] = useState(() => new Date());
  const [comboDateRollover] = useState(createDateRolloverStore);
  useControllerLifecycle(comboDateRollover, {
    active: isOpen && filterType === 'dateSet' && (dateConditionDraft?.preset ?? null) !== null,
  });
  const comboDateKey = useSyncExternalStore(
    comboDateRollover.subscribe,
    comboDateRollover.getSnapshot,
    comboDateRollover.getSnapshot,
  );
  const comboNow = resolveComboReferenceDate(comboOpenedAt, comboDateKey);
  // 追加(DevBI の報告): 表で決まったトークン(--ssg-*)をポップオーバーへ写します(body 直下のため継承で届かない)。
  usePortalTokens(popoverRef, isOpen && layout !== null, themeClassName, { layout });
  // 追加(1.1.0 / AP-07): 描く場所(既定はグリッドを囲むダイアログの中、無ければ body)。
  const popupContainer = usePopupContainer(isOpen && layout !== null);

  if (typeof document === 'undefined' || !isOpen || !layout || !popupContainer) {
    return null;
  }

  const wrapperStyle: CSSProperties = {
    top: layout.top,
    left: layout.left,
    width: layout.width,
    // 追加(FIT-1): viewport 内へ収める上限です(未指定は従来どおり内容なり)。
    maxHeight: layout.maxHeight,
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // 追加: portal 内 keyboard イベントを React ツリー上の parent へ流しません。
    // 変更(SF-ENTER fix): capture 相(onKeyDownCapture)→ bubble 相(onKeyDown)へ変更します。
    // 変更理由: React 合成イベントで capture 相の stopPropagation() はネイティブ伝播ごと
    //   停止するため、popover 内部要素の bubble 相 onKeyDown ── 検索ボックスの
    //   Enter 確定(SF-ENTER)/ Escape close / text フィルターの Enter 適用 ── が
    //   一切発火しませんでした(文字入力は input イベント経由のため絞り込みだけ動く)。
    //   bubble 相なら「内部要素のハンドラが先に処理 → 最後にここで外側(React ツリー上の
    //   grid root / App)への合成バブリングだけを遮断」となり、本来の意図を保てます。
    //   なお grid root 側の onKeyDown は popup 開放中 undefined にゲート済みのため、
    //   capture で先回りする必要はもともとありません。
    event.stopPropagation();
    // 追加(dogfood DF-05): パネルのどこにフォーカスがあっても Escape で閉じます(これまでは入力欄だけが Escape を扱い、
    //   一覧のチェックボックスやボタンにフォーカスがあると閉じませんでした)。中の部品が先に扱った Escape(日付の
    //   カレンダーを閉じる等。preventDefault 済み)と、IME の変換中の Escape は除きます。
    // 変更(1.0.1 / AP-17): グリッドが使う Escape はダイアログが閉じないよう先に preventDefault しているので、中の部品が扱ったかは
    //   isEscapePreventedInside で見ます。
    if (event.key === 'Escape' && !isEscapePreventedInside(event.nativeEvent) && !isImeComposingKeyEvent(event.nativeEvent)) {
      event.preventDefault();
      onRequestClose();
    }
  };

  // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-32): Tab はポップオーバーの中で回します(最後の次は先頭、先頭の前は最後)。
  //   これまでは最後のボタンの次でページの先頭へ出て、開いたまま残っていました(外へ出た後は Esc でも閉じない)。
  //   中の入力欄やボタンはキーの伝播を止めるので、capture 相で見ます(伝播は止めない)。
  const handleKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey || isImeComposingKeyEvent(event.nativeEvent)) {
      return;
    }
    const next = resolveFocusWrapTarget(
      event.currentTarget,
      event.target instanceof Element ? event.target : null,
      event.shiftKey,
    );
    if (next !== null) {
      event.preventDefault();
      next.focus();
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // 追加: popover 内 pointer 操作を外側へ伝播させません。
    event.stopPropagation();
  };

  const isSetFilter = filterType === 'set';
  const isNumberSetFilter = filterType === 'numberSet';
  const isTextSetFilter = filterType === 'textSet';
  const isDateSetFilter = filterType === 'dateSet';
  const isComboFilter = isNumberSetFilter || isTextSetFilter || isDateSetFilter;
  // 追加(filter-ext B/C): set / 複合は即時適用 UI(適用ボタンなし・フッターは
  //   クリア + 閉じる・現在値テキスト行なし)を共有します。
  const isImmediateFilter = isSetFilter || isComboFilter;
  // 追加(async-options): getFilterOptions からの取得中 / 失敗(rows 収集の 'collecting' とは別扱い)。
  const optionsPending = optionsStatus === 'loading' || optionsStatus === 'error';

  // 追加(filter-ext A/C/D): 条件 UI の draft です。draft は親(controller)管理ですが、
  //   万一 null が来ても表示が壊れないよう既定 draft でフォールバックします。
  const numberDraft = numberConditionDraft ?? DEFAULT_NUMBER_FILTER_DRAFT;
  const textDraft = textConditionDraft ?? DEFAULT_TEXT_FILTER_DRAFT;
  const dateDraft = dateConditionDraft ?? DEFAULT_DATE_FILTER_DRAFT;
  // 追加(preset-opt): プリセット構成です。未指定はビルトイン 3 種(従来挙動)。
  const resolvedDatePresets = datePresets ?? normalizeDateFilterPresets(undefined, texts);

  // 追加(filter-ext B/C/D): 候補連動(合意仕様 §2.3)── 条件 draft から parsed を合成し、
  //   Set 候補一覧を条件を満たす値だけに絞ります(条件なしは同一参照で素通し)。
  //   収集は全候補 1 回きり(collector)で、ここは表示時の軽量フィルタです。
  //   条件の型(数値 / テキスト / 日付)が違うため合成と絞りは kind 別に持ち、UI 判定
  //   (conditionActive)だけを共通化します。
  // 変更(1.17.0 / 2 つの条件): 2 つ目の条件があれば、2 つを合わせた条件で絞ります(1 つ目が空なら 2 つ目が 1 つ目)。
  const numberComboPair = isNumberSetFilter ? composeNumberConditions(numberDraft, secondConditionDraft) : null;
  const textComboPair = isTextSetFilter ? composeTextConditions(textDraft, secondConditionDraft) : null;
  const dateComboPair = isDateSetFilter ? composeDateConditions(dateDraft, secondConditionDraft) : null;
  const comboConditionActive =
    (numberComboPair?.condition ?? null) !== null ||
    (textComboPair?.condition ?? null) !== null ||
    (dateComboPair?.condition ?? null) !== null;
  const comboOptions = numberComboPair
    ? filterOptionsByNumberCondition(selectOptions, numberComboPair.condition, numberComboPair.second)
    : textComboPair
      ? filterOptionsByTextCondition(selectOptions, textComboPair.condition, textComboPair.second)
      : dateComboPair
        ? filterOptionsByDateCondition(
            selectOptions,
            dateComboPair.condition,
            comboNow,
            resolvedDatePresets,
            dateComboPair.second,
          )
        : selectOptions;

  // 追加(filter-ext A): number 条件 UI(演算子 select / 値 input)共通の keyboard 操作です
  //   (Enter = 適用 / Escape = 閉じる。text フィルター入力と同じ規則)。
  const handleConditionKeyDown = (
    event: KeyboardEvent<HTMLSelectElement | HTMLInputElement>,
  ) => {
    event.stopPropagation();
    // 追加(ime-fix): IME 変換中(isComposing)の Enter / Escape は変換の確定 / 取り消しなので、
    //   適用 / クローズには使いません(検索ボックス / セルエディタと同じガード)。
    if (isImeComposingKeyEvent(event.nativeEvent)) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      onApply();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      onRequestClose();
    }
  };

  // 追加(1.17.0 / 2 つの条件): 1 つ目の条件の下の「＋ 条件を追加」/ 2 つ目の条件。条件の欄のある列だけ(select / set / custom は無い)。
  //   text / date の列は条件の選択を出しているとき(textConditionDraft がある = 2 つの条件の列か「含む」以外の条件)だけ。
  const conditionKind: FilterConditionEditorKind | null =
    filterType === 'number' || isNumberSetFilter
      ? 'number'
      : isDateSetFilter
        ? 'date'
        : isTextSetFilter || ((filterType === 'text' || filterType === 'date') && textConditionDraft !== null)
          ? 'text'
          : null;
  const secondConditionSection =
    conditionKind !== null && onSecondConditionAdd && onSecondConditionChange && onSecondConditionRemove ? (
      <SecondConditionSection
        kind={conditionKind}
        second={secondConditionDraft}
        canAdd={filterConditions === 2}
        onAdd={onSecondConditionAdd}
        onChange={onSecondConditionChange}
        onRemove={onSecondConditionRemove}
        onKeyDown={handleConditionKeyDown}
        presets={resolvedDatePresets}
        renderDateInput={renderDateInput}
        onRequestClose={onRequestClose}
      />
    ) : null;

  // 変更(async-options): 複合列の条件エディタは通常表示と取得中 / 失敗表示で共有するため、ここで組み立てます。
  const comboFirstConditionEditor = isNumberSetFilter ? (
    <NumberConditionEditor
      draft={numberDraft}
      valueInputRef={textInputRef}
      onDraftChange={onNumberConditionDraftChange}
      onKeyDown={handleConditionKeyDown}
    />
  ) : isTextSetFilter ? (
    <TextConditionEditor
      draft={textDraft}
      valueInputRef={textInputRef}
      onDraftChange={onTextConditionDraftChange}
      onKeyDown={handleConditionKeyDown}
    />
  ) : (
    <DateConditionEditor
      draft={dateDraft}
      valueInputRef={textInputRef}
      onDraftChange={onDateConditionDraftChange}
      onKeyDown={handleConditionKeyDown}
      presets={resolvedDatePresets}
      renderDateInput={renderDateInput}
      onRequestClose={onRequestClose}
    />
  );
  const comboConditionEditor = (
    <>
      {comboFirstConditionEditor}
      {secondConditionSection}
    </>
  );

  return createPortal(
    <div
      ref={popoverRef}
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      onKeyDownCapture={handleKeyDownCapture}
      onPasteCapture={(event) => {
        // 追加: portal 内 paste も grid 側へ流しません。
        event.stopPropagation();
      }}
      className={cx('ssg-filter-popover', themeClassName, popoverSlot?.className)}
      style={{ ...popoverSlot?.style, ...wrapperStyle }}
      // 追加(1.0.1 / AP-32): 支援技術にダイアログとして伝え、見出しと同じ名前を付けます(モーダルではないので aria-modal は付けない)。
      role="dialog"
      aria-label={formatLocaleText(texts.filterTitle, { column: title })}
      // 追加(1.0.2 / L-10): タッチの端末では開いたときのフォーカスを入力欄ではなくここへ置きます(controller)。
      tabIndex={-1}
    >
      <div className="ssg-filter-title">{formatLocaleText(texts.filterTitle, { column: title })}</div>

      {(isImmediateFilter || filterType === 'select') &&
      optionsStatus === 'collecting' ? (
        // 追加(DS-4 #1): 大規模列(>閾値)の候補収集中です。universe 未確定のため操作 UI は出さず、
        //   進捗のみ表示します(収集完了 = ready で本来の set / select UI へ切り替わります)。
        // 変更(1.0.2 / 2026-11-09 実アプリの総点検 G-06): 複合列(numberSet / textSet / dateSet)は、条件の欄(dateSet の
        //   プリセットも)を出したまま、値の一覧の位置に進捗を出します(条件は候補に依存しない。getFilterOptions の取得中と
        //   同じ)。100 万行では数秒、条件も使えませんでした。
        isComboFilter ? (
          <ComboFilterLayout
            conditionEditor={comboConditionEditor}
            conditionActive={comboConditionActive}
            onConditionClear={onComboConditionClear}
            options={comboOptions}
            setSelection={setSelection}
            onSelectionClear={onComboSelectionClear}
            summaryText={comboSummaryText}
            optionsMeta={texts.filterOptionsLoadingShort}
          >
            <div className="ssg-filter-collecting">
              {formatLocaleText(texts.filterCollecting, { percent: Math.round(optionsProgress * 100) })}
            </div>
          </ComboFilterLayout>
        ) : (
          <div className="ssg-filter-collecting">
            {formatLocaleText(texts.filterCollecting, { percent: Math.round(optionsProgress * 100) })}
          </div>
        )
      ) : (isImmediateFilter || filterType === 'select') && optionsPending ? (
        // 追加(async-options): getFilterOptions からの取得中 / 失敗です。複合列は条件エディタを出したまま
        //   Set 一覧の位置に状態を表示し(条件は候補に依存しない)、set / select は本体全体を状態表示にします。
        isComboFilter ? (
          <ComboFilterLayout
            conditionEditor={comboConditionEditor}
            conditionActive={comboConditionActive}
            onConditionClear={onComboConditionClear}
            options={comboOptions}
            setSelection={setSelection}
            onSelectionClear={onComboSelectionClear}
            summaryText={comboSummaryText}
            optionsMeta={optionsStatus === 'loading' ? texts.filterOptionsLoadingShort : texts.filterOptionsFailedShort}
          >
            <OptionsPendingBody
              status={optionsStatus === 'loading' ? 'loading' : 'error'}
              errorMessage={optionsErrorMessage}
              onRetry={onOptionsRetry}
            />
          </ComboFilterLayout>
        ) : (
          <OptionsPendingBody
            status={optionsStatus === 'loading' ? 'loading' : 'error'}
            errorMessage={optionsErrorMessage}
            onRetry={onOptionsRetry}
          />
        )
      ) : isComboFilter ? (
        // 追加(filter-ext B/C/D): 条件 AND 選択の複合フィルターです。条件(述語)と値(Set)を
        //   縦に並べ、AND で結合します。チェック操作は即時適用・条件も編集で即時適用です。
        //   条件を適用すると値の候補が連動して絞られます(候補外の選択状態は破棄せず保持)。
        //   レイアウトは ComboFilterLayout(共有)。条件エディタと Set 本体
        //   (フラット一覧 / 日付ツリー)だけが型ごとに異なります。
        <ComboFilterLayout
          conditionEditor={comboConditionEditor}
          conditionActive={comboConditionActive}
          onConditionClear={onComboConditionClear}
          options={comboOptions}
          setSelection={setSelection}
          onSelectionClear={onComboSelectionClear}
          summaryText={comboSummaryText}
        >
          {isDateSetFilter ? (
            <DateSetFilterBody
              options={comboOptions}
              setSelection={setSelection}
              searchInputRef={comboSearchInputRef}
              onValueToggle={onSetValueToggle}
              onSelectAllChange={onSetSelectAllChange}
              onReplaceSelection={onSetReplaceSelection}
              onRequestClose={onRequestClose}
              isServerSide={isServerSide}
              truncated={optionsTruncated}
            />
          ) : (
            <SetFilterBody
              options={comboOptions}
              setSelection={setSelection}
              searchInputRef={comboSearchInputRef}
              onValueToggle={onSetValueToggle}
              onSelectAllChange={onSetSelectAllChange}
              onReplaceSelection={onSetReplaceSelection}
              onRequestClose={onRequestClose}
              isServerSide={isServerSide}
              selectAllUsesExplicitScope
              truncated={optionsTruncated}
            />
          )}
        </ComboFilterLayout>
      ) : isSetFilter ? (
        // 追加(12-A): AG Grid の Set Filter 相当 UI です(チェック操作は即時適用)。
        <SetFilterBody
          options={selectOptions}
          setSelection={setSelection}
          searchInputRef={textInputRef}
          onValueToggle={onSetValueToggle}
          onSelectAllChange={onSetSelectAllChange}
          onReplaceSelection={onSetReplaceSelection}
          onRequestClose={onRequestClose}
          isServerSide={isServerSide}
          truncated={optionsTruncated}
        />
      ) : filterType === 'number' ? (
        // 変更(filter-ext A): 旧「>=10 / 10..20」式テキスト入力を演算子セレクト + 値入力へ
        //   刷新します(保存形式 kind:'number' は不変)。演算子で値入力の個数が決まります
        //   (範囲 = 2 / 空白・空白でない = 0 / 他 = 1)。適用は従来どおりフッター / Enter です。
        // 変更(filter-ext B): エディタ本体は NumberConditionEditor へ抽出しました(numberSet と共有)。
        <>
          <NumberConditionEditor
            draft={numberDraft}
            valueInputRef={textInputRef}
            onDraftChange={onNumberConditionDraftChange}
            onKeyDown={handleConditionKeyDown}
          />
          {secondConditionSection}
        </>
      ) : (filterType === 'text' || filterType === 'date') && textConditionDraft !== null ? (
        // 追加(1.17.0 / 2 つの条件): 2 つの条件の列と「含む」以外の条件の列は、条件の選択 + 値(textSet の条件と同じ欄)。
        //   適用はフッター / Enter(今の text と同じ)。
        <>
          <TextConditionEditor
            draft={textDraft}
            valueInputRef={textInputRef}
            onDraftChange={onTextConditionDraftChange}
            onKeyDown={handleConditionKeyDown}
          />
          {secondConditionSection}
        </>
      ) : filterType === 'select' ? (
        <>
          <select
            ref={selectRef}
            value={draftValue}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              // 追加: select 内操作を grid 側へ伝播させません。
              event.stopPropagation();
              if (event.key === 'Enter') {
                event.preventDefault();
                onApply();
                return;
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                onRequestClose();
              }
            }}
            className="ssg-filter-select"
          >
            <option value="">{texts.filterAll}</option>
            {selectOptions.map((option) => (
              <option key={`${title}-${option.value}`} value={option.value}>
                {displayOptionLabel(option.value, option.label, texts.blank)}
              </option>
            ))}
          </select>
          <div className="ssg-filter-meta">
            {formatLocaleText(texts.filterOptionCount, { count: selectOptions.length })}
            {optionsTruncated && <TruncatedNote />}
          </div>
        </>
      ) : (
        // 変更(filter-ext A): number が専用分岐(演算子セレクト)へ独立したため、
        //   ここは text / date / custom の部分一致テキスト入力だけになりました。
        <>
          <input
            ref={textInputRef}
            type="text"
            value={draftValue}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              // 追加: filter input 内入力を grid 側へ伝播させません。
              event.stopPropagation();
              // 追加(ime-fix): IME 変換中の Enter / Escape は変換操作なので適用 / クローズしません。
              if (isImeComposingKeyEvent(event.nativeEvent)) {
                return;
              }
              if (event.key === 'Enter') {
                event.preventDefault();
                onApply();
                return;
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                onRequestClose();
              }
            }}
            placeholder={texts.filterTextPlaceholder}
            // 追加(1.0.1 / AP-32): 読み上げの名前(これまでは placeholder だけ)。
            aria-label={texts.filterTextPlaceholder}
            className="ssg-filter-input"
          />
          <div className="ssg-filter-meta ssg-filter-meta--ellipsis">
            {texts.filterTextHint}
          </div>
        </>
      )}

      {/* 変更(12-A): set フィルターは即時適用のため現在値テキスト行を出しません
          (選択件数カウンタを SetFilterBody 側で表示します)。
          変更(filter-ext B): numberSet も同様(複合サマリー行を上に表示済み)。 */}
      {!isImmediateFilter && (
        <div className="ssg-filter-meta ssg-filter-meta--ellipsis">
          {formatLocaleText(texts.filterCurrentValue, { value: currentValueText })}
        </div>
      )}

      <div className="ssg-filter-footer">
        {isImmediateFilter ? (
          // 変更(12-A): set フィルターは即時適用のため「適用」を持ちません。
          //             クリアは popover を閉じず全選択へ戻し、閉じるで終了します。
          <>
            <button
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onSetClear();
              }}
              onKeyDown={(event) => {
                // 追加: popover 内 button の key 操作を grid 側へ流しません。
                stopButtonKeyPropagation(event);
                // 追加(audit V-02): キーボード(Enter / Space)でも押せるようにする。
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSetClear();
                }
              }}
              className="ssg-filter-btn-secondary"
            >
              {texts.clear}
            </button>
            <button
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onRequestClose();
              }}
              onKeyDown={(event) => {
                stopButtonKeyPropagation(event);
                // 追加(audit V-02): キーボード(Enter / Space)でも押せるようにする。
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onRequestClose();
                }
              }}
              className="ssg-filter-btn-primary"
            >
              {texts.close}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onClear();
              }}
              onKeyDown={(event) => {
                // 追加: popover 内 button の key 操作を grid 側へ流しません。
                stopButtonKeyPropagation(event);
                // 追加(audit V-02): キーボード(Enter / Space)でも押せるようにする。
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onClear();
                }
              }}
              className="ssg-filter-btn-secondary"
            >
              {texts.clear}
            </button>
            <button
              type="button"
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onApply();
              }}
              onKeyDown={(event) => {
                // 追加: popover 内 button の key 操作を grid 側へ流しません。
                stopButtonKeyPropagation(event);
                // 追加(audit V-02): キーボード(Enter / Space)でも押せるようにする。
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onApply();
                }
              }}
              className="ssg-filter-btn-primary"
            >
              {texts.apply}
            </button>
          </>
        )}
      </div>
    </div>,
    popupContainer,
  );
}

export default ColumnFilterPopover;