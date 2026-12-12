// 追加(英語対応): 機能だけが使う文言の既定(日本語)です。機能ごとの表で、その機能(React 版の features/<名前>)だけが
//   読み込みます(使わない構成の初期 JS に入れないため。/lite)。キーと意味は gridTypes.core の GridLocaleText、英語は locales/en.ts。
//   表を機能ごとのファイルに分けないのは、全部入りで文言が離れて置かれ gzip が約 0.4KB 増えたため。
import type { GridLocaleText } from '../model/gridTypes.core';

// 選択範囲の集計(selectionAggregates の機能)
export const DEFAULT_AGGREGATES_LOCALE_TEXT = {
  aggregateAverage: '平均',
  aggregateCount: 'データの個数',
  aggregateSum: '合計',
  aggregateComputing: '集計中… {percent}%',
  aggregatePartial: '読み込み済みの行のみ',
} satisfies Partial<GridLocaleText>;

// 追加(1.17.0 / 見出しのフィルター欄): 列フィルターの演算子のラベル(フィルターの機能の表に入れる)。これまでは列フィルター
//   (後から読む部品)の表だけにあり、見出しのフィルター欄の条件のボタンも使うのでここへ移しました。公開している
//   DEFAULT_POPUP_LOCALE_TEXT の形は変えないので、そちらにも同じ値を入れます(logic/localeTextPopups)。
export const DEFAULT_FILTER_OPERATOR_LOCALE_TEXT = {
  operatorEquals: 'に等しい',
  operatorNotEquals: 'に等しくない',
  operatorGreaterThanOrEqual: '以上',
  operatorGreaterThan: 'より大きい',
  operatorLessThanOrEqual: '以下',
  operatorLessThan: '未満',
  operatorBetween: '範囲',
  operatorContains: 'を含む',
  operatorStartsWith: 'で始まる',
  operatorEndsWith: 'で終わる',
  operatorOnOrAfter: '以降',
  operatorOnOrBefore: '以前',
  operatorBlank: '空白',
  operatorNotBlank: '空白でない',
} satisfies Partial<GridLocaleText>;

// 演算子のラベルを足した表を作ります。モジュール直下のスプレッドは、束ねる道具(esbuild など)が副作用があるかもしれないと
//   見て残すため、`/* @__PURE__ */` を付けた呼び出しにして、使わない構成(機能なしの /lite・Solid 版の機能なし)から表を
//   消せるようにします(locales/en.ts の withFilterTexts と同じ。直接スプレッドしたら Solid 版の機能なしの初期 JS に約 6KB 入った)。
export const withFilterOperatorTexts = <T extends object>(texts: T): T & typeof DEFAULT_FILTER_OPERATOR_LOCALE_TEXT => ({
  ...texts,
  ...DEFAULT_FILTER_OPERATOR_LOCALE_TEXT,
});

// フィルターのチップのバーと管理(filtering の機能とツールパネル)
export const DEFAULT_FILTERING_LOCALE_TEXT = /* @__PURE__ */ withFilterOperatorTexts({
  clearAll: 'すべてクリア',
  groupedColumnTitle: '{column}(グループ化中)',
  filterHiddenColumn: '(非表示列)',
  filterGroupedColumn: '(グループ化中)',
  filterJumpUnavailable: '非表示列のためジャンプ編集できません(× でクリアは可能)',
  filterEditUnderGroup: 'グループの列の見出しの下で編集',
  filterJump: 'この列へジャンプして編集',
  filterEditFor: '{column} のフィルターを編集',
  filterClear: 'この列のフィルターをクリア',
  filterClearFor: '{column} のフィルターをクリア',
  filterCurrentNone: '（なし）',
  filterCurrentExcluded: '{count}件を除外中',
  filterCurrentSelected: '{count}件を選択中',
  // 変更(1.17.0 / 見出しのフィルター欄): 演算子のラベル(見出しのフィルター欄の条件のボタンも使う)は上の withFilterOperatorTexts で足す。
} satisfies Partial<GridLocaleText>);

// 見出しのフィルター欄(headerFilters の機能)
export const DEFAULT_HEADER_FILTERS_LOCALE_TEXT = {
  headerFilterLabel: '{column} のフィルター',
  headerFilterOperator: '{column} の条件の種類',
  headerFilterClear: '{column} の条件を消す',
  headerFilterInvalidNumber: '数の条件として読めません(例: >1000、10..50、!=0)',
  headerFilterInvalidDate: '日付の条件として読めません(例: >=12/1、12/1..12/31)',
  headerFilterPlaceholderText: '含む…',
  headerFilterPlaceholderNumber: '例: >1000',
  headerFilterPlaceholderDate: '例: >=12/1',
  headerFilterPlaceholderNumberRange: '例: 10..50',
  headerFilterPlaceholderDateRange: '例: 12/1..12/31',
  headerFilterPlaceholderValue: '値',
  headerFilterAll: 'すべて',
  headerFilterSelected: '{count} 件',
} satisfies Partial<GridLocaleText>;

// 行グループの行(grouping の機能)
export const DEFAULT_GROUPING_LOCALE_TEXT = {
  expandGroup: '{group} を展開',
  collapseGroup: '{group} を折りたたみ',
  groupRowCount: '({count}件)',
} satisfies Partial<GridLocaleText>;

// 行ドラッグのハンドル(rowDrag の機能)
export const DEFAULT_ROW_DRAG_LOCALE_TEXT = {
  dragRow: 'ドラッグで行を移動',
  dragRowDisabled: 'ソート / フィルター適用中は行を並び替えできません',
  // 追加(1.13.0 のレビュー DB-1): 差分の表示で削除の行を出している間。
  dragRowDisabledRemoved: '削除した行を表示している間は行を並び替えできません',
  dragRowLabel: '行 {row}',
} satisfies Partial<GridLocaleText>;

// 追加(1.1.0): 固定行の行見出しの読み上げの名前(pinnedRows の機能)
export const DEFAULT_PINNED_ROWS_LOCALE_TEXT = {
  pinnedTopRow: '上に固定 {row}',
  pinnedBottomRow: '下に固定 {row}',
} satisfies Partial<GridLocaleText>;

// 追加(1.6.0 / 多段の列見出し): 列のグループの見出しの開閉ボタンと掴み手の読み上げの名前(columnGroups の機能)
export const DEFAULT_COLUMN_GROUPS_LOCALE_TEXT = {
  expandColumnGroup: '{group} を開く',
  collapseColumnGroup: '{group} を閉じる',
  dragColumnGroup: 'ドラッグで {group} を移動',
} satisfies Partial<GridLocaleText>;

// 追加(1.9.0 / ツリーデータ): 開閉の印の読み上げの名前とツールチップ(treeData の機能)
export const DEFAULT_TREE_DATA_LOCALE_TEXT = {
  expandTreeRow: '{row} を開く',
  collapseTreeRow: '{row} を閉じる',
  // 追加(1.9.0 の実アプリの点検 T4-10): 木の列の値が空か空白だけの行の {row}(展開行の印の「行 3」とそろえる)。
  treeRowNumber: '行 {row}',
} satisfies Partial<GridLocaleText>;

// 追加(1.10.0): 入力行の空の行の文字と行番号の読み上げの名前(newRow の機能)
export const DEFAULT_NEW_ROW_LOCALE_TEXT = {
  newRowPlaceholder: 'ここに入力して行を追加',
  newRowHeader: '新しい行',
  newRowDraftHeader: '新しい行(下書き)',
} satisfies Partial<GridLocaleText>;

// 追加(1.7.0): 検索できる選択エディタの一覧の取得中・失敗・0 件(selectSearch の機能。「再試行」と「候補がありません」は本体の
//   retry / noOptions)
export const DEFAULT_SELECT_SEARCH_LOCALE_TEXT = {
  selectSearchLoading: '候補を取得中…',
  selectSearchFailed: '候補の取得に失敗しました',
  selectSearchNoMatch: '一致する候補がありません',
} satisfies Partial<GridLocaleText>;

// 追加(1.11.0): 複数選択のエディタの一覧の下の操作の説明と、一覧の取得中・失敗・0 件(multiSelect の機能。検索できる選択エディタと
//   同じ文だが、機能ごとに表を分けるので別のキー)
export const DEFAULT_MULTI_SELECT_LOCALE_TEXT = {
  multiSelectHint: 'Space で選ぶ、Enter で確定、Esc で取り消し',
  // 追加(1.11.0 の実アプリの点検 ED4-02 / ED4-10): 検索のある列(打った文字があれば Enter で候補を足す)。
  multiSelectSearchHint: '打って Enter で足す、Enter で確定、Esc で取り消し',
  multiSelectLoading: '候補を取得中…',
  multiSelectFailed: '候補の取得に失敗しました',
  multiSelectNoMatch: '一致する候補がありません',
} satisfies Partial<GridLocaleText>;

// 追加(1.8.0): 変更の追跡(changeTracking の機能。trackChanges)の件数・セルの説明・右クリックの項目
export const DEFAULT_CHANGE_TRACKING_LOCALE_TEXT = {
  unsavedChanges: '未保存 {rows} 行・{cells} セル',
  unsavedCell: '未保存(変更前: {value})',
  unsavedEmptyValue: '(空)',
  unsavedChecked: 'オン',
  unsavedUnchecked: 'オフ',
  unsavedRow: '未保存の変更あり',
  // 追加(1.9.0 の実アプリの点検 T1-04 / T3-05。案 A「閉じた親の行番号に点」)。
  unsavedInClosedTreeRow: '閉じた中に未保存の変更あり',
  // 追加(1.10.0 / trackChanges={{ rows: true }}): 足した行と消した行の件数と、足した行の行番号の説明。
  unsavedAddedRows: '追加 {rows} 行',
  unsavedRemovedRows: '削除 {rows} 行',
  unsavedRowChanges: '未保存 {changes}',
  unsavedSeparator: '・',
  unsavedAddedRow: '追加した行(未保存)',
  revertCellChanges: 'このセルの変更を取り消す',
  revertRowChanges: 'この行の変更を取り消す',
  revertSelectionChanges: '選択範囲の変更を取り消す',
} satisfies Partial<GridLocaleText>;

// 追加(1.13.0): 差分の表示(diffView の機能。trackChanges の baseline)の下部バーの件数と変更を回るボタン・セルと行の説明。
//   行の追加と削除の数は変更の追跡の文言(unsavedAddedRows / unsavedRemovedRows / unsavedSeparator)を使う(差分の表示は変更の
//   追跡の機能も要る)。
export const DEFAULT_DIFF_VIEW_LOCALE_TEXT = {
  diffChanges: '変更 {cells} セル({rows} 行)',
  diffComparing: '比べています…',
  diffPrevChange: '前の変更へ',
  diffNextChange: '次の変更へ',
  diffChangedCell: '変更(前: {value})',
  diffChangedRow: '変更あり',
  diffAddedRow: '追加した行',
  diffRemovedRow: '削除した行',
  // 追加(1.13.0 の実アプリでの点検 RD4-02): ▲ ▼ で回った先の読み上げ(aria-live)。
  diffNavCell: '{row} の {column}: {change}({position} / {total})',
  diffNavRow: '{change}: {row}({position} / {total})',
  // 追加(1.13.0 の実アプリでの点検 RD2-10): changedOnly で変更が 1 つも無いときの空の表の文字。
  diffNoChanges: '変更はありません',
} satisfies Partial<GridLocaleText>;

// 追加(1.2.0 / 1.1.0 の確かめ直し RV3-H2): 右クリックメニューの読み上げの名前(contextMenu の機能)
export const DEFAULT_CONTEXT_MENU_LOCALE_TEXT = {
  contextMenuCell: 'セルのメニュー',
  contextMenuRow: '行のメニュー',
} satisfies Partial<GridLocaleText>;

// 追加(1.18.0): 右クリックの標準の項目(standardContextMenu の機能。enableContextMenu="standard" / params.defaultItems)
export const DEFAULT_STANDARD_CONTEXT_MENU_LOCALE_TEXT = {
  contextMenuCut: '切り取り',
  contextMenuCopy: 'コピー',
  contextMenuPaste: '貼り付け',
  contextMenuPasteFailed: 'クリップボードを読めませんでした。{key} で貼り付けてください',
  contextMenuInsertRowAbove: '上に行を挿入',
  contextMenuInsertRowsAbove: '上に {count} 行を挿入',
  contextMenuInsertRowBelow: '下に行を挿入',
  contextMenuInsertRowsBelow: '下に {count} 行を挿入',
  contextMenuDeleteRow: '行を削除',
  contextMenuDeleteRows: '{count} 行を削除',
  contextMenuClearContents: '内容を消す',
  contextMenuAddNote: 'メモを追加',
  contextMenuEditNote: 'メモを編集',
  contextMenuDeleteNote: 'メモを削除',
  contextMenuViewNote: 'メモを見る',
  contextMenuFilterByValue: '「{value}」で絞り込む',
  contextMenuFilterByBlank: '空白で絞り込む',
  contextMenuSortAscending: '昇順で並び替え',
  contextMenuSortDescending: '降順で並び替え',
} satisfies Partial<GridLocaleText>;

// 追加(1.18.0): 画面で書けるメモ(cellNotes の機能。cellNotes / onCellNotesChange)の画面
export const DEFAULT_CELL_NOTES_LOCALE_TEXT = {
  noteEditorTitle: 'メモ',
  noteEditorLabel: 'メモ({cell})',
  noteEditorInput: 'メモの文',
  noteEditorHint: '{key} で保存 · Esc でやめる',
  noteEditorReadOnlyHint: 'Esc で閉じる',
  noteEditorSave: '保存',
  noteEditorDelete: '削除',
  noteEditorClose: '閉じる',
} satisfies Partial<GridLocaleText>;

// 追加(1.19.0): 複数の範囲の選択(multiRangeSelection の機能)。下部バーの「ほか N」と、コピー・切り取り・貼り付けが
//   できないときにセルの近くに出す案内。
export const DEFAULT_MULTI_RANGE_SELECTION_LOCALE_TEXT = {
  selectionMore: 'ほか {count}',
  copyMultipleRangesUnavailable: '複数の範囲ではコピーできません',
  cutMultipleRangesUnavailable: '複数の範囲では切り取りできません',
  pasteMultipleRangesUnavailable: '複数の範囲には 1 つのセルだけ貼り付けられます',
} satisfies Partial<GridLocaleText>;

// スクロールの吹き出しとものさし(scrollHint の機能)
export const DEFAULT_SCROLL_HINT_LOCALE_TEXT = {
  scrollHintRow: '行 {row}',
  scrollHintJump: '行 {row} へ',
  scrollHintJumpSeparator: '・',
  scrollHintTenThousands: '{value}万',
} satisfies Partial<GridLocaleText>;

// 列メニュー(columnMenu の機能)
export const DEFAULT_COLUMN_MENU_LOCALE_TEXT = {
  menuFilter: 'フィルター…',
  menuSortAscending: '昇順で並び替え',
  menuSortDescending: '降順で並び替え',
  menuManageSort: '並び替えを管理…',
  menuManageFilters: 'フィルターを管理…',
  menuGroupBy: 'この列でグループ化',
  menuUngroup: 'グループ化を外す',
  menuPin: '列の固定',
  menuPinNone: '固定しない',
  menuPinLeft: '左に固定',
  menuPinRight: '右に固定',
  menuPinUnavailable: 'この表では列の固定を変えられません',
  menuAutosize: 'この列の幅を自動調整',
  menuAutosizeAll: 'すべての列の幅を自動調整',
  menuColumns: '列の表示',
  menuResetColumns: '列のリセット',
  menuResetUnavailable: 'この表では列をリセットできません',
} satisfies Partial<GridLocaleText>;

// セル内検索のバー(find の機能)
export const DEFAULT_FIND_LOCALE_TEXT = {
  findLabel: 'セル内検索',
  findPlaceholder: '検索',
  findInput: '検索文字列',
  findSearching: '検索中…',
  findNoResults: '0 件',
  findPrevious: '前のヒットへ',
  findPreviousHint: '前へ(Shift+Enter)',
  findNext: '次のヒットへ',
  findNextHint: '次へ(Enter)',
  findClose: '検索を閉じる',
  findCloseHint: '閉じる(Esc)',
} satisfies Partial<GridLocaleText>;

// 追加(1.12.0): 検索バーの置換の段(findReplace の機能)
export const DEFAULT_FIND_REPLACE_LOCALE_TEXT = {
  findReplaceShow: '置換の欄を開く',
  findReplaceHide: '置換の欄を閉じる',
  findReplaceToggleHint: '置換(Ctrl+H)',
  findReplacePlaceholder: '置換後',
  findReplaceInput: '置換後の文字',
  findReplace: '置換',
  findReplaceHint: '今の当たりを置換して次へ(Enter)',
  findReplaceAll: 'すべて置換',
  findInSelection: '選んだ範囲だけ',
  findReplacing: '置換中…',
  findReplaced: '{replaced} 件を置換しました',
  findReplacedSkipped: '{replaced} 件を置換、{skipped} 件は置換できないため飛ばしました',
  findReplaceNothing: '置換するものがありません',
  findReplaceCellSkipped: 'このセルは変更できないため飛ばしました',
  findReplaceCellUnsupported: 'この列は置換できないため飛ばしました',
  findReplaceCellNotOption: '候補に無い名前になるため飛ばしました',
  findReplaceCellInvalid: '入力の検査で断られたため飛ばしました({message})',
  findReplaceCellUnchanged: '置き換えても値が変わらないため飛ばしました',
  findInSelectionNeedsRange: '先に表で 2 つ以上のセルを選んでください',
  findReplaceInterrupted: '表が変わり続けたため置換をやめました(何も置換していません)',
} satisfies Partial<GridLocaleText>;

// フィルハンドル(fillHandle の機能)
export const DEFAULT_FILL_HANDLE_LOCALE_TEXT = {
  fillOptions: 'オートフィル オプション',
  fillOptionsCurrent: 'オートフィル オプション({kind})',
  fillSeries: '連続データ',
  fillCopy: 'セルのコピー',
} satisfies Partial<GridLocaleText>;

// サーバーの読み込み / 保存の失敗のバー(serverSide の機能)
export const DEFAULT_SERVER_SIDE_LOCALE_TEXT = {
  loadFailed: '行の取得に失敗しました({count} ブロック)',
  dismissLoadError: 'エラー通知を閉じる',
  saveFailed: '変更の保存に失敗しました({count} 行)。値を元に戻しました',
  dismissSaveError: '保存エラー通知を閉じる',
} satisfies Partial<GridLocaleText>;

// 追加(1.11.0): 時刻・日時・カレンダーの日付のエディタのカレンダー・時刻の一覧・時刻の入力欄の名前(dateTimeEditors の機能。
//   カレンダーの見出しやボタンの文言は列フィルターの日付と同じ calendar* = logic/localeTextPopups)
export const DEFAULT_DATE_TIME_EDITORS_LOCALE_TEXT = {
  dateEditorCalendar: '{column} のカレンダー',
  timeEditorList: '{column} の時刻',
  dateTimeEditorTime: '時刻',
} satisfies Partial<GridLocaleText>;

// 追加(1.15.0): ページ送り(pagination の機能)の下部バーの右の部品
export const DEFAULT_PAGINATION_LOCALE_TEXT = {
  paginationLabel: 'ページ',
  pageRange: '{from}–{to} / {total} 行',
  pageRangeEmpty: '0 行',
  previousPage: '前のページ',
  nextPage: '次のページ',
  goToPage: 'ページ {page}',
  pageOfPages: '{page} / {pageCount}',
  pageSizeLabel: '表示件数',
} satisfies Partial<GridLocaleText>;