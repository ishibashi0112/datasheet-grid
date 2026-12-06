// 変更(差し込み式 段階 5): グループ行の部品を GridBodyLayer.tsx から分けました(行グルーピングの機能 features/grouping
//   が持ち、GridBodyLayer は GroupRow として受け取る。機能を外した構成に持ち込まないため)。中身は移設前と同じです。
import { memo } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import type { CellCoord, GridColumn, GridGroupRow as GridGroupRowDescriptor, GridResolvedSlots } from '../model/gridTypes';
import { GROUP_AUTO_COLUMN_KEY } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/grouping';
import type { PaneColumnEntry } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/geometry';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import {
  formatTotalRowCellText,
  formatTotalRowNumber,
  resolveTotalRowCaption,
  type TotalRowCaptionLocaleText,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/totalRow';
import type { GridPaneKind } from './GridHeaderRow';
import { useFeatureLocaleText } from '../hooks/useGridLocaleText';
import type { DEFAULT_GROUPING_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';

// ──────────────────────────────────────────────────────────
// 追加(grouping ③): グループ行です(A2 = セル分割型)。列セルの絶対配置・境界を leaf 行と
//   一致させたまま、内容だけを差し替えます:
//   - 自動グループ列(GROUP_AUTO_COLUMN_KEY): インデント + 開閉シェブロン + ラベル + 件数。
//   - aggFunc 列: 集計値の文字列表示(C1 = グループ行内表示。undefined は空セル)。
//   - その他の列: 空セル。
//   変更(dogfood DF-01): セルを押すとアクティブセルになり、ドラッグで範囲選択も始まります(葉の行のセルと同じ)。
//   これまでは押してもアクティブセルが変わらず、続けて押した Enter / Space が直前の葉のセルの編集になっていました。
//   開閉はシェブロン click・行ダブルクリック・アクティブセルでの Enter / Space の 3 経路です。props はプリミティブ + ツリー世代で安定な参照
//   (groupRow / renderEntries)のみで、memo が縦スクロール・選択操作で機能します。
// ──────────────────────────────────────────────────────────
type GridBodyGroupRowProps<T> = {
  pane: GridPaneKind;
  ownsRowHeader: boolean;
  leadingWidth: number;
  rowIndex: number;
  top: number;
  rowHeight: number;
  renderEntries: PaneColumnEntry<T>[];
  rowHeaderCellStyle: CSSProperties;
  // 追加(1.1.0 / 固定行): aria-rowindex に足す数(上の固定行の数)。
  ariaRowOffset?: number;
  // 追加(1.15.0 の実アプリの点検 PG6-02): 行番号に足す数(ページ送りの今のページの先頭の行。行番号は全ページの通し番号)。
  rowNumberOffset?: number;
  isRowHovered: boolean;
  // 追加: 行ヘッダの列幅を揃えるためのフラグです(グループ行は行選択対象外のため、
  //   チェックボックスは描画せず行番号を出します)。
  showRowCheckbox: boolean;
  groupRow: GridGroupRowDescriptor;
  isCollapsed: boolean;
  onGroupToggle: (groupKey: string) => void;
  onRowHeaderPointerEnter: (
    rowIndex: number,
    event: PointerEvent<HTMLDivElement>,
  ) => void;
  onRowHeaderPointerLeave: (rowIndex: number) => void;
  // 追加(dogfood DF-01): 葉の行のセルと同じ pointer down / enter(アクティブセル・範囲選択)。
  onCellPointerDown?: (cell: CellCoord, event: PointerEvent<HTMLDivElement>) => void;
  onCellPointerEnter?: (cell: CellCoord, event: PointerEvent<HTMLDivElement>) => void;
  // 変更(slot-props): classNames 由来の解決済みスロット表(参照は親で署名 memo 済み)。
  slots?: GridResolvedSlots;
};

// 集計値の表示です。変更(段階 2 DU-23): 合計行と同じ書式にしました(これまでは素の値で「4115.333333」「6220」
//   と出ていた)。文字列はそのまま、個数は件数(桁区切り)、それ以外は列の valueFormatter(row は undefined)、
//   formatter の無い数値は桁区切り + 小数 4 桁まで。合計以外(平均 / 最小 / 最大 / 個数)は値の前に種類を小さく出します。
const resolveAggregateDisplay = <T,>(
  column: GridColumn<T>,
  value: unknown,
  texts: TotalRowCaptionLocaleText,
): { text: string; caption: string | undefined } => {
  const kind = typeof column.aggFunc === 'string' ? column.aggFunc : 'custom';
  return { text: formatTotalRowCellText(column, { value, kind }), caption: resolveTotalRowCaption(kind, texts) };
};

// 1 階層ぶんのインデント幅(px)です。
const GROUP_INDENT_PX = 16;

function GridBodyGroupRowInner<T>({
  pane,
  ownsRowHeader,
  leadingWidth,
  rowIndex,
  top,
  rowHeight,
  ariaRowOffset = 0,
  rowNumberOffset = 0,
  renderEntries,
  rowHeaderCellStyle,
  isRowHovered,
  showRowCheckbox,
  groupRow,
  isCollapsed,
  onGroupToggle,
  onRowHeaderPointerEnter,
  onRowHeaderPointerLeave,
  onCellPointerDown,
  onCellPointerEnter,
  slots,
}: GridBodyGroupRowProps<T>) {
  // 追加(英語対応): 文言(localeText)。
  const texts = useFeatureLocaleText<typeof DEFAULT_GROUPING_LOCALE_TEXT>();
  // 追加(英語対応): 空のグループの名前は文言の表から(core は既定の「(空白)」で作る)。
  const groupLabel = groupRow.value === null ? texts.blank : groupRow.label;
  // 変更(1.2.0 / 1.1.0 の確かめ直し RV3-L2): 行選択のチェックボックスを出すときのグループ行の行番号の欄は空なので、
  //   見た目だけにします(文字の無い行見出しは axe の empty-table-header になっていた。グループの名前は自動グループ列の
  //   セル)。見えるセルが無いペインの行は支援技術から隠します(合計行と同じ)。
  const rowHeaderIsCell = ownsRowHeader && !showRowCheckbox;
  const hasCells = rowHeaderIsCell || renderEntries.some(Boolean);
  return (
    <div
      data-pane={pane}
      data-row-index={rowIndex}
      data-ssg-group-row=""
      // 追加(audit V-05): グループ行も ARIA の行(開閉状態は自動グループ列のボタンの aria-expanded)。
      role="row"
      aria-rowindex={rowIndex + 2 + ariaRowOffset}
      aria-hidden={hasCells ? undefined : 'true'}
      className={cx(
        'ssg-body-row',
        slots?.bodyRow?.className,
        slots?.groupRow?.className,
      )}
      style={{
        ...slots?.bodyRow?.style,
        ...slots?.groupRow?.style,
        height: rowHeight,
        transform: `translateY(${top}px)`,
      }}
      onDoubleClick={() => onGroupToggle(groupRow.groupKey)}
    >
      {ownsRowHeader && (
        <div
          role={rowHeaderIsCell ? 'rowheader' : undefined}
          aria-colindex={rowHeaderIsCell ? 1 : undefined}
          aria-hidden={rowHeaderIsCell ? undefined : 'true'}
          onPointerEnter={(event) => onRowHeaderPointerEnter(rowIndex, event)}
          onPointerLeave={() => onRowHeaderPointerLeave(rowIndex)}
          className={cx(
            'ssg-header-cell',
            'ssg-row-header-cell',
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
          {showRowCheckbox ? null : rowIndex + rowNumberOffset + 1}
        </div>
      )}

      {renderEntries.map((entry) => {
        if (!entry) {
          return null;
        }
        const column = entry.column;
        const left = leadingWidth + entry.paneLocalStart;
        const size = entry.paneLocalSize;
        const isAutoGroupColumn = column.key === GROUP_AUTO_COLUMN_KEY;
        const aggregate =
          !isAutoGroupColumn &&
          Object.prototype.hasOwnProperty.call(
            groupRow.aggregates,
            column.key,
          )
            ? resolveAggregateDisplay(column, groupRow.aggregates[column.key], texts)
            : null;

        return (
          <div
            key={`group-${pane}-${column.key}`}
            role="gridcell"
            aria-colindex={entry.logicalIndex + 2}
            data-ssg-col-key={column.key}
            onPointerDown={
              onCellPointerDown
                ? (event) => onCellPointerDown({ row: rowIndex, col: entry.logicalIndex }, event)
                : undefined
            }
            onPointerEnter={
              onCellPointerEnter
                ? (event) => onCellPointerEnter({ row: rowIndex, col: entry.logicalIndex }, event)
                : undefined
            }
            className={cx(
              'ssg-body-cell',
              'ssg-group-cell',
              column.align === 'center' && 'ssg-body-cell--align-center',
              column.align === 'right' && 'ssg-body-cell--align-right',
              isRowHovered && 'ssg-body-cell--row-hovered',
              slots?.bodyCell?.className,
              slots?.groupCell?.className,
            )}
            style={{
              ...slots?.bodyCell?.style,
              ...slots?.groupCell?.style,
              left,
              width: size,
              minWidth: size,
              height: rowHeight,
              zIndex: 1,
            }}
          >
            {isAutoGroupColumn ? (
              <>
                <span
                  aria-hidden="true"
                  className="ssg-group-indent"
                  style={{ width: groupRow.level * GROUP_INDENT_PX }}
                />
                <button
                  type="button"
                  // 変更(dogfood DF-08): Tab の順番に入れません(キーボードではアクティブセルで Enter / Space)。
                  tabIndex={-1}
                  className="ssg-group-toggle"
                  aria-expanded={!isCollapsed}
                  aria-label={formatLocaleText(isCollapsed ? texts.expandGroup : texts.collapseGroup, { group: groupLabel })}
                  onClick={() => onGroupToggle(groupRow.groupKey)}
                  onDoubleClick={(event) => event.stopPropagation()}
                >
                  {isCollapsed ? '▸' : '▾'}
                </button>
                <span className="ssg-group-label">{groupLabel}</span>
                {/* 変更(段階 2 の確かめ直し): 件数も桁区切り(同じ行の集計「個数 6,220」と同じ書き方)。 */}
                <span className="ssg-group-count">
                  {formatLocaleText(texts.groupRowCount, { count: formatTotalRowNumber(groupRow.leafCount) })}
                </span>
              </>
            ) : aggregate ? (
              // 変更(段階 2 の確かめ直し): 合計行と同じく、列幅に収まらないときは末尾を「…」にし、ツールチップで全文を出します
              //   (これまでは右寄せの値の左が「…」なしで切れ、¥689,661,632 が 9,661,632 のように別の数に読めていた)。
              <span
                className="ssg-group-value"
                data-ssg-tooltip-overflow={
                  aggregate.text !== ''
                    ? aggregate.caption !== undefined
                      ? `${aggregate.caption} ${aggregate.text}`
                      : aggregate.text
                    : undefined
                }
              >
                {aggregate.caption !== undefined && aggregate.text !== '' && (
                  <span className="ssg-group-caption">{aggregate.caption}</span>
                )}
                {aggregate.text}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export const GridBodyGroupRow = /* @__PURE__ */ memo(
  GridBodyGroupRowInner,
) as typeof GridBodyGroupRowInner;

export default GridBodyGroupRow;