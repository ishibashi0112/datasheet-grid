import { memo } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
// 変更(11-A): uiState 丸ごと依存を撤廃しました。
//   旧: GridBodyRow が uiState を受け取り selectIsActiveCell / selectIsCellSelected を
//       セルごとに評価 → uiState のあらゆる更新(選択ドラッグの毎 pointermove 等)で
//       memo の shallow 比較が全行不一致になり、全行×3ペインの再レンダーが発生。
//   新: 親(GridBodyLayer)が SelectionSnapshot + activeCell / editingCell から
//       「行ごとのプリミティブ値」へ分解して渡す。プリミティブなら shallow 比較が
//       値比較として機能するため、選択範囲が変わっても再レンダーされるのは
//       実際に選択状態が変化した行だけになる。
import type { SelectionSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridSelectors';
import type { SelectionRangesLookup } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiRangeSelection';
import type {
  CellCoord,
  CellRenderState,
  // 追加(G-3): cellClassName の関数版と cellNote で共有するセルのコンテキスト型です。
  CellStyleContext,
  GridColumn,
  // 追加(label-row ②): ラベル行の記述子型です(rowModel.getLabelRow が返す)。
  GridLabelRow,
  GridRowKey,
  GridVerticalAlign,
  // 追加(DS-3-0): 行モデルのシーム契約型です(filteredRows/Keys props を置換)。
  RowModel,
  // 追加(行選択): チェックボックス行選択の状態型です。
  RowSelectionState,
  // 追加(proposals ⑤): getRowClassName の第 3 引数コンテキスト型です。
  RowStyleContext,
  SpreadsheetGridProps,
} from '../model/gridTypes';
// 追加(grouping ③): グループ行の React key です。
import { groupRowKey } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/grouping';
// 変更(差し込み式 段階 5): グループ行の部品は行グルーピングの機能から受け取ります(GroupRow。型だけ import)。
import type { GridBodyGroupRow } from './GridBodyGroupRow';
// 追加(行選択): O(1) 選択判定と、共用チェックボックス glyph です。
import { resolveIsRowSelected } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rowSelection';
// 追加: 省略時ツールチップのマーカー付与判定(純関数)です。
import { shouldMarkCellOverflowTooltip } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellOverflowTooltip';
import { getInvalidMessage, hasCellValidation } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/validation';
// 追加(G-3): セルのメモ(cellNote)の正規化と、ツールチップ文言(エラー → 改行 → メモ)の合成です。
import {
  joinCellNoteTexts,
  normalizeCellNote,
  resolveCellTooltipText,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellNote';
// 追加(1.18.0 / 画面で書けるメモ): 書いたメモの表(行のキー → 列のキー → メモ)。
import type { CellNoteIndex, CellNotesOfRow } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellNotes';
// 追加(F-3): 条件付き書式(データバー / カラースケール)。チップはシェルの renderCellContent 側。
// 変更(差し込み式 段階 2): 帯 / 背景色を求める関数は機能(features/conditionalFormat)から prop で受け取ります。
import {
  EMPTY_CONDITIONAL_FORMAT_STATS,
  type ConditionalFormatStatsMap,
  type DataBarGeometry,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/conditionalFormat';
import type { ConditionalFormatCellResolvers } from '../features/types';
import type { UnsavedCells } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/changeTracking';
import { RowSelectionCheckbox } from './RowSelectionCheckbox';
// 追加(label-row ②): ラベル行(帯 + sticky な中身)です。
// 変更(差し込み式 段階 5): 部品はラベル行の機能から描画設定(labelRowLayer.Row)で受け取ります(型だけ import)。
import type { GridBodyLabelRow, GridBodyLabelRowRenderContent } from './GridBodyLabelRow';
import { resolveDataRowNumber } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/labelRows';
// 変更(10-C): 列座標を ColumnMeasurement(グローバル) から
//             PaneColumnEntry(ペインローカル) へ切り替えます。
import type { PaneColumnEntry } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
// 追加(1.16.0 / セルの結合): 行ごとの結合の描き方(機能 cellSpan。型だけ import)。
import type { CellSpanLayout, RowCellSpans } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellSpanLayout';
import type { GridPaneKind } from './GridHeaderRow';
import { getCellValue, isCellEditable, isColumnEditable } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/permissions';
import { isSyntheticColumnKey } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/detailRow';
import { NEW_ROW_KEY } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/newRow';
// 追加(UI CSS移行): className 合成ヘルパー。
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';

// 追加(1.0.2 / 2026-11-09 実アプリの総点検 C-04): 状態チップの余白を詰めてアイコンを外す列の幅(px。これより細い列)。
//   チップの枠(余白 14 + アイコン 12 + 間 5)とセルの余白で、46px の列では 1 文字も入らず切れていました。
const CHIP_COMPACT_MAX_WIDTH = 80;
// 追加(1.10.0 / 入力行): 値を書いていない入力行に渡す空の行(セルは利用側の関数を呼ばないので中身は読まない)。
const EMPTY_NEW_ROW: object = /* @__PURE__ */ Object.freeze({});
import type { GridResolvedSlots, GridSlotProps } from '../model/gridTypes';
import { arePropsEqualWithStyleKeys, resolveSlotProps } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/slotProps';
import { useGridLocaleText } from '../hooks/useGridLocaleText';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';

type VirtualRowLike = {
  index: number;
  start: number;
  // 追加(C1): auto-height の行ごと高さ。uniform では undefined(rowHeight へフォールバック)。
  size?: number;
};

// 追加(1.10.0): 行番号の読み上げの説明をつなぎます(無ければ undefined)。
const joinRowDescriptions = (...parts: (string | undefined)[]): string | undefined => {
  const present = parts.filter((part): part is string => part !== undefined && part !== '');
  return present.length === 0 ? undefined : present.join(' / ');
};

// 追加(1.8.0 / 変更の追跡): 未保存の印の描画設定(trackChanges が効いているときだけ。親で memo 済み)。
export type GridUnsavedMarks<T> = {
  // 控えが変わるたびに増える(親がこの値で作り直す)。
  version: number;
  getUnsavedCells: (rowKey: GridRowKey) => UnsavedCells | undefined;
  // 比べる列(列のキー → 列。行番号の点を値で決めるため)。
  trackedColumns: ReadonlyMap<string, GridColumn<T>>;
  // 未保存のセルの説明(ツールチップと読み上げ)。参照は文言が変わるまで同じ。
  describeCell: (column: GridColumn<T>, row: T, savedValue: unknown) => string;
  // 行番号の読み上げの説明。
  rowDescription: string;
  // 追加(1.9.0 の実アプリの点検 T1-04 / T3-05。案 A「閉じた親の行番号に点」): ツリーデータの閉じた親で、中に未保存の行がある
  //   ものの行のキー(無ければ null)と、その行番号の読み上げの説明。
  closedTreeUnsaved: ReadonlySet<GridRowKey> | null;
  closedTreeDescription: string;
  // 追加(1.10.0 / trackChanges={{ rows: true }}): グリッドで足した行か(行を追っていなければ undefined)と、その行番号の説明。
  isAddedRow: ((rowKey: GridRowKey) => boolean) | undefined;
  addedRowDescription: string;
  // 追加(1.13.0 / 差分の表示 showOriginal): 変更のセルに前の値(baseline の値)も並べるときの、前の値の文字(並べなければ undefined)。
  describeOriginal?: ((column: GridColumn<T>, row: T, savedValue: unknown) => string) | undefined;
};

// 追加(1.13.0 / 差分の表示 showRemoved): 削除の行の描画設定(削除の行を差し込んでいるときだけ。参照はシェルで安定)。
export type GridBodyRemovedRowLayer = {
  // 削除の行の行番号の読み上げの名前(「削除した行」)。
  description: string;
};

// 削除の行のセル・行番号のポインタの操作は何もしない(ラベル行と同じく選べない)。
const IGNORE_POINTER = () => {};

// 追加(label-row ②): ラベル行の描画設定(親で memo 済み。labelRow prop 有効時のみ渡る)。
// 追加(1.10.0 / 入力行): 入力行の描画設定(行番号の読み上げの名前と、列ごとの空の入力行の文字。参照はシェルで安定)。
export type GridBodyNewRowLayer<T> = {
  header: string;
  draftHeader: string;
  placeholder: (column: GridColumn<T>) => string | null;
};

export type GridBodyLabelRowLayer<T> = {
  // 追加(差し込み式 段階 5): ラベル行の部品(機能セットの labelRow から)。
  Row: typeof GridBodyLabelRow;
  // 中身の描画(中央ペインのみ。帯だけのペインは null)。
  renderContent: GridBodyLabelRowRenderContent<T> | null;
  contentStickyLeft: number;
  contentWidth: number;
  // labelRow.className の解決(関数なら行ごとに評価)。
  resolveRowSlot: (labelRow: GridLabelRow<T>) => GridSlotProps | undefined;
};

// ──────────────────────────────────────────────────────────
// A-1: 行を React.memo で切り出します(縦スクロールのチカチカ対策の本命)。
//   この GridBodyRow は下記の props がすべて「縦スクロール中は参照安定」になるよう
//   設計してあります(親側で rowHeaderCellStyle を useMemo 化、ハンドラは useCallback、
//   renderEntries は縦スクロールでは不変)。
// 変更(11-A): さらに「選択操作中も安定」へ強化しました。
//   uiState オブジェクトの代わりに、この行に関係する選択状態だけを
//   プリミティブ(number / boolean)で受け取ります。
//   - activeColInRow / editingColInRow: この行に active / editing セルがあれば
//     その論理列 index、無ければ -1。
//   - selectedColStart / selectedColEnd: この行で選択されている論理列 index の
//     閉区間。選択が掛かっていない行は -1 / -1。
//   - isRowSelected: 行選択(type 'row')でこの行が範囲内かどうか。
//   これにより選択ドラッグの毎 pointermove で再レンダーされるのは
//   「選択状態のプリミティブ値が実際に変わった行」だけになります。
//   (11-diag で実証済み: 範囲外の行は親が何回再レンダーされてもスキップされます)
// ──────────────────────────────────────────────────────────
type GridBodyRowProps<T> = {
  pane: GridPaneKind;
  ownsRowHeader: boolean;
  leadingWidth: number;
  rowIndex: number;
  rowKey: GridRowKey;
  // 追加(context 拡張): source 行 index(= rowModel.getSourceIndex(rowIndex)。プリミティブ=
  //   memo 安全)。cellClassName / renderCell の各コンテキストへ view index と併せて公開します。
  sourceRowIndex: number;
  // 追加(audit V-05): アクティブセルに付ける DOM id(シェルの aria-activedescendant が指す。グリッドごとに一定)。
  activeCellDomId?: string;
  // 追加(見直し): 編集中のエディタ(行の外に重ねる)の DOM id。編集中のセルが aria-owns で子に持ちます
  //   (支援技術ではエディタがセルの中に入る = grid の直下に行以外を置かない)。グリッドごとに一定。
  cellEditorDomId?: string;
  // 追加(label-row ③): 行ヘッダー「#」に出す番号(1 始まり)。ラベル行有効時はラベル行を飛ばした
  //   データ行の通し番号、それ以外は view index + 1(従来どおり)。プリミティブ = memo 安全。
  rowNumber: number;
  // 追加(1.1.0 / 固定行): aria-rowindex に足す数(上の固定行の数。見出し行 = 1 の次から数える)。
  ariaRowOffset?: number;
  // 追加(1.15.0 / ページ送り): 利用側へ渡す行の番号(canEditCell / cellClassName / cellNote の ctx)に足す数(今のページの先頭の
  //   行の通し番号。ページ送りが無ければ 0)。data-row-index はページの中の番号のまま。
  rowIndexOffset?: number;
  row: T;
  // virtualRow.start(scrollMargin=headerHeight 込み)。行全体の translateY に使います。
  top: number;
  renderEntries: PaneColumnEntry<T>[];
  // この行の解決済み高さ(px)。uniform では rowHeight prop と同値、auto-height では行ごとの
  //   解決済み高さ(virtualRow.size)が GridBodyLayer 側で載ります。
  rowHeight: number;
  // 追加(C1): auto-height 行モードか。true かつ column.autoHeight のセルは内容駆動レイアウト
  //   (min-height + white-space:normal + 測定マーカー)になります。uniform では常に false。
  autoHeight: boolean;
  // 追加: 省略時ツールチップ(既定テキストセルに data-ssg-tooltip-overflow を付与)を有効化するか。
  showCellOverflowTooltip: boolean;
  // 追加(validation 表示制御): invalid マークを表示するか(プリミティブ=memo 安全)。
  //   false ではマークを出さず、可視セルごとの validate 評価もスキップします
  //   (評価結果はマーク表示にしか使わないため、評価ごと省くのが最小コスト)。
  showValidationMarks: boolean;
  // 追加(F-3): 条件付き書式の列ごとの min / max(シェルで集計。内容が同じなら参照が変わらない = memo 安全)。
  conditionalFormatStats: ConditionalFormatStatsMap;
  // 変更(差し込み式 段階 2): データバー / カラースケールを求める関数(機能セットに無ければ undefined = 描かない)。
  //   機能の表はモジュールで固定の値なので参照は変わりません(memo 安全)。
  conditionalFormatResolvers: ConditionalFormatCellResolvers | undefined;
  // 追加(C1-6): auto-height セルの min-height 下限(基準行高=estimate)。rowHeight(=解決済み行高/
  //   実測由来)を下限にすると一度伸びた行が縮まなくなる(min-height で測定が下げ止まる)ため、
  //   下限は実測に依存しない固定値(基準行高)にして shrink を可能にします。GridBodyLayer の基準
  //   rowHeight prop がそのまま入ります(uniform では未使用)。
  autoHeightMinHeight: number;
  // 追加(段階 2 DU-32): 背の高い行での縦の揃え(グリッドの verticalAlign。列の verticalAlign が優先)。
  verticalAlign: GridVerticalAlign | undefined;
  rowHeaderCellStyle: CSSProperties;
  // 注記: hoveredRowIndex そのものではなく「この行がホバー中か」を boolean で渡します。
  //       これによりホバー変化時に再レンダーされるのは該当 2 行だけで済みます。
  isRowHovered: boolean;
  isWholeGridSelected: boolean;
  // 追加(11-A): 行ごとの選択状態プリミティブです(uiState 丸ごと渡しの置き換え)。
  isRowSelected: boolean;
  // 追加(行選択): 行ヘッダにチェックボックスを描画するか(=enableRowSelection)。
  showRowCheckbox: boolean;
  // 追加(行選択): この行がチェック選択されているか(プリミティブ=memo 安全)。
  isRowChecked: boolean;
  activeColInRow: number;
  editingColInRow: number;
  selectedColStart: number;
  selectedColEnd: number;
  // 追加(1.19.0 / 複数の範囲): 範囲を足した表で、この行で選んだ列の区間(すべての範囲の和。帯ごとに同じ配列 = memo 安全)。
  //   あるときは selectedColStart / selectedColEnd の代わりにこれで決めます。
  selectedColRuns?: readonly (readonly [number, number])[] | undefined;
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  onRowHeaderPointerDown: (
    rowIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onRowHeaderPointerEnter: (
    rowIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onRowHeaderPointerLeave: (rowIndex: number) => void;
  onCellPointerDown: (
    cell: CellCoord,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onCellPointerEnter: (
    cell: CellCoord,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  // 追加(G-1): セルの click(onCellClick の通知口。参照恒久安定)。event は DOM 標準の MouseEvent(nativeEvent)。
  onCellClick: (cell: CellCoord, event: MouseEvent) => void;
  // 変更(G-1): ダブルクリック元の DOM 標準 MouseEvent も渡します(onCellDoubleClick の params.event)。
  onCellDoubleClick: (cell: CellCoord, event: MouseEvent) => void;
  // 変更(11-A): セル状態(cellState)は行側で算出し、第5引数で引き渡します。
  //             これにより親の renderCellContent は uiState 非依存になり、
  //             選択操作で参照が変わらなくなります。
  renderCellContent: (
    row: T,
    rowIndex: number,
    column: GridColumn<T>,
    colIndex: number,
    cellState: CellRenderState,
  ) => ReactNode;
  // 追加(1.8.0 / 変更の追跡): この行の控え(列のキー → 保存済みの値。無ければ undefined)。控えが変わると別の参照になる。
  //   比べる列と説明の関数・行番号の説明は trackChanges が効いているときだけ(参照は安定)。
  unsavedCells?: UnsavedCells | undefined;
  unsavedTrackedColumns?: ReadonlyMap<string, GridColumn<T>> | undefined;
  describeUnsavedCell?: ((column: GridColumn<T>, row: T, savedValue: unknown) => string) | undefined;
  unsavedRowDescription?: string | undefined;
  // 追加(1.9.0 の点検 T1-04 / T3-05): ツリーデータの閉じた親の中に未保存の行があるときの読み上げの説明(無ければ undefined)。
  //   行番号に未保存の行と同じ点を出します(行の .ssg-body-row--unsaved は付けない = その行のセルは直していない)。
  closedTreeUnsavedDescription?: string | undefined;
  // 追加(1.10.0 / trackChanges={{ rows: true }}): グリッドで足した行の行番号の読み上げの説明(足した行でなければ undefined)。
  //   行に .ssg-body-row--added、行番号に .ssg-row-header-cell--added(左の縦の線)を付けます。
  addedRowDescription?: string | undefined;
  // 追加(1.13.0 / 差分の表示): 削除の行のとき、行番号の読み上げの名前(削除の行でなければ undefined)。行は baseline の値で、
  //   編集も選択もできない(行番号は「−」、行に .ssg-body-row--removed)。
  removedRowDescription?: string | undefined;
  // 追加(1.18.0 / 画面で書けるメモ): この行の書いたメモ(列のキー → メモ。無ければ undefined)。メモの変わらない行は同じ参照。
  userNotes?: CellNotesOfRow | undefined;
  // 変更を回って着いた削除の行(行に .ssg-body-row--change-target。削除の行にはアクティブセルを置かないので行に目印)。
  changeNavTarget?: boolean | undefined;
  // 変更のセルに前の値も並べる(showOriginal。前の値の文字。参照は文言が変わるまで同じ)。
  describeOriginalValue?: ((column: GridColumn<T>, row: T, savedValue: unknown) => string) | undefined;
  // 追加(1.13.0 / 範囲の飾り): この行のアクティブセルの読み上げの説明に足す名札(アクティブセルが無い行は undefined)。
  activeCellDecorationText?: string | undefined;
  // 追加(1.9.0 / ツリーデータ): 木の行の情報(ツリーデータのときだけ。プリミティブ = memo 安全)。treeColumnKey は字下げと
  //   開閉の印を出す列(セルに .ssg-tree-cell)、treeLevel は深さ(一番上 = 0)、treeExpanded は見えている子がある行の開閉
  //   (子が無ければ undefined)、treePosInSet / treeSetSize はきょうだいの中の位置と数、treeUnmatched は絞り込みで当たって
  //   いない親の行。
  treeColumnKey?: string | undefined;
  treeLevel?: number | undefined;
  treeExpanded?: boolean | undefined;
  treePosInSet?: number | undefined;
  treeSetSize?: number | undefined;
  treeUnmatched?: boolean | undefined;
  // 子を持つ行の集計(列のキー → 集計値。参照は集計を作り直すまで同じ)。集計のセルは入力の検査の印と条件付き書式を付けず、
  //   書式とメモの文脈の value は集計値(TDA-2)。
  treeAggregates?: Record<string, unknown> | undefined;
  // 追加(1.10.0 / 入力行): 入力行のとき('empty' = 値を書いていない入力行 / 'draft' = 下書き)。'empty' のセルは利用側の関数
  //   (renderCell / valueFormatter / validate / cellClassName の関数 / cellNote)を呼ばず、空の入力行の文字だけを出します。
  //   newRowLabel は行番号の読み上げの名前、newRowPlaceholder は列ごとの空の入力行の文字(参照はシェルで安定)。
  newRowState?: 'empty' | 'draft' | undefined;
  newRowLabel?: string | undefined;
  newRowPlaceholder?: ((column: GridColumn<T>) => string | null) | undefined;
  // 追加(1.16.0 / セルの結合): この行の結合の描き方(結合の無い行は undefined。中身が同じなら同じ参照)と、結合の中身を留める
  //   上の位置(列見出し + 上の固定行の高さ)。cellSpans の host の行は transform ではなく top で置き(sticky は transform の
  //   中で効かない)、下の行に重ねます。
  cellSpans?: RowCellSpans<T> | undefined;
  spanStickyTop?: number | undefined;
  // 追加(UI CSS移行): 条件付き / スロット className(すべて文字列=プリミティブで memo 安全)。
  //   rowClassName=getRowClassName の解決結果(親で算出)。slots.bodyCell / slots.bodyRow
  //   =classNames.bodyCell / .bodyRow スロット。
  rowClassName?: string;
  // 追加(slot-props): getRowClassName が返した style(行コンテナ / 行ヘッダー / 各セルへ付与)。
  //   参照は毎レンダー変わり得るため、memo の比較関数で内容比較します(areGridBodyRowPropsEqual)。
  rowStyle?: CSSProperties;
  // 変更(slot-props): classNames 由来の解決済みスロット表(bodyRow / bodyCell / rowHeaderCell /
  //   checkbox)。親で署名 memo 済みのため参照は安定しています。
  slots?: GridResolvedSlots;
};

// 追加(1.10.0 / 入力行): 空の入力行の文字(公開の契約 .ssg-new-row-placeholder)。
const renderNewRowPlaceholder = (text: string | null): ReactNode =>
  text === null ? null : <span className="ssg-new-row-placeholder">{text}</span>;

function GridBodyRowInner<T>({
  pane,
  ownsRowHeader,
  leadingWidth,
  rowIndex,
  rowKey,
  sourceRowIndex,
  activeCellDomId,
  cellEditorDomId,
  rowNumber,
  ariaRowOffset = 0,
  rowIndexOffset = 0,
  row,
  top,
  renderEntries,
  rowHeight,
  autoHeight,
  showCellOverflowTooltip,
  showValidationMarks,
  conditionalFormatStats,
  conditionalFormatResolvers,
  autoHeightMinHeight,
  verticalAlign,
  rowHeaderCellStyle,
  isRowHovered,
  isWholeGridSelected,
  isRowSelected,
  showRowCheckbox,
  isRowChecked,
  activeColInRow,
  editingColInRow,
  selectedColStart,
  selectedColEnd,
  selectedColRuns,
  readOnly,
  canEditCell,
  onRowHeaderPointerDown,
  onRowHeaderPointerEnter,
  onRowHeaderPointerLeave,
  onCellPointerDown,
  onCellPointerEnter,
  onCellClick,
  onCellDoubleClick,
  renderCellContent,
  rowClassName,
  rowStyle,
  slots,
  unsavedCells,
  unsavedTrackedColumns,
  describeUnsavedCell,
  unsavedRowDescription,
  closedTreeUnsavedDescription,
  addedRowDescription,
  removedRowDescription,
  userNotes,
  changeNavTarget = false,
  describeOriginalValue,
  activeCellDecorationText,
  treeColumnKey,
  treeLevel,
  treeExpanded,
  treePosInSet,
  treeSetSize,
  treeUnmatched = false,
  treeAggregates,
  newRowState,
  newRowLabel,
  newRowPlaceholder,
  cellSpans,
  spanStickyTop = 0,
}: GridBodyRowProps<T>) {
  // 追加(英語対応): 文言(localeText)。
  const texts = useGridLocaleText();
  // 追加(1.8.0 / 変更の追跡): 行に未保存のセルがあるか(控えのある列で、今の値が保存済みの値と違う)。値で決めるので、
  //   控えを描いた rows に合わせる前に描かれても値と食い違いません(打ち直して元の値へ戻したセルは印を出さない)。
  let rowUnsaved = false;
  if (unsavedCells !== undefined && unsavedTrackedColumns !== undefined) {
    for (const [columnKey, savedValue] of unsavedCells) {
      const trackedColumn = unsavedTrackedColumns.get(columnKey);
      if (trackedColumn && !Object.is(getCellValue(row, trackedColumn), savedValue)) {
        rowUnsaved = true;
        break;
      }
    }
  }
  // 追加(audit RD-4): canEditCell の第 5 引数(行内の全セルで共有。canEditCell 未指定なら作りません)。
  const canEditContext = canEditCell ? { sourceRowIndex, rowKey } : undefined;
  // 追加(1.10.0 / 入力行): 値を書いていない入力行(利用側の関数を呼ばない)。
  const blankNewRow = newRowState === 'empty';
  // 追加(1.16.0 / セルの結合): 中央のペインでは横の窓の外にある結合の左の列も描きます。
  const spanExtras = pane === 'center' ? cellSpans?.centerExtras : undefined;
  const rowEntries = spanExtras && spanExtras.length > 0 ? [...spanExtras, ...renderEntries] : renderEntries;
  const spanHost = cellSpans?.host === true;
  return (
    <div
      data-pane={pane}
      data-row-index={rowIndex}
      // 追加(audit V-05): ARIA の行(見出し行 = 1 のため view index + 2)。チェックボックス行選択が有効なら
      //   選択状態を aria-selected で公開します。
      role="row"
      aria-rowindex={rowIndex + 2 + ariaRowOffset}
      aria-selected={showRowCheckbox ? isRowChecked : undefined}
      // 追加(1.9.0 / ツリーデータ): treegrid の行(深さは 1 から)・開閉・きょうだいの中の位置と数。
      aria-level={treeLevel !== undefined ? treeLevel + 1 : undefined}
      aria-expanded={treeExpanded}
      aria-posinset={treePosInSet}
      aria-setsize={treeSetSize}
      data-ssg-tree-level={treeLevel}
      // 追加(motion-6 / M-2): 変更セルのフラッシュ(changeHighlightController)が rowKey で行を探すための目印。
      data-row-key={rowKey}
      data-ssg-new-row={newRowState}
      className={cx(
        'ssg-body-row',
        // 追加(行選択): チェック選択された行のハイライト。
        isRowChecked && 'ssg-body-row--checked',
        // 追加(1.9.0 / ツリーデータ): 絞り込みで当たっていない親(当たった行までの親。薄い文字)。
        treeUnmatched && 'ssg-body-row--tree-unmatched',
        // 追加(1.8.0): 未保存のセルがある行(行番号の点は行番号のセル)。
        rowUnsaved && 'ssg-body-row--unsaved',
        // 追加(1.10.0): グリッドで足した行(trackChanges={{ rows: true }})。
        addedRowDescription !== undefined && 'ssg-body-row--added',
        // 追加(1.10.0): 入力行(公開の契約。状態は data-ssg-new-row)。
        newRowState !== undefined && 'ssg-body-row--new',
        // 追加(1.13.0 / 差分の表示): 削除の行と、変更を回って着いた削除の行。
        removedRowDescription !== undefined && 'ssg-body-row--removed',
        changeNavTarget && 'ssg-body-row--change-target',
        rowClassName,
        slots?.bodyRow?.className,
        // 追加(1.16.0 の別視点のレビュー): 縦の結合を描く行(内部のクラス。行の枠は押せず、塗りはセルで)。
        spanHost && 'ssg-body-row--span-host',
      )}
      style={{
        ...slots?.bodyRow?.style,
        ...rowStyle,
        height: rowHeight,
        // 変更(1.16.0): 縦の結合を描く行は top で置き(中身の sticky を効かせる)、塗りの閉じ込めを外して下の行に重ねます。
        ...(spanHost
          ? { top, transform: 'none', contain: 'layout style', zIndex: 1 }
          : { transform: `translateY(${top}px)` }),
      }}
    >
      {ownsRowHeader && (
        <div
          // 追加(行選択): enableRowSelection 時はガター全体がチェックボックスとして振る舞います。
          // 変更(audit V-05 / RD-10): 行番号セルは rowheader。チェックボックスの役割は中の glyph(名前付き)へ。
          role="rowheader"
          aria-colindex={1}
          // 追加(1.8.0): 未保存のセルがある行は「未保存の変更あり」を説明として読ませます(点は見た目だけ)。
          //   変更(1.10.0): グリッドで足した行は「追加した行(未保存)」(足した行のセルは未保存に数えない)。
          aria-description={joinRowDescriptions(
            addedRowDescription,
            rowUnsaved ? unsavedRowDescription : undefined,
            closedTreeUnsavedDescription,
          )}
          onPointerDown={(event) => onRowHeaderPointerDown(rowIndex, event)}
          onPointerEnter={(event) => onRowHeaderPointerEnter(rowIndex, event)}
          onPointerLeave={() => onRowHeaderPointerLeave(rowIndex)}
          className={cx(
            'ssg-header-cell',
            'ssg-row-header-cell',
            // 追加(行選択): チェックボックス表示時の見た目調整用フック。
            showRowCheckbox && 'ssg-row-header-cell--checkbox',
            // 追加(1.10.0): 入力行の行番号(＊ / 下書きは ✎)。
            newRowState !== undefined && 'ssg-row-header-cell--new',
            // 追加(1.8.0): 未保存のセルがある行の行番号(左上の点)。
            (rowUnsaved || closedTreeUnsavedDescription !== undefined) && 'ssg-row-header-cell--unsaved',
            // 追加(1.10.0): グリッドで足した行の行番号(左の縦の線)。
            addedRowDescription !== undefined && 'ssg-row-header-cell--added',
            // 追加(1.13.0): 削除の行の行番号(「−」)。
            removedRowDescription !== undefined && 'ssg-row-header-cell--removed',
            (isWholeGridSelected || isRowSelected) &&
              'ssg-header-cell--selected',
            isRowHovered && 'ssg-header-cell--hovered',
            rowClassName,
            slots?.rowHeaderCell?.className,
          )}
          style={{
            ...slots?.rowHeaderCell?.style,
            ...rowStyle,
            ...rowHeaderCellStyle,
            height: rowHeight,
          }}
        >
          {newRowState !== undefined ? (
            // 追加(1.10.0): 入力行の行番号は印(＊ / ✎)なので、読み上げの名前を見えない文字で添えます(aria-label だけでは
            //   axe が empty-table-header を出した。1.3.0 の合成列の見出しと同じ。実アプリの点検 E4-08)。
            <>
              <span aria-hidden="true">{newRowState === 'draft' ? '\u270E' : '\uFF0A'}</span>
              <span className="ssg-visually-hidden">{newRowLabel}</span>
            </>
          ) : removedRowDescription !== undefined ? (
            // 追加(1.13.0): 削除の行は行番号を取らないので「−」と、読み上げの名前を見えない文字で(入力行の印と同じ)。
            <>
              <span aria-hidden="true">{'\u2212'}</span>
              <span className="ssg-visually-hidden">{removedRowDescription}</span>
            </>
          ) : showRowCheckbox ? (
            <RowSelectionCheckbox
              slot={slots?.checkbox}
              label={formatLocaleText(texts.selectRow, { row: rowNumber })}
              state={isRowChecked ? 'checked' : 'unchecked'}
            />
          ) : (
            rowNumber
          )}
        </div>
      )}

      {rowEntries.map((entry) => {
        if (!entry) {
          return null;
        }

        const colIndex = entry.logicalIndex;
        // 追加(1.16.0 / セルの結合): 結合に隠れたセルは描きません。結合の左上のセルは結合ぶんの幅と高さで描きます。
        if (cellSpans?.hidden.has(colIndex)) {
          return null;
        }
        const spanDraw = cellSpans?.cells.get(colIndex);
        const column = entry.column;
        const left = leadingWidth + entry.paneLocalStart;
        const size = spanDraw ? spanDraw.width : entry.paneLocalSize;
        const cellHeight = spanDraw ? spanDraw.height : rowHeight;

        // 変更(11-A): セル状態は uiState セレクタではなく行プリミティブから導出します。
        //   isSelected は旧 selectIsCellSelected と等価です:
        //   - 行選択(type 'row')で行が範囲内 → isRowSelected
        //   - セル選択(type 'cell')で行が範囲内 / 列選択(type 'col')
        //       → selectedColStart..selectedColEnd の閉区間に colIndex が入るか
        const isActive = colIndex === activeColInRow;
        const isEditing = colIndex === editingColInRow;
        const isSelected =
          isRowSelected ||
          (selectedColRuns !== undefined
            ? selectedColRuns.some(([start, end]) => colIndex >= start && colIndex <= end)
            : selectedColStart >= 0 && colIndex >= selectedColStart && colIndex <= selectedColEnd);
        // 変更(1.10.0 / 入力行): 値を書いていない入力行は列とグリッドの読み取り専用だけで決めます(canEditCell は行が要る)。
        //   入力行の合成列(行ドラッグの掴み手・展開トグル)は空のセルです。
        const newRowSynthetic = newRowState !== undefined && isSyntheticColumnKey(column.key);
        const readOnlyCell = blankNewRow
          ? !isColumnEditable(readOnly, column)
          : !isCellEditable(
              { readOnly, canEditCell },
              rowIndex + rowIndexOffset,
              colIndex,
              row,
              column,
              canEditContext,
            );

        // 追加(C1): auto-height モードかつ駆動列(column.autoHeight)のセルは内容駆動高さにします。
        //   white-space:normal で折り返し、data-autoheight-cell は測定の目印です。
        //   uniform(autoHeight=false)では常に false で、従来どおり固定高 + 中央寄せになります。
        // 変更(段階 2 DU-32): セルの箱はほかのセルと同じく行の高さにし、中身を器(data-autoheight-content)に入れて
        //   器の高さを測ります。これまではセルの箱を中身の高さにしていたので、1 行の行では文字が上に寄って隣のセルより
        //   約 4px 上に見え、auto-height の列が 2 つある背の高い行では短い方の枠線が行の途中に出ていました。
        // 変更(1.16.0): 結合のセルの中身は行の高さを決めません(測らない)。
        const isAutoHeightCell = autoHeight && column.autoHeight === true && spanDraw === undefined;
        // 背の高い行(auto-height で伸びた行)での縦の揃え。1 行の行ではどれも真ん中です。未指定は auto-height の
        //   列が上(折り返した文章の 1 行目を上にそろえる。これまでと同じ見え方)、ほかの列は真ん中。
        const resolvedVerticalAlign =
          column.verticalAlign ?? verticalAlign ?? (isAutoHeightCell ? 'top' : 'center');
        const alignTop = autoHeight && rowHeight > autoHeightMinHeight && resolvedVerticalAlign === 'top';

        // 追加(UI CSS移行): セルの className を合成します。基底(.ssg-body-cell)+ 状態修飾子
        //   (autoheight / readonly / row-hovered)+ 条件付き(行=rowClassName / 列=cellClassName)
        //   + スロット(slots.bodyCell)。基底/状態系は未レイヤー・特異度 (0,1,0)(THEME-1)。
        //   条件付き / スロットで確実に上書きするには連結セレクタを推奨。列 cellClassName が関数のときだけ
        //   値解決(getCellValue)します(未指定列は無コスト)。
        // 変更(slot-props): 返り値は string | { className, style }。style はセルへインライン付与。
        // 変更(G-3): コンテキストは cellClassName の関数版と cellNote で共有し、どちらかが指定された列だけ
        //   1 回組み立てます(未指定列は従来どおり無コスト)。
        const columnCellClassName = column.cellClassName;
        const columnCellNote = column.cellNote;
        // 追加(1.9.0 / ツリーデータ。TDA-2): 子を持つ行の集計のセル(画面は集計値)。
        const isTreeAggregateCell =
          treeAggregates !== undefined && Object.prototype.hasOwnProperty.call(treeAggregates, column.key);
        const styleContext: CellStyleContext<T> | null =
          !blankNewRow &&
          !newRowSynthetic &&
          // 変更(1.13.0 / 差分の表示): 削除の行は値だけを見せる(セルの書式の関数とメモを呼ばない。Solid 版と同じ)。
          removedRowDescription === undefined &&
          (typeof columnCellClassName === 'function' || columnCellNote)
            ? {
                row,
                rowIndex: rowIndex + rowIndexOffset,
                // 追加(context 拡張): source 行基準の突き合わせ用(view index と別空間)。
                sourceRowIndex,
                rowKey,
                colIndex,
                value: isTreeAggregateCell ? treeAggregates[column.key] : getCellValue(row, column),
                column,
                isActive,
                isSelected,
                isEditing,
                readOnly: readOnlyCell,
                // 追加(1.9.0 の点検 案 A): ツリーデータの行のセルのときだけ、深さ・子の有無・開閉と集計のセルか。
                ...(treeLevel !== undefined
                  ? {
                      tree: {
                        level: treeLevel,
                        hasChildren: treeExpanded !== undefined,
                        open: treeExpanded === true,
                        aggregate: isTreeAggregateCell,
                      },
                    }
                  : null),
              }
            : null;
        let conditionalCellSlot: GridSlotProps | undefined;
        if (typeof columnCellClassName === 'function') {
          conditionalCellSlot = styleContext ? columnCellClassName(styleContext) : undefined;
        } else if (newRowSynthetic) {
          conditionalCellSlot = undefined;
        } else {
          conditionalCellSlot = columnCellClassName;
        }
        const conditionalCell = resolveSlotProps<CSSProperties>(conditionalCellSlot);
        // 追加(F-3): 条件付き書式(データバー / カラースケール)。指定列だけ値解決します(未指定列は無コスト)。
        //   帯は .ssg-cf-bar(絶対配置・文字の下)、背景色は inline の color-mix()(文字色は変えない)。
        const conditionalFormat =
          conditionalFormatResolvers && !blankNewRow && !newRowSynthetic ? column.conditionalFormat : undefined;
        let dataBar: DataBarGeometry | null = null;
        let scaleBackground: string | null = null;
        if (
          conditionalFormatResolvers &&
          conditionalFormat &&
          !isTreeAggregateCell &&
          (conditionalFormat.dataBar || conditionalFormat.colorScale)
        ) {
          const stats = conditionalFormatStats.get(column.key);
          const cellValue = styleContext ? styleContext.value : getCellValue(row, column);
          if (conditionalFormat.dataBar) {
            dataBar = conditionalFormatResolvers.resolveDataBar(conditionalFormat.dataBar, cellValue, stats);
          }
          if (conditionalFormat.colorScale) {
            scaleBackground = conditionalFormatResolvers.resolveColorScaleBackground(
              conditionalFormat.colorScale,
              cellValue,
              stats,
            );
          }
        }
        const dataBarColor = dataBar
          ? dataBar.negative
            ? conditionalFormat?.dataBar?.negativeColor
            : conditionalFormat?.dataBar?.color
          : undefined;
        // 追加(validation): mark 表示の導出です。validate 指定列だけ値解決して評価します
        //   (未指定列は無コスト)。state を持たないため、undo/redo・外部 rows 差し替え後も
        //   常に rows と整合します。メッセージはカスタムツールチップ(data-ssg-tooltip)で
        //   表示します(静的属性は overflow マーカーより優先される仕様)。
        // 変更(validation 表示制御): showValidationMarks=false ではマークを出さないため
        //   評価自体をスキップします(reject の write ゲート / getInvalidCells は別経路で不変)。
        // 変更(数値の検査): validate の無い number 列でも min / max / integer があれば評価します。
        const invalidMessage =
          showValidationMarks && !isTreeAggregateCell && !blankNewRow && !newRowSynthetic && hasCellValidation(column)
            ? getInvalidMessage(column, row, getCellValue(row, column), texts)
            : null;
        // 追加(G-3): セルのメモ(右上の印 + ツールチップ)。ツールチップは入力エラーと同じ data-ssg-tooltip を
        //   使い、両方あれば「エラー → 改行 → メモ」の順につなぎます(静的な文言のため、メモのあるセルでは
        //   省略時の全文ツールチップよりメモが優先されます)。
        // 変更(1.18.0 / 画面で書けるメモ): 書いたメモ(cellNotes)も列のメモの後ろに改行でつなぎます(印は同じ三角)。入力行・
        //   削除の行には付けません(メモを付けられない所)。
        const userNote =
          userNotes !== undefined && !blankNewRow && !newRowSynthetic && removedRowDescription === undefined
            ? (userNotes.get(column.key)?.text ?? null)
            : null;
        const cellNote = joinCellNoteTexts(
          columnCellNote && styleContext ? normalizeCellNote(columnCellNote(styleContext)) : null,
          userNote === null ? null : normalizeCellNote(userNote),
        );
        // 追加(1.8.0 / 変更の追跡): 未保存のセル(控えのある列で、今の値が保存済みの値と違う)。左上の三角と「未保存(変更前: …)」。
        const unsavedText =
          unsavedCells !== undefined && describeUnsavedCell && unsavedCells.has(column.key)
            ? Object.is(getCellValue(row, column), unsavedCells.get(column.key))
              ? null
              : describeUnsavedCell(column, row, unsavedCells.get(column.key))
            : null;
        const tooltipText = resolveCellTooltipText(invalidMessage, cellNote, unsavedText);
        // 追加(1.13.0 / 差分の表示 showOriginal): 変更のセルの前の値(セルの中に取り消し線で並べる)。
        const originalText =
          unsavedText !== null && describeOriginalValue && unsavedCells !== undefined
            ? describeOriginalValue(column, row, unsavedCells.get(column.key))
            : null;
        // 追加(1.13.0 / 範囲の飾り): アクティブセルの読み上げの説明に名札を足します(エラー、メモ、未保存、名札の順)。
        const cellDescription =
          isActive && activeCellDecorationText !== undefined
            ? tooltipText === null
              ? activeCellDecorationText
              : `${tooltipText}\n${activeCellDecorationText}`
            : tooltipText;

        const cellClassName = cx(
          'ssg-body-cell',
          // 追加(1.9.0 / ツリーデータ): 木の列のセル(字下げと開閉の印)。
          treeLevel !== undefined && column.key === treeColumnKey && 'ssg-tree-cell',
          // 追加(1.9.0 の点検 案 A「今の見た目 + 目印のクラス」): 子を持つ行の集計のセル(公開の契約)。
          isTreeAggregateCell && 'ssg-body-cell--tree-aggregate',
          // 追加(③): セル内容の水平寄せ(align)。未指定は従来どおり左。
          column.align === 'center' && 'ssg-body-cell--align-center',
          column.align === 'right' && 'ssg-body-cell--align-right',
          isAutoHeightCell && 'ssg-body-cell--autoheight',
          alignTop && 'ssg-body-cell--valign-top',
          readOnlyCell && !isSelected && 'ssg-body-cell--readonly',
          invalidMessage !== null && 'ssg-body-cell--invalid',
          cellNote !== null && 'ssg-body-cell--has-note',
          unsavedText !== null && 'ssg-body-cell--unsaved',
          originalText !== null && 'ssg-body-cell--with-original',
          dataBar !== null && 'ssg-body-cell--cf-bar',
          scaleBackground !== null && 'ssg-body-cell--cf-scale',
          // 追加(1.0.2 / 2026-11-09 実アプリの総点検 C-04): 細い列の状態チップは余白を詰めてアイコンを外します(styles.css)。
          conditionalFormat?.chips !== undefined && size < CHIP_COMPACT_MAX_WIDTH && 'ssg-body-cell--chip-compact',
          // 変更(1.16.0): 結合のセルは行のホバーの色を塗りません(ほかの行にもかかるため)。
          isRowHovered && spanDraw === undefined && 'ssg-body-cell--row-hovered',
          spanDraw !== undefined && 'ssg-body-cell--spanned',
          rowClassName,
          conditionalCell.className,
          slots?.bodyCell?.className,
        );

        // 追加: 折り返し列(autoHeight)の word-break / line-break を CSS へ反映します。
        //   'auto-phrase' 等 csstype 未収載の値も通すため、値の代入は緩い型経由にします。
        const wrapStyle: CSSProperties = {};
        if (column.wordBreak !== undefined) {
          (wrapStyle as Record<string, unknown>).wordBreak = column.wordBreak;
        }
        if (column.lineBreak !== undefined) {
          (wrapStyle as Record<string, unknown>).lineBreak = column.lineBreak;
        }
        // 追加: 省略時ツールチップのマーカー付与可否(既定テキストセルのみ)。
        const markOverflowTooltip = shouldMarkCellOverflowTooltip({
          enabled: showCellOverflowTooltip,
          isAutoHeightCell,
          hasRenderCell: column.renderCell !== undefined,
        });

        return (
          <div
            key={`${String(rowKey)}-${column.key}`}
            // 追加(audit V-05): ARIA のセル。aria-colindex は行番号列(1)の次から数える視覚順。
            role="gridcell"
            aria-colindex={colIndex + 2}
            aria-selected={isSelected}
            aria-readonly={readOnlyCell || undefined}
            // 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-35): 検査 NG のセルは aria-invalid、メッセージ(とメモ)は説明として
            //   読ませます(これまではマウスのホバーのツールチップでしか分からなかった)。
            aria-invalid={invalidMessage !== null || undefined}
            aria-description={cellDescription ?? undefined}
            id={isActive ? activeCellDomId : undefined}
            aria-owns={colIndex === editingColInRow ? cellEditorDomId : undefined}
            aria-rowspan={spanDraw && spanDraw.rowSpan > 1 ? spanDraw.rowSpan : undefined}
            aria-colspan={spanDraw && spanDraw.colSpan > 1 ? spanDraw.colSpan : undefined}
            data-ssg-row-span={spanDraw && spanDraw.rowSpan > 1 ? spanDraw.rowSpan : undefined}
            data-ssg-col-span={spanDraw && spanDraw.colSpan > 1 ? spanDraw.colSpan : undefined}
            data-ssg-col-key={column.key}
            data-autoheight-cell={isAutoHeightCell ? '' : undefined}
            data-ssg-tooltip={tooltipText ?? undefined}
            data-ssg-tooltip-overflow={markOverflowTooltip ? '' : undefined}
            className={cellClassName}
            onPointerDown={(event) => {
              // 追加(別視点のレビュー): 展開行の ▸ / ▾ から始まった pointerdown はセルの操作にしません(開閉だけ。DF-16)。
              //   ツリーデータの開閉の印も同じ(1.9.0)。
              if (event.target instanceof Element && event.target.closest('.ssg-detail-toggle, .ssg-tree-toggle')) {
                return;
              }
              onCellPointerDown({ row: rowIndex, col: colIndex }, event);
            }}
            onPointerEnter={(event) =>
              onCellPointerEnter({ row: rowIndex, col: colIndex }, event)
            }
            // 追加(G-1): click は押した位置と離した位置が同じセルのときだけここへ届きます(別のセルで離すと共通の
            //   親で発火する)ため、範囲選択のドラッグはクリック扱いになりません。左ボタンのみ(仕様)。
            onClick={(event) =>
              onCellClick({ row: rowIndex, col: colIndex }, event.nativeEvent)
            }
            onDoubleClick={(event) =>
              onCellDoubleClick({ row: rowIndex, col: colIndex }, event.nativeEvent)
            }
            style={{
              // 追加(slot-props): スロット / 行 / セルの style を先に展開し、座標 / 寸法はグリッドが後勝ち。
              ...slots?.bodyCell?.style,
              // 追加(F-3): カラースケールの背景色(行 / 列の明示 style が後勝ち)。
              ...(scaleBackground !== null ? { backgroundColor: scaleBackground } : null),
              ...rowStyle,
              ...conditionalCell.style,
              left,
              width: size,
              minWidth: size,
              // 変更(段階 2 DU-32): auto-height のセルもほかのセルと同じく行の高さです(測るのは中の器。器は
              //   中身の高さなので、列幅を広げて中身が減れば行も縮みます = C1-6 の縮まない問題は起きない)。
              // 変更(C1-5): uniform セルは固定行高に対し長文だと既定の white-space:normal で折り返し、
              //   overflow 未指定のため溢れた分が隣行へ被って見えていました(autoHeight:true 列を
              //   uniform 側=gate 外/トグル OFF で表示したときに顕在化)。nowrap + overflow:hidden で
              //   1 行表示・セル境界クリップへ寄せ、隣行への被りを防ぎます(短文列は元から 1 行で不変)。
              height: cellHeight,
              ...wrapStyle,
              zIndex: isActive ? 3 : 1,
            }}
          >
            {dataBar && (
              <span
                className={cx('ssg-cf-bar', dataBar.negative && 'ssg-cf-bar--negative')}
                style={{
                  left: `${dataBar.start}%`,
                  width: `${dataBar.end - dataBar.start}%`,
                  ...(dataBarColor ? { backgroundColor: dataBarColor } : null),
                }}
                aria-hidden="true"
              />
            )}
            {spanDraw ? (
              // 追加(1.16.0 / セルの結合): 中身は 1 行ぶんの高さで上に留めます(縦の結合はスクロールしても見える所に付いていく)。
              <div className="ssg-cell-span-content" style={{ top: spanStickyTop, height: rowHeight }}>
                {renderCellContent(row, rowIndex, column, colIndex, {
                  isActive,
                  isSelected,
                  isEditing,
                  readOnly: readOnlyCell,
                })}
              </div>
            ) : newRowSynthetic ? null : blankNewRow ? (
              // 追加(1.10.0 / 入力行): 値を書いていない入力行は空の入力行の文字だけ(編集中のセルは出さない)。
              renderNewRowPlaceholder(isEditing ? null : (newRowPlaceholder?.(column) ?? null))
            ) : isAutoHeightCell ? (
              <div className="ssg-autoheight-content" data-autoheight-content="">
                {renderCellContent(row, rowIndex, column, colIndex, {
                  isActive,
                  isSelected,
                  isEditing,
                  readOnly: readOnlyCell,
                })}
              </div>
            ) : (
              renderCellContent(row, rowIndex, column, colIndex, {
                isActive,
                isSelected,
                isEditing,
                readOnly: readOnlyCell,
              })
            )}
            {/* 追加(1.13.0 / showOriginal): 前の値(CSS の order で文字の前に見せる。既定セルの文字の span は先頭のまま)。 */}
            {originalText !== null && (
              <s className="ssg-diff-original" aria-hidden="true">
                {originalText}
              </s>
            )}
            {/* 追加(1.8.0): 未保存のセルの左上の三角(最後の子。既定セルの文字の span を先頭のままにする = 数値トゥイーン)。 */}
            {unsavedText !== null && <span className="ssg-unsaved-mark" aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
}

// memo + ジェネリック関数コンポーネントの定石です(型を保ったまま memo 化)。
// 変更(slot-props): rowStyle(getRowClassName 由来の style)は毎レンダー新しい参照になり得るため、
//   既定の Object.is ではなく内容(浅い等価)で比較します。それ以外の props は従来どおり参照比較。
const GRID_BODY_ROW_STYLE_KEYS: ReadonlySet<keyof GridBodyRowProps<unknown>> =
  new Set<keyof GridBodyRowProps<unknown>>(['rowStyle']);
const areGridBodyRowPropsEqual = (
  prev: Readonly<GridBodyRowProps<unknown>>,
  next: Readonly<GridBodyRowProps<unknown>>,
): boolean => arePropsEqualWithStyleKeys(prev, next, GRID_BODY_ROW_STYLE_KEYS);
// 追加(1.19.0 / 複数の範囲): どの範囲にも入らない行の列の区間(同じ配列 = memo 安全)。
const NO_COL_RUNS: readonly (readonly [number, number])[] = [];

const GridBodyRow = /* @__PURE__ */ memo(
  GridBodyRowInner,
  areGridBodyRowPropsEqual,
) as typeof GridBodyRowInner;

// ──────────────────────────────────────────────────────────
// 追加(①-4): serverSide(SSRM)で未ロードの行に描画するスケルトン行です。
//   ロード済み行(GridBodyRowInner)とコンテナの絶対配置・行ヘッダー・セル境界を一致させ、
//   セル内容の代わりに静的なプレースホルダーバー(薄いグレー)を描きます。
//   - 選択の親和性のため pointer ハンドラ(セル/行ヘッダーの down/enter/leave)は配線します
//     (ダブルクリック=編集は stage ① では無効のため配線しません)。
//   - keyframes / CSS 注入は使いません(本コードベースのインラインスタイル方針に整合)。
// ──────────────────────────────────────────────────────────
type GridBodySkeletonRowProps<T> = {
  pane: GridPaneKind;
  ownsRowHeader: boolean;
  leadingWidth: number;
  rowIndex: number;
  top: number;
  rowHeight: number;
  // 追加(1.1.0 / 固定行): aria-rowindex に足す数(上の固定行の数)。
  ariaRowOffset?: number;
  renderEntries: PaneColumnEntry<T>[];
  rowHeaderCellStyle: CSSProperties;
  isRowHovered: boolean;
  // 追加(行選択): 行ヘッダにチェックボックス枠を描画するか(未ロードのため常に無効表示)。
  showRowCheckbox: boolean;
  onRowHeaderPointerDown: (
    rowIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onRowHeaderPointerEnter: (
    rowIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onRowHeaderPointerLeave: (rowIndex: number) => void;
  onCellPointerDown: (
    cell: CellCoord,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onCellPointerEnter: (
    cell: CellCoord,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  // 追加(UI CSS移行): 本体スロット(skeleton も同じ .ssg-body-cell / .ssg-body-row を使うため)。
  // 変更(slot-props): classNames 由来の解決済みスロット表(参照は親で署名 memo 済み)。
  slots?: GridResolvedSlots;
  // 追加(1.15.0 / loading): 行がまだ 1 行も無い読み込み中の骨組み(行ではないので読み上げず、行番号も出さない)。
  placeholder?: boolean;
  // 追加(1.15.0 のレビュー): 行番号に足す数(ページ送りの今のページの先頭の行。serverSide + ページ送りの読み込み中の行も通し番号)。
  rowNumberOffset?: number;
};

// プレースホルダーバーの幅を列ごとに少し変えて機械的な均一さを避けます(列 index 駆動で
//   render をまたいで安定。Math.random は使いません)。
const SKELETON_BAR_WIDTHS = ['62%', '46%', '78%', '54%'] as const;

function GridBodySkeletonRowInner<T>({
  pane,
  ownsRowHeader,
  leadingWidth,
  rowIndex,
  top,
  rowHeight,
  ariaRowOffset = 0,
  renderEntries,
  rowHeaderCellStyle,
  isRowHovered,
  showRowCheckbox,
  onRowHeaderPointerDown,
  onRowHeaderPointerEnter,
  onRowHeaderPointerLeave,
  onCellPointerDown,
  onCellPointerEnter,
  slots,
  placeholder = false,
  rowNumberOffset = 0,
}: GridBodySkeletonRowProps<T>) {
  return (
    <div
      data-pane={pane}
      data-row-index={rowIndex}
      data-skeleton-row=""
      // 追加(audit V-05): 読み込み中の行(aria-busy)。
      // 変更(1.15.0 / loading): 行が無い読み込み中の骨組みは読み上げない(表の aria-busy で読み込み中を伝える)。
      role={placeholder ? undefined : 'row'}
      aria-rowindex={placeholder ? undefined : rowIndex + 2 + ariaRowOffset}
      aria-busy={placeholder ? undefined : 'true'}
      aria-hidden={placeholder || undefined}
      className={cx('ssg-body-row', placeholder && 'ssg-body-row--placeholder', slots?.bodyRow?.className)}
      style={{
        ...slots?.bodyRow?.style,
        height: rowHeight,
        transform: `translateY(${top}px)`,
      }}
    >
      {ownsRowHeader && (
        <div
          role={placeholder ? undefined : 'rowheader'}
          aria-colindex={placeholder ? undefined : 1}
          onPointerDown={(event) => onRowHeaderPointerDown(rowIndex, event)}
          onPointerEnter={(event) => onRowHeaderPointerEnter(rowIndex, event)}
          onPointerLeave={() => onRowHeaderPointerLeave(rowIndex)}
          className={cx(
            'ssg-header-cell',
            'ssg-row-header-cell',
            'ssg-skeleton-rowheader',
            showRowCheckbox && 'ssg-row-header-cell--checkbox',
            isRowHovered && 'ssg-header-cell--hovered',
            slots?.rowHeaderCell?.className,
          )}
          style={{
            ...slots?.rowHeaderCell?.style,
            ...rowHeaderCellStyle,
            height: rowHeight,
          }}
        >
          {placeholder ? null : showRowCheckbox ? (
            <RowSelectionCheckbox
              slot={slots?.checkbox}
              state="unchecked"
              disabled
            />
          ) : (
            rowIndex + rowNumberOffset + 1
          )}
        </div>
      )}

      {renderEntries.map((entry) => {
        if (!entry) {
          return null;
        }
        const colIndex = entry.logicalIndex;
        const left = leadingWidth + entry.paneLocalStart;
        const size = entry.paneLocalSize;
        const barWidth =
          SKELETON_BAR_WIDTHS[colIndex % SKELETON_BAR_WIDTHS.length];

        return (
          <div
            key={`skeleton-${pane}-${colIndex}`}
            role={placeholder ? undefined : 'gridcell'}
            aria-colindex={placeholder ? undefined : colIndex + 2}
            className={cx(
              'ssg-body-cell',
              isRowHovered && 'ssg-body-cell--row-hovered',
              slots?.bodyCell?.className,
            )}
            onPointerDown={(event) =>
              onCellPointerDown({ row: rowIndex, col: colIndex }, event)
            }
            onPointerEnter={(event) =>
              onCellPointerEnter({ row: rowIndex, col: colIndex }, event)
            }
            style={{
              ...slots?.bodyCell?.style,
              left,
              width: size,
              minWidth: size,
              height: rowHeight,
              zIndex: 1,
            }}
          >
            <div
              aria-hidden="true"
              className="ssg-skeleton-bar"
              style={{ width: barWidth }}
            />
          </div>
        );
      })}
    </div>
  );
}

const GridBodySkeletonRow = /* @__PURE__ */ memo(
  GridBodySkeletonRowInner,
) as typeof GridBodySkeletonRowInner;

type GridBodyLayerProps<T> = {
  // 追加(10-C): 描画対象のペイン種別です。
  pane: GridPaneKind;
  // 追加(audit V-05): アクティブセルに付ける DOM id(シェルの aria-activedescendant が指す)。
  activeCellDomId?: string;
  // 追加(見直し): 編集中のエディタの DOM id(編集中のセルの aria-owns)。
  cellEditorDomId?: string;
  // 追加(10-C): true のときだけ行番号セルを描画します。
  ownsRowHeader: boolean;
  // 追加(10-C): 列の前に確保する先頭幅です(行ヘッダーを持つペインは rowHeaderWidth、他は 0)。
  leadingWidth: number;
  // 変更(DS-3-0): filteredRows: T[] / filteredRowKeys: GridRowKey[] を rowModel シームへ
  //   置換しました。行・行キーは map 内で rowModel.getRow(i) / getRowKey(i) から引きます。
  //   GridBodyRow(memo) へは解決済みの row / rowKey(プリミティブ)を渡すため、11-A の
  //   行ごとプリミティブ props 境界は不変です(rowModel 自体は GridBodyRow へ渡しません)。
  rowModel: RowModel<T>;
  virtualRows: VirtualRowLike[];
  virtualRowIndexes: Set<number>;
  // 変更(10-C): 描画対象の列エントリです(座標はペインローカル)。
  renderEntries: PaneColumnEntry<T>[];
  rowHeight: number;
  // 追加(C1): auto-height 行モード。未指定時 false(供給側 C1-3 まで uniform 経路で不変)。
  autoHeight?: boolean;
  // 追加(段階 2 DU-32): 背の高い行での縦の揃え(グリッドの verticalAlign)。
  verticalAlign?: GridVerticalAlign;
  // 追加: 省略時ツールチップ(既定 false)。既定テキストセルの省略時にホバーで全文を表示します。
  showCellOverflowTooltip?: boolean;
  // 追加(validation 表示制御): invalid マークの表示可否です。未指定時 true(現行の常時表示)。
  showValidationMarks?: boolean;
  // 追加(F-3): 条件付き書式の列ごとの min / max(未指定 = 空の Map)。
  conditionalFormatStats?: ConditionalFormatStatsMap;
  // 変更(差し込み式 段階 2): データバー / カラースケールを求める関数(未指定 = 条件付き書式を描かない)。
  conditionalFormatResolvers?: ConditionalFormatCellResolvers;
  // 追加(1.8.0 / 変更の追跡): 未保存の印(trackChanges が効いていなければ undefined = 描かない)。
  unsavedMarks?: GridUnsavedMarks<T> | undefined;
  // 追加(1.18.0 / 画面で書けるメモ): 書いたメモの表(メモの機能が効いていなければ undefined = 描かない)。
  cellNotes?: CellNoteIndex | undefined;
  // 追加(1.9.0 / ツリーデータ): 木の列の key(ツリーデータのときだけ。行の木の情報は rowModel.getTreeRow から)。
  treeColumnKey?: string | undefined;
  // 追加(①-4): serverSide(SSRM)モードか。true のとき未ロード行をスケルトン描画します。
  //   未指定時 false(clientSide は従来どおり未ロード=OOB を null 返し)。
  isServerSide?: boolean;
  // 追加(1.15.0 / 読み込み中): 読み込み中で行が無い間の骨組みの行(行モデルは未ロードの行だけ)。押しても何もしない。
  placeholderRows?: boolean;
  // 追加(grouping ③): 折りたたみ中のグループキー集合(シェブロン方向の導出用)と開閉トグルです。
  //   グルーピング無効時は未指定で、コスト・挙動とも従来どおりです(rowModel.getGroupRow が
  //   無ければグループ行分岐は評価されません)。
  collapsedGroupKeys?: ReadonlySet<string>;
  onGroupToggle?: (groupKey: string) => void;
  // 追加(差し込み式 段階 5): グループ行の部品(機能セットの grouping から。無い構成では未指定)。
  GroupRow?: typeof GridBodyGroupRow;
  // 追加(label-row ②): ラベル行の描画設定です。未指定時は従来どおり(rowModel.getLabelRow が無ければ
  //   ラベル行分岐は評価されません)。
  labelRowLayer?: GridBodyLabelRowLayer<T>;
  // 追加(1.10.0 / 入力行): 入力行の描画設定(行モデルに入力行があるときだけ)。
  newRowLayer?: GridBodyNewRowLayer<T> | undefined;
  // 追加(1.13.0 / 差分の表示): 削除の行の描画設定(showRemoved のときだけ)と、変更を回って着いた削除の行のキー。
  removedRowLayer?: GridBodyRemovedRowLayer | undefined;
  changeNavRowKey?: GridRowKey | null | undefined;
  // 追加(1.13.0 / 範囲の飾り): アクティブセルの読み上げの説明に足す名札(無ければ undefined)。
  activeCellDecorationText?: string | undefined;
  // 追加(label-row ③): 表示中のラベル行の view index(昇順)。指定時、データ行の行番号はラベル行を飛ばした
  //   通し番号になります(未指定 = view index + 1)。
  labelViewIndexes?: Int32Array;
  rowHeaderCellStyle: CSSProperties;
  // 追加(1.1.0 / 固定行): 行の aria-rowindex に足す数(上の固定行の数。無ければ 0)。
  ariaRowOffset?: number;
  hoveredRowIndex: number | null;
  isWholeGridSelected: boolean;
  // 追加(行選択): チェックボックス行選択の有効化と状態(参照は選択変化時のみ変わる)。
  enableRowSelection: boolean;
  rowSelectionState: RowSelectionState;
  // 変更(11-A): uiState の代わりに、行プリミティブの導出に必要な最小の状態だけを
  //             受け取ります。GridBodyLayer 自体は memo していない(親と同時に
  //             再レンダーされる)ため、ここは参照安定でなくても問題ありません。
  activeCell: CellCoord | null;
  editingCell: CellCoord | null;
  selectionSnapshot: SelectionSnapshot;
  // 追加(1.19.0 / 複数の範囲): 範囲を足した表のセルの印の引き方(core logic/multiRangeSelection。範囲が 1 つなら null)。
  selectionLookup?: SelectionRangesLookup | null | undefined;
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  onRowHeaderPointerDown: (
    rowIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onRowHeaderPointerEnter: (
    rowIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onRowHeaderPointerLeave: (rowIndex: number) => void;
  onCellPointerDown: (
    cell: CellCoord,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onCellPointerEnter: (
    cell: CellCoord,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  // 追加(G-1): セルの click(データ行のセルのみ配線。スケルトン / グループ / ラベル行には付けない)。
  onCellClick: (cell: CellCoord, event: MouseEvent) => void;
  onCellDoubleClick: (cell: CellCoord, event: MouseEvent) => void;
  renderCellContent: (
    row: T,
    rowIndex: number,
    column: GridColumn<T>,
    colIndex: number,
    cellState: CellRenderState,
  ) => ReactNode;
  // 追加(UI CSS移行): 条件付き行スタイル + 本体スロット。getRowClassName は本層(毎レンダー)で
  //   行ごとに解決し、結果文字列を GridBodyRow へ渡します(memo 安全)。
  // 変更(proposals ⑤): 第 3 引数に RowStyleContext を渡します(2 引数関数もそのまま動く)。
  getRowClassName?: (
    row: T,
    rowIndex: number,
    ctx: RowStyleContext<T>,
  ) => GridSlotProps | undefined;
  // 変更(slot-props): classNames 由来の解決済みスロット表(参照は親で署名 memo 済み)。
  slots?: GridResolvedSlots;
  // 追加(1.16.0 / セルの結合): 行ごとの結合の描き方(機能 cellSpan があり結合の列があるときだけ)と、中身を留める上の位置。
  cellSpans?: CellSpanLayout<T> | undefined;
  spanStickyTop?: number | undefined;
};

// 変更(A-1): 本体は「仮想行を並べて GridBodyRow(memo) に委譲するだけ」の薄い層になりました。
// 変更(11-A): ここで SelectionSnapshot / activeCell / editingCell を
//             「行ごとのプリミティブ値」へ分解します。分解コストは可視行数ぶんの
//             数値比較のみで毎レンダー実行しても無視できる軽さです。
//             一方で得られる効果は大きく、選択ドラッグ・active cell 移動・編集開始の
//             いずれでも、再レンダーは値が変わった行だけに限定されます。
export function GridBodyLayer<T>({
  pane,
  ownsRowHeader,
  leadingWidth,
  rowModel,
  virtualRows,
  virtualRowIndexes,
  renderEntries,
  rowHeight,
  autoHeight = false,
  verticalAlign,
  showCellOverflowTooltip = false,
  showValidationMarks = true,
  conditionalFormatStats = EMPTY_CONDITIONAL_FORMAT_STATS,
  conditionalFormatResolvers,
  unsavedMarks,
  cellNotes,
  treeColumnKey,
  isServerSide = false,
  placeholderRows = false,
  collapsedGroupKeys,
  onGroupToggle,
  GroupRow,
  labelRowLayer,
  newRowLayer,
  removedRowLayer,
  changeNavRowKey = null,
  activeCellDecorationText,
  labelViewIndexes,
  rowHeaderCellStyle,
  ariaRowOffset = 0,
  hoveredRowIndex,
  isWholeGridSelected,
  enableRowSelection,
  rowSelectionState,
  activeCell,
  editingCell,
  selectionSnapshot,
  selectionLookup = null,
  readOnly,
  canEditCell,
  onRowHeaderPointerDown,
  onRowHeaderPointerEnter,
  onRowHeaderPointerLeave,
  onCellPointerDown,
  onCellPointerEnter,
  onCellClick,
  onCellDoubleClick,
  renderCellContent,
  getRowClassName,
  slots,
  activeCellDomId,
  cellEditorDomId,
  cellSpans,
  spanStickyTop,
}: GridBodyLayerProps<T>) {
  // 追加(1.15.0 / ページ送り): 今のページの先頭の行の通し番号(行モデルはページの中の番号)。aria-rowindex・行番号・利用側へ
  //   渡す行の番号に足します。
  const rowOffset = rowModel.pageStart ?? 0;
  const rowAriaOffset = ariaRowOffset + rowOffset;
  // 追加(1.16.0 / セルの結合): データの行を描く(窓より上に左上がある縦の結合は、その左上の行を結合の列だけ ghostCols で描く)。
  const renderDataRow = (rowIndex: number, row: T, top: number, rowSize: number, ghostCols: ReadonlySet<number> | null) => {
    const rowKey = rowModel.getRowKey(rowIndex) ?? rowIndex;
    // 追加(context 拡張): source 行 index を解決します(clientSide = order[i] / serverSide =
    //   恒等)。row が valid と確定した後のため in-bounds で undefined は実際には発生しません
    //   (万一の OOB は view index へ倒します — 表示用コンテキスト専用のため誤書き込みの危険なし)。
    const sourceRowIndex = rowModel.getSourceIndex(rowIndex) ?? rowIndex;

    // 追加(行選択): この行がチェック選択されているか(O(1))。無効時は常に false。
    const isRowChecked = enableRowSelection
      ? resolveIsRowSelected(rowSelectionState, rowKey)
      : false;

    // 追加(11-A): この行に関係する選択状態だけをプリミティブへ分解します。
    // 変更(1.19.0 / 複数の範囲): 範囲を足した表では、どれかの行の範囲に入る行(列の印はすべての範囲の和の区間 = 帯ごとの配列)。
    const isRowSelected =
      selectionLookup !== null
        ? selectionLookup.rowSelectedAt(rowIndex)
        : selectionSnapshot.kind === 'row' &&
          rowIndex >= selectionSnapshot.startRow &&
          rowIndex <= selectionSnapshot.endRow;
    const selectedColRuns = selectionLookup !== null ? selectionLookup.colsAt(rowIndex) ?? NO_COL_RUNS : undefined;

    const isInCellSelectionRowRange =
      selectionSnapshot.kind === 'cell' &&
      rowIndex >= selectionSnapshot.startRow &&
      rowIndex <= selectionSnapshot.endRow;

    const selectedColStart =
      selectionSnapshot.kind === 'col'
        ? selectionSnapshot.startCol
        : isInCellSelectionRowRange
          ? selectionSnapshot.startCol
          : -1;
    const selectedColEnd =
      selectionSnapshot.kind === 'col'
        ? selectionSnapshot.endCol
        : isInCellSelectionRowRange
          ? selectionSnapshot.endCol
          : -1;

    const activeColInRow =
      activeCell && activeCell.row === rowIndex ? activeCell.col : -1;
    const editingColInRow =
      editingCell && editingCell.row === rowIndex ? editingCell.col : -1;

    // 追加(UI CSS移行): 行ごとの条件付き className を本層(毎レンダー)で解決し、結果文字列を
    //   memo 済み GridBodyRow へ渡します(関数を直接渡すと参照不安定で memo が壊れるため、
    //   文字列へ解決してから渡すのが肝です)。
    // 変更(proposals ⑤): 第 3 引数に RowStyleContext(source 基準の突き合わせ +
    //   チェックボックス行選択状態)を渡します。
    // 変更(slot-props): 返り値(string | { className, style })を解決し、className は文字列、
    //   style はオブジェクトとして渡します(後者は memo 側で内容比較)。
    // 追加(1.9.0 / ツリーデータ): 行の木の情報(プリミティブへ分けて渡す)。
    const treeRow = treeColumnKey !== undefined ? rowModel.getTreeRow?.(rowIndex) : undefined;

    const rowSlot = resolveSlotProps<CSSProperties>(
      getRowClassName?.(row, rowIndex + rowOffset, {
        row,
        rowIndex: rowIndex + rowOffset,
        sourceRowIndex,
        rowKey,
        isSelected: isRowChecked,
      }),
    );

    return (
      <GridBodyRow
        key={ghostCols ? `__ssg_span__:${String(rowKey)}` : String(rowKey)}
        pane={pane}
        ownsRowHeader={ownsRowHeader && ghostCols === null}
        leadingWidth={leadingWidth}
        rowIndex={rowIndex}
        rowKey={rowKey}
        sourceRowIndex={sourceRowIndex}
        activeCellDomId={activeCellDomId}
        cellEditorDomId={cellEditorDomId}
        rowNumber={
          labelViewIndexes
            ? resolveDataRowNumber(labelViewIndexes, rowIndex + rowOffset)
            : rowIndex + rowOffset + 1
        }
        ariaRowOffset={rowAriaOffset}
          rowIndexOffset={rowOffset}
        row={row}
        top={top}
        renderEntries={ghostCols ? renderEntries.filter((entry) => ghostCols.has(entry.logicalIndex)) : renderEntries}
        rowHeight={rowSize}
        autoHeight={autoHeight}
        showCellOverflowTooltip={showCellOverflowTooltip}
        showValidationMarks={showValidationMarks}
        conditionalFormatStats={conditionalFormatStats}
        conditionalFormatResolvers={conditionalFormatResolvers}
        autoHeightMinHeight={rowHeight}
        verticalAlign={verticalAlign}
        rowHeaderCellStyle={rowHeaderCellStyle}
        isRowHovered={hoveredRowIndex === rowIndex}
        isWholeGridSelected={isWholeGridSelected}
        isRowSelected={isRowSelected}
        showRowCheckbox={enableRowSelection}
        isRowChecked={isRowChecked}
        activeColInRow={activeColInRow}
        editingColInRow={editingColInRow}
        selectedColStart={selectedColStart}
        selectedColEnd={selectedColEnd}
        selectedColRuns={selectedColRuns}
        readOnly={readOnly}
        canEditCell={canEditCell}
        onRowHeaderPointerDown={onRowHeaderPointerDown}
        onRowHeaderPointerEnter={onRowHeaderPointerEnter}
        onRowHeaderPointerLeave={onRowHeaderPointerLeave}
        onCellPointerDown={onCellPointerDown}
        onCellPointerEnter={onCellPointerEnter}
        onCellClick={onCellClick}
        onCellDoubleClick={onCellDoubleClick}
        renderCellContent={renderCellContent}
        rowClassName={rowSlot.className}
        rowStyle={rowSlot.style}
        slots={slots}
        unsavedCells={unsavedMarks?.getUnsavedCells(rowKey)}
        unsavedTrackedColumns={unsavedMarks?.trackedColumns}
        describeUnsavedCell={unsavedMarks?.describeCell}
        unsavedRowDescription={unsavedMarks?.rowDescription}
        closedTreeUnsavedDescription={
          unsavedMarks?.closedTreeUnsaved?.has(rowKey) === true ? unsavedMarks.closedTreeDescription : undefined
        }
        addedRowDescription={unsavedMarks?.isAddedRow?.(rowKey) === true ? unsavedMarks.addedRowDescription : undefined}
        describeOriginalValue={unsavedMarks?.describeOriginal}
        userNotes={cellNotes?.getRow(rowKey)}
        activeCellDecorationText={activeColInRow >= 0 ? activeCellDecorationText : undefined}
        treeColumnKey={treeRow ? treeColumnKey : undefined}
        treeLevel={treeRow?.level}
        treeExpanded={treeRow?.hasChildren ? treeRow.open : undefined}
        treePosInSet={treeRow?.posInSet}
        treeSetSize={treeRow?.setSize}
        treeUnmatched={treeRow ? !treeRow.matched : false}
        treeAggregates={treeRow?.aggregates}
        cellSpans={cellSpans?.forRow(rowIndex)}
        spanStickyTop={spanStickyTop}
      />
    );
  };
  // 追加(1.16.0 / セルの結合): 窓より上に左上がある縦の結合(窓の一番上の行の位置に描く)。
  const spanGhostTop =
    cellSpans && cellSpans.ghosts.length > 0
      ? virtualRows.find((virtualRow) => virtualRow.index === cellSpans.windowFirstRow)
      : undefined;
  return (
    <>
      {spanGhostTop &&
        cellSpans?.ghosts.map((ghost) => {
          const ghostRow = rowModel.getRow(ghost.row);
          return ghostRow && renderEntries.some((entry) => ghost.cols.has(entry.logicalIndex))
            ? renderDataRow(ghost.row, ghostRow, spanGhostTop.start, spanGhostTop.size ?? rowHeight, ghost.cols)
            : null;
        })}
      {virtualRows.map((virtualRow) => {
        const rowIndex = virtualRow.index;
        // 変更(①-4): 可視判定を先に評価し、範囲外行は即 null にします(skeleton 描画判定の前段)。
        //   旧版は getRow の後に !row||!visible をまとめて判定していましたが、未ロード行の
        //   skeleton 描画を可視帯に限定するため、可視判定を getRow より前へ移します。
        if (!virtualRowIndexes.has(rowIndex)) {
          return null;
        }

        // 行ごとの解決済み高さ。auto-height では virtualRow.size、uniform では rowHeight。
        //   skeleton 行も同じ解決高を用い、ロード済み行とレイアウトを一致させます。
        const rowSize = virtualRow.size ?? rowHeight;

        // 追加(grouping ③): グループ行の分岐です(getRow の undefined ガードより前)。
        //   グルーピング有効時のみ getGroupRow が定義され、グループ行 viewIndex で記述子を
        //   返します。React key は groupRowKey(開閉キー由来)で、開閉・フィルターを
        //   またいで安定します。
        const groupRow = rowModel.getGroupRow?.(rowIndex);
        if (groupRow && onGroupToggle && GroupRow) {
          return (
            <GroupRow
              key={String(groupRowKey(groupRow))}
              pane={pane}
              ownsRowHeader={ownsRowHeader}
              leadingWidth={leadingWidth}
              rowIndex={rowIndex}
              top={virtualRow.start}
              rowHeight={rowSize}
              ariaRowOffset={rowAriaOffset}
              rowNumberOffset={rowOffset}
              renderEntries={renderEntries}
              rowHeaderCellStyle={rowHeaderCellStyle}
              isRowHovered={hoveredRowIndex === rowIndex}
              showRowCheckbox={enableRowSelection}
              groupRow={groupRow}
              isCollapsed={collapsedGroupKeys?.has(groupRow.groupKey) === true}
              onGroupToggle={onGroupToggle}
              onRowHeaderPointerEnter={onRowHeaderPointerEnter}
              onRowHeaderPointerLeave={onRowHeaderPointerLeave}
              // 追加(dogfood DF-01): グループ行のセルも押すとアクティブセルになります(Enter / Space の開閉が押した行に効く)。
              onCellPointerDown={onCellPointerDown}
              onCellPointerEnter={onCellPointerEnter}
              slots={slots}
            />
          );
        }

        // 追加(1.13.0 / 差分の表示 showRemoved): 削除の行(baseline にあって今は無い行)。行モデルではラベル行と同じく getRow が
        //   undefined(読み飛ばす)で、getRemovedRow が baseline の行。baseline の値を読み取り専用で描き、選べない(ポインタの操作は
        //   何もしない)。React の key は削除の行の名前空間(今の行のキーと重ならない)。
        const removedRow = removedRowLayer ? rowModel.getRemovedRow?.(rowIndex) : undefined;
        if (removedRow !== undefined && removedRowLayer) {
          const removedKey = rowModel.getRowKey(rowIndex) ?? rowIndex;
          return (
            <GridBodyRow
              key={`__ssg_removed__:${String(removedKey)}`}
              pane={pane}
              ownsRowHeader={ownsRowHeader}
              leadingWidth={leadingWidth}
              rowIndex={rowIndex}
              rowKey={removedKey}
              sourceRowIndex={-1}
              activeCellDomId={activeCellDomId}
              cellEditorDomId={cellEditorDomId}
              rowNumber={0}
              ariaRowOffset={rowAriaOffset}
              rowIndexOffset={rowOffset}
              row={removedRow}
              top={virtualRow.start}
              renderEntries={renderEntries}
              rowHeight={rowSize}
              autoHeight={autoHeight}
              showCellOverflowTooltip={showCellOverflowTooltip}
              showValidationMarks={false}
              conditionalFormatStats={conditionalFormatStats}
              conditionalFormatResolvers={undefined}
              autoHeightMinHeight={rowHeight}
              verticalAlign={verticalAlign}
              rowHeaderCellStyle={rowHeaderCellStyle}
              isRowHovered={false}
              isWholeGridSelected={false}
              isRowSelected={false}
              showRowCheckbox={false}
              isRowChecked={false}
              activeColInRow={-1}
              editingColInRow={-1}
              selectedColStart={-1}
              selectedColEnd={-1}
              readOnly
              canEditCell={undefined}
              onRowHeaderPointerDown={IGNORE_POINTER}
              onRowHeaderPointerEnter={IGNORE_POINTER}
              onRowHeaderPointerLeave={IGNORE_POINTER}
              onCellPointerDown={IGNORE_POINTER}
              onCellPointerEnter={IGNORE_POINTER}
              onCellClick={IGNORE_POINTER}
              onCellDoubleClick={IGNORE_POINTER}
              renderCellContent={renderCellContent}
              slots={slots}
              removedRowDescription={removedRowLayer.description}
              changeNavTarget={changeNavRowKey !== null && changeNavRowKey === removedKey}
            />
          );
        }

        // 追加(label-row ②): ラベル行の分岐です(getRow の undefined ガードより前。グループ行と同型)。
        //   React key は行キー(rowKeyGetter の値)で、ソート / フィルターをまたいで安定します。
        const labelRow = rowModel.getLabelRow?.(rowIndex);
        if (labelRow && labelRowLayer) {
          const labelRowKey = rowModel.getRowKey(rowIndex) ?? rowIndex;
          const labelSlot = resolveSlotProps<CSSProperties>(labelRowLayer.resolveRowSlot(labelRow));
          const LabelRow = labelRowLayer.Row;
          return (
            <LabelRow
              key={String(labelRowKey)}
              pane={pane}
              ownsRowHeader={ownsRowHeader}
              rowIndex={rowIndex}
              rowKey={labelRowKey}
              top={virtualRow.start}
              rowHeight={rowSize}
              ariaRowOffset={rowAriaOffset}
              rowHeaderCellStyle={rowHeaderCellStyle}
              labelRow={labelRow}
              renderContent={labelRowLayer.renderContent}
              contentStickyLeft={labelRowLayer.contentStickyLeft}
              contentWidth={labelRowLayer.contentWidth}
              rowClassName={labelSlot.className}
              rowStyle={labelSlot.style}
              slots={slots}
            />
          );
        }

        // 追加(1.10.0 / 入力行): 入力行(最後のビュー行)。行は下書き / createRow で作った行で、値を書くまでは空の入力行の文字だけ
        //   を出します。React の key は入力行で一定(打っている間に作り直さない)、選択は入力行のアクティブセルだけ(範囲・行・列の
        //   選択は入力行を含まない)、行のチェックボックス・未保存の印・getRowClassName(空のとき)は付けません。
        const entry = rowModel.newRow;
        if (entry !== undefined && entry.index === rowIndex && newRowLayer) {
          const draft = entry.hasDraft();
          const entryRow = entry.peekRow();
          const entryKey = rowModel.getRowKey(rowIndex) ?? NEW_ROW_KEY;
          const entryActiveCol = activeCell && activeCell.row === rowIndex ? activeCell.col : -1;
          const entryInSelection =
            selectionSnapshot.kind === 'cell' &&
            rowIndex >= selectionSnapshot.startRow &&
            rowIndex <= selectionSnapshot.endRow;
          const entrySlot =
            draft && entryRow !== undefined
              ? resolveSlotProps<CSSProperties>(
                  getRowClassName?.(entryRow, rowIndex + rowOffset, {
                    row: entryRow,
                    rowIndex: rowIndex + rowOffset,
                    sourceRowIndex: -1,
                    rowKey: entryKey,
                    isSelected: false,
                  }),
                )
              : null;
          return (
            <GridBodyRow
              key={NEW_ROW_KEY}
              pane={pane}
              ownsRowHeader={ownsRowHeader}
              leadingWidth={leadingWidth}
              rowIndex={rowIndex}
              rowKey={entryKey}
              sourceRowIndex={-1}
              activeCellDomId={activeCellDomId}
              cellEditorDomId={cellEditorDomId}
              rowNumber={rowIndex + rowOffset + 1}
              ariaRowOffset={rowAriaOffset}
              rowIndexOffset={rowOffset}
              row={(draft ? entryRow : undefined) ?? (EMPTY_NEW_ROW as T)}
              top={virtualRow.start}
              renderEntries={renderEntries}
              rowHeight={rowSize}
              autoHeight={autoHeight}
              showCellOverflowTooltip={showCellOverflowTooltip}
              showValidationMarks={showValidationMarks}
              conditionalFormatStats={conditionalFormatStats}
              conditionalFormatResolvers={conditionalFormatResolvers}
              autoHeightMinHeight={rowHeight}
              verticalAlign={verticalAlign}
              rowHeaderCellStyle={rowHeaderCellStyle}
              isRowHovered={hoveredRowIndex === rowIndex}
              isWholeGridSelected={false}
              isRowSelected={false}
              showRowCheckbox={false}
              isRowChecked={false}
              activeColInRow={entryActiveCol}
              editingColInRow={editingCell && editingCell.row === rowIndex ? editingCell.col : -1}
              selectedColStart={entryInSelection ? selectionSnapshot.startCol : -1}
              selectedColEnd={entryInSelection ? selectionSnapshot.endCol : -1}
              readOnly={readOnly}
              canEditCell={canEditCell}
              onRowHeaderPointerDown={onRowHeaderPointerDown}
              onRowHeaderPointerEnter={onRowHeaderPointerEnter}
              onRowHeaderPointerLeave={onRowHeaderPointerLeave}
              onCellPointerDown={onCellPointerDown}
              onCellPointerEnter={onCellPointerEnter}
              onCellClick={onCellClick}
              onCellDoubleClick={onCellDoubleClick}
              renderCellContent={renderCellContent}
              rowClassName={entrySlot?.className}
              rowStyle={entrySlot?.style}
              slots={slots}
              newRowState={draft ? 'draft' : 'empty'}
              newRowLabel={draft ? newRowLayer.draftHeader : newRowLayer.header}
              newRowPlaceholder={newRowLayer.placeholder}
            />
          );
        }

        // 変更(DS-3-0): filteredRows[rowIndex] / filteredRowKeys[rowIndex] を rowModel 越しへ。
        //   getRow(i) は内部で rows[order[i]] を返すため、旧 filteredRows[i] と参照同一
        //   (= GridBodyRow memo の row props 安定)です。
        //   論点A(呼び出し順): rowKey は row が valid と確定した guard 後に算出します。
        //   getRowKey は内部で resolvedRowKeyGetter(row, sourceIndex) を呼ぶため、カスタム
        //   rowKeyGetter が row を参照する実装だと未ロード/OOB rowIndex で throw し得ます。
        //   そのため「row が valid と確定してから getRowKey を呼ぶ」順を維持します。
        const row = rowModel.getRow(rowIndex);
        // 追加(①-4): serverSide で未ロード(getRow===undefined)の行はスケルトンを描画します。
        //   clientSide の OOB(同じく undefined)は従来どおり null を返します。
        //   未ロード行の getRowKey は viewIndex を返す契約のため、React key は viewIndex 由来で
        //   安定し、ロード完了時に実 row キーへ切り替わって skeleton→実行の差し替えが起きます。
        if (!row) {
          if (!isServerSide) {
            return null;
          }
          // 変更(audit B-04): スケルトンの key は専用の名前空間にします。viewIndex そのままだと、同じ描画窓に
          //   ある「ロード済み行の数値 rowKey」(1 始まり id 等)と衝突し、React の重複 key 警告 + 毎レンダーの
          //   再マウントが起きていました。ロード完了時に実 row キーへ切り替わる(= 差し替え)挙動は不変です。
          return (
            <GridBodySkeletonRow
              key={`__ssg_skeleton__:${rowIndex}`}
              pane={pane}
              ownsRowHeader={ownsRowHeader}
              leadingWidth={leadingWidth}
              rowIndex={rowIndex}
              top={virtualRow.start}
              rowHeight={rowSize}
              ariaRowOffset={rowAriaOffset}
              renderEntries={renderEntries}
              rowHeaderCellStyle={rowHeaderCellStyle}
              isRowHovered={!placeholderRows && hoveredRowIndex === rowIndex}
              showRowCheckbox={enableRowSelection}
              onRowHeaderPointerDown={placeholderRows ? IGNORE_POINTER : onRowHeaderPointerDown}
              onRowHeaderPointerEnter={placeholderRows ? IGNORE_POINTER : onRowHeaderPointerEnter}
              onRowHeaderPointerLeave={placeholderRows ? IGNORE_POINTER : onRowHeaderPointerLeave}
              onCellPointerDown={placeholderRows ? IGNORE_POINTER : onCellPointerDown}
              onCellPointerEnter={placeholderRows ? IGNORE_POINTER : onCellPointerEnter}
              slots={slots}
              placeholder={placeholderRows}
              rowNumberOffset={rowOffset}
            />
          );
        }
        return renderDataRow(rowIndex, row, virtualRow.start, rowSize, null);
      })}
    </>
  );
}

export default GridBodyLayer;