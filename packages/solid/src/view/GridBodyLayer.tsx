// 本体の行とセル(1 つのペインぶん)。React 版の view/GridBodyLayer.tsx(GridBodyLayer + GridBodyRow)と同じ DOM と class。
//   データ行と、グループ行(grouping)・ラベル行(labelRow。どちらも部品は機能から)。読み込み中の行(serverSide)・
//   auto-height(autoHeight)・条件付き書式(conditionalFormat)は機能(段階 2)で、シェルが機能の有無を props で渡します。
//   行は rowKey、セルは列の key で対応させます(React 版の key と同じ。並びが変わっても同じ要素が新しい位置へ動くので、
//   animateRows の transition が効く)。変更(1.5.0): 行の並びが同じままで描く範囲だけが変わったとき(スクロール)は、範囲から
//   出たデータ行の要素とセルの部品を、入ってきた行に使い回します(primitives/rowSlots。中身の値だけを書き換える)。
//   Solid は部品を描き直さない(細かく signal で更新する)ので、React 版の memo / 行プリミティブへの畳み込みは要らない。
import { For, Show, createMemo, createRenderEffect, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type {
  CellCoord,
  CellRenderState,
  CellStyleContext,
  CellTreeState,
  GridLabelRow,
  GridRowKey,
  GridTreeRow,
  GridVerticalAlign,
  RowModel,
  RowSelectionState,
} from '@ishibashi0112/spreadsheet-grid-core';
import type { PaneColumnEntry } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
// 追加(1.16.0 / セルの結合): 行ごとの結合の描き方(機能 cellSpan。型だけ import)。
import type {
  CellSpanCellDraw,
  CellSpanLayout,
  RowCellSpans,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellSpanLayout';
import type { SelectionSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridSelectors';
import type { SelectionRangesLookup } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/multiRangeSelection';
import { getCellValue, isCellEditable, isColumnEditable } from '@ishibashi0112/spreadsheet-grid-core/internal/utils/permissions';
import { resolveIsRowSelected } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rowSelection';
import { resolveDataRowNumber } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/labelRows';
import { isSyntheticColumnKey } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/detailRow';
import type { GridNewRowDraft } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridStore';
import { shouldMarkCellOverflowTooltip } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellOverflowTooltip';
import { getInvalidMessage, hasCellValidation } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/validation';
import {
  joinCellNoteTexts,
  normalizeCellNote,
  resolveCellTooltipText,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellNote';
import type { CellNoteIndex } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cellNotes';
import { resolveSlotProps } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/slotProps';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { ConditionalFormatStatsMap } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/conditionalFormat';
import type { FindIndex, FindRange } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/find';
import type { UnsavedCells } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/changeTracking';
import type { SolidGridFeatures } from '../features/types';
import type {
  GridColumn,
  GridResolvedSlots,
  GridSlotProps,
  SolidGridTypes,
  SpreadsheetGridProps,
} from '../model/gridTypes';
import { useGridLocaleText } from '../context/localeText';
import { px } from '../primitives/style';
import { createMemoWhen } from '../primitives/memoWhen';
import { markClickTarget } from '../primitives/clickTarget';
import { assignRowSlots, type RowSlotKind, type RowSlotState } from '../primitives/rowSlots';
import { markReusedRow } from '../primitives/reusedRow';
import { RowSelectionCheckbox } from './RowSelectionCheckbox';
import type { GridPaneKind } from './GridHeaderRow';
import type { GridLabelRowRenderContent } from './GridBodyLabelRow';

// ラベル行の描き方(ラベル行の機能があり labelRow を渡したときだけ。中身は中央ペインだけ、ほかのペインは帯だけ = renderContent が
//   null。中身の sticky の左と幅は展開行のカードと同じ値)。
export type GridBodyLabelRowLayer<T> = {
  Row: NonNullable<SolidGridFeatures['labelRow']>['BodyLabelRow'];
  renderContent: GridLabelRowRenderContent<T> | null;
  contentStickyLeft: number;
  contentWidth: number;
  // labelRow.className を行ごとに解決したもの。
  resolveRowSlot: (labelRow: GridLabelRow<T>) => GridSlotProps | undefined;
};

// 追加(1.8.0 / 変更の追跡): 未保存の印の描き方(trackChanges が効いているときだけ。控えが変わるたびにシェルが作り直す)。
export type GridUnsavedTracking<T> = {
  // 行の控え(列のキー → 保存済みの値。無ければ undefined)。
  getUnsavedCells: (rowKey: GridRowKey) => UnsavedCells | undefined;
  // 比べる列(列のキー → 列)。
  trackedColumns: ReadonlyMap<string, GridColumn<T>>;
  // 未保存のセルの説明(ツールチップと読み上げ。「未保存(変更前: 120)」)。
  describeCell: (column: GridColumn<T>, row: T, savedValue: unknown) => string;
  // 行番号の読み上げの説明(「未保存の変更あり」)。
  rowDescription: string;
  // 追加(1.9.0 の点検 T1-04 / T3-05): ツリーデータの閉じた親の中に未保存の行があるときの行番号の読み上げの説明。
  closedTreeDescription: string;
  // 追加(1.10.0 / trackChanges={{ rows: true }}): グリッドで足した行か(行を追っていなければ undefined)と、その行番号の説明。
  isAddedRow: ((rowKey: GridRowKey) => boolean) | undefined;
  addedRowDescription: string;
  // 追加(1.13.0 / 差分の表示 showOriginal): 変更のセルに前の値(baseline の値)も並べるときの、前の値の文字(並べなければ undefined)。
  describeOriginal?: ((column: GridColumn<T>, row: T, savedValue: unknown) => string) | undefined;
};

// 追加(1.13.0 / 差分の表示 showRemoved): 削除の行の描画設定(削除の行を差し込んでいるときだけ。React 版と同じ)。
export type GridBodyRemovedRowLayer = {
  // 削除の行の行番号の読み上げの名前(「削除した行」)。
  description: string;
};

// 削除の行のセル・行番号のポインタの操作は何もしない(ラベル行と同じく選べない)。
const IGNORE_POINTER = () => {};

// 追加(1.9.0 / ツリーデータ): 行の木の情報が同じか(行モデルは開閉のたびに作り直され、getTreeRow は新しいオブジェクトを返す。
//   親の集計は木の段が同じなら同じ参照)。
const sameTreeRow = (a: GridTreeRow | undefined, b: GridTreeRow | undefined): boolean =>
  a === b ||
  (a !== undefined &&
    b !== undefined &&
    a.level === b.level &&
    a.hasChildren === b.hasChildren &&
    a.open === b.open &&
    a.posInSet === b.posInSet &&
    a.setSize === b.setSize &&
    a.matched === b.matched &&
    a.aggregates === b.aggregates);

// 行の未保存のセル(列のキー → 説明)。中身が同じなら同じとみなす(控えの変化のたびに行のセルへ伝えない)。
type UnsavedTexts = ReadonlyMap<string, string> | undefined;
const sameUnsavedTexts = (a: UnsavedTexts, b: UnsavedTexts): boolean => {
  if (a === b) {
    return true;
  }
  if (!a || !b || a.size !== b.size) {
    return false;
  }
  for (const [key, text] of a) {
    if (b.get(key) !== text) {
      return false;
    }
  }
  return true;
};

// 描く行(core の縦のレイアウトの virtualRows のうち描くもの + 対応に使う rowKey)。
// セルの中身へ渡す位置と状態。どれも読んだときに引く(中身は行・列が変わったときだけ作り直す。位置や状態を読んだ式だけが
//   追従する)。rowKey はこのセルの行のキー(行はキーで対応づけるので変わらない)。
export type GridCellContentContext = CellRenderState & {
  readonly rowIndex: number;
  readonly colIndex: number;
  readonly sourceRowIndex: number;
  readonly rowKey: GridRowKey;
  // セル内検索のこのセルのヒット(無ければ undefined)と、この行にカレントのヒットがあればその番号(無ければ null)。
  readonly findRanges: readonly FindRange[] | undefined;
  readonly findCurrentIndex: number | null;
  // 追加(1.9.0 / ツリーデータ): この行の木の情報(ツリーデータでなければ undefined)。
  readonly treeRow: GridTreeRow | undefined;
};

const NO_SELECTED_COLUMNS: readonly (readonly [number, number])[] = [];
const EMPTY_SLOT = resolveSlotProps<JSX.CSSProperties>(undefined);
// 飾りの無い列のセルで使わない値(セルごとに関数を作らない)。
const NO_VALUE = (): null => null;
// 追加(1.13.0): セルの末尾の印(前の値と未保存の三角)を 1 つの式にまとめます(無い印は null)。
const joinMarks = (
  first: (() => JSX.Element) | null,
  second: (() => JSX.Element) | null,
): (() => JSX.Element) | null =>
  first === null ? second : second === null ? first : () => [first(), second()];
const NO_SLOT = () => EMPTY_SLOT;
const NO_FALSE = (): boolean => false;
const NO_SPAN = (): CellSpanCellDraw | undefined => undefined;
// 追加(1.16.0 / セルの結合): 結合のセルの行と列の数の属性(結合を描く間のセルだけが書く。React 版の JSX の属性と同じ)。
const writeSpanAttributes = (element: HTMLElement, draw: CellSpanCellDraw | undefined): void => {
  const rows = draw && draw.rowSpan > 1 ? String(draw.rowSpan) : null;
  const cols = draw && draw.colSpan > 1 ? String(draw.colSpan) : null;
  for (const [name, value] of [
    ['aria-rowspan', rows],
    ['aria-colspan', cols],
    ['data-ssg-row-span', rows],
    ['data-ssg-col-span', cols],
  ] as const) {
    if (value === null) {
      element.removeAttribute(name);
    } else if (element.getAttribute(name) !== value) {
      element.setAttribute(name, value);
    }
  }
};
// 追加(1.10.0 / 入力行): 値を書いていない入力行の行(利用側の関数には渡さない。セルの中身は空の入力行の文字だけ)。
const EMPTY_NEW_ROW: object = /* @__PURE__ */ Object.freeze({});
// 空の入力行の文字(公開の契約 .ssg-new-row-placeholder。React 版と同じ)。
const renderNewRowPlaceholder = (text: string | null): JSX.Element =>
  text === null ? null : <span class="ssg-new-row-placeholder">{text}</span>;

// class の語を空白でつなぐ(偽の値と空の文字列は飛ばす)。
const joinClasses = (...parts: Array<string | false | null | undefined>): string => {
  let out = '';
  for (const part of parts) {
    if (part) {
      out = out ? `${out} ${part}` : part;
    }
  }
  return out;
};

// 飾りの無い列か(セルの書式 cellClassName・メモ cellNote・組み込みの検査の印・データバー / カラースケール・auto-height の器の
//   どれも無い)。セルの部品の形を決めるので、セルのキー(cellKey)にも入れる(形が変わったらセルを作り直す)。renderCell の
//   有無も同じ(renderCell の中身は行ごとに作るので、セルを作るときに決める)。
const isPlainCellColumn = <T,>(column: PaneColumnEntry<T>['column']): boolean =>
  column.cellClassName === undefined &&
  !column.cellNote &&
  !hasCellValidation(column) &&
  column.conditionalFormat?.dataBar === undefined &&
  column.conditionalFormat?.colorScale === undefined &&
  column.autoHeight !== true;
// 追加(1.9.0 の点検 案 A): セルの書式とメモの文脈の tree(ツリーデータの行のときだけ。React 版の GridBodyRow と同じ)。
const treeStyleOf = (
  treeRow: GridTreeRow | undefined,
  aggregate: boolean,
): { tree: CellTreeState } | null =>
  treeRow
    ? { tree: { level: treeRow.level, hasChildren: treeRow.hasChildren, open: treeRow.open, aggregate } }
    : null;

// セルの形: 'text' = 飾りが無く中身が既定の文字だけ(シェルの isTextCellColumn)/ 'plain' = 飾りが無い / 'decorated'。
type CellShape = 'text' | 'plain' | 'decorated';

// 細い列の状態チップは余白を詰めてアイコンを外す(React 版の view/GridBodyLayer と同じ幅)。
export const CHIP_COMPACT_MAX_WIDTH = 80;

export type GridBodyRowItem = {
  index: number;
  start: number;
  size: number | undefined;
  key: string;
  // サーバーサイドでまだ届いていない行(読み込み中の行を描く)。キーはデータ行と名前空間を分けた `__ssg_skeleton__:<位置>`
  //   なので、行が届くとキーが変わり、本物の行に差し替わる(React 版と同じ)。
  skeleton: boolean;
  // 追加(1.10.0 / 入力行): 入力行(最後のビュー行)。キーは入力行で一定(NEW_ROW_KEY)。
  newRow?: boolean | undefined;
  // 追加(1.16.0 / セルの結合): 窓より上に左上がある縦の結合の行(左上の行を、結合の列だけ窓の一番上の位置に描く)。キーは
  //   `__ssg_span__:<行のキー>`。
  spanGhost?: ReadonlySet<number> | undefined;
};

// 追加(1.10.0 / 入力行): 入力行の描画設定(行番号の読み上げの名前と、列ごとの空の入力行の文字。React 版と同じ)。
export type GridBodyNewRowLayer<T> = {
  header: string;
  draftHeader: string;
  placeholder: (column: GridColumn<T>) => string | null;
};

type GridBodyLayerProps<T> = {
  pane: GridPaneKind;
  ownsRowHeader: boolean;
  leadingWidth: number;
  rowHeight: number;
  rowHeaderWidth: number;
  rows: readonly GridBodyRowItem[];
  entries: readonly PaneColumnEntry<T>[];
  rowModel: RowModel<T>;
  // auto-height(行の高さの実測)の行か。true かつ column.autoHeight のセルは中身を器に入れて測る(React 版と同じ)。
  autoHeight: boolean;
  // 背の高い行での縦の揃え(列の verticalAlign が優先)。
  verticalAlign: GridVerticalAlign | undefined;
  // 条件付き書式の機能(無ければ conditionalFormat を指定した列も素の表示)と、列ごとの min / max。
  conditionalFormat: SolidGridFeatures['conditionalFormat'];
  conditionalFormatStats: ConditionalFormatStatsMap;
  // 追加(1.8.0 / 変更の追跡): 未保存の印(trackChanges が効いていなければ undefined = 描かない)。
  unsavedTracking?: GridUnsavedTracking<T> | undefined;
  // 追加(1.9.0 の点検 T1-04 / T3-05。案 A「閉じた親の行番号に点」): ツリーデータの閉じた親で、中に未保存の行があるものの行の
  //   キー(無ければ null)。行番号に未保存の行と同じ点を出します(行の .ssg-body-row--unsaved は付けない。React 版と同じ)。
  closedTreeUnsaved?: ReadonlySet<GridRowKey> | null | undefined;
  // 追加(1.9.0 / ツリーデータ): 木の列の key(ツリーデータが効いていなければ undefined)。行に aria-level ほか、木の列のセルに
  //   .ssg-tree-cell を付けます(字下げと開閉の印はシェルの renderCellContent が描く。React 版と同じ)。
  treeColumnKey?: string | undefined;
  // セル内検索のヒット(rowIndex → colIndex → 範囲。検索の機能が無い / 閉じているときは空)とカレントのヒットの番号。
  findIndex: FindIndex;
  findCurrentIndex: number | null;
  // 行のグループ化の機能(無い構成ではグループ行を作らない)と、折りたたんでいるグループのキー・開閉の処理。
  grouping: SolidGridFeatures['grouping'];
  collapsedGroupKeys: ReadonlySet<string>;
  onGroupToggle: (groupKey: string) => void;
  // ラベル行の描き方(無ければラベル行を作らない)と、表示中のラベル行の view index(昇順。データ行の行番号はラベル行を飛ばした
  //   通し番号になる。無ければ view index + 1)。
  labelRowLayer: GridBodyLabelRowLayer<T> | undefined;
  labelViewIndexes?: ArrayLike<number> | undefined;
  // 追加(1.10.0 / 入力行): 入力行の描き方(入力行が無ければ undefined)と下書き(core の newRowController が view スライスに書く)。
  newRowLayer?: GridBodyNewRowLayer<T> | undefined;
  newRowDraft?: GridNewRowDraft | null | undefined;
  // 追加(1.13.0 / 差分の表示): 削除の行の描画設定(showRemoved のときだけ)と、変更を回って着いた削除の行のキー。
  removedRowLayer?: GridBodyRemovedRowLayer | undefined;
  changeNavRowKey?: GridRowKey | null | undefined;
  // 追加(1.13.0 / 範囲の飾り): アクティブセルの読み上げの説明に足す名札(無ければ undefined)。
  activeCellDecorationText?: string | undefined;
  // 追加(1.16.0 / セルの結合): 行ごとの結合の描き方(機能 cellSpan があり結合の列があるときだけ)と、結合の中身を留める上の位置
  //   (列見出し + 上の固定行の高さ)。結合を描く行は transform ではなく top で置き(sticky は transform の中で効かない)、下の行に
  //   重ねます(React 版と同じ)。
  cellSpans?: CellSpanLayout<T> | undefined;
  spanStickyTop?: number | undefined;
  // 追加(1.18.0 / 画面で書けるメモ): 書いたメモ(cellNotes)の表(機能 cellNotes が効いているときだけ)。列のメモの後ろに改行でつなぎ、
  //   印は同じ右上の三角(React 版と同じ)。メモのある列のセルは飾りのあるセルで作ります(下の cellShapeOf)。
  cellNotes?: CellNoteIndex | undefined;
  // 読み込み中の行の部品(サーバーサイドのときだけ。機能 features/serverSide)。
  skeletonRow: NonNullable<SolidGridFeatures['serverSide']>['BodySkeletonRow'] | undefined;
  // 追加(1.15.0 / 読み込み中): 読み込み中で行が無い間の骨組みの行(行モデルは未ロードの行だけ)。押しても何もしない。
  placeholderRows?: boolean | undefined;
  ariaRowOffset: number;
  activeCell: CellCoord | null;
  editingCell: CellCoord | null;
  selection: SelectionSnapshot;
  // 追加(1.19.0 / 複数の範囲): 範囲を足しているときの、すべての範囲の和の引き方(足していなければ null = selection だけ)。
  selectionLookup?: SelectionRangesLookup | null | undefined;
  isWholeGridSelected: boolean;
  hoveredRowIndex: number | null;
  enableRowSelection: boolean;
  rowSelectionState: RowSelectionState;
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
  showValidationMarks: boolean;
  showCellOverflowTooltip: boolean;
  getRowClassName: SpreadsheetGridProps<T>['getRowClassName'];
  slots: GridResolvedSlots;
  activeCellDomId: string;
  cellEditorDomId: string;
  // 行は読んだときに引く(読まない中身 = checkbox 列の既定のセルは、行の値が変わっても作り直さない)。
  renderCellContent: (row: () => T, column: GridColumn<T>, cell: GridCellContentContext) => JSX.Element;
  // 追加(Solid 版の速さ): 中身が既定の文字だけになる列か(renderCellContent の既定の分かれ道と同じ条件)と、その文字
  //   (セル内検索のヒットは <mark>。カレントの番号は読んだときに引く)。飾りの無いそういう列のセルは、中身の span を 1 度だけ
  //   作り、文字の式だけが追従します(セルごとの部品を減らす。遠くへ飛ぶたびに見えているセルを作り直すため)。
  isTextCellColumn: (column: GridColumn<T>) => boolean;
  cellText: (
    row: T,
    column: GridColumn<T>,
    findRanges: readonly FindRange[] | undefined,
    findCurrentIndex: () => number | null,
  ) => JSX.Element;
  onRowHeaderPointerDown: (rowIndex: number, event: PointerEvent) => void;
  onRowHeaderPointerEnter: (rowIndex: number, event: PointerEvent) => void;
  onRowHeaderPointerLeave: (rowIndex: number) => void;
  onCellPointerDown: (cell: CellCoord, event: PointerEvent) => void;
  onCellPointerEnter: (cell: CellCoord, event: PointerEvent) => void;
  onCellClick: (cell: CellCoord, event: MouseEvent) => void;
  onCellDoubleClick: (cell: CellCoord, event: MouseEvent) => void;
};

export function GridBodyLayer<T>(props: GridBodyLayerProps<T>) {
  const texts = useGridLocaleText();
  // セルの形(下の cellKey)。列のオブジェクトごとに覚える(For は描く範囲が変わるたびに見えている行 × 列の数だけキーを引く)。
  //   キーは renderCell の有無も見るので、覚えたときと renderCell が違えば決め直す(キーとセルの形をずらさない)。
  //   isTextCellColumn はシェルが機能セットから決めるので、層のあいだ変わらない。
  const cellShapes = new WeakMap<object, { shape: CellShape; renderCell: unknown }>();
  const cellShapeOf = (column: PaneColumnEntry<T>['column']): CellShape => {
    // 追加(1.18.0 / 画面で書けるメモ): 書いたメモが 1 つでもある列は飾りのあるセル(メモの印とツールチップを持つ)。覚えた形は
    //   使わない(メモのある列が変わったらセルを作り直す = 下の switchedCells)。
    if (untrack(() => props.cellNotes)?.columnKeys.has(column.key) === true) {
      return 'decorated';
    }
    // 追加(1.9.0 / ツリーデータ): ツリーデータの間は、木の列(字下げと開閉の印)と集計のある列(子を持つ行は集計)のセルの中身が
    //   既定の文字だけにならないので、文字だけのセルにしません(覚えた形は使わない = ツリーデータを切り替えるとセルを作り直す)。
    if (props.treeColumnKey !== undefined && (column.key === props.treeColumnKey || column.aggFunc != null)) {
      return isPlainCellColumn(column) ? 'plain' : 'decorated';
    }
    const known = cellShapes.get(column);
    if (known !== undefined && known.renderCell === column.renderCell) {
      return known.shape;
    }
    const shape: CellShape = !isPlainCellColumn(column)
      ? 'decorated'
      : props.isTextCellColumn(column as unknown as GridColumn<T>)
        ? 'text'
        : 'plain';
    cellShapes.set(column, { shape, renderCell: column.renderCell });
    return shape;
  };
  // セルは列の key と形で対応させます(形が変わったらセルを作り直す。renderCell の有無も同じ。renderCell の中身は行ごとに
  //   作るので、セルを作るときに決める)。
  const cellKey = (entry: PaneColumnEntry<T>): string =>
    `${entry.column.key}\u0000${cellShapeOf(entry.column)}${entry.column.renderCell ? '+render' : ''}`;
  // 追加(Solid 版の速さ): セルが読むグリッドの設定を層で memo にまとめます(セルごとにシェルの props をたどると、見えている
  //   セルの数だけ読み取りとつなぎが増える)。中身が同じなら知らせない(列の幅が変わるとシェルの値が作り直される)。
  //   編集できるかの 2 つは別の memo(renderCell の ctx.readOnly などを読んだ式が、幅や slot の変化で作り直されないように)。
  //   こちらはそのまま isCellEditable の第 1 引数に渡せる形。
  const editPermission = createMemo(
    () => ({ readOnly: props.readOnly, canEditCell: props.canEditCell }),
    { equals: (a, b) => a.readOnly === b.readOnly && a.canEditCell === b.canEditCell },
  );
  const cellEnv = createMemo(
    () => ({
      showCellOverflowTooltip: props.showCellOverflowTooltip,
      bodyCellSlot: props.slots.bodyCell,
      leadingWidth: props.leadingWidth,
    }),
    {
      equals: (a, b) =>
        a.showCellOverflowTooltip === b.showCellOverflowTooltip &&
        a.bodyCellSlot === b.bodyCellSlot &&
        a.leadingWidth === b.leadingWidth,
    },
  );
  // 行の枠(For のキー)。行の並び(行モデル)が前と同じときだけ、範囲から出たデータ行の枠を入ってきた行に使い回します
  //   (primitives/rowSlots)。グループ行とラベル行は使い回さない(行のキーのまま)。
  const slotKindOf = (row: GridBodyRowItem): RowSlotKind => {
    if (row.skeleton) {
      return 'skeleton';
    }
    // 入力行は使い回さない(キーのまま。React 版も key が一定)。結合の窓より上の左上の行も(キーのまま)。
    if (row.newRow === true || row.spanGhost !== undefined) {
      return 'keyed';
    }
    const model = props.rowModel;
    return model.getGroupRow?.(row.index) !== undefined || model.getLabelRow?.(row.index) !== undefined ? 'keyed' : 'data';
  };
  // 追加(1.16.0 / セルの結合): 窓より上に左上がある結合の行は、このペインに描く列があるときだけ描きます(React 版と同じ)。
  const paneRows = createMemo(() => {
    const rows = props.rows;
    if (!rows.some((row) => row.spanGhost !== undefined)) {
      return rows;
    }
    const entries = props.entries;
    return rows.filter((row) => {
      const ghost = row.spanGhost;
      return ghost === undefined || entries.some((entry) => ghost.has(entry.logicalIndex));
    });
  });
  const slotted = createMemo(
    (prev: { state: RowSlotState<GridBodyRowItem>; model: RowModel<T> } | undefined) => {
      const model = props.rowModel;
      return { state: assignRowSlots(prev?.state, paneRows(), slotKindOf, prev?.model === model), model };
    },
  );
  // 追加(1.16.0 / セルの結合): 結合を描くか。切り替わったら行のセルを作り直します(セルの部品の形が変わる。行は作り直さない)。
  const spanOn = createMemo(() => props.cellSpans !== undefined);
  // 追加(1.18.0 / 画面で書けるメモ): 書いたメモのある列(並べた文字。中身が同じなら知らせない)。変わったら行のセルを作り直します
  //   (セルの形 = cellShapeOf が変わる。行は作り直さない)。
  const noteColumns = createMemo(() => {
    const keys = props.cellNotes?.columnKeys;
    return keys === undefined || keys.size === 0 ? '' : [...keys].sort().join('\u0000');
  });
  // 追加(1.8.0 / 変更の追跡): 未保存の印を描くか。切り替わったら行のセルを作り直します(行は作り直さない = 行のフェードインを
  //   出さない)。印を描かないときは、セルに印の挿し込みを作らない(遠くへ飛ぶたびに見えているセルを作り直す手間を増やさない)。
  const trackingOn = createMemo(() => props.unsavedTracking !== undefined);
  // 追加(1.13.0 / showOriginal): 変更のセルに前の値を並べるか(切り替わったら行のセルを作り直す。印と同じ)。
  const originalOn = createMemo(() => props.unsavedTracking?.describeOriginal !== undefined);
  // 追加(1.9.0 / ツリーデータ): 木の列の key。切り替わったら行のセルを作り直します(セルの形 = cellShapeOf が変わる。行は
  //   作り直さない)。
  const treeKey = createMemo(() => props.treeColumnKey);
  // 追加(1.15.0 / ページ送り): 今のページの先頭の行の通し番号(行モデルはページの中の番号)。aria-rowindex・行番号・利用側へ渡す
  //   行の番号・検索の当たり(通し番号で引く)に足します(React 版と同じ)。
  const rowOffset = createMemo(() => props.rowModel.pageStart ?? 0);
  const rowAriaOffset = createMemo(() => props.ariaRowOffset + rowOffset());
  return (
    <For each={slotted().state.items} keyed={(item) => item.slot}>
      {(item) => {
        // 位置は memo で受ける(描く行の配列は作り直されるたびに新しいオブジェクトになるので、値が同じなら先へ伝えない。
        //   素の関数のままだと、ホバーやスクロールのたびに見えているすべてのセルの中身を作り直す)。
        const rowIndex = createMemo(() => item().index);
        // 読み込み中の行(サーバーサイドでまだ届いていない行)。キーに印があるので、この要素の間は読み込み中の行のまま(届くと
        //   キーが変わって本物の行の要素に替わる)。
        const SkeletonRow = untrack(() => (item().skeleton ? props.skeletonRow : undefined));
        if (SkeletonRow) {
          return (
            <SkeletonRow
              pane={props.pane}
              ownsRowHeader={props.ownsRowHeader}
              leadingWidth={props.leadingWidth}
              rowIndex={rowIndex()}
              top={item().start}
              rowHeight={item().size ?? props.rowHeight}
              ariaRowOffset={rowAriaOffset()}
              rowHeaderWidth={props.rowHeaderWidth}
              entries={props.entries}
              isRowHovered={!props.placeholderRows && props.hoveredRowIndex === rowIndex()}
              showRowCheckbox={props.enableRowSelection}
              onRowHeaderPointerDown={props.placeholderRows ? IGNORE_POINTER : props.onRowHeaderPointerDown}
              onRowHeaderPointerEnter={props.placeholderRows ? IGNORE_POINTER : props.onRowHeaderPointerEnter}
              onRowHeaderPointerLeave={props.placeholderRows ? IGNORE_POINTER : props.onRowHeaderPointerLeave}
              onCellPointerDown={props.placeholderRows ? IGNORE_POINTER : props.onCellPointerDown}
              onCellPointerEnter={props.placeholderRows ? IGNORE_POINTER : props.onCellPointerEnter}
              slots={props.slots}
              placeholder={props.placeholderRows === true}
              rowNumberOffset={rowOffset()}
            />
          );
        }
        // 追加(1.10.0 / 入力行): 入力行の要素か(キーが入力行で一定なので、要素の間は変わらない)と、その状態('empty' = 値を
        //   書いていない / 'draft' = 下書き)。入力行の行は下書きで、値を書くまでは中身の無い行(利用側の関数を呼ばない)。
        const isEntry = untrack(() => item().newRow === true);
        const newRowState = isEntry
          ? createMemo((): 'empty' | 'draft' => (props.newRowDraft?.draft !== undefined ? 'draft' : 'empty'))
          : undefined;
        const newRowBlank = newRowState ? () => newRowState() === 'empty' : NO_FALSE;
        // 追加(1.13.0 / 差分の表示 showRemoved): 削除の行(baseline にあって今は無い行)。行モデルではラベル行と同じく getRow が
        //   undefined で、getRemovedRow が baseline の行。キーの枠(keyed)なので、要素の間は削除の行のまま。baseline の値を読み取り
        //   専用で描き、選べない(ポインタの操作は何もしない。React 版と同じ)。
        const isRemoved = untrack(
          () => !isEntry && props.removedRowLayer !== undefined && props.rowModel.getRemovedRow?.(item().index) !== undefined,
        );
        const row = isEntry
          ? () => (props.newRowLayer ? ((props.newRowDraft?.draft ?? EMPTY_NEW_ROW) as T) : undefined)
          : isRemoved
            ? () => props.rowModel.getRemovedRow?.(rowIndex())
            : () => props.rowModel.getRow(rowIndex());
        // グループ行(グループ化している間だけ rowModel が getGroupRow を持つ。getRow は undefined なので下のデータ行は描かない)。
        //   行のキーの名前空間がデータ行と違う(core の groupRowKey)ので、同じ項目がグループ行とデータ行の間で入れ替わることはない。
        const groupRow = createMemo(() => (props.grouping ? props.rowModel.getGroupRow?.(rowIndex()) : undefined));
        // ラベル行(ラベル行があるときだけ rowModel が getLabelRow を持つ。getRow は undefined)。ラベル行のキーはその行の
        //   rowKeyGetter の値で、データ行と同じ名前空間(ラベル行かは述語で決まるので、述語が変わると同じ項目のまま入れ替わる)。
        const labelRow = createMemo(() =>
          props.labelRowLayer ? props.rowModel.getLabelRow?.(rowIndex()) : undefined,
        );
        return (
          <>
            <Show when={groupRow()}>
              {(group) => {
                const GroupRow = untrack(() => props.grouping)?.BodyGroupRow;
                return GroupRow ? (
                  <GroupRow
                    pane={props.pane}
                    ownsRowHeader={props.ownsRowHeader}
                    leadingWidth={props.leadingWidth}
                    rowIndex={rowIndex()}
                    top={item().start}
                    rowHeight={item().size ?? props.rowHeight}
                    rowHeaderWidth={props.rowHeaderWidth}
                    entries={props.entries}
                    ariaRowOffset={rowAriaOffset()}
                    rowNumberOffset={rowOffset()}
                    isRowHovered={props.hoveredRowIndex === rowIndex()}
                    showRowCheckbox={props.enableRowSelection}
                    groupRow={group()}
                    isCollapsed={props.collapsedGroupKeys.has(group().groupKey)}
                    onGroupToggle={props.onGroupToggle}
                    onRowHeaderPointerEnter={props.onRowHeaderPointerEnter}
                    onRowHeaderPointerLeave={props.onRowHeaderPointerLeave}
                    onCellPointerDown={props.onCellPointerDown}
                    onCellPointerEnter={props.onCellPointerEnter}
                    slots={props.slots}
                  />
                ) : null;
              }}
            </Show>
            <Show when={labelRow()}>
              {(label) => {
                const layer = () => props.labelRowLayer;
                const LabelRow = untrack(layer)?.Row;
                const labelSlot = createMemo(() => resolveSlotProps<JSX.CSSProperties>(layer()?.resolveRowSlot(label())));
                // 行のキーは値の memo で受ける(行モデルをそのまま読むと、render の本体で rowKey を読んだときにどのデータ行の
                //   書き換えでも中身を作り直す)。
                const labelRowKey = createMemo((): GridRowKey => props.rowModel.getRowKey(rowIndex()) ?? rowIndex());
                return LabelRow ? (
                  <LabelRow
                    pane={props.pane}
                    ownsRowHeader={props.ownsRowHeader}
                    rowIndex={rowIndex()}
                    rowKey={labelRowKey()}
                    top={item().start}
                    ariaRowOffset={rowAriaOffset()}
                    rowIndexOffset={rowOffset()}
                    rowHeight={item().size ?? props.rowHeight}
                    rowHeaderWidth={props.rowHeaderWidth}
                    labelRow={label()}
                    renderContent={layer()?.renderContent ?? null}
                    contentStickyLeft={layer()?.contentStickyLeft ?? 0}
                    contentWidth={layer()?.contentWidth ?? 0}
                    rowClassName={labelSlot().className}
                    rowStyle={labelSlot().style}
                    slots={props.slots}
                  />
                ) : null;
              }}
            </Show>
            <Show when={row()}>
              {(currentRow) => {
                // 変更(1.10.0 / 入力行): 入力行の行のキーは、その行(下書き / createRow で作った行)の rowKeyGetter の値(行が
                //   無ければ NEW_ROW_KEY。React 版と同じ)。下書きが変わったら読み直す。
                const rowKey = createMemo((): GridRowKey => {
                  if (isEntry) {
                    void props.newRowDraft;
                  }
                  return props.rowModel.getRowKey(rowIndex()) ?? rowIndex();
                });
                // 別の行に使い回した要素(行のキーが変わった)は、次の次のフレームまで transition を止めます(primitives/reusedRow)。
                //   入力行は使い回さない(キーが変わるのは下書きの行のキーが決まったとき)。
                let rowElement: HTMLDivElement | undefined;
                if (!isEntry && !isRemoved) {
                  createRenderEffect(
                    rowKey,
                    (_next, previous) => {
                      if (previous !== undefined && rowElement) {
                        markReusedRow(rowElement);
                      }
                    },
                    { name: 'reusedRow' },
                  );
                }
                // 元の rows の位置も値の memo(変更、1.5.0 の後)。セルが行モデルを直接読むと、行モデルが変わるたびに(編集・
                //   絞り込み)見えているセルの 2〜3 倍の購読が一度に走る(canEditCell があると編集できるかの式が読む。Solid の
                //   開発ビルドの HUGE_FAN_OUT は 2,000 から)。
                const sourceRowIndex = isEntry || isRemoved
                  ? () => -1
                  : createMemo(() => props.rowModel.getSourceIndex(rowIndex()) ?? rowIndex());
                // 行の高さは値だけの memo(項目のオブジェクトはスクロールのたびに新しくなる)。
                const rowSize = createMemo(() => item().size ?? props.rowHeight);
                // 追加(1.16.0 / セルの結合): 窓より上に左上がある縦の結合の行か(キーが別なので要素の間は変わらない)と、この行の結合の
                //   描き方(中身が同じなら同じオブジェクト)。結合に隠れたセルは描かず、中央のペインでは横の窓の外にある結合の左の列も
                //   描きます(React 版と同じ)。結合を描かない間は memo を作らない。
                //   変更(1.16.0 の別視点のレビュー): 窓より上の左上の行かはキーで決まる(変わらない)が、描く列は窓が動くと変わるので
                //   描く列の memo の中で読みます(最初の列だけを描き続け、窓の一番上に入ってきた別の列の結合が消えていた)。
                const isGhost = untrack(() => item().spanGhost) !== undefined;
                const rowSpans = createMemoWhen(
                  spanOn,
                  (): RowCellSpans<T> | undefined => props.cellSpans?.forRow(rowIndex()),
                  undefined,
                );
                const rowEntries = createMemo((): readonly PaneColumnEntry<T>[] => {
                  const ghostCols = isGhost ? item().spanGhost : undefined;
                  const base = ghostCols
                    ? props.entries.filter((entry) => ghostCols.has(entry.logicalIndex))
                    : props.entries;
                  const spans = rowSpans();
                  if (!spans) {
                    return base;
                  }
                  const extras = props.pane === 'center' ? spans.centerExtras : undefined;
                  const withExtras = extras && extras.length > 0 ? [...extras, ...base] : base;
                  return spans.hidden.size > 0
                    ? withExtras.filter((entry) => !spans.hidden.has(entry.logicalIndex))
                    : withExtras;
                });
                const spanHost = () => rowSpans()?.host === true;
                // 変更(1.10.0 / 入力行): 入力行は行の選択・行のチェックボックス・列の選択に入らない(選べるのはアクティブセルの
                //   セルだけ。React 版と同じ)。
                // 変更(1.13.0): 削除の行も選べない(行の選択・列の選択・範囲・アクティブセル・編集・ホバーの印を付けない)。
                const isRowChecked = createMemo(() =>
                  props.enableRowSelection && !isEntry && !isRemoved
                    ? resolveIsRowSelected(props.rowSelectionState, rowKey())
                    : false,
                );
                // 変更(1.19.0 / 複数の範囲): 範囲を足した表(selectionLookup)では、どれかの行の範囲に入る行。入力行は今までどおり
                //   最後の範囲だけ(足した範囲は入力行に入らない。React 版と同じ)。
                const isRowSelected = createMemo(() => {
                  if (isEntry || isRemoved) {
                    return false;
                  }
                  const lookup = props.selectionLookup;
                  return lookup != null
                    ? lookup.rowSelectedAt(rowIndex())
                    : props.selection.kind === 'row' &&
                        rowIndex() >= props.selection.startRow &&
                        rowIndex() <= props.selection.endRow;
                });
                // この行で選ばれている列の区間(React 版の selectedColStart / selectedColEnd。無ければ空)。
                // 変更(1.19.0 / 複数の範囲): 区間の配列に(範囲を足した表では、すべての範囲の和の帯の列の区間 = 帯ごとに同じ配列)。
                const selectedColRuns = createMemo((): readonly (readonly [number, number])[] => {
                  const selection = props.selection;
                  if (isRemoved) {
                    return NO_SELECTED_COLUMNS;
                  }
                  const lookup = props.selectionLookup;
                  if (lookup != null && !isEntry) {
                    return lookup.colsAt(rowIndex()) ?? NO_SELECTED_COLUMNS;
                  }
                  if (selection.kind === 'col' && !isEntry) {
                    return [[selection.startCol, selection.endCol]];
                  }
                  if (selection.kind === 'cell' && rowIndex() >= selection.startRow && rowIndex() <= selection.endRow) {
                    return [[selection.startCol, selection.endCol]];
                  }
                  return NO_SELECTED_COLUMNS;
                });
                const isColSelected = (col: number): boolean =>
                  selectedColRuns().some(([start, end]) => col >= start && col <= end);
                const activeCol = createMemo(() =>
                  !isRemoved && props.activeCell?.row === rowIndex() ? props.activeCell.col : -1,
                );
                // セル内検索: この行のヒットと、この行にカレントのヒットがあればその番号(無ければ null)。どちらも行ごとの memo に
                //   して、セルは行の値だけを読みます(ヒットの表やカレントの番号をセルごとに読むと、1 回の検索に数千の購読が付く)。
                // 変更(1.15.0 / ページ送り): 当たりの表は通し番号(全ページを探す)。
                const rowFindHits = createMemo(() => props.findIndex.get(rowIndex() + rowOffset()));
                const rowFindCurrent = createMemo((): number | null => {
                  const hits = rowFindHits();
                  const current = hits ? props.findCurrentIndex : null;
                  if (!hits || current === null) {
                    return null;
                  }
                  for (const ranges of hits.values()) {
                    if (ranges.some((range) => range.matchIndex === current)) {
                      return current;
                    }
                  }
                  return null;
                });
                const editingCol = createMemo(() =>
                  !isRemoved && props.editingCell?.row === rowIndex() ? props.editingCell.col : -1,
                );
                // auto-height を使っているか(行ごとの memo)。セルは memo を作らないときに読むたびにこれを見るので、シェルの値を
                //   直接読ませない(auto-height の切り替えで、シェルの値の購読がセルの数の 2 倍になる。Solid の開発ビルドの
                //   HUGE_FAN_OUT は 2,000 から)。
                const rowAutoHeight = createMemo(() => !!props.autoHeight);
                const isHovered = createMemo(() => !isRemoved && props.hoveredRowIndex === rowIndex());
                // 変更(1.10.0 / 入力行): 入力行の getRowClassName は下書きのときだけ(React 版と同じ)。
                const rowSlot = createMemo(() =>
                  newRowBlank() || isRemoved
                    ? EMPTY_SLOT
                    : resolveSlotProps<JSX.CSSProperties>(
                        props.getRowClassName?.(currentRow(), rowIndex() + rowOffset(), {
                          row: currentRow(),
                          rowIndex: rowIndex() + rowOffset(),
                          sourceRowIndex: sourceRowIndex(),
                          rowKey: rowKey(),
                          isSelected: isRowChecked(),
                        }),
                      ),
                );
                // 変更(1.15.0 / ページ送り): 行番号は通し番号。
                const rowNumber = () =>
                  props.labelViewIndexes
                    ? resolveDataRowNumber(props.labelViewIndexes, rowIndex() + rowOffset())
                    : rowIndex() + rowOffset() + 1;
                // 追加(1.8.0 / 変更の追跡): この行の未保存のセル(控えのある列で、今の値が保存済みの値と違う = 打ち直して元の値へ
                //   戻したセルは入らない。React 版と同じく値で決める)と、その説明。印を描かない間は memo を作らない。
                // 変更(1.10.0 / 入力行): 入力行には未保存の印を付けない(まだ行ではない。React 版と同じ)。
                // 変更(1.13.0): 削除の行にも付けない(行そのものが変更)。
                const rowTracking = isEntry || isRemoved ? NO_FALSE : trackingOn;
                const rowUnsavedTexts = createMemoWhen(
                  rowTracking,
                  (): UnsavedTexts => {
                    const marks = props.unsavedTracking;
                    const saved = marks?.getUnsavedCells(rowKey());
                    if (!marks || !saved) {
                      return undefined;
                    }
                    const current = currentRow();
                    let texts: Map<string, string> | undefined;
                    for (const [columnKey, savedValue] of saved) {
                      const trackedColumn = marks.trackedColumns.get(columnKey);
                      if (
                        trackedColumn &&
                        !Object.is(getCellValue(current, trackedColumn as unknown as PaneColumnEntry<T>['column']), savedValue)
                      ) {
                        (texts ??= new Map()).set(columnKey, marks.describeCell(trackedColumn, current, savedValue));
                      }
                    }
                    return texts;
                  },
                  undefined,
                  sameUnsavedTexts,
                );
                const rowUnsaved = () => rowUnsavedTexts() !== undefined;
                // 追加(1.13.0 / 差分の表示 showOriginal): 変更のセルの前の値の文字(並べないときは memo を作らない)。
                const rowOriginalTexts = createMemoWhen(
                  () => rowTracking() && originalOn(),
                  (): UnsavedTexts => {
                    const marks = props.unsavedTracking;
                    const describeOriginal = marks?.describeOriginal;
                    const saved = marks?.getUnsavedCells(rowKey());
                    if (!marks || !describeOriginal || !saved) {
                      return undefined;
                    }
                    const current = currentRow();
                    let texts: Map<string, string> | undefined;
                    for (const [columnKey, savedValue] of saved) {
                      const trackedColumn = marks.trackedColumns.get(columnKey);
                      if (
                        trackedColumn &&
                        !Object.is(getCellValue(current, trackedColumn as unknown as PaneColumnEntry<T>['column']), savedValue)
                      ) {
                        (texts ??= new Map()).set(columnKey, describeOriginal(trackedColumn, current, savedValue));
                      }
                    }
                    return texts;
                  },
                  undefined,
                  sameUnsavedTexts,
                );
                const closedTreeUnsaved = () => props.closedTreeUnsaved?.has(rowKey()) === true;
                // 追加(1.10.0): グリッドで足した行(trackChanges={{ rows: true }}。React 版と同じ)。
                const rowAdded = () => props.unsavedTracking?.isAddedRow?.(rowKey()) === true;
                const rowHeaderDescription = (): string | undefined => {
                  const parts = [
                    rowAdded() ? props.unsavedTracking?.addedRowDescription : undefined,
                    rowUnsaved() ? props.unsavedTracking?.rowDescription : undefined,
                    closedTreeUnsaved() ? props.unsavedTracking?.closedTreeDescription : undefined,
                  ].filter((part): part is string => part !== undefined && part !== '');
                  return parts.length === 0 ? undefined : parts.join(' / ');
                };
                // 追加(1.9.0 / ツリーデータ): この行の木の情報(深さ・子の有無・開閉・きょうだいの位置と数・当たったか・親の集計)。
                //   ツリーデータでない間は memo を作らない。中身が同じなら知らせない(開閉のたびに行モデルが作り直される)。
                const treeRow = createMemoWhen(
                  () => !isEntry && !isRemoved && props.treeColumnKey !== undefined,
                  (): GridTreeRow | undefined => props.rowModel.getTreeRow?.(rowIndex()),
                  undefined,
                  sameTreeRow,
                );
                // セルの未保存の説明と左上の三角(最後の子。既定セルの文字の span を先頭のままにする = 数値トゥイーン)。印を描くかは
                //   セルを作ったときに決める(切り替わるとセルを作り直す。下の Show)。
                const unsavedTextOf = (columnKey: string): (() => string | null) =>
                  untrack(rowTracking) ? () => rowUnsavedTexts()?.get(columnKey) ?? null : NO_VALUE;
                const unsavedMarkOf = (unsavedText: () => string | null) =>
                  untrack(rowTracking)
                    ? () => (unsavedText() !== null ? <span class="ssg-unsaved-mark" aria-hidden="true" /> : null)
                    : null;
                // 追加(1.13.0 / showOriginal): 変更のセルの前の値(CSS の order で文字の前に見せる。未保存の三角の前に置く)。
                const originalTextOf = (columnKey: string): (() => string | null) =>
                  untrack(rowTracking) && untrack(originalOn) ? () => rowOriginalTexts()?.get(columnKey) ?? null : NO_VALUE;
                const originalMarkOf = (originalText: () => string | null) =>
                  untrack(rowTracking) && untrack(originalOn)
                    ? () => {
                        const text = originalText();
                        return text !== null ? (
                          <s class="ssg-diff-original" aria-hidden="true">
                            {text}
                          </s>
                        ) : null;
                      }
                    : null;
                // 追加(1.13.0 / 範囲の飾り): アクティブセルの読み上げの説明に名札を足します(エラー、メモ、未保存、名札の順)。
                const describeCell = (text: string | null, active: boolean): string | undefined => {
                  const decoration = active ? props.activeCellDecorationText : undefined;
                  if (decoration === undefined) {
                    return text ?? undefined;
                  }
                  return text === null ? decoration : `${text}\n${decoration}`;
                };
                // 追加(Solid 版の速さ): 飾りが無く中身が既定の文字だけの列のセル(下の cellShapeOf が 'text')。下の一般のセルと
                //   同じ DOM を、少ない部品で作ります(位置の memo・中身を作り直す式・使わない機能の値を持たない。遠くへ横に
                //   飛ぶと見えているセルをすべて作り直すので、セルごとの部品の数がそのまま手間になる)。
                //   - 位置と幅は項目から直接読む(箱の属性の式だけが読む)。列は memo(文字の式が読む)。
                //   - 中身は span を 1 度だけ作り、文字の式だけが行の値・列・検索のヒットに追従する。
                // 文字だけのセルの箱の class と style の、行で共通の部分(行の className / style とグリッドの bodyCell)。
                const textCellBase = createMemo(() => {
                  const slot = rowSlot();
                  const bodyCell = cellEnv().bodyCellSlot;
                  return {
                    className: joinClasses('ssg-body-cell', slot.className, bodyCell?.className),
                    style: bodyCell?.style || slot.style ? { ...bodyCell?.style, ...slot.style } : undefined,
                  };
                });
                const renderTextCell = (entry: () => PaneColumnEntry<T>): JSX.Element => {
                  // 列は memo で受ける(列の幅や並びが変わると項目が作り直されるが、列が同じなら文字を作り直さない)。
                  const unbound = createMemo(() => entry().column);
                  const column = () => unbound() as unknown as GridColumn<T>;
                  const colIndex = () => entry().logicalIndex;
                  const size = () => entry().paneLocalSize;
                  const isActive = () => activeCol() === colIndex();
                  const isSelected = () =>
                    isRowSelected() ||
                    isColSelected(colIndex());
                  // グリッドの readOnly と列で決まるときは、行や位置を読まない(下の一般のセルと同じ)。
                  const readOnlyCell = (): boolean => {
                    const env = editPermission();
                    return (
                      !isColumnEditable(env.readOnly, unbound()) ||
                      (env.canEditCell !== undefined &&
                        !isCellEditable(env, rowIndex() + rowOffset(), colIndex(), currentRow(), unbound(), {
                          sourceRowIndex: sourceRowIndex(),
                          rowKey: rowKey(),
                        }))
                    );
                  };
                  // 背の高い行で上にそろえるか(auto-height のときだけ。飾りの無い列は auto-height の器を持たないので既定は真ん中)。
                  const alignTop = () =>
                    rowAutoHeight() &&
                    rowSize() > props.rowHeight &&
                    (column().verticalAlign ?? props.verticalAlign ?? 'center') === 'top';
                  // この列の検索のヒット。行にヒットがあるときだけ memo にする(項目が作り直されても、同じヒットなら印を作り直さない)。
                  const findRanges = createMemoWhen(
                    () => rowFindHits() !== undefined,
                    () => rowFindHits()?.get(colIndex()),
                    undefined,
                  );
                  const cell = () => ({ row: rowIndex(), col: colIndex() });
                  const unsavedText = unsavedTextOf(untrack(unbound).key);
                  const unsavedMark = unsavedMarkOf(unsavedText);
                  const originalText = originalTextOf(untrack(unbound).key);
                  // 前の値と未保存の三角は 1 つの式で入れる(式が 2 つ並ぶと、どちらも無いセルにも Solid の目印のコメントが入る)。
                  const trailingMark = joinMarks(originalMarkOf(originalText), unsavedMark);
                  return (
                    <div
                      role="gridcell"
                      aria-colindex={colIndex() + 2}
                      aria-selected={isSelected() ? 'true' : 'false'}
                      aria-readonly={readOnlyCell() ? 'true' : undefined}
                      aria-description={describeCell(unsavedText(), isActive())}
                      id={isActive() ? props.activeCellDomId : undefined}
                      aria-owns={editingCol() === colIndex() ? props.cellEditorDomId : undefined}
                      data-ssg-col-key={column().key}
                      data-ssg-tooltip={unsavedText() ?? undefined}
                      data-ssg-tooltip-overflow={cellEnv().showCellOverflowTooltip ? '' : undefined}
                      class={joinClasses(
                        textCellBase().className,
                        column().align === 'center' && 'ssg-body-cell--align-center',
                        column().align === 'right' && 'ssg-body-cell--align-right',
                        alignTop() && 'ssg-body-cell--valign-top',
                        readOnlyCell() && !isSelected() && 'ssg-body-cell--readonly',
                        unsavedText() !== null && 'ssg-body-cell--unsaved',
                        originalText() !== null && 'ssg-body-cell--with-original',
                        isHovered() && 'ssg-body-cell--row-hovered',
                      )}
                      onPointerDown={(event) => props.onCellPointerDown(cell(), event)}
                      onPointerEnter={(event) => props.onCellPointerEnter(cell(), event)}
                      onClick={(event) => props.onCellClick(cell(), event)}
                      onDblClick={(event) => props.onCellDoubleClick(cell(), event)}
                      ref={markClickTarget}
                      style={{
                        ...textCellBase().style,
                        left: px(cellEnv().leadingWidth + entry().paneLocalStart),
                        width: px(size()),
                        'min-width': px(size()),
                        height: px(rowSize()),
                        'word-break': column().wordBreak,
                        'line-break': column().lineBreak,
                        'z-index': isActive() ? 3 : 1,
                      }}
                    >
                      <span class="ssg-cell-value">
                        {props.cellText(currentRow(), column(), findRanges(), rowFindCurrent)}
                      </span>
                      {trailingMark}
                    </div>
                  );
                };
                // 行のセル(列の key と形で対応させる)。
                const cells = () => {
                  // 追加(1.16.0 / セルの結合): 結合を描く間のセルか(作ったときに決める。切り替わるとセルを作り直す = switchedCells)。
                  const spanMode = untrack(spanOn);
                  return (
                  <For each={rowEntries()} keyed={cellKey}>
                    {(entry) => {
                      // 飾りの無い列のセル(下の isPlainCellColumn)は、書式・メモ・検査の印・データバー・auto-height の器の
                      //   部品を作りません(段 3-4 / S12-03。遠くへスクロールするたびに見えているセルを作り直すので、セルごとの
                      //   memo と Show の数がそのまま手間になる)。列の指定が変わって形が変わったときは、キー(cellKey)が変わって
                      //   セルを作り直します。中身が既定の文字だけならさらに部品の少ないセル(上の renderTextCell)。
                      const shape = untrack(() => cellShapeOf(entry().column));
                      // 入力行は下の一般のセル(空の入力行の文字と、値を書いた後の中身を切り替える)。
                      // 変更(1.16.0): 結合を描く間も下の一般のセル(結合の幅・高さと中身の器を持つ)。
                      if (shape === 'text' && !isEntry && !isRemoved && !spanMode) {
                        return renderTextCell(entry);
                      }
                      const plain = shape !== 'decorated';
                      // 追加(1.10.0 / 入力行): 入力行の合成列(行ドラッグの掴み手・展開トグル)は空のセル。値を書いていない入力行は
                      //   空の入力行の文字だけで、書式・メモ・検査の印・条件付き書式を付けない(利用側の関数を呼ばない。React 版と同じ)。
                      const newRowSynthetic = isEntry && untrack(() => isSyntheticColumnKey(entry().column.key));
                      // 追加(1.13.0): 削除の行は値だけ(書式の関数・メモ・検査の印・条件付き書式を付けない)。合成列は空(動かせない・
                      //   開けない。React 版と同じ)。
                      const removedSynthetic = isRemoved && untrack(() => isSyntheticColumnKey(entry().column.key));
                      const decorOff = newRowSynthetic || isRemoved ? () => true : newRowBlank;
                      const unbound = createMemo(() => entry().column);
                      const column = () => unbound() as unknown as GridColumn<T>;
                      const colIndex = createMemo(() => entry().logicalIndex);
                      // 追加(1.16.0 / セルの結合): このセルの結合の描き方(結合の左上のセルだけ。幅と高さは結合ぶん)。
                      const spanDraw = spanMode
                        ? createMemo(() => rowSpans()?.cells.get(colIndex()))
                        : NO_SPAN;
                      const spanned = spanMode ? createMemo(() => spanDraw() !== undefined) : NO_FALSE;
                      const size = () => spanDraw()?.width ?? entry().paneLocalSize;
                      const isActive = () => activeCol() === colIndex();
                      const isEditing = () => editingCol() === colIndex();
                      const isSelected = () =>
                        isRowSelected() ||
                        isColSelected(colIndex());
                      // 編集できないセルか。memo にしません(読むのは箱の属性の計算と、中身が ctx.readOnly を読んだ式だけ。
                      //   セルを作るたびの memo の手間を減らす。段 3-4)。変更(Solid 版の速さ): グリッドの readOnly と列で
                      //   決まるとき(canEditCell が無いときも)は、行や位置を読まない(読むと、行の値や位置が変わるたびに箱の
                      //   属性を計算し直す)。
                      // 変更(1.10.0 / 入力行): 値を書いていない入力行は列とグリッドの読み取り専用だけで決める(canEditCell は行が要る)。
                      const readOnlyCell = (): boolean => {
                        if (isRemoved) {
                          return true;
                        }
                        const env = editPermission();
                        return (
                          !isColumnEditable(env.readOnly, unbound()) ||
                          (env.canEditCell !== undefined &&
                            !newRowBlank() &&
                            !isCellEditable(env, rowIndex() + rowOffset(), colIndex(), currentRow(), unbound(), {
                              sourceRowIndex: sourceRowIndex(),
                              rowKey: rowKey(),
                            }))
                        );
                      };
                      const value = () => getCellValue(currentRow(), unbound());
                      // 追加(1.9.0 / ツリーデータ。TDA-2): 子を持つ行の集計のセル(画面は集計値)。入力の検査の印と条件付き書式を
                      //   付けず、書式とメモの文脈の value は集計値にします(React 版と同じ)。
                      const treeAggregates = () => {
                        const aggregates = treeRow()?.aggregates;
                        return aggregates !== undefined && Object.prototype.hasOwnProperty.call(aggregates, column().key)
                          ? aggregates
                          : undefined;
                      };
                      const shownValue = () => {
                        const aggregates = treeAggregates();
                        return aggregates !== undefined ? aggregates[column().key] : value();
                      };
                      // 省略できる機能の値は、その機能を使う列(行)のセルだけ memo にします(primitives/memoWhen。遠くへスクロール
                      //   するたびに見えているセルを作り直すので、使わない機能の memo を作らない)。
                      const findRanges = createMemoWhen(
                        () => rowFindHits()?.has(colIndex()) === true,
                        () => rowFindHits()?.get(colIndex()),
                        undefined,
                      );
                      // セルの中身へ渡す位置と操作の状態は、読んだときに引く形にする(中身を作る式が読まないように)。
                      //   クリックの pointerdown でアクティブセルが変わるたびに中身を作り直すと、pointerup が別の要素に落ちて
                      //   click が起きない(チェックボックスのセルや renderCell のボタンが押せない)。並べ替えで行の位置が
                      //   変わるたびに作り直すと、renderCell の中の入力欄のフォーカスが外れる。React は同じ要素を使い回す。
                      const cellState: GridCellContentContext = {
                        get rowIndex() {
                          return rowIndex();
                        },
                        get colIndex() {
                          return colIndex();
                        },
                        get sourceRowIndex() {
                          return sourceRowIndex();
                        },
                        get rowKey() {
                          return rowKey();
                        },
                        get findRanges() {
                          return findRanges();
                        },
                        get findCurrentIndex() {
                          return rowFindCurrent();
                        },
                        get treeRow() {
                          return treeRow();
                        },
                        get isActive() {
                          return isActive();
                        },
                        get isSelected() {
                          return isSelected();
                        },
                        get isEditing() {
                          return isEditing();
                        },
                        get readOnly() {
                          return readOnlyCell();
                        },
                      };
                      // セルの書式とメモに渡す文脈(どちらも無い列では作らない。React 版と同じ)。
                      const needsStyleContext = () => typeof column().cellClassName === 'function' || !!column().cellNote;
                      const styleContext = plain ? NO_VALUE : createMemoWhen(
                        () => !decorOff() && needsStyleContext(),
                        (): CellStyleContext<T, SolidGridTypes> | null => ({
                          row: currentRow(),
                          rowIndex: rowIndex() + rowOffset(),
                          sourceRowIndex: sourceRowIndex(),
                          rowKey: rowKey(),
                          colIndex: colIndex(),
                          value: shownValue(),
                          column: column(),
                          isActive: isActive(),
                          isSelected: isSelected(),
                          isEditing: isEditing(),
                          readOnly: readOnlyCell(),
                          // 追加(1.9.0 の点検 案 A): ツリーデータの行のセルのときだけ、深さ・子の有無・開閉と集計のセルか(React 版と同じ)。
                          ...treeStyleOf(treeRow(), treeAggregates() !== undefined),
                        }),
                        null,
                      );
                      const conditionalCell = plain || newRowSynthetic || removedSynthetic ? NO_SLOT : createMemoWhen(
                        () => column().cellClassName !== undefined,
                        () => {
                          const cellClassName = column().cellClassName;
                          const context = styleContext();
                          return resolveSlotProps<JSX.CSSProperties>(
                            typeof cellClassName === 'function' ? (context ? cellClassName(context) : undefined) : cellClassName,
                          );
                        },
                        resolveSlotProps<JSX.CSSProperties>(undefined),
                      );
                      // 条件付き書式(データバー / カラースケール)。指定のある列だけ値と集計を読みます(React 版と同じ)。
                      //   帯は .ssg-cf-bar(絶対配置・文字の下)、背景色は inline の color-mix()(文字色は変えない)。
                      const formatRules = () =>
                        props.conditionalFormat && !decorOff() ? column().conditionalFormat : undefined;
                      const dataBar = plain ? NO_VALUE : createMemoWhen(
                        () => formatRules()?.dataBar !== undefined,
                        () => {
                          const feature = props.conditionalFormat;
                          const rules = formatRules();
                          return feature && rules?.dataBar && treeAggregates() === undefined
                            ? feature.resolveDataBar(rules.dataBar, value(), props.conditionalFormatStats.get(column().key))
                            : null;
                        },
                        null,
                      );
                      const scaleBackground = plain ? NO_VALUE : createMemoWhen(
                        () => formatRules()?.colorScale !== undefined,
                        () => {
                          const feature = props.conditionalFormat;
                          const rules = formatRules();
                          return feature && rules?.colorScale && treeAggregates() === undefined
                            ? feature.resolveColorScaleBackground(
                                rules.colorScale,
                                value(),
                                props.conditionalFormatStats.get(column().key),
                              )
                            : null;
                        },
                        null,
                      );
                      const dataBarColor = () => {
                        const bar = dataBar();
                        const rules = formatRules()?.dataBar;
                        return bar ? (bar.negative ? rules?.negativeColor : rules?.color) : undefined;
                      };
                      const invalidMessage = plain ? NO_VALUE : createMemoWhen(
                        () => !decorOff() && !!props.showValidationMarks && hasCellValidation(unbound()),
                        () => (treeAggregates() !== undefined ? null : getInvalidMessage(unbound(), currentRow(), value(), texts())),
                        null,
                      );
                      const columnNote = plain ? NO_VALUE : createMemoWhen(
                        () => !decorOff() && !!column().cellNote,
                        () => {
                          const note = column().cellNote;
                          const context = styleContext();
                          return note && context ? normalizeCellNote(note(context)) : null;
                        },
                        null,
                      );
                      // 追加(1.18.0 / 画面で書けるメモ): 書いたメモ(cellNotes)も列のメモの後ろに改行でつなぎます(印は同じ三角)。入力行の
                      //   空の行・合成列・削除の行には付けません(メモを付けられない所。React 版と同じ)。
                      const userNote = plain ? NO_VALUE : createMemoWhen(
                        () => !decorOff() && props.cellNotes?.active === true,
                        () => {
                          const text = props.cellNotes?.getRow(rowKey())?.get(untrack(unbound).key)?.text;
                          return text === undefined ? null : normalizeCellNote(text);
                        },
                        null,
                      );
                      const cellNote = plain ? NO_VALUE : () => joinCellNoteTexts(columnNote(), userNote());
                      const unsavedText = unsavedTextOf(untrack(unbound).key);
                      const unsavedMark = unsavedMarkOf(unsavedText);
                      const originalText = originalTextOf(untrack(unbound).key);
                      const trailingMark = joinMarks(originalMarkOf(originalText), unsavedMark);
                      const tooltipText = () => resolveCellTooltipText(invalidMessage(), cellNote(), unsavedText());
                      // auto-height の列のセルは、箱はほかのセルと同じく行の高さで、中身を器(data-autoheight-content)に
                      //   入れて器の高さを測ります(React 版 DU-32)。背の高い行での揃えは、未指定なら auto-height の列が上、
                      //   ほかの列は真ん中(1 行の行ではどれも真ん中)。
                      //   2 つの真偽値は 1 つの値(1 = auto-height のセル、2 = 上にそろえる)にまとめます。auto-height を使わない
                      //   ときは memo を作らず、行ごとの rowAutoHeight だけを読みます。
                      const autoHeightFlags = createMemoWhen(
                        rowAutoHeight,
                        () => {
                          const content = column().autoHeight === true;
                          const top =
                            rowSize() > props.rowHeight &&
                            (column().verticalAlign ?? props.verticalAlign ?? (content ? 'top' : 'center')) === 'top';
                          return (content ? 1 : 0) | (top ? 2 : 0);
                        },
                        0,
                      );
                      // 変更(1.16.0): 結合のセルの中身は行の高さを決めません(測らない)。
                      const isAutoHeightCell = () => (autoHeightFlags() & 1) !== 0 && !spanned();
                      const alignTop = () => (autoHeightFlags() & 2) !== 0;
                      const markOverflowTooltip = () =>
                        shouldMarkCellOverflowTooltip({
                          enabled: cellEnv().showCellOverflowTooltip,
                          isAutoHeightCell: isAutoHeightCell(),
                          hasRenderCell: column().renderCell !== undefined,
                        });
                      const cell = () => ({ row: rowIndex(), col: colIndex() });
                      // 利用側の renderCell(と合成列)の中身は行ごとに作ります(要素を別の行に使い回したときに、中の signal や
                      //   入力欄の状態が別の行へ持ち越されないように。React 版は行ごとに別の要素)。行のキーを読んだ式の中で作るので、
                      //   キーが変わると作り直す(renderCell の有無はセルのキー cellKey に入っている)。
                      const keyedContent = untrack(() => entry().column.renderCell !== undefined);
                      // 追加(1.13.0 のレビュー DB-4): 削除の行は renderCell と条件付き書式(状態チップ・文字を出さないデータバー)を
                      //   使わず、値の文字にします(React 版と同じ)。
                      const contentColumn = isRemoved
                        ? createMemo((): GridColumn<T> => {
                            const current = column();
                            return current.renderCell || current.conditionalFormat
                              ? { ...current, renderCell: undefined, conditionalFormat: undefined }
                              : current;
                          })
                        : column;
                      // セルの中身。飾りの無い列は中身だけ(中身を作る式が読んだ値 = 行の値などが変わったときに作り直す)。
                      const cellChildren = plain
                        ? () => props.renderCellContent(currentRow, contentColumn(), cellState)
                        : () => (
                            <>
                              <Show when={dataBar()}>
                                {(bar) => (
                                  <span
                                    class={['ssg-cf-bar', { 'ssg-cf-bar--negative': bar().negative }]}
                                    style={{
                                      left: `${bar().start}%`,
                                      width: `${bar().end - bar().start}%`,
                                      ...(dataBarColor() ? { 'background-color': dataBarColor() } : null),
                                    }}
                                    aria-hidden="true"
                                  />
                                )}
                              </Show>
                              <Show
                                when={isAutoHeightCell()}
                                fallback={props.renderCellContent(currentRow, contentColumn(), cellState)}
                              >
                                <div class="ssg-autoheight-content" data-autoheight-content="">
                                  {props.renderCellContent(currentRow, contentColumn(), cellState)}
                                </div>
                              </Show>
                            </>
                          );
                      const dataContent = keyedContent
                        ? () => {
                            rowKey();
                            return cellChildren();
                          }
                        : cellChildren;
                      // 追加(1.10.0 / 入力行): 合成列は空、値を書いていない入力行は空の入力行の文字だけ(編集中のセルは出さない)。
                      const cellContent = removedSynthetic
                        ? NO_VALUE
                        : !isEntry
                        ? dataContent
                        : newRowSynthetic
                          ? NO_VALUE
                          : () =>
                              newRowBlank()
                                ? renderNewRowPlaceholder(isEditing() ? null : (props.newRowLayer?.placeholder(column()) ?? null))
                                : dataContent();
                      // 追加(1.16.0 / セルの結合): 結合のセルの中身は 1 行ぶんの高さで上に留めます(縦の結合はスクロールしても見える所に
                      //   付いていく。React 版と同じ)。
                      const shownContent = spanMode
                        ? () => (
                            <Show when={spanned()} fallback={cellContent()}>
                              <div
                                class="ssg-cell-span-content"
                                style={{ top: px(props.spanStickyTop ?? 0), height: px(rowSize()) }}
                              >
                                {cellContent()}
                              </div>
                            </Show>
                          )
                        : cellContent;
                      // 結合の行と列の数(aria-rowspan / aria-colspan と data-ssg-row-span / data-ssg-col-span)。結合を描く間のセル
                      //   だけ書きます(ほかのセルに属性の式を増やさない)。
                      let spanElement: HTMLDivElement | undefined;
                      if (spanMode) {
                        createRenderEffect(spanDraw, (draw) => {
                          if (spanElement) {
                            writeSpanAttributes(spanElement, draw);
                          }
                        });
                      }
                      const bindSpanAttributes = (element: HTMLDivElement) => {
                        markClickTarget(element);
                        spanElement = element;
                        writeSpanAttributes(element, untrack(spanDraw));
                      };
                      return (
                        <div
                          role="gridcell"
                          aria-colindex={colIndex() + 2}
                          aria-selected={isSelected() ? 'true' : 'false'}
                          aria-readonly={readOnlyCell() ? 'true' : undefined}
                          aria-invalid={invalidMessage() !== null ? 'true' : undefined}
                          aria-description={describeCell(tooltipText(), isActive())}
                          id={isActive() ? props.activeCellDomId : undefined}
                          aria-owns={isEditing() ? props.cellEditorDomId : undefined}
                          data-ssg-col-key={column().key}
                          data-autoheight-cell={isAutoHeightCell() ? '' : undefined}
                          data-ssg-tooltip={tooltipText() ?? undefined}
                          data-ssg-tooltip-overflow={markOverflowTooltip() ? '' : undefined}
                          class={joinClasses(
                            'ssg-body-cell',
                            treeRow() !== undefined && column().key === props.treeColumnKey && 'ssg-tree-cell',
                            rowSlot().className,
                            conditionalCell().className,
                            cellEnv().bodyCellSlot?.className,
                            column().align === 'center' && 'ssg-body-cell--align-center',
                            column().align === 'right' && 'ssg-body-cell--align-right',
                            dataBar() !== null && 'ssg-body-cell--cf-bar',
                            scaleBackground() !== null && 'ssg-body-cell--cf-scale',
                            formatRules()?.chips !== undefined && size() < CHIP_COMPACT_MAX_WIDTH && 'ssg-body-cell--chip-compact',
                            isAutoHeightCell() && 'ssg-body-cell--autoheight',
                            alignTop() && 'ssg-body-cell--valign-top',
                            readOnlyCell() && !isSelected() && 'ssg-body-cell--readonly',
                            // 追加(1.9.0 の点検 案 A「今の見た目 + 目印のクラス」): 子を持つ行の集計のセル(公開の契約)。
                            treeAggregates() !== undefined && 'ssg-body-cell--tree-aggregate',
                            invalidMessage() !== null && 'ssg-body-cell--invalid',
                            cellNote() !== null && 'ssg-body-cell--has-note',
                            unsavedText() !== null && 'ssg-body-cell--unsaved',
                            originalText() !== null && 'ssg-body-cell--with-original',
                            // 変更(1.16.0): 結合のセルは行のホバーの色を塗りません(ほかの行にもかかるため)。
                            isHovered() && !spanned() && 'ssg-body-cell--row-hovered',
                            spanned() && 'ssg-body-cell--spanned',
                          )}
                          onPointerDown={(event) => {
                            if (isRemoved) {
                              return;
                            }
                            // ツリーデータの開閉の印も展開行の印と同じく開閉だけ(セルの操作にしない。1.9.0)。
                            if (event.target instanceof Element && event.target.closest('.ssg-detail-toggle, .ssg-tree-toggle')) {
                              return;
                            }
                            props.onCellPointerDown(cell(), event);
                          }}
                          onPointerEnter={isRemoved ? IGNORE_POINTER : (event) => props.onCellPointerEnter(cell(), event)}
                          onClick={isRemoved ? IGNORE_POINTER : (event) => props.onCellClick(cell(), event)}
                          onDblClick={isRemoved ? IGNORE_POINTER : (event) => props.onCellDoubleClick(cell(), event)}
                          ref={spanMode ? bindSpanAttributes : markClickTarget}
                          style={{
                            ...cellEnv().bodyCellSlot?.style,
                            ...(scaleBackground() !== null ? { 'background-color': scaleBackground() as string } : null),
                            ...rowSlot().style,
                            ...conditionalCell().style,
                            left: px(cellEnv().leadingWidth + entry().paneLocalStart),
                            width: px(size()),
                            'min-width': px(size()),
                            height: px(spanDraw()?.height ?? rowSize()),
                            'word-break': column().wordBreak,
                            'line-break': column().lineBreak,
                            'z-index': isActive() ? 3 : 1,
                          }}
                        >
                          {shownContent()}
                          {trailingMark}
                        </div>
                      );
                    }}
                  </For>
                  );
                };
                // 未保存の印の有無(trackingOn)かツリーデータ(treeKey)を切り替えたら行のセルを作り直す(For の keyed の
                //   cellKey = セルの形と、セルの印の挿し込みは作ったときにだけ決まる)。書いたメモのある列(noteColumns)が変わったときも。
                const switchedCells = createMemo(() => {
                  trackingOn();
                  originalOn();
                  treeKey();
                  spanOn();
                  noteColumns();
                  return untrack(cells);
                });
                return (
                  <div
                    ref={(element) => {
                      rowElement = element;
                    }}
                    data-pane={props.pane}
                    data-row-index={rowIndex()}
                    role="row"
                    aria-rowindex={rowIndex() + 2 + rowAriaOffset()}
                    aria-selected={
                      props.enableRowSelection && !isEntry && !isRemoved ? (isRowChecked() ? 'true' : 'false') : undefined
                    }
                    data-row-key={String(rowKey())}
                    data-ssg-new-row={newRowState?.()}
                    // 追加(1.9.0 / ツリーデータ): 深さ(一番上 = 1)・開閉(見えている子がある行)・きょうだいの中の位置と数。
                    aria-level={treeRow() !== undefined ? treeRow()!.level + 1 : undefined}
                    aria-expanded={treeRow()?.hasChildren ? (treeRow()!.open ? 'true' : 'false') : undefined}
                    aria-posinset={treeRow()?.posInSet}
                    aria-setsize={treeRow()?.setSize}
                    data-ssg-tree-level={treeRow()?.level}
                    class={joinClasses(
                      'ssg-body-row',
                      rowSlot().className,
                      props.slots.bodyRow?.className,
                      isRowChecked() && 'ssg-body-row--checked',
                      rowUnsaved() && 'ssg-body-row--unsaved',
                      // 追加(1.10.0): グリッドで足した行。
                      rowAdded() && 'ssg-body-row--added',
                      treeRow()?.matched === false && 'ssg-body-row--tree-unmatched',
                      // 追加(1.10.0): 入力行(公開の契約。状態は data-ssg-new-row)。
                      isEntry && 'ssg-body-row--new',
                      // 追加(1.13.0 / 差分の表示): 削除の行と、変更を回って着いた削除の行。
                      isRemoved && 'ssg-body-row--removed',
                      isRemoved &&
                        props.changeNavRowKey !== null &&
                        props.changeNavRowKey !== undefined &&
                        props.changeNavRowKey === rowKey() &&
                        'ssg-body-row--change-target',
                      // 追加(1.16.0 の別視点のレビュー): 縦の結合を描く行(内部のクラス。行の枠は押せず、塗りはセルで)。
                      spanHost() && 'ssg-body-row--span-host',
                    )}
                    style={{
                      ...props.slots.bodyRow?.style,
                      ...rowSlot().style,
                      height: px(rowSize()),
                      // 変更(1.16.0): 縦の結合を描く行は top で置き(中身の sticky を効かせる)、塗りの閉じ込めを外して下の行に重ねます。
                      ...(spanHost()
                        ? { top: px(item().start), transform: 'none', contain: 'layout style', 'z-index': 1 }
                        : { transform: `translateY(${item().start}px)` }),
                    }}
                  >
                    <Show when={props.ownsRowHeader && !isGhost}>
                      <div
                        role="rowheader"
                        aria-colindex={1}
                        aria-description={rowHeaderDescription()}
                        onPointerDown={isRemoved ? IGNORE_POINTER : (event) => props.onRowHeaderPointerDown(rowIndex(), event)}
                        onPointerEnter={isRemoved ? IGNORE_POINTER : (event) => props.onRowHeaderPointerEnter(rowIndex(), event)}
                        onPointerLeave={isRemoved ? IGNORE_POINTER : () => props.onRowHeaderPointerLeave(rowIndex())}
                        class={joinClasses(
                          'ssg-header-cell ssg-row-header-cell',
                          rowSlot().className,
                          props.slots.rowHeaderCell?.className,
                          props.enableRowSelection && !isEntry && !isRemoved && 'ssg-row-header-cell--checkbox',
                          // 追加(1.10.0): 入力行の行番号(＊ / 下書きは ✎)。
                          isEntry && 'ssg-row-header-cell--new',
                          (rowUnsaved() || closedTreeUnsaved()) && 'ssg-row-header-cell--unsaved',
                          // 追加(1.10.0): グリッドで足した行の行番号(左の縦の線)。
                          rowAdded() && 'ssg-row-header-cell--added',
                          // 追加(1.13.0): 削除の行の行番号(「−」)。
                          isRemoved && 'ssg-row-header-cell--removed',
                          ((props.isWholeGridSelected && !isEntry && !isRemoved) || isRowSelected()) && 'ssg-header-cell--selected',
                          isHovered() && 'ssg-header-cell--hovered',
                        )}
                        style={{
                          ...props.slots.rowHeaderCell?.style,
                          ...rowSlot().style,
                          width: px(props.rowHeaderWidth),
                          'min-width': px(props.rowHeaderWidth),
                          height: px(rowSize()),
                        }}
                      >
                        {isRemoved ? (
                          // 追加(1.13.0): 削除の行は行番号を取らないので「−」と、読み上げの名前を見えない文字で(入力行の印と同じ)。
                          <>
                            <span aria-hidden="true">{'\u2212'}</span>
                            <span class="ssg-visually-hidden">{props.removedRowLayer?.description}</span>
                          </>
                        ) : newRowState ? (
                          // 追加(1.10.0): 入力行の行番号は印(＊ / ✎)なので、読み上げの名前を見えない文字で添える(E4-08)。
                          <>
                            <span aria-hidden="true">{newRowState() === 'draft' ? '\u270E' : '\uFF0A'}</span>
                            <span class="ssg-visually-hidden">
                              {newRowState() === 'draft' ? props.newRowLayer?.draftHeader : props.newRowLayer?.header}
                            </span>
                          </>
                        ) : (
                          <Show when={props.enableRowSelection} fallback={rowNumber()}>
                            <RowSelectionCheckbox
                              slot={props.slots.checkbox}
                              label={formatLocaleText(texts().selectRow, { row: rowNumber() })}
                              state={isRowChecked() ? 'checked' : 'unchecked'}
                            />
                          </Show>
                        )}
                      </div>
                    </Show>
                    {switchedCells()}
                  </div>
                );
              }}
            </Show>
          </>
        );
      }}
    </For>
  );
}