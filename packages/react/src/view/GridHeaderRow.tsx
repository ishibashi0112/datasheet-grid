// 変更(11-B5): GridHeaderRow を React.memo 化するため memo を追加 import します。
// 変更(13-A): ヘッダー右クリック(contextmenu)用に MouseEvent 型を追加 import します。
import {
  memo,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
// 追加(UI CSS移行): className 合成ヘルパー。
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
// 変更(11-A): uiState 丸ごと依存を撤廃し、正規化済み SelectionSnapshot を受け取ります。
// 変更理由: GridBodyRow と同じく、uiState のあらゆる更新で props が変わるのを防ぎ、
//           将来ヘッダー行を memo 化する際の布石にもなります。
import type { SelectionSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridSelectors';
import type {
  ColumnFilterValue,
  GridColumn,
  GridSortState,
  // 追加(行選択): ヘッダ全選択チェックの 3 状態です。
  SelectAllState,
} from '../model/gridTypes';
// 追加(行選択): 共用チェックボックス glyph です。
import { RowSelectionCheckbox } from './RowSelectionCheckbox';
// 変更(10-C): 列座標を ColumnMeasurement(グローバル) から
//             PaneColumnEntry(ペインローカル) へ切り替えます。
import type { PaneColumnEntry } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
// 追加(12-A): set フィルター対応のフィルター有効判定を共有します。
import { isActiveColumnFilterValue } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/filtering';
// 追加(grouping ③): 自動グループ列の判定キーです(列メニュー / DnD の対象外化)。
// 変更(detail ③): 自動グループ列 / 展開行トグル列の合成列判定を共通化しました。
import { DETAIL_TOGGLE_COLUMN_KEY, isSyntheticColumnKey } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/detailRow';
import { ROW_DRAG_HANDLE_COLUMN_KEY } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rowReorder';
import type { GridResolvedSlots } from '../model/gridTypes';

// 追加(1.0.2 / 2026-11-09 実アプリの総点検 F-11 / C-07): ホバーで出る操作(grip / ⋮)をラベルと状態の間に並べる(覆わない)
//   見出しの幅の下限(px)。余白 12 + 操作 34 前後 + 状態(矢印・番号・漏斗)30 前後 + 間 8 + ラベルの最低限 30 前後。
//   これより細い見出しは、並べると文字も ⋮ も入らないので、これまでどおり操作を重ねます。
const HEADER_INLINE_ACTIONS_MIN_WIDTH = 120;
import { useGridLocaleText } from '../hooks/useGridLocaleText';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
// 追加(audit V-16): renderHeader の中の操作から始まった pointerdown か(core logic/domGuards。Solid 版と共用)。
import { isFromRenderHeaderControl, syncRenderHeaderControlHover } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';

// 追加(10-C): このヘッダーがどのペインを描画しているかの種別です。
export type GridPaneKind = 'left' | 'center' | 'right';

type GridHeaderRowProps<T> = {
  // 追加(10-C): 描画対象のペイン種別です。
  pane: GridPaneKind;
  // 追加(10-C): true のときだけ左上コーナーセル(#)を描画します。
  //             行ヘッダーを持つペイン(左固定があれば左、無ければ中央)だけが true です。
  ownsRowHeader: boolean;
  // 追加(10-C): 列の前に確保する先頭幅です。
  //             行ヘッダーを持つペインでは rowHeaderWidth、それ以外は 0 です。
  //             各列は leadingWidth + entry.paneLocalStart に配置されます。
  leadingWidth: number;
  headerHeight: number;
  rowHeaderCellStyle: CSSProperties;
  // 追加(UI CSS移行): ヘッダー系スロット(すべて文字列=memo 安全)。基底は未レイヤー .ssg-*(THEME-1)。
  // 変更(slot-props): classNames 由来の解決済みスロット表(headerRow / headerCell / rowHeaderCell /
  //   cornerCell / iconButton / checkbox)。親で署名 memo 済みのため参照は安定しています。
  slots?: GridResolvedSlots;
  isCornerHovered: boolean;
  isWholeGridSelected: boolean;
  // 追加(行選択): コーナーに全選択チェック(tri-state)を描画するか(=enableSelectAllRows)。
  showSelectAllCheckbox: boolean;
  // 追加(行選択): 全選択チェックの現在状態(none/some/all)。
  selectAllState: SelectAllState;
  filteredRowsLength: number;
  visibleColumnsLength: number;
  // 変更(10-C): 描画対象の列エントリです。
  //             中央ペインは仮想化済みの部分集合、固定ペインは全エントリが渡されます。
  //             座標はすべてペインローカル(entry.paneLocalStart 起点)です。
  renderEntries: PaneColumnEntry<T>[];
  // 注記(10-C): hoveredColumnIndex / 各種 colIndex は entry.logicalIndex 空間です。
  hoveredColumnIndex: number | null;
  // 変更(11-A): 列選択判定用の正規化済みスナップショットです(uiState の置き換え)。
  selectionSnapshot: SelectionSnapshot;
  // 追加(1.19.0 / 複数の範囲): 範囲を足した表で、列の範囲に入る列の区間(すべての範囲の和)。あれば列の印はこれで決めます。
  selectedColumnRuns?: readonly (readonly [number, number])[] | undefined;
  columnFilterValues: Record<string, ColumnFilterValue>;
  sortState: GridSortState;

  onCornerPointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onCornerPointerEnter: () => void;
  onCornerPointerLeave: () => void;
  onColumnHeaderPointerDown: (
    colIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onColumnHeaderPointerEnter: (
    colIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onColumnHeaderPointerLeave: (colIndex: number) => void;
  onColumnResizePointerDown: (
    column: GridColumn<T>,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  // 追加(①): 列リサイズ可否のグリッド既定です。各列のハンドル描画判定に
  //   column.resizable ?? enableColumnResize で使います。
  enableColumnResize: boolean;
  // 追加(13-A): 列メニュー(「⋮」ボタン + ヘッダー右クリック)関連の props です。
  //             enableColumnMenu=false のときはボタンを描画せず、右クリックも
  //             ブラウザ標準メニューのままにします(controller 側でガード済み)。
  enableColumnMenu: boolean;
  // 追加(13-A): メニューを開いている列の key です(「⋮」ボタンの active 表示と、
  //             hover が外れてもボタンを出し続ける判定に使います)。
  // 注記: open/close の 1 回ずつだけ値が変わる string | null のため、
  //       memo(GridHeaderRow) への影響は開閉時の 3 ペイン各 1 レンダーのみです。
  openedMenuColumnKey: string | null;
  onColumnMenuButtonPointerDown: (
    column: GridColumn<T>,
    event: PointerEvent<HTMLButtonElement>,
  ) => void;
  // 追加(touch): タッチでは pointerdown ではなく click で開くため、click も配線します
  //   (マウスは pointerdown で開済みのため controller 側で no-op)。
  onColumnMenuButtonClick: (
    column: GridColumn<T>,
    event: MouseEvent<HTMLButtonElement>,
  ) => void;
  onColumnHeaderContextMenu: (
    column: GridColumn<T>,
    event: MouseEvent<HTMLDivElement>,
  ) => void;
  // 追加(13-B3-2): バッジ(Excel 列名)を grip にした列 D&D 並べ替えの pointerdown です。
  //   latest-ref 安定のため参照は不変。未指定(reorder 不可)時はバッジを通常表示にします
  //   (ハンドラ内で stopPropagation し、ヘッダー本体の列範囲選択とは衝突させません)。
  onColumnDragHandlePointerDown?: (
    column: GridColumn<T>,
    event: PointerEvent<HTMLSpanElement>,
  ) => void;
  // 追加(1.6.0 / 列見出しの多段化): 列のグループの段があるとき。stickyTop は段の高さの合計(この行の sticky の top)、
  //   ariaRowIndex はこの行の行番号(段の数 + 1)。getHeaderSpanRows は列の見出しを上へ何段ぶん伸ばすか(グループに入らない
  //   列・浅いグループの列)、groupRowHeight は 1 段の高さ。どれも親で安定した値を渡します(memo を保つ)。
  stickyTop?: number | undefined;
  ariaRowIndex?: number | undefined;
  getHeaderSpanRows?: ((columnKey: string) => number) | undefined;
  groupRowHeight?: number | undefined;
};

// 変更(10-C): sticky header 行を「1ペイン分」描画する汎用コンポーネントにしました。
//             ownsRowHeader が true のペインのみ左上コーナーセルを描画します。
// 追加(UI hover): ヘッダーのアイコンボタンです。各ボタンが自分のホバー状態を持ち、ホバー時のみ
//   背景を出します(:hover 相当をインラインスタイルで実現)。ホバー変化で再描画されるのは当該
//   ボタンのみで、ヘッダー全体や他ボタンには波及しません。
function HeaderActionButton({
  isActive,
  title,
  ariaLabel,
  className,
  style,
  onPointerDown,
  onClick,
  children,
}: {
  isActive: boolean;
  title: string;
  // 追加(dogfood DU-17): 読み上げの名前(省略時は title)。見出しが並ぶと「列メニュー」だけではどの列のボタンか分からないため、
  //   列の名前を入れて渡します(ツールチップは title のまま)。
  ariaLabel?: string;
  className?: string;
  // 追加(slot-props): classNames.iconButton の style。
  style?: CSSProperties;
  onPointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  children: ReactNode;
}) {
  // 変更(UI CSS移行): JS ホバー state を撤去し、:hover を CSS(.ssg-icon-btn)へ委譲します。
  //   ホバーで再描画されなくなり、active 表示はクラス修飾子(--active)で行います。利用側は
  //   classNames.iconButton(className)で局所上書きできます。
  return (
    <button
      type="button"
      // 変更(dogfood DF-08): Tab の順番に入れません。最終列で Tab を押すと、見出しの ⋮ を 1 つずつ渡ってからグリッドの外へ
      //   出ていました(キー操作はグリッド本体のフォーカスで行い、Tab はグリッドを 1 回で出入りする)。
      tabIndex={-1}
      data-ssg-tooltip={title}
      aria-label={ariaLabel ?? title}
      // 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-33): 列メニューを開くボタンだと伝えます。
      aria-haspopup="menu"
      aria-expanded={isActive}
      onPointerDown={onPointerDown}
      onClick={onClick}
      className={cx(
        'ssg-icon-btn',
        isActive && 'ssg-icon-btn--active',
        className,
      )}
      style={style}
    >
      {children}
    </button>
  );
}

// 変更(11-B5): React.memo 化のため実装本体を Inner に分離します(export は末尾参照)。
// 変更理由: ライブリサイズ中、幅が変わっていない固定ペインのヘッダーまで親再レンダーに
//           引きずられて再描画されていました。11-B4 で renderEntries はペイン単位で
//           安定済み、11-B5 で onColumnResizePointerDown も latest-ref 化により恒久安定と
//           なったため、shallow 比較で props 全一致が成立し memo が機能します。
//           なお中央ペインは virtualColumns 依存で renderEntries が横スクロール/リサイズの
//           たびに変わるため再レンダーされますが、これは表示更新に必要な仕様どおりの挙動です。
function GridHeaderRowInner<T>({
  pane,
  ownsRowHeader,
  leadingWidth,
  headerHeight,
  rowHeaderCellStyle,
  slots,
  isCornerHovered,
  isWholeGridSelected,
  showSelectAllCheckbox,
  selectAllState,
  filteredRowsLength,
  visibleColumnsLength,
  renderEntries,
  hoveredColumnIndex,
  selectionSnapshot,
  selectedColumnRuns,
  columnFilterValues,
  sortState,
  onCornerPointerDown,
  onCornerPointerEnter,
  onCornerPointerLeave,
  onColumnHeaderPointerDown,
  onColumnHeaderPointerEnter,
  onColumnHeaderPointerLeave,
  onColumnResizePointerDown,
  enableColumnResize,
  // 追加(13-A): 列メニュー関連 props です。
  enableColumnMenu,
  openedMenuColumnKey,
  onColumnMenuButtonPointerDown,
  onColumnMenuButtonClick,
  onColumnHeaderContextMenu,
  // 追加(13-B3-2): バッジ grip の pointerdown(列 D&D)。
  onColumnDragHandlePointerDown,
  stickyTop = 0,
  ariaRowIndex = 1,
  getHeaderSpanRows,
  groupRowHeight = 0,
}: GridHeaderRowProps<T>) {
  // 追加(英語対応): 文言(localeText)。
  const texts = useGridLocaleText();
  return (
    <div
      data-pane={pane}
      // 追加(audit V-05): ARIA の表構造(見出し行 = 1 行目。3 ペインの見出し行はいずれも同じ行番号)。
      role="row"
      aria-rowindex={ariaRowIndex}
      className={cx('ssg-header-row', stickyTop > 0 && 'ssg-header-row--grouped', slots?.headerRow?.className)}
      style={{
        ...slots?.headerRow?.style,
        height: headerHeight,
        // 追加(1.6.0 / 列見出しの多段化): グループの段の下に留める。
        ...(stickyTop > 0 ? { top: stickyTop } : null),
      }}
    >
      {ownsRowHeader && (
        <div
          // 変更(audit V-05 / RD-10): コーナーは行番号列の見出し(columnheader)。全選択チェック表示時の
          //   tri-state チェックの役割は中のチェックボックス(アクセシブル名付き)へ移しました。
          role="columnheader"
          aria-colindex={1}
          onPointerDown={onCornerPointerDown}
          onPointerEnter={onCornerPointerEnter}
          onPointerLeave={onCornerPointerLeave}
          className={cx(
            'ssg-header-cell',
            'ssg-corner-cell',
            showSelectAllCheckbox && 'ssg-corner-cell--checkbox',
            isWholeGridSelected && 'ssg-header-cell--selected',
            isCornerHovered && 'ssg-header-cell--hovered',
            slots?.rowHeaderCell?.className,
            slots?.cornerCell?.className,
          )}
          style={{
            ...slots?.rowHeaderCell?.style,
            ...slots?.cornerCell?.style,
            ...rowHeaderCellStyle,
            height: headerHeight + stickyTop,
            // 追加(1.6.0 / 列見出しの多段化): グループの段の高さぶん上へ伸ばし、中身は一番下の段に置く。
            ...(stickyTop > 0 ? { top: -stickyTop, paddingTop: stickyTop } : null),
            cursor:
              filteredRowsLength > 0 && visibleColumnsLength > 0
                ? 'pointer'
                : 'default',
          }}
        >
          {showSelectAllCheckbox ? (
            <RowSelectionCheckbox
              slot={slots?.checkbox}
              label={texts.selectAllRows}
              state={
                selectAllState === 'all'
                  ? 'checked'
                  : selectAllState === 'some'
                    ? 'indeterminate'
                    : 'unchecked'
              }
            />
          ) : (
            '#'
          )}
        </div>
      )}

      {renderEntries.map((entry) => {
        // 変更(10-C): 仮想化のガードは SpreadsheetGrid 側で済ませているため、
        //             ここでは渡されたエントリをそのまま描画します。
        if (!entry) {
          return null;
        }

        const colIndex = entry.logicalIndex;
        const column = entry.column;
        const left = leadingWidth + entry.paneLocalStart;
        const size = entry.paneLocalSize;

        // 変更(12-A): set フィルター値(オブジェクト)も正しく「フィルター済み」と
        //             判定できるよう、共通 helper へ置き換えます。
        const isColumnFiltered = isActiveColumnFilterValue(
          columnFilterValues[column.key],
        );
        // 変更(11-A): selectIsColumnSelected(uiState, ...) と等価の判定を
        //             SelectionSnapshot のプリミティブ比較で行います。
        // 変更(1.19.0 / 複数の範囲): 範囲を足した表では、どれかの列の範囲に入る列。
        const isColumnSelected =
          selectedColumnRuns !== undefined
            ? selectedColumnRuns.some(([start, end]) => colIndex >= start && colIndex <= end)
            : selectionSnapshot.kind === 'col' &&
              colIndex >= selectionSnapshot.startCol &&
              colIndex <= selectionSnapshot.endCol;

        // 追加(MS-1): 受動矢印はこの列の sort エントリ(配列)から方向を導出します。
        // 変更(MS-2): 順序番号バッジ用に findIndex 化し、index も引きます。未ソート列は
        //            sortIndex===-1 / sortEntry===null。複数ソート(length>1)のときだけ、
        //            矢印に 1 始まりの優先順位番号を併記します(単一ソート時は番号なし)。
        const sortIndex = sortState.findIndex(
          (entry) => entry.columnKey === column.key,
        );
        const sortEntry = sortIndex === -1 ? null : sortState[sortIndex];

        // 追加(13-A): この列のメニューを開いているかです(「⋮」の active 表示に使います)。
        // 変更(13-A2): 「⋮」ボタンを hover 時表示 → 常時表示へ変更します。
        // 変更理由: 旧実装は hoveredColumnIndex === colIndex を表示条件にしていましたが、
        //           ヘッダーに配線している onColumnHeaderPointerEnter は
        //           useGridPointerInteractions のドラッグ選択更新ハンドラであり、
        //           hoveredColumnIndex を set する経路がどこにも無いため、
        //           ボタンは「メニューが開いている列」でしか表示されませんでした
        //           (= 右クリックでメニューを開いたときだけ「⋮」が出現する症状)。
        //           hover 表示を復活させる案もありますが、hover のたびに memo 化済み
        //           ヘッダー 3 ペインが再レンダーされるため、常時表示(AG Grid の
        //           suppressMenuHide 相当)を採用します。anchor ボタンが常に DOM に
        //           存在するため、開いている列の表示継続ガードも不要になります。
        const isMenuOpenForColumn = openedMenuColumnKey === column.key;
        // 追加(grouping ③): 自動グループ列は合成列のため、列メニュー(フィルター / 表示切替) /
        //   並べ替え DnD の対象外にします(リサイズ・列範囲選択は通常どおり)。
        // 変更(detail ③): 展開行トグル列も同じ扱い(さらにラベルは空 / ツールチップなし)。
        const isAutoGroupColumn = isSyntheticColumnKey(column.key);
        // 変更(row-drag ③): 行ドラッグハンドル列も同じ「ラベル空 / ツールチップなし」扱いです。
        const isDetailToggleColumn =
          column.key === DETAIL_TOGGLE_COLUMN_KEY ||
          column.key === ROW_DRAG_HANDLE_COLUMN_KEY;
        const showColumnMenuButton = enableColumnMenu && !isAutoGroupColumn;
        // 追加(DevBI の報告 2026-11-07): 見出しの寄せ。未指定は列の align と同じです(右寄せは CSS で並びを鏡写し)。
        const headerAlign = column.headerAlign ?? column.align;
        // 追加(1.6.0 / 列見出しの多段化): グループに入らない列・浅いグループの列は上の段まで伸ばし、中身は一番下の段に置く。
        const extend = getHeaderSpanRows ? getHeaderSpanRows(column.key) * groupRowHeight : 0;

        return (
          <div
            key={column.key}
            data-ssg-col-key={column.key}
            // 追加(audit V-05): 列見出し。aria-colindex は行番号列(1)の次から数える視覚順。aria-sort は
            //   第 1 ソートキーの列だけに付けます(ARIA の推奨どおり 1 列のみ)。
            role="columnheader"
            aria-colindex={colIndex + 2}
            aria-sort={
              sortIndex === 0 && sortEntry
                ? sortEntry.direction === 'asc'
                  ? 'ascending'
                  : 'descending'
                : undefined
            }
            onPointerDown={(event) => {
              if (column.renderHeader && isFromRenderHeaderControl(event.target, event.currentTarget)) {
                return;
              }
              onColumnHeaderPointerDown(colIndex, event);
            }}
            onPointerEnter={(event) =>
              onColumnHeaderPointerEnter(colIndex, event)
            }
            // 追加(1.3.0 / RV5-4): renderHeader の中のボタン等の上では、ホバーで出る操作群を隠す(core logic/domGuards)。
            onPointerMove={
              column.renderHeader
                ? (event) => syncRenderHeaderControlHover(event.currentTarget, event)
                : undefined
            }
            onPointerLeave={(event) => {
              if (column.renderHeader) syncRenderHeaderControlHover(event.currentTarget, null);
              onColumnHeaderPointerLeave(colIndex);
            }}
            onContextMenu={(event) => {
              // 追加(grouping ③): 自動グループ列では列メニューを開きません(ブラウザ標準
              //   メニューも抑止して他列と挙動を揃えます)。
              if (isAutoGroupColumn) {
                event.preventDefault();
                return;
              }
              onColumnHeaderContextMenu(column, event);
            }}
            className={cx(
              'ssg-header-cell',
              (isWholeGridSelected || isColumnSelected) &&
                'ssg-header-cell--selected',
              hoveredColumnIndex === colIndex && 'ssg-header-cell--hovered',
              headerAlign === 'center' && 'ssg-header-cell--align-center',
              headerAlign === 'right' && 'ssg-header-cell--align-right',
              size >= HEADER_INLINE_ACTIONS_MIN_WIDTH && 'ssg-header-cell--inline-actions',
              slots?.headerCell?.className,
            )}
            style={{
              ...slots?.headerCell?.style,
              left,
              width: size,
              minWidth: size,
              height: headerHeight + extend,
              ...(extend > 0 ? { top: -extend, paddingTop: extend } : null),
            }}
          >
            {/* 変更(②③): ラベルを header-cell の直接子にして全幅化します。grip / 漏斗 /
                ⋮ を常時並べていた旧構成(label-row)を廃止し、ラベル領域を最大化します。
                title 属性で省略時のツールチップを出します(renderHeader 使用時はカスタム JSX の
                ため付けません)。フィルター適用中はテキストがアクセント色になります。 */}
            <div
              className={cx(
                'ssg-header-label',
                isColumnFiltered && 'ssg-header-label--filtered',
                // 追加(1.0.2 / レビュー QB-7): renderHeader の中身は幅いっぱいを前提にしうるので、右寄せでも縮めない(styles.css)。
                column.renderHeader && 'ssg-header-label--custom',
              )}
              data-ssg-tooltip={
                column.renderHeader || isDetailToggleColumn
                  ? undefined
                  : column.title || column.key
              }
            >
              {column.renderHeader
                ? column.renderHeader({
                    colIndex,
                    width: size,
                    column,
                    filterValue: columnFilterValues[column.key],
                    isFiltered: isColumnFiltered,
                  })
                : isDetailToggleColumn
                  ? (
                      // 変更(1.3.0 / S6-03): 見た目は空のまま、読み上げの名前だけ置きます(下部バーの番地と同じ「詳細」/「移動」)。
                      //   空の列見出しは支援技術で名前の無い見出しになっていました(axe の empty-table-header)。
                      <span className="ssg-visually-hidden">
                        {column.key === DETAIL_TOGGLE_COLUMN_KEY ? texts.detailColumnName : texts.rowDragColumnName}
                      </span>
                    )
                  : column.title || column.key}
            </div>

            {/* 追加(②): 「状態」スロット(常時表示・非インタラクティブ)。ソート方向の受動表示と、
                フィルター適用中マーク(小さな漏斗)を出します。操作ではないため hover の有無に
                関わらず見えます(フィルターの操作は列メニュー ⋮ の「フィルター」へ集約=③)。 */}
            <div className="ssg-header-status">
              {sortEntry && (
                <span
                  aria-hidden="true"
                  data-ssg-tooltip={
                    (sortEntry.direction === 'asc' ? texts.sortedAscending : texts.sortedDescending) +
                    (sortState.length > 1 ? formatLocaleText(texts.sortPriority, { priority: sortIndex + 1 }) : '')
                  }
                  className="ssg-header-sort"
                >
                  {sortEntry.direction === 'asc' ? '↑' : '↓'}
                  {sortState.length > 1 && (
                    <span className="ssg-header-sort-priority">
                      {sortIndex + 1}
                    </span>
                  )}
                </span>
              )}

              {isColumnFiltered && (
                <span
                  aria-hidden="true"
                  data-ssg-tooltip={texts.columnFiltered}
                  className="ssg-header-filtered-mark"
                >
                  <svg
                    width="11"
                    height="11"
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path d="M2 4 L14 4 L9.2 9.2 L9.2 13 L6.8 13 L6.8 9.2 Z" />
                  </svg>
                </span>
              )}
            </div>

            {/* 追加(②): hover で右端にフェードインする操作群(grip + 列メニュー ⋮)。非hover では
                CSS で opacity:0 / absolute となり幅を取らないため、ラベルが全幅使えます。
                タッチ端末(hover 不可)は CSS の @media で常時表示の通常フローへ戻ります。
                grip は onColumnDragHandlePointerDown 未指定(reorder 不可)時は出しません。 */}
            <div className="ssg-header-actions" style={extend > 0 ? { top: extend, height: headerHeight } : undefined}>
              {onColumnDragHandlePointerDown && !isAutoGroupColumn && (
                <span
                  onPointerDown={(event) =>
                    onColumnDragHandlePointerDown(column, event)
                  }
                  data-ssg-tooltip={texts.dragColumn}
                  aria-hidden="true"
                  className="ssg-header-grip"
                >
                  <svg
                    width="8"
                    height="14"
                    viewBox="0 0 8 14"
                    fill="currentColor"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <circle cx="2" cy="3" r="1" />
                    <circle cx="6" cy="3" r="1" />
                    <circle cx="2" cy="7" r="1" />
                    <circle cx="6" cy="7" r="1" />
                    <circle cx="2" cy="11" r="1" />
                    <circle cx="6" cy="11" r="1" />
                  </svg>
                </span>
              )}

              {showColumnMenuButton && (
                <HeaderActionButton
                  title={texts.columnMenu}
                  ariaLabel={formatLocaleText(texts.columnMenuFor, { column: column.title?.trim() || column.key })}
                  isActive={isMenuOpenForColumn}
                  className={slots?.iconButton?.className}
                  style={slots?.iconButton?.style}
                  onPointerDown={(event) =>
                    onColumnMenuButtonPointerDown(column, event)
                  }
                  onClick={(event) => onColumnMenuButtonClick(column, event)}
                >
                  ⋮
                </HeaderActionButton>
              )}
            </div>

            {/* 変更(①): 可否ゲート。column.resizable ?? enableColumnResize が false の列は
                ハンドルを描画せず、ドラッグ起点を持たせません(計測ロジックは不変)。 */}
            {(column.resizable ?? enableColumnResize) && (
              <div
                onPointerDown={(event) => onColumnResizePointerDown(column, event)}
                className="ssg-header-resize"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// 追加(11-B5): memo ラップ本体です。
// 注記: ジェネリックコンポーネントを memo すると型引数 <T> が失われるため、
//       `as typeof GridHeaderRowInner` でジェネリックシグネチャを復元します。
//       比較関数は渡さず既定の shallow 比較を使います(全 props がプリミティブ or
//       親側で useMemo / useCallback / latest-ref により参照安定化済みのため)。
export const GridHeaderRow = /* @__PURE__ */ memo(
  GridHeaderRowInner,
) as typeof GridHeaderRowInner;

export default GridHeaderRow;