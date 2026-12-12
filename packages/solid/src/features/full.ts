// 全部入りの機能セットです(SpreadsheetGrid が使う)。Required で型付けし、機能を足したときにここへの入れ忘れを型で検出します。
import { autoHeightFeature } from './autoHeight';
import { columnAutosizeFeature } from './columnAutosize';
import { columnGroupsFeature } from './columnGroups';
import { headerFiltersFeature } from './headerFilters';
import { columnMenuFeature } from './columnMenu';
import { columnReorderFeature } from './columnReorder';
import { conditionalFormatFeature } from './conditionalFormat';
import { contextMenuFeature } from './contextMenu';
import { standardContextMenuFeature } from './standardContextMenu';
import { cellNotesFeature } from './cellNotes';
import { multiRangeSelectionFeature } from './multiRangeSelection';
import { exportFeature } from './export';
import { fillHandleFeature } from './fillHandle';
import { filteringFeature } from './filtering';
import { findFeature } from './find';
import { findReplaceFeature } from './findReplace';
import { richCopyFeature } from './richCopy';
import { groupingFeature } from './grouping';
import { imeDirectInputFeature } from './imeDirectInput';
import { labelRowFeature } from './labelRow';
import { serverSideFeature } from './serverSide';
import { motionExtrasFeature } from './motionExtras';
import { pinnedRowsFeature } from './pinnedRows';
import { rowDragFeature } from './rowDrag';
import { scrollHintFeature } from './scrollHint';
import { selectSearchFeature } from './selectSearch';
import { dateTimeEditorsFeature } from './dateTimeEditors';
import { multiSelectFeature } from './multiSelect';
import { changeTrackingFeature } from './changeTracking';
import { diffViewFeature } from './diffView';
import { rangeDecorationsFeature } from './rangeDecorations';
import { paginationFeature } from './pagination';
import { cellSpanFeature } from './cellSpan';
import { excelShortcutsFeature } from './excelShortcuts';
import { newRowFeature } from './newRow';
import { treeDataFeature } from './treeData';
import { selectionAggregatesFeature } from './selectionAggregates';
import { toolPanelFeature } from './toolPanel';
import { totalRowFeature } from './totalRow';
import type { GridFeatures, SolidGridFeatures } from './types';

export const fullGridFeatures = {
  export: exportFeature,
  autoHeight: autoHeightFeature,
  conditionalFormat: conditionalFormatFeature,
  totalRow: totalRowFeature,
  pinnedRows: pinnedRowsFeature,
  columnGroups: columnGroupsFeature,
  headerFilters: headerFiltersFeature,
  selectionAggregates: selectionAggregatesFeature,
  scrollHint: scrollHintFeature,
  motionExtras: motionExtrasFeature,
  find: findFeature,
  findReplace: findReplaceFeature,
  richCopy: richCopyFeature,
  imeDirectInput: imeDirectInputFeature,
  selectSearch: selectSearchFeature,
  dateTimeEditors: dateTimeEditorsFeature,
  multiSelect: multiSelectFeature,
  changeTracking: changeTrackingFeature,
  diffView: diffViewFeature,
  rangeDecorations: rangeDecorationsFeature,
  pagination: paginationFeature,
  cellSpan: cellSpanFeature,
  multiRangeSelection: multiRangeSelectionFeature,
  excelShortcuts: excelShortcutsFeature,
  newRow: newRowFeature,
  treeData: treeDataFeature,
  columnAutosize: columnAutosizeFeature,
  columnReorder: columnReorderFeature,
  rowDrag: rowDragFeature,
  fillHandle: fillHandleFeature,
  contextMenu: contextMenuFeature,
  standardContextMenu: standardContextMenuFeature,
  cellNotes: cellNotesFeature,
  filtering: filteringFeature,
  columnMenu: columnMenuFeature,
  toolPanel: toolPanelFeature,
  grouping: groupingFeature,
  labelRow: labelRowFeature,
  serverSide: serverSideFeature,
} satisfies Required<GridFeatures> as unknown as Required<SolidGridFeatures>;