// 追加(1.6.0 / 列見出しの多段化): 列のグループ(columnGroups)の見出しの段(1 つのペインぶん)。React 版の
//   view/GridColumnGroupHeader.tsx と同じ DOM と class です。
//   - 列見出しの行の前(通常の流れ)に置く sticky の器(top 0)。列見出しの行は sticky の top = この器の高さ。段ごとに
//     role="row"(グループの見出しのある段だけ。空の row を作らない)。
//   - 名前は左に寄せ、中央のペインでは横に流しても見えている所に留める(position: sticky。left = 左の固定ペインの幅)。
//     グループごとに headerAlign: 'center' / 'right'。
//   - 見出しを押すと中の列をまとめて選ぶ(Shift で広げる)。右端を引くと中の列の幅を比のまま変える。掴み手でグループごと動かす。
//     collapsible のグループは開閉のボタン。
//   段のセルの組み立て(ペインの列から)・開閉・幅の計算はこの部品が持ちます(機能の無い構成の本体に入れないため)。
import { For, Show, createMemo } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  createColumnGroupResize,
  resolveColumnGroupCells,
  type ColumnGroupCell,
  type ColumnGroupResizeStart,
  type ColumnGroupTree,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/columnGroups';
import { gridActions, type GridUiAction } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridActions';
import type { SelectionSnapshot } from '@ishibashi0112/spreadsheet-grid-core/internal/model/gridSelectors';
import { formatLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeText';
import { isFromRenderHeaderControl } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/domGuards';
import type { DEFAULT_COLUMN_GROUPS_LOCALE_TEXT } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/localeTextFeatures';
import type { ColumnGroupHeaderRenderContext, GridColumnGroup, GridResolvedSlots } from '../model/gridTypes';
import { useFeatureLocaleText } from '../context/localeText';
import { px } from '../primitives/style';
import type { GridPaneKind } from './GridHeaderRow';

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
  selection: SelectionSnapshot;
  // 追加(1.19.0 / 複数の範囲): 範囲を足しているときの、列の範囲の和の区間(足していなければ undefined = selection だけ)。
  selectedColumnRuns?: readonly (readonly [number, number])[] | undefined;
  isWholeGridSelected: boolean;
  // 中央のペインで名前を留める位置(左右の固定ペインの幅)。固定のペインでは null(留めない)。
  stickyInset: { left: number; right: number } | null;
  // 列の resizable を書いていないときに幅を変えられるか(enableColumnResize)。
  enableColumnResize: boolean;
  slots: GridResolvedSlots;
  dispatch: (action: GridUiAction) => void;
  onGroupPointerDown: (firstCol: number, lastCol: number, event: PointerEvent) => void;
  onResizePointerDown: (resize: ColumnGroupResizeStart, event: PointerEvent) => void;
  // グループごと動かす(onColumnsChange があり、列の並べ替えの機能があるときだけ。無ければ掴み手を出さない)。
  onGripPointerDown?: ((groupKey: string, pane: GridPaneKind, event: PointerEvent & { currentTarget: HTMLElement }) => void) | undefined;
};

// React 版の <svg focusable="false">(Solid の型には focusable が無いので属性として渡す)。
const SVG_NOT_FOCUSABLE = { focusable: 'false' } as Record<string, string>;

// 開閉のボタン・掴み手・幅の把手の上で押したときは、グループの選択を始めない。
const stopPointerDown = (event: PointerEvent) => {
  event.stopPropagation();
  // マウスで押してもボタンへフォーカスを移さない(グリッドのキー操作のフォーカスを保つ)。click は届く。
  if (event.pointerType === 'mouse') event.preventDefault();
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

export function GridColumnGroupHeader(props: GridColumnGroupHeaderProps) {
  const texts = useFeatureLocaleText<typeof DEFAULT_COLUMN_GROUPS_LOCALE_TEXT>();
  // 修正(1.6.0 のレビュー): 木とペインの列の並びは値の memo で受けます(ペインの解決は状態が変わるたびに走り直すので、そのまま
  //   読むとセルの選択などのたびにセルを作り直し、renderHeader の中身まで作り直していた。React 版は memo で同じ)。
  const tree = createMemo(() => props.tree);
  const entries = createMemo(() => props.entries);
  const allCells = createMemo(() => resolveColumnGroupCells(tree(), entries()));
  // 中央のペインは描いている列に重なるセルだけ(横の仮想化)。
  const cells = createMemo(() => {
    const all = allCells();
    const renderEntries = props.renderEntries;
    if (renderEntries === undefined || all.length === 0) return all;
    const first = renderEntries[0];
    const last = renderEntries[renderEntries.length - 1];
    if (!first || !last) return [];
    const from = first.paneLocalStart;
    const to = last.paneLocalStart + last.paneLocalSize;
    const visible = all.filter((cell) => cell.start < to && cell.start + cell.size > from);
    return visible.length === all.length ? all : visible;
  });
  const levels = createMemo(() => {
    const result: ColumnGroupCell[][] = Array.from({ length: tree().depth }, () => []);
    for (const cell of cells()) {
      result[cell.level]?.push(cell);
    }
    return result.map((levelCells, level) => ({ level, cells: levelCells })).filter((entry) => entry.cells.length > 0);
  });
  return (
    <div data-pane={props.pane} class="ssg-col-group-block" style={{ height: px(tree().depth * props.groupRowHeight) }}>
      <For each={levels()} keyed={(entry) => entry.level}>
        {(entry) => (
          // 段ごとに 1 行(3 ペインの同じ段は同じ行番号)。
          <div
            role="row"
            aria-rowindex={entry().level + 1}
            class="ssg-col-group-row"
            style={{ top: px(entry().level * props.groupRowHeight), height: px(props.groupRowHeight) }}
          >
            <For each={entry().cells} keyed={(cell) => cell.id}>
              {(cell) => {
                // 木を作り直したとき(定義の差し替え)以外は同じ値なので、memo で受けて中身を作り直さない(列見出しの column と同じ)。
                const group = createMemo(() => cell().group);
                const definition = createMemo(() => group().definition as unknown as GridColumnGroup);
                const open = () => !group().collapsible || !(props.closedKeys?.has(group().key) ?? false);
                const align = () => definition().headerAlign ?? 'left';
                // 変更(1.19.0 / 複数の範囲): 範囲を足した表では、どれかの列の範囲がグループの列をすべて含むとき(React 版と同じ)。
                const isSelected = () => {
                  const runs = props.selectedColumnRuns;
                  return (
                    props.isWholeGridSelected ||
                    (runs !== undefined
                      ? runs.some(([start, end]) => cell().firstColIndex >= start && cell().lastColIndex <= end)
                      : props.selection.kind === 'col' &&
                        cell().firstColIndex >= props.selection.startCol &&
                        cell().lastColIndex <= props.selection.endCol)
                  );
                };
                const labelStyle = (): JSX.CSSProperties | undefined => {
                  const inset = props.stickyInset;
                  if (inset === null || align() === 'center') return undefined;
                  return align() === 'right'
                    ? { position: 'sticky', right: px(inset.right + 6) }
                    : { position: 'sticky', left: px(inset.left + 6) };
                };
                const title = () => group().title || group().key;
                // renderHeader へ渡す文脈は読んだときに引く形にする(幅や開閉が変わるたびに中身を作り直さないように)。
                const context: ColumnGroupHeaderRenderContext = {
                  get group() {
                    return definition();
                  },
                  get open() {
                    return open();
                  },
                  get collapsible() {
                    return group().collapsible;
                  },
                  get width() {
                    return cell().size;
                  },
                };
                const toggleLabel = () =>
                  formatLocaleText(open() ? texts().collapseColumnGroup : texts().expandColumnGroup, { group: title() });
                const resize = createMemo(() => resolveResize(entries(), cell(), props.enableColumnResize));
                return (
                  <div
                    role="columnheader"
                    aria-colindex={cell().firstColIndex + 2}
                    aria-colspan={cell().lastColIndex - cell().firstColIndex + 1}
                    data-ssg-col-group={group().key}
                    class={[
                      'ssg-header-cell',
                      'ssg-col-group-cell',
                      {
                        'ssg-header-cell--selected': isSelected(),
                        'ssg-col-group-cell--align-center': align() === 'center',
                        'ssg-col-group-cell--align-right': align() === 'right',
                        'ssg-col-group-cell--closed': !open(),
                      },
                      props.slots.headerCell?.className,
                      definition().className,
                    ]}
                    style={{
                      ...props.slots.headerCell?.style,
                      left: px(props.leadingWidth + cell().start),
                      width: px(cell().size),
                      'min-width': px(cell().size),
                      height: px(props.groupRowHeight),
                    }}
                    onPointerDown={(event) => {
                      // renderHeader の中のボタン等を押したときは列を選ばない(列見出しの V-16 と同じ)。
                      if (definition().renderHeader && isFromRenderHeaderControl(event.target, event.currentTarget, '.ssg-col-group-label')) {
                        return;
                      }
                      props.onGroupPointerDown(cell().firstColIndex, cell().lastColIndex, event);
                    }}
                  >
                    <div class="ssg-col-group-label" style={labelStyle()}>
                      <span
                        class={['ssg-col-group-title', { 'ssg-col-group-title--custom': Boolean(definition().renderHeader) }]}
                        data-ssg-tooltip={definition().renderHeader ? undefined : title()}
                      >
                        {definition().renderHeader ? definition().renderHeader?.(context) : title()}
                      </span>
                      <Show when={group().collapsible}>
                        <button
                          type="button"
                          tabindex={-1}
                          aria-expanded={open() ? 'true' : 'false'}
                          aria-label={toggleLabel()}
                          data-ssg-tooltip={toggleLabel()}
                          class={['ssg-icon-btn', 'ssg-col-group-toggle', props.slots.iconButton?.className]}
                          style={props.slots.iconButton?.style}
                          onPointerDown={stopPointerDown}
                          onClick={(event) => {
                            event.stopPropagation();
                            props.dispatch(gridActions.setColumnGroupOpen(group().key, !open()));
                          }}
                        >
                          <svg
                            width="10"
                            height="10"
                            viewBox="0 0 16 16"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            aria-hidden="true"
                            {...SVG_NOT_FOCUSABLE}
                          >
                            <path
                              d={open() ? 'M10 3 5 8l5 5' : 'M6 3l5 5-5 5'}
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </svg>
                        </button>
                      </Show>
                      <Show when={props.onGripPointerDown}>
                        {(handler) => (
                          <span
                            aria-hidden="true"
                            class="ssg-header-grip ssg-col-group-grip"
                            data-ssg-tooltip={formatLocaleText(texts().dragColumnGroup, { group: title() })}
                            onPointerDown={(event) => handler()(group().key, props.pane, event)}
                          >
                            <svg width="8" height="14" viewBox="0 0 8 14" fill="currentColor" aria-hidden="true" {...SVG_NOT_FOCUSABLE}>
                              <circle cx="2" cy="3" r="1" />
                              <circle cx="6" cy="3" r="1" />
                              <circle cx="2" cy="7" r="1" />
                              <circle cx="6" cy="7" r="1" />
                              <circle cx="2" cy="11" r="1" />
                              <circle cx="6" cy="11" r="1" />
                            </svg>
                          </span>
                        )}
                      </Show>
                    </div>
                    <Show when={resize()}>
                      {(value) => <div class="ssg-header-resize" onPointerDown={(event) => props.onResizePointerDown(value(), event)} />}
                    </Show>
                  </div>
                );
              }}
            </For>
          </div>
        )}
      </For>
    </div>
  );
}