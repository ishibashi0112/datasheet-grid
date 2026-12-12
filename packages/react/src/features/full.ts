// 追加(差し込み式 段階 2): 全部入りの機能セットです(公開コンポーネント SpreadsheetGrid が使う)。
//   Required で型付けし、機能を足したときにここへの入れ忘れを型で検出します。
// 変更(1.0 の準備): 機能の部品は公開型(中身の見えない GridFeature)なので、公開型の表として入れ忘れを検査してから、
//   シェルが使う中身の型として読みます(型の付け替えだけ)。
import { autoHeightFeature } from './autoHeight';
import { changeTrackingFeature } from './changeTracking';
import { diffViewFeature } from './diffView';
import { rangeDecorationsFeature } from './rangeDecorations';
import { excelShortcutsFeature } from './excelShortcuts';
import { columnAutosizeFeature } from './columnAutosize';
import { columnGroupsFeature } from './columnGroups';
import { headerFiltersFeature } from './headerFilters';
import { columnMenuFeature } from './columnMenu';
import { columnReorderFeature } from './columnReorder';
import { conditionalFormatFeature } from './conditionalFormat';
import { contextMenuFeature } from './contextMenu';
import { standardContextMenuFeature } from './standardContextMenu';
import { cellNotesFeature } from './cellNotes';
import { exportFeature } from './export';
import { fillHandleFeature } from './fillHandle';
import { filteringFeature } from './filtering';
import { findFeature } from './find';
import { findReplaceFeature } from './findReplace';
import { richCopyFeature } from './richCopy';
import { groupingFeature } from './grouping';
import { imeDirectInputFeature } from './imeDirectInput';
import { labelRowFeature } from './labelRow';
import { motionExtrasFeature } from './motionExtras';
import { newRowFeature } from './newRow';
import { paginationFeature } from './pagination';
import { cellSpanFeature } from './cellSpan';
import { multiRangeSelectionFeature } from './multiRangeSelection';
import { pinnedRowsFeature } from './pinnedRows';
import { rowDragFeature } from './rowDrag';
import { scrollHintFeature } from './scrollHint';
import { selectSearchFeature } from './selectSearch';
import { dateTimeEditorsFeature } from './dateTimeEditors';
import { multiSelectFeature } from './multiSelect';
import { selectionAggregatesFeature } from './selectionAggregates';
import { serverSideFeature } from './serverSide';
import { toolPanelFeature } from './toolPanel';
import { totalRowFeature } from './totalRow';
import { treeDataFeature } from './treeData';
import type { GridFeatures, ReactGridFeatures } from './types';

export const fullGridFeatures = {
  find: findFeature,
  findReplace: findReplaceFeature,
  richCopy: richCopyFeature,
  fillHandle: fillHandleFeature,
  columnReorder: columnReorderFeature,
  rowDrag: rowDragFeature,
  scrollHint: scrollHintFeature,
  columnAutosize: columnAutosizeFeature,
  totalRow: totalRowFeature,
  pinnedRows: pinnedRowsFeature,
  columnGroups: columnGroupsFeature,
  headerFilters: headerFiltersFeature,
  imeDirectInput: imeDirectInputFeature,
  selectSearch: selectSearchFeature,
  dateTimeEditors: dateTimeEditorsFeature,
  multiSelect: multiSelectFeature,
  changeTracking: changeTrackingFeature,
  diffView: diffViewFeature,
  rangeDecorations: rangeDecorationsFeature,
  excelShortcuts: excelShortcutsFeature,
  newRow: newRowFeature,
  pagination: paginationFeature,
  cellSpan: cellSpanFeature,
  multiRangeSelection: multiRangeSelectionFeature,
  contextMenu: contextMenuFeature,
  standardContextMenu: standardContextMenuFeature,
  cellNotes: cellNotesFeature,
  conditionalFormat: conditionalFormatFeature,
  selectionAggregates: selectionAggregatesFeature,
  motionExtras: motionExtrasFeature,
  export: exportFeature,
  columnMenu: columnMenuFeature,
  toolPanel: toolPanelFeature,
  autoHeight: autoHeightFeature,
  filtering: filteringFeature,
  serverSide: serverSideFeature,
  labelRow: labelRowFeature,
  grouping: groupingFeature,
  treeData: treeDataFeature,
} satisfies Required<GridFeatures> as unknown as Required<ReactGridFeatures>;