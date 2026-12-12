// 追加(差し込み式 段階 6): `/lite` の入口です。使う機能だけを差し込んだグリッドを createSpreadsheetGrid で作ります。
//   差し込まなかった機能のモジュールは利用側のバンドルから消えます(全部入りの SpreadsheetGrid は import しない)。
//   機能の部品は機能セットのキー + Feature の名前で公開します(開発時の警告もこの名前で案内する)。
//   props・ハンドル・型は全部入りと共通です(common)。dist では全部入りとは別のビルド(vite.lite.config.ts)なので、
//   preloadGridPopups は /lite のグリッドの部品だけを読み込みます(同じ名前の別の関数)。
export { createSpreadsheetGrid } from './createSpreadsheetGrid';
export type { CreateSpreadsheetGridOptions } from './createSpreadsheetGrid';
// 変更(1.0 の準備): 機能の部品の型は中身の見えない GridFeature<キー>(GridFeatures はその表)。利用側が推論のまま
//   export しても d.ts が内部の型を指さないようにするためです。
export type { GridFeature, GridFeatureName, GridFeatures } from './features/types';
// よく使う機能の組み合わせ(プリセット)。
export { standardFeatures } from './features/standard';
// 機能の部品(機能セットのキーの順は features/full.ts と同じ)。
export { findFeature } from './features/find';
export { findReplaceFeature } from './features/findReplace';
export { richCopyFeature } from './features/richCopy';
export { fillHandleFeature } from './features/fillHandle';
export { columnReorderFeature } from './features/columnReorder';
export { rowDragFeature } from './features/rowDrag';
export { scrollHintFeature } from './features/scrollHint';
export { columnAutosizeFeature } from './features/columnAutosize';
export { totalRowFeature } from './features/totalRow';
export { pinnedRowsFeature } from './features/pinnedRows';
export { columnGroupsFeature } from './features/columnGroups';
export { headerFiltersFeature } from './features/headerFilters';
export { imeDirectInputFeature } from './features/imeDirectInput';
export { selectSearchFeature } from './features/selectSearch';
export { dateTimeEditorsFeature } from './features/dateTimeEditors';
export { multiSelectFeature } from './features/multiSelect';
export { changeTrackingFeature } from './features/changeTracking';
export { diffViewFeature } from './features/diffView';
export { rangeDecorationsFeature } from './features/rangeDecorations';
export { excelShortcutsFeature } from './features/excelShortcuts';
export { newRowFeature } from './features/newRow';
export { paginationFeature } from './features/pagination';
export { cellSpanFeature } from './features/cellSpan';
export { multiRangeSelectionFeature } from './features/multiRangeSelection';
export { contextMenuFeature } from './features/contextMenu';
export { standardContextMenuFeature } from './features/standardContextMenu';
export { cellNotesFeature } from './features/cellNotes';
export { conditionalFormatFeature } from './features/conditionalFormat';
export { selectionAggregatesFeature } from './features/selectionAggregates';
export { motionExtrasFeature } from './features/motionExtras';
export { exportFeature } from './features/export';
export { columnMenuFeature } from './features/columnMenu';
export { toolPanelFeature } from './features/toolPanel';
export { autoHeightFeature } from './features/autoHeight';
export { filteringFeature } from './features/filtering';
export { serverSideFeature } from './features/serverSide';
export { labelRowFeature } from './features/labelRow';
export { groupingFeature } from './features/grouping';
export { treeDataFeature } from './features/treeData';
// コンポーネント以外の公開物(関数と型)は全部入りの入口と共通です。
export * from './common';