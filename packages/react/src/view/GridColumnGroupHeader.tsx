// 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups)の見出しの段です(3 ペインそれぞれに描きます)。
//
// 決めたこと(2026-11-29 のユーザー判断「おすすめの 4 つで作る」):
//   - 段の数は定義の深さ。グループに入らない列と浅いグループの列の見出しは上まで伸ばす(GridHeaderRow が負の top で描く)。
//   - 名前は左に寄せ、中央のペインでは横に流しても見えている所に留める(position: sticky。left = 左の固定ペインの幅)。
//     グループごとに headerAlign: 'center' / 'right'。
//   - 見出しを押すと中の列をまとめて選ぶ(Shift で広げる)。右端を引くと中の列の幅を比のまま変える。掴み手でグループごと動かす。
//   - collapsible のグループは開閉のボタン。
//
// 配置(各ペインの relative ボックスの中): 列見出しの行の前(通常フロー)に置く sticky の器(top 0)。列見出しの行は
//   sticky の top = この器の高さ。段ごとに role="row"(グループの見出しのある段だけ。空の row を作らない)。
// 段のセルの組み立て(ペインの列から)・開閉・幅の計算はこの部品が持ちます(機能の無い構成の本体に入れないため)。
import { memo, useMemo, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import {
  createColumnGroupResize,
  resolveColumnGroupCells,
  type ColumnGroupCell,
  type ColumnGroupResizeStart,
  type ColumnGroupTree,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnGroups';
import { gridActions, type GridUiAction } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridActions';
import type { SelectionSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridSelectors';
import { cx } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/cx';
import { isFromRenderHeaderControl } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import type { DEFAULT_COLUMN_GROUPS_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { ColumnGroupHeaderRenderContext, GridColumnGroup, GridResolvedSlots } from '../model/gridTypes';
import type { GridPaneKind } from './GridHeaderRow';
import { useFeatureLocaleText } from '../hooks/useGridLocaleText';

// ペインの列(行の型に依らない。列の key / 幅 / resizable / min / max だけ読む)。
type GroupPaneEntry = {
  column: { key: string; resizable?: boolean | undefined; minWidth?: number | undefined; maxWidth?: number | undefined };
  logicalIndex: number;
  paneLocalStart: number;
  paneLocalSize: number;
};

type GridColumnGroupHeaderProps = {
  pane: GridPaneKind;
  tree: ColumnGroupTree;
  // 1 段の高さ(段の数は tree.depth)。
  groupRowHeight: number;
  // 列の前に確保する先頭幅(行番号を持つペインは行番号の幅)。
  leadingWidth: number;
  // このペインの列(画面の並び)。
  entries: readonly GroupPaneEntry[];
  // 中央のペインで描いている列(横の仮想化)。グループの見出しはこれに重なるものだけ描きます。
  renderEntries?: readonly GroupPaneEntry[] | undefined;
  // 閉じているグループ(開閉できるグループのキー)。
  closedKeys: ReadonlySet<string> | undefined;
  selectionSnapshot: SelectionSnapshot;
  // 追加(1.19.0 / 複数の範囲): 範囲を足した表で、列の範囲に入る列の区間(すべての範囲の和)。
  selectedColumnRuns?: readonly (readonly [number, number])[] | undefined;
  isWholeGridSelected: boolean;
  // 中央のペインで名前を留める位置(左右の固定ペインの幅)。固定のペインでは null(留めない)。
  stickyInset: { left: number; right: number } | null;
  // 列の resizable を書いていないときに幅を変えられるか(enableColumnResize)。
  enableColumnResize: boolean;
  slots?: GridResolvedSlots | undefined;
  dispatch: (action: GridUiAction) => void;
  onGroupPointerDown: (firstCol: number, lastCol: number, event: PointerEvent<HTMLDivElement>) => void;
  onResizePointerDown: (resize: ColumnGroupResizeStart, event: PointerEvent<HTMLDivElement>) => void;
  // グループごと動かす(onColumnsChange があり、列の並べ替えの機能があるときだけ。無ければ掴み手を出さない)。
  onGripPointerDown?: ((groupKey: string, pane: GridPaneKind, event: PointerEvent<HTMLSpanElement>) => void) | undefined;
};

// グループの幅を変えるときの中の列(見えている列のうち幅を変えられる列。今の幅と min / max)。
const resolveResize = (entries: readonly GroupPaneEntry[], cell: ColumnGroupCell, enableColumnResize: boolean) =>
  createColumnGroupResize(
    entries
      .slice(cell.startIndex, cell.endIndex + 1)
      .filter((entry) => entry.column.resizable ?? enableColumnResize)
      .map((entry) => ({
        key: entry.column.key,
        startWidth: entry.paneLocalSize,
        minWidth: entry.column.minWidth ?? 60,
        maxWidth: entry.column.maxWidth ?? Number.POSITIVE_INFINITY,
      })),
  );

// 開閉のボタン・掴み手・幅の把手の上で押したときは、グループの選択を始めない。
const stopPointerDown = (event: PointerEvent<HTMLElement>) => {
  event.stopPropagation();
  // マウスで押してもボタンへフォーカスを移さない(グリッドのキー操作のフォーカスを保つ)。click は届く。
  if (event.pointerType === 'mouse') event.preventDefault();
};

const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
    {open ? <path d="M10 3 5 8l5 5" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M6 3l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
);

const GripIcon = (
  <svg width="8" height="14" viewBox="0 0 8 14" fill="currentColor" aria-hidden="true" focusable="false">
    <circle cx="2" cy="3" r="1" />
    <circle cx="6" cy="3" r="1" />
    <circle cx="2" cy="7" r="1" />
    <circle cx="6" cy="7" r="1" />
    <circle cx="2" cy="11" r="1" />
    <circle cx="6" cy="11" r="1" />
  </svg>
);

function GridColumnGroupHeaderInner({
  pane,
  tree,
  groupRowHeight,
  leadingWidth,
  entries,
  renderEntries,
  closedKeys,
  selectionSnapshot,
  selectedColumnRuns,
  isWholeGridSelected,
  stickyInset,
  enableColumnResize,
  slots,
  dispatch,
  onGroupPointerDown,
  onResizePointerDown,
  onGripPointerDown,
}: GridColumnGroupHeaderProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_COLUMN_GROUPS_LOCALE_TEXT>();
  const allCells = useMemo(() => resolveColumnGroupCells(tree, entries), [tree, entries]);
  // 中央のペインは描いている列に重なるセルだけ(横の仮想化)。
  const cells = useMemo(() => {
    if (renderEntries === undefined || allCells.length === 0) return allCells;
    const first = renderEntries[0];
    const last = renderEntries[renderEntries.length - 1];
    if (!first || !last) return [];
    const from = first.paneLocalStart;
    const to = last.paneLocalStart + last.paneLocalSize;
    const visible = allCells.filter((cell) => cell.start < to && cell.start + cell.size > from);
    return visible.length === allCells.length ? allCells : visible;
  }, [allCells, renderEntries]);
  const depth = tree.depth;
  const levels: ColumnGroupCell[][] = Array.from({ length: depth }, () => []);
  for (const cell of cells) {
    levels[cell.level]?.push(cell);
  }
  return (
    <div data-pane={pane} className="ssg-col-group-block" style={{ height: depth * groupRowHeight }}>
      {levels.map((levelCells, level) =>
        levelCells.length === 0 ? null : (
          <div
            // 段ごとに 1 行(3 ペインの同じ段は同じ行番号)。
            key={level}
            role="row"
            aria-rowindex={level + 1}
            className="ssg-col-group-row"
            style={{ top: level * groupRowHeight, height: groupRowHeight }}
          >
            {levelCells.map((cell) => {
              const group = cell.group;
              const definition = group.definition as GridColumnGroup;
              const open = !group.collapsible || !(closedKeys?.has(group.key) ?? false);
              const align = definition.headerAlign ?? 'left';
              // 変更(1.19.0 / 複数の範囲): 範囲を足した表では、グループの列がどれかの列の範囲(つないだ区間)に収まるか。
              const isSelected =
                isWholeGridSelected ||
                (selectedColumnRuns !== undefined
                  ? selectedColumnRuns.some(([start, end]) => cell.firstColIndex >= start && cell.lastColIndex <= end)
                  : selectionSnapshot.kind === 'col' &&
                    cell.firstColIndex >= selectionSnapshot.startCol &&
                    cell.lastColIndex <= selectionSnapshot.endCol);
              const labelStyle: CSSProperties | undefined =
                stickyInset === null || align === 'center'
                  ? undefined
                  : align === 'right'
                    ? { position: 'sticky', right: stickyInset.right + 6 }
                    : { position: 'sticky', left: stickyInset.left + 6 };
              const ctx: ColumnGroupHeaderRenderContext = { group: definition, open, collapsible: group.collapsible, width: cell.size };
              const title = group.title || group.key;
              const toggleLabel = formatLocaleText(open ? texts.collapseColumnGroup : texts.expandColumnGroup, { group: title });
              const resize = resolveResize(entries, cell, enableColumnResize);
              return (
                <div
                  key={cell.id}
                  role="columnheader"
                  aria-colindex={cell.firstColIndex + 2}
                  aria-colspan={cell.lastColIndex - cell.firstColIndex + 1}
                  data-ssg-col-group={group.key}
                  className={cx(
                    'ssg-header-cell',
                    'ssg-col-group-cell',
                    isSelected && 'ssg-header-cell--selected',
                    align === 'center' && 'ssg-col-group-cell--align-center',
                    align === 'right' && 'ssg-col-group-cell--align-right',
                    !open && 'ssg-col-group-cell--closed',
                    slots?.headerCell?.className,
                    definition.className,
                  )}
                  style={{
                    ...slots?.headerCell?.style,
                    left: leadingWidth + cell.start,
                    width: cell.size,
                    minWidth: cell.size,
                    height: groupRowHeight,
                  }}
                  onPointerDown={(event) => {
                    // renderHeader の中のボタン等を押したときは列を選ばない(列見出しの V-16 と同じ)。
                    if (definition.renderHeader && isFromRenderHeaderControl(event.target, event.currentTarget, '.ssg-col-group-label')) {
                      return;
                    }
                    onGroupPointerDown(cell.firstColIndex, cell.lastColIndex, event);
                  }}
                >
                  <div className="ssg-col-group-label" style={labelStyle}>
                    <span
                      className={cx('ssg-col-group-title', definition.renderHeader && 'ssg-col-group-title--custom')}
                      data-ssg-tooltip={definition.renderHeader ? undefined : title}
                    >
                      {definition.renderHeader ? definition.renderHeader(ctx) : title}
                    </span>
                    {group.collapsible && (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-expanded={open}
                        aria-label={toggleLabel}
                        data-ssg-tooltip={toggleLabel}
                        className={cx('ssg-icon-btn', 'ssg-col-group-toggle', slots?.iconButton?.className)}
                        style={slots?.iconButton?.style}
                        onPointerDown={stopPointerDown}
                        onClick={(event: MouseEvent<HTMLButtonElement>) => {
                          event.stopPropagation();
                          dispatch(gridActions.setColumnGroupOpen(group.key, !open));
                        }}
                      >
                        <ChevronIcon open={open} />
                      </button>
                    )}
                    {onGripPointerDown && (
                      <span
                        aria-hidden="true"
                        className="ssg-header-grip ssg-col-group-grip"
                        data-ssg-tooltip={formatLocaleText(texts.dragColumnGroup, { group: title })}
                        onPointerDown={(event) => onGripPointerDown(group.key, pane, event)}
                      >
                        {GripIcon}
                      </span>
                    )}
                  </div>
                  {resize !== null && (
                    <div className="ssg-header-resize" onPointerDown={(event) => onResizePointerDown(resize, event)} />
                  )}
                </div>
              );
            })}
          </div>
        ),
      )}
    </div>
  );
}

export const GridColumnGroupHeader = /* @__PURE__ */ memo(GridColumnGroupHeaderInner);