// 追加(差し込み式 段階 2): 機能セットを外した / 1 つだけ入れた構成のシェルの結合テストです。全部入り(SpreadsheetGrid)の
//   テストだけだと、機能を外したときにだけ出る不具合(代役の取り違え / 静的 import の残り)を見逃すため、
//   createSpreadsheetGrid に機能セットを渡して確かめます。機能を移すたびにここへ足します。
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { render, cleanup, act, fireEvent } from '@testing-library/react';
import { createRef, useState } from 'react';
import { createSpreadsheetGrid } from './createSpreadsheetGrid';
import { findFeature } from './features/find';
import { fillHandleFeature } from './features/fillHandle';
import { columnReorderFeature } from './features/columnReorder';
import { rowDragFeature } from './features/rowDrag';
import { scrollHintFeature } from './features/scrollHint';
import { columnAutosizeFeature } from './features/columnAutosize';
import { columnMenuFeature } from './features/columnMenu';
import { toolPanelFeature } from './features/toolPanel';
import { totalRowFeature } from './features/totalRow';
import { pinnedRowsFeature } from './features/pinnedRows';
import { columnGroupsFeature } from './features/columnGroups';
import { headerFiltersFeature } from './features/headerFilters';
import { imeDirectInputFeature } from './features/imeDirectInput';
import { selectSearchFeature } from './features/selectSearch';
import { changeTrackingFeature } from './features/changeTracking';
import { excelShortcutsFeature } from './features/excelShortcuts';
import { newRowFeature } from './features/newRow';
import { dateTimeEditorsFeature } from './features/dateTimeEditors';
import { multiSelectFeature } from './features/multiSelect';
import { treeDataFeature } from './features/treeData';
import { diffViewFeature } from './features/diffView';
import { rangeDecorationsFeature } from './features/rangeDecorations';
import { paginationFeature } from './features/pagination';
import { cellSpanFeature } from './features/cellSpan';
import { contextMenuFeature } from './features/contextMenu';
import { standardContextMenuFeature } from './features/standardContextMenu';
import { cellNotesFeature } from './features/cellNotes';
import { multiRangeSelectionFeature } from './features/multiRangeSelection';
import { conditionalFormatFeature } from './features/conditionalFormat';
import { selectionAggregatesFeature } from './features/selectionAggregates';
import { motionExtrasFeature } from './features/motionExtras';
import { exportFeature } from './features/export';
import { autoHeightFeature } from './features/autoHeight';
import { filteringFeature } from './features/filtering';
import { serverSideFeature } from './features/serverSide';
import { labelRowFeature } from './features/labelRow';
import { groupingFeature } from './features/grouping';
import { installJsdomLayoutStubs } from './testing';
import { resetUnregisteredFeatureWarnings } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/featureWarnings';
import { ROW_DRAG_HANDLE_COLUMN_KEY } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/rowReorder';
import { GRID_STATE_VERSION } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridState';
import type {
  GridColumn,
  GridContextMenuItem,
  GridContextMenuItemName,
  GridContextMenuParams,
  ServerSideDataSource,
  SpreadsheetGridHandle,
} from './model/gridTypes';

type Row = { id: number; name: string };
const rows: Row[] = [
  { id: 1, name: 'alpha' },
  { id: 2, name: 'beta' },
];
const columns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 160 }];

const MinimalGrid = createSpreadsheetGrid({ features: {} });
const FindOnlyGrid = createSpreadsheetGrid({ features: { find: findFeature } });
const FillOnlyGrid = createSpreadsheetGrid({ features: { fillHandle: fillHandleFeature } });
const ColumnReorderOnlyGrid = createSpreadsheetGrid({ features: { columnReorder: columnReorderFeature } });
const RowDragOnlyGrid = createSpreadsheetGrid({ features: { rowDrag: rowDragFeature } });
const ScrollHintOnlyGrid = createSpreadsheetGrid({ features: { scrollHint: scrollHintFeature } });
// 列幅の自動調整の項目は列メニューに出るため、列メニューと組み合わせて確かめます。
const ColumnMenuOnlyGrid = createSpreadsheetGrid({ features: { columnMenu: columnMenuFeature } });
// ツールパネルを開く入口の多くは列メニューにあるため、列メニューと組み合わせて確かめます。Filters チップとフィルター
//   タブは列フィルターがあるときだけ出るため、フィルターの機能も入れます。
const ToolPanelFilteringGrid = createSpreadsheetGrid({ features: { toolPanel: toolPanelFeature, filtering: filteringFeature } });
const ColumnMenuToolPanelGrid = createSpreadsheetGrid({
  features: { columnMenu: columnMenuFeature, toolPanel: toolPanelFeature, filtering: filteringFeature },
});
// フィルターの無いツールパネル(フィルタータブは出ない)。列メニューがあれば「列の表示」等から開ける。
const ColumnMenuToolPanelNoFilterGrid = createSpreadsheetGrid({ features: { columnMenu: columnMenuFeature, toolPanel: toolPanelFeature } });
const ToolPanelOnlyGrid = createSpreadsheetGrid({ features: { toolPanel: toolPanelFeature } });
const ColumnMenuAutosizeGrid = createSpreadsheetGrid({
  features: { columnMenu: columnMenuFeature, columnAutosize: columnAutosizeFeature },
});
const TotalRowOnlyGrid = createSpreadsheetGrid({ features: { totalRow: totalRowFeature } });
const PinnedRowsOnlyGrid = createSpreadsheetGrid({ features: { pinnedRows: pinnedRowsFeature } });
const ColumnGroupsOnlyGrid = createSpreadsheetGrid({ features: { columnGroups: columnGroupsFeature } });
// 見出しのフィルター欄は列フィルターの記述子を読み書きするので、フィルターの機能と組み合わせて確かめます。
const HeaderFiltersOnlyGrid = createSpreadsheetGrid({ features: { headerFilters: headerFiltersFeature } });
const HeaderFiltersFilteringGrid = createSpreadsheetGrid({
  features: { headerFilters: headerFiltersFeature, filtering: filteringFeature },
});
const ImeOnlyGrid = createSpreadsheetGrid({ features: { imeDirectInput: imeDirectInputFeature } });
const SelectSearchOnlyGrid = createSpreadsheetGrid({ features: { selectSearch: selectSearchFeature } });
const ChangeTrackingOnlyGrid = createSpreadsheetGrid({ features: { changeTracking: changeTrackingFeature } });
const TreeDataOnlyGrid = createSpreadsheetGrid({ features: { treeData: treeDataFeature } });
const ExcelShortcutsOnlyGrid = createSpreadsheetGrid({ features: { excelShortcuts: excelShortcutsFeature } });
const NewRowOnlyGrid = createSpreadsheetGrid({ features: { newRow: newRowFeature } });
const DiffViewGrid = createSpreadsheetGrid({ features: { changeTracking: changeTrackingFeature, diffView: diffViewFeature } });
const RangeDecorationsOnlyGrid = createSpreadsheetGrid({ features: { rangeDecorations: rangeDecorationsFeature } });
const PaginationOnlyGrid = createSpreadsheetGrid({ features: { pagination: paginationFeature } });
const CellSpanOnlyGrid = createSpreadsheetGrid({ features: { cellSpan: cellSpanFeature } });
const DateTimeEditorsOnlyGrid = createSpreadsheetGrid({ features: { dateTimeEditors: dateTimeEditorsFeature } });
const MultiSelectOnlyGrid = createSpreadsheetGrid({ features: { multiSelect: multiSelectFeature } });
const ContextMenuOnlyGrid = createSpreadsheetGrid({ features: { contextMenu: contextMenuFeature } });
// 標準の項目は右クリックメニューの上に乗るので、右クリックメニューと組み合わせて確かめます。
const StandardContextMenuGrid = createSpreadsheetGrid({
  features: { contextMenu: contextMenuFeature, standardContextMenu: standardContextMenuFeature },
});
const CellNotesOnlyGrid = createSpreadsheetGrid({ features: { cellNotes: cellNotesFeature } });
const CellNotesMenuGrid = createSpreadsheetGrid({
  features: { contextMenu: contextMenuFeature, standardContextMenu: standardContextMenuFeature, cellNotes: cellNotesFeature },
});
const MultiRangeOnlyGrid = createSpreadsheetGrid({ features: { multiRangeSelection: multiRangeSelectionFeature } });
const MultiRangeGroupingGrid = createSpreadsheetGrid({
  features: { multiRangeSelection: multiRangeSelectionFeature, grouping: groupingFeature },
});
const MultiRangePaginationGrid = createSpreadsheetGrid({
  features: { multiRangeSelection: multiRangeSelectionFeature, pagination: paginationFeature },
});
const ConditionalFormatOnlyGrid = createSpreadsheetGrid({ features: { conditionalFormat: conditionalFormatFeature } });
const SelectionAggregatesOnlyGrid = createSpreadsheetGrid({ features: { selectionAggregates: selectionAggregatesFeature } });
const MotionExtrasOnlyGrid = createSpreadsheetGrid({ features: { motionExtras: motionExtrasFeature } });
const ExportOnlyGrid = createSpreadsheetGrid({ features: { export: exportFeature } });
const AutoHeightOnlyGrid = createSpreadsheetGrid({ features: { autoHeight: autoHeightFeature } });
const FilteringOnlyGrid = createSpreadsheetGrid({ features: { filtering: filteringFeature } });
const ServerSideOnlyGrid = createSpreadsheetGrid({ features: { serverSide: serverSideFeature } });
const LabelRowOnlyGrid = createSpreadsheetGrid({ features: { labelRow: labelRowFeature } });
const GroupingOnlyGrid = createSpreadsheetGrid({ features: { grouping: groupingFeature } });
// 列フィルターを開く入口(「フィルター…」)は列メニューにあるため、列メニューと組み合わせて確かめます。
const ColumnMenuFilteringGrid = createSpreadsheetGrid({ features: { columnMenu: columnMenuFeature, filtering: filteringFeature } });

let restore: () => void;
beforeAll(() => {
  restore = installJsdomLayoutStubs();
});
afterAll(() => {
  restore();
});
afterEach(() => {
  cleanup();
  resetUnregisteredFeatureWarnings();
  vi.restoreAllMocks();
});

const flushScan = async () => {
  await act(async () => {
    for (let i = 0; i < 6; i += 1) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  });
};

describe('差し込み式: find', () => {
  it('機能セットに無ければ find を渡しても検索バーは出ず、Ctrl+F も横取りせず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onFindChange = vi.fn();
    const { container, rerender } = render(
      <MinimalGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} find onFindChange={onFindChange} />,
    );
    act(() => {
      ref.current?.openFind('alpha');
    });
    expect(container.querySelector('.ssg-find-bar')).toBeNull();
    const shell = container.querySelector('.ssg-shell') as HTMLElement;
    const notPrevented = fireEvent.keyDown(shell, { key: 'f', ctrlKey: true });
    expect(notPrevented).toBe(true);
    expect(container.querySelector('.ssg-find-bar')).toBeNull();
    expect(onFindChange).not.toHaveBeenCalled();
    // 警告は find の 1 回だけ(再描画しても繰り返さない)。
    rerender(<MinimalGrid ref={ref} rows={[...rows]} columns={columns} rowKeyGetter={(r) => r.id} find onFindChange={onFindChange} />);
    const findWarnings = warn.mock.calls.filter(([message]) => String(message).includes('`find`'));
    expect(findWarnings).toHaveLength(1);
  });

  it('find を使わなければ警告しない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<MinimalGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    expect(warn).not.toHaveBeenCalled();
  });

  it('find だけを入れた構成でも検索バーとヒットの強調が動く', async () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<FindOnlyGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} find />);
    act(() => {
      ref.current?.openFind('alp');
    });
    expect(container.querySelector('.ssg-find-bar')).not.toBeNull();
    await flushScan();
    expect(Array.from(container.querySelectorAll('.ssg-find-mark')).map((el) => el.textContent)).toEqual(['alp']);
  });
});

describe('差し込み式: fillHandle', () => {
  it('機能セットに無ければ fillHandle を渡してもハンドルは出ず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container, rerender } = render(
      <MinimalGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} onRowsChange={() => {}} fillHandle />,
    );
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    expect(container.querySelector('.ssg-fill-handle')).toBeNull();
    expect(container.querySelector('.ssg-root--filling')).toBeNull();
    rerender(
      <MinimalGrid ref={ref} rows={[...rows]} columns={columns} rowKeyGetter={(r) => r.id} onRowsChange={() => {}} fillHandle />,
    );
    const fillWarnings = warn.mock.calls.filter(([message]) => String(message).includes('`fillHandle`'));
    expect(fillWarnings).toHaveLength(1);
  });

  it('fillHandle だけを入れた構成ではハンドルが出て、引くと埋まる', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onRowsChange = vi.fn<(next: Row[]) => void>();
    const { container } = render(
      <FillOnlyGrid
        ref={ref}
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        onRowsChange={onRowsChange}
        fillHandle
        rowHeight={30}
        headerHeight={40}
        rowHeaderWidth={56}
      />,
    );
    act(() => {
      ref.current?.selectCell(0, 0);
    });
    const handle = container.querySelector<HTMLElement>('.ssg-fill-handle');
    expect(handle).not.toBeNull();
    const dispatchPointer = (target: EventTarget, type: string, clientX: number, clientY: number) => {
      const event = new window.PointerEvent(type, { bubbles: true, cancelable: true, button: 0, clientX, clientY });
      if (event.pointerId !== 1) {
        Object.defineProperty(event, 'pointerId', { value: 1 });
      }
      act(() => {
        target.dispatchEvent(event);
      });
    };
    // 1 行目(名前列)から 2 行目まで引く(行 = (clientY - 40) / 30、列は行番号 56px の右から)。
    dispatchPointer(handle as HTMLElement, 'pointerdown', 0, 0);
    dispatchPointer(window, 'pointermove', 56 + 80, 40 + 30 + 15);
    expect(container.querySelector('.ssg-root--filling')).not.toBeNull();
    dispatchPointer(window, 'pointerup', 56 + 80, 40 + 30 + 15);
    expect(onRowsChange).toHaveBeenCalledTimes(1);
    expect(onRowsChange.mock.calls[0]?.[0].map((r) => r.name)).toEqual(['alpha', 'alpha']);
  });
});

describe('差し込み式: columnReorder', () => {
  it('機能セットに無ければ onColumnsChange があっても grip とドロップの縦線を出さない(警告もしない)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <ColumnMenuOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} onColumnsChange={() => {}} />,
    );
    expect(container.querySelectorAll('.ssg-header-grip')).toHaveLength(0);
    expect(container.querySelectorAll('.ssg-col-drop-indicator')).toHaveLength(0);
    // 列メニュー(⋮)は列メニューの機能があれば従来どおり出る(ヘッダーの操作ボタンの並びは崩れない)。
    expect(container.querySelectorAll('.ssg-header-actions .ssg-icon-btn').length).toBeGreaterThan(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it('機能セットに無いのに columnDragMotion を渡すと開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <MinimalGrid
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        onColumnsChange={() => {}}
        columnDragMotion="live"
      />,
    );
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`columnDragMotion`'));
    expect(warnings).toHaveLength(1);
  });

  it('columnReorder だけを入れた構成では grip と 3 ペインぶんのドロップの縦線が出る', () => {
    const { container } = render(
      <ColumnReorderOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} onColumnsChange={() => {}} />,
    );
    expect(container.querySelectorAll('.ssg-header-grip')).toHaveLength(columns.length);
    expect(container.querySelectorAll('.ssg-col-drop-indicator')).toHaveLength(3);
  });
});

describe('差し込み式: rowDrag', () => {
  it('機能セットに無ければ enableRowDrag を渡してもハンドル列とガイド線を出さず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <MinimalGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} onRowsChange={() => {}} enableRowDrag />,
    );
    expect(container.querySelectorAll('.ssg-row-drag-handle')).toHaveLength(0);
    expect(container.querySelectorAll('.ssg-row-drop-indicator')).toHaveLength(0);
    // ハンドル列(合成列)を作らない。
    expect(container.querySelector(`[data-ssg-col-key="${ROW_DRAG_HANDLE_COLUMN_KEY}"]`)).toBeNull();
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`enableRowDrag`'));
    expect(warnings).toHaveLength(1);
  });

  it('rowDrag だけを入れた構成ではハンドルとガイド線が出て、moveRow で並べ替えられる', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onRowsChange = vi.fn<(next: Row[]) => void>();
    const { container } = render(
      <RowDragOnlyGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} onRowsChange={onRowsChange} enableRowDrag />,
    );
    expect(container.querySelector(`[data-ssg-col-key="${ROW_DRAG_HANDLE_COLUMN_KEY}"]`)).not.toBeNull();
    expect(container.querySelectorAll('.ssg-row-drag-handle')).toHaveLength(rows.length);
    expect(container.querySelectorAll('.ssg-row-drop-indicator').length).toBeGreaterThan(0);
    act(() => {
      ref.current?.moveRow(2, 0);
    });
    expect(onRowsChange.mock.calls[0]?.[0].map((r) => r.name)).toEqual(['beta', 'alpha']);
  });
});

describe('差し込み式: scrollHint', () => {
  it('機能セットに無ければ scrollHint を渡してもインジケーターを出さずネイティブのスクロールバーのまま、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <MinimalGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} scrollHint={{ scrollbar: true }} />,
    );
    expect(container.querySelector('.ssg-scroll-hint')).toBeNull();
    expect(container.querySelector('.ssg-scroll-container--custom-scrollbar')).toBeNull();
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`scrollHint`'));
    expect(warnings).toHaveLength(1);
  });

  it('scrollHint だけを入れた構成ではカスタムスクロールバーになる', () => {
    const { container } = render(
      <ScrollHintOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} scrollHint={{ scrollbar: true }} />,
    );
    expect(container.querySelector('.ssg-scroll-container--custom-scrollbar')).not.toBeNull();
  });
});

describe('差し込み式: columnAutosize', () => {
  const openColumnMenu = (container: HTMLElement) => {
    const menuButton = container.querySelector<HTMLElement>('[data-ssg-tooltip="列メニュー"]');
    if (!menuButton) throw new Error('列メニューのボタンがありません');
    act(() => {
      fireEvent.pointerDown(menuButton, { button: 0 });
    });
  };
  const menuLabels = () => Array.from(document.querySelectorAll('.ssg-menu-label')).map((el) => el.textContent);

  it('機能セットに無ければ列メニューに幅の自動調整を出さず、autoSizeColumns は開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <ColumnMenuOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} autoSizeColumns="onMount" />,
    );
    openColumnMenu(container);
    expect(menuLabels().length).toBeGreaterThan(0);
    expect(menuLabels()).not.toContain('この列の幅を自動調整');
    expect(menuLabels()).not.toContain('すべての列の幅を自動調整');
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`autoSizeColumns`'));
    expect(warnings).toHaveLength(1);
  });

  it('columnAutosize を入れた構成では列メニューに幅の自動調整が出る', () => {
    const { container } = render(<ColumnMenuAutosizeGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    openColumnMenu(container);
    expect(menuLabels()).toContain('この列の幅を自動調整');
    expect(menuLabels()).toContain('すべての列の幅を自動調整');
  });
});

describe('差し込み式: columnMenu', () => {
  const headerCell = (container: HTMLElement) => container.querySelector('.ssg-header-cell[data-ssg-col-key="name"]') as HTMLElement;
  const menuButton = (container: HTMLElement) => container.querySelector<HTMLElement>('[data-ssg-tooltip="列メニュー"]');

  it('機能セットに無ければ ⋮ ボタンを出さず、ヘッダーの右クリックはブラウザ標準のメニューのまま、明示した enableColumnMenu だけ開発時に 1 回警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<MinimalGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} enableColumnMenu />);
    expect(menuButton(container)).toBeNull();
    // 既定の動作を止めない = ブラウザ標準のメニューが出る。
    expect(fireEvent.contextMenu(headerCell(container), { clientX: 10, clientY: 10 })).toBe(true);
    expect(document.querySelector('.ssg-menu-label')).toBeNull();
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`enableColumnMenu`'));
    expect(warnings).toHaveLength(1);
  });

  it('既定(enableColumnMenu 省略 = true)のままなら警告しない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<MinimalGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    expect(warn).not.toHaveBeenCalled();
  });

  it('columnMenu だけを入れた構成では ⋮ ボタンとヘッダーの右クリックで列メニューが開く', () => {
    const { container } = render(<ColumnMenuOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    const button = menuButton(container);
    expect(button).not.toBeNull();
    act(() => {
      fireEvent.pointerDown(button as HTMLElement, { button: 0 });
    });
    expect(document.querySelectorAll('.ssg-menu-label').length).toBeGreaterThan(0);
    act(() => {
      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    });
    expect(fireEvent.contextMenu(headerCell(container), { clientX: 10, clientY: 10 })).toBe(false);
    expect(document.querySelectorAll('.ssg-menu-label').length).toBeGreaterThan(0);
  });
});

describe('差し込み式: toolPanel', () => {
  const filterColumns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 160, filterType: 'text' }];
  const openColumnMenu = (container: HTMLElement) => {
    const menuButton = container.querySelector<HTMLElement>('[data-ssg-tooltip="列メニュー"]');
    if (!menuButton) throw new Error('列メニューのボタンがありません');
    act(() => {
      fireEvent.pointerDown(menuButton, { button: 0 });
    });
  };
  const menuLabels = () => Array.from(document.querySelectorAll('.ssg-menu-label')).map((el) => el.textContent);
  const panelOpen = () => document.querySelector('.ssg-toolpanel-seg') !== null;

  it('機能セットに無ければパネルを開く入口(列メニューの 3 項目 / Filters チップ)を出さず、openFilterManager は開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    // フィルターは入れておく(フィルターが無いと列フィルターごと切れるため、ツールパネルの有無を見られない)。
    const { container } = render(
      <ColumnMenuFilteringGrid ref={ref} rows={rows} columns={filterColumns} rowKeyGetter={(r) => r.id} onColumnsChange={() => {}} />,
    );
    expect(container.querySelector('.ssg-bar-chip--action')).toBeNull();
    openColumnMenu(container);
    expect(menuLabels()).toContain('昇順で並び替え');
    expect(menuLabels()).toContain('列のリセット');
    expect(menuLabels()).not.toContain('並び替えを管理…');
    expect(menuLabels()).not.toContain('フィルターを管理…');
    expect(menuLabels()).not.toContain('列の表示');
    act(() => {
      ref.current?.openFilterManager();
      ref.current?.openFilterManager();
    });
    expect(panelOpen()).toBe(false);
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`openFilterManager()`'));
    expect(warnings).toHaveLength(1);
  });

  it('フィルターが無い構成では openFilterManager は開かず filtering を名指しで警告し、列メニューの「列の表示」からは開ける', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <ColumnMenuToolPanelNoFilterGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} onColumnsChange={() => {}} />,
    );
    act(() => {
      ref.current?.openFilterManager();
      ref.current?.openFilterManager();
    });
    expect(panelOpen()).toBe(false);
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`openFilterManager()`'));
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0]?.[0])).toContain('`filtering: filteringFeature`');
    openColumnMenu(container);
    expect(menuLabels()).not.toContain('フィルターを管理…');
    const visibilityItem = Array.from(document.querySelectorAll<HTMLButtonElement>('.ssg-menu-item')).find((item) =>
      item.textContent?.includes('列の表示'),
    );
    expect(visibilityItem).toBeDefined();
    act(() => {
      fireEvent.click(visibilityItem as HTMLButtonElement);
    });
    expect(panelOpen()).toBe(true);
  });

  it('列メニューもフィルターも無い構成ではツールパネルを開く入口が無いので代役になり、openFilterManager は filtering を名指しで警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<ToolPanelOnlyGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    act(() => {
      ref.current?.openFilterManager();
    });
    expect(panelOpen()).toBe(false);
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`openFilterManager()`'));
    expect(warnings).toHaveLength(1);
    expect(String(warnings[0]?.[0])).toContain('`filtering: filteringFeature`');
  });

  it('toolPanel を入れた構成では列メニューの 3 項目と Filters チップが出て、openFilterManager でパネルが開く', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <ColumnMenuToolPanelGrid ref={ref} rows={rows} columns={filterColumns} rowKeyGetter={(r) => r.id} onColumnsChange={() => {}} />,
    );
    expect(container.querySelector('.ssg-bar-chip--action')).not.toBeNull();
    openColumnMenu(container);
    expect(menuLabels()).toContain('並び替えを管理…');
    expect(menuLabels()).toContain('フィルターを管理…');
    expect(menuLabels()).toContain('列の表示');
    act(() => {
      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    });
    act(() => {
      ref.current?.openFilterManager();
    });
    expect(panelOpen()).toBe(true);
  });

  it('列メニューの無い構成(ツールパネル + フィルター)でも Filters チップでパネルが開き、enableColumnMenu は「列」タブの有無に効く(警告しない)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const tabLabels = () => Array.from(document.querySelectorAll('[role="tab"]')).map((el) => el.textContent);
    const view = render(
      <ToolPanelFilteringGrid rows={rows} columns={filterColumns} rowKeyGetter={(r) => r.id} enableColumnMenu onColumnsChange={() => {}} />,
    );
    // 列メニューの機能は無いので ⋮ ボタンは出ない。
    expect(view.container.querySelector('[data-ssg-tooltip="列メニュー"]')).toBeNull();
    const chip = view.container.querySelector<HTMLElement>('.ssg-bar-chip--action');
    expect(chip).not.toBeNull();
    act(() => {
      chip?.click();
    });
    expect(panelOpen()).toBe(true);
    expect(tabLabels().includes('列')).toBe(true);
    view.unmount();
    render(
      <ToolPanelFilteringGrid
        rows={rows}
        columns={filterColumns}
        rowKeyGetter={(r) => r.id}
        enableColumnMenu={false}
        onColumnsChange={() => {}}
      />,
    );
    const chip2 = document.querySelector<HTMLElement>('.ssg-bar-chip--action');
    act(() => {
      chip2?.click();
    });
    expect(panelOpen()).toBe(true);
    expect(tabLabels().includes('列')).toBe(false);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`enableColumnMenu`'))).toHaveLength(0);
  });
});

describe('差し込み式: totalRow', () => {
  type Sales = { id: number; name: string; qty: number };
  const salesRows: Sales[] = [
    { id: 1, name: 'alpha', qty: 2 },
    { id: 2, name: 'beta', qty: 3 },
  ];
  const salesColumns: GridColumn<Sales>[] = [
    { key: 'name', title: '名前', width: 160 },
    { key: 'qty', title: '数量', width: 100, aggFunc: 'sum' },
  ];
  const MinimalSalesGrid = createSpreadsheetGrid({ features: {} });

  it('機能セットに無ければ totalRow を渡しても合計行を出さず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <MinimalSalesGrid rows={salesRows} columns={salesColumns} rowKeyGetter={(r) => r.id} totalRow />,
    );
    expect(container.querySelector('.ssg-total-row')).toBeNull();
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`totalRow`'));
    expect(warnings).toHaveLength(1);
  });

  it('totalRow だけを入れた構成では合計行が出て集計される', () => {
    const { container } = render(
      <TotalRowOnlyGrid rows={salesRows} columns={salesColumns} rowKeyGetter={(r) => r.id} totalRow />,
    );
    expect(container.querySelector('.ssg-total-row')).not.toBeNull();
    expect(Array.from(container.querySelectorAll('.ssg-total-value')).map((el) => el.textContent)).toContain('5');
  });
});

describe('差し込み式: pinnedRows', () => {
  const MinimalPinnedGrid = createSpreadsheetGrid({ features: {} });
  const top: Row[] = [{ id: 100, name: '目標' }];
  const bottom: Row[] = [{ id: 101, name: '前年' }];

  it('機能セットに無ければ pinnedTopRows / pinnedBottomRows を渡しても固定行を出さず、開発時に 1 回ずつ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <MinimalPinnedGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} pinnedTopRows={top} pinnedBottomRows={bottom} />,
    );
    expect(container.querySelector('.ssg-pinned-row')).toBeNull();
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages.filter((message) => message.includes('`pinnedTopRows`'))).toHaveLength(1);
    expect(messages.filter((message) => message.includes('`pinnedBottomRows`'))).toHaveLength(1);
    expect(messages.some((message) => message.includes('pinnedRows: pinnedRowsFeature'))).toBe(true);
  });

  it('空の配列は警告しない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<MinimalPinnedGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} pinnedTopRows={[]} />);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('pinnedTopRows'))).toHaveLength(0);
  });

  it('pinnedRows だけを入れた構成では上下に固定行が出る', () => {
    const { container } = render(
      <PinnedRowsOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} pinnedTopRows={top} pinnedBottomRows={bottom} />,
    );
    expect(
      Array.from(container.querySelectorAll('.ssg-pinned-row[data-pane="center"]')).map((row) => row.getAttribute('data-ssg-pinned')),
    ).toEqual([
      'top',
      'bottom',
    ]);
    expect(container.querySelector('.ssg-pinned-rows--top .ssg-pinned-cell')?.textContent).toBe('目標');
    expect(container.querySelector('.ssg-pinned-rows--top [role="rowheader"] [role="img"]')?.getAttribute('aria-label')).toBe('上に固定 1');
  });
});

// 追加(1.6.0 / 列見出しの多段化)
describe('差し込み式: columnGroups', () => {
  type GroupRow = { id: number; name: string; qty: number };
  const groupRows: GroupRow[] = [{ id: 1, name: 'alpha', qty: 3 }];
  const groupColumns: GridColumn<GroupRow>[] = [
    { key: 'id', title: 'ID', width: 80 },
    { key: 'name', title: '名前', width: 120 },
    { key: 'qty', title: '数量', width: 100 },
  ];
  const groups = [{ key: 'sales', title: '売上', children: ['name', 'qty'] }];

  it('機能セットに無ければ columnGroups を渡しても段を出さず(列見出しは 1 段のまま)、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <MinimalGrid rows={groupRows} columns={groupColumns} rowKeyGetter={(r) => r.id} columnGroups={groups} />,
    );
    expect(container.querySelector('.ssg-col-group-cell')).toBeNull();
    expect(container.querySelector('.ssg-header-row--grouped')).toBeNull();
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-rowcount')).toBe('2');
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages.filter((message) => message.includes('`columnGroups`'))).toHaveLength(1);
    expect(messages.some((message) => message.includes('columnGroups: columnGroupsFeature'))).toBe(true);
  });

  it('機能セットに無いグリッドで setColumnGroupOpen を呼ぶと、部品が無いことを知らせる(G4-03)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<GroupRow>>();
    render(<MinimalGrid ref={ref} rows={groupRows} columns={groupColumns} rowKeyGetter={(r) => r.id} columnGroups={groups} />);
    warn.mockClear();
    act(() => {
      ref.current?.setColumnGroupOpen('sales', false);
    });
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('列のグループがありません');
    expect(messages[0]).toContain('columnGroups: columnGroupsFeature');
  });

  it('空の配列は警告しない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<MinimalGrid rows={groupRows} columns={groupColumns} rowKeyGetter={(r) => r.id} columnGroups={[]} />);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('columnGroups'))).toHaveLength(0);
  });

  it('columnGroups だけを入れた構成では段が出て、グループの見出しが中の列の上に掛かる', () => {
    const { container } = render(
      <ColumnGroupsOnlyGrid rows={groupRows} columns={groupColumns} rowKeyGetter={(r) => r.id} columnGroups={groups} />,
    );
    const cell = container.querySelector('[data-ssg-col-group="sales"]');
    expect(cell?.textContent).toContain('売上');
    expect(cell?.getAttribute('aria-colspan')).toBe('2');
    // 段 1 + 列見出し 1 + データ行 1。
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-rowcount')).toBe('3');
    // 列の並べ替えの機能が無いので掴み手は出ない。
    expect(container.querySelector('.ssg-col-group-grip')).toBeNull();
  });
});

describe('差し込み式: imeDirectInput', () => {
  it('機能セットに無ければ imeDirectInput を渡しても入力受けを描画せず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <MinimalGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} onRowsChange={() => {}} imeDirectInput />,
    );
    expect(container.querySelector('.ssg-ime-input')).toBeNull();
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`imeDirectInput`'));
    expect(warnings).toHaveLength(1);
  });

  it('imeDirectInput だけを入れた構成では入力受けが描画される', () => {
    const { container } = render(
      <ImeOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} onRowsChange={() => {}} imeDirectInput />,
    );
    expect(container.querySelector('.ssg-ime-input')).not.toBeNull();
  });
});

// 追加(1.7.0 / 検索できる選択エディタ)
describe('差し込み式: selectSearch', () => {
  type SRow = { id: number; kind: string; label: string };
  const selectRows: SRow[] = [{ id: 1, kind: 'a', label: '' }];
  const KINDS = [
    { value: 'a', label: 'アルファ', data: 'A' },
    { value: 'b', label: 'ベータ', data: 'B' },
  ];
  const selectColumns: GridColumn<SRow>[] = [
    {
      key: 'kind',
      title: '種類',
      width: 160,
      editable: true,
      editor: { type: 'select', options: KINDS, search: true, fillRow: (option) => ({ label: String(option.data) }) },
    },
    { key: 'label', title: '記号', width: 80 },
  ];
  const openEditor = (shell: HTMLElement, ref: { current: SpreadsheetGridHandle<SRow> | null }) => {
    act(() => {
      ref.current?.setActiveCell({ row: 0, col: 0 });
    });
    fireEvent.keyDown(shell, { key: 'F2' });
    return document.activeElement as HTMLInputElement;
  };

  it('機能セットに無ければ search の列も今までの選択エディタで開き(fillRow は効く)、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<SRow>>();
    const onRowsChange = vi.fn();
    const { container } = render(
      <MinimalGrid ref={ref} rows={selectRows} columns={selectColumns} rowKeyGetter={(r) => r.id} onRowsChange={onRowsChange} />,
    );
    const input = openEditor(container.querySelector<HTMLElement>('.ssg-shell')!, ref);
    expect(input.classList.contains('ssg-cell-editor-input--select')).toBe(true);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRowsChange).toHaveBeenCalledTimes(1);
    expect(onRowsChange.mock.calls[0]?.[0]).toEqual([{ id: 1, kind: 'b', label: 'B' }]);
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`columns[].editor.search / loadOptions / allowFreeText`'));
    expect(warnings).toHaveLength(1);
  });

  it('search の無い列だけなら警告しない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <MinimalGrid
        rows={selectRows}
        columns={[{ key: 'kind', title: '種類', width: 160, editable: true, editor: { type: 'select', options: KINDS } }]}
        rowKeyGetter={(r) => r.id}
        onRowsChange={() => {}}
      />,
    );
    expect(warn.mock.calls.filter(([message]) => String(message).includes('search'))).toHaveLength(0);
  });

  it('selectSearch だけを入れた構成では打って絞り込むエディタで開く', () => {
    const ref = createRef<SpreadsheetGridHandle<SRow>>();
    const onRowsChange = vi.fn();
    const { container } = render(
      <SelectSearchOnlyGrid ref={ref} rows={selectRows} columns={selectColumns} rowKeyGetter={(r) => r.id} onRowsChange={onRowsChange} />,
    );
    const input = openEditor(container.querySelector<HTMLElement>('.ssg-shell')!, ref);
    expect(input.classList.contains('ssg-cell-editor-input--search')).toBe(true);
    fireEvent.change(input, { target: { value: 'べ' } });
    expect(document.querySelectorAll('.ssg-select-editor-popover [role="option"]')).toHaveLength(1);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRowsChange.mock.calls[0]?.[0]).toEqual([{ id: 1, kind: 'b', label: 'B' }]);
  });
});

describe('差し込み式: changeTracking', () => {
  // ハンドルの applyRows(履歴に積む = グリッドの変更)で 1 セル変えて、印と一覧を見ます。
  const editFirst = (ref: { current: SpreadsheetGridHandle<Row> | null }) => {
    act(() => {
      ref.current?.applyRows((prev) => prev.map((row) => (row.id === 1 ? { ...row, name: 'ALPHA' } : row)));
    });
  };
  function Controlled({
    Grid,
    gridRef,
  }: {
    Grid: typeof MinimalGrid;
    gridRef: { current: SpreadsheetGridHandle<Row> | null };
  }) {
    const [current, setCurrent] = useState(rows);
    return (
      <Grid ref={gridRef} rows={current} columns={columns} rowKeyGetter={(r) => r.id} onRowsChange={setCurrent} trackChanges />
    );
  }

  it('機能セットに無ければ trackChanges を渡しても印も一覧も出ず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Controlled Grid={MinimalGrid} gridRef={ref} />);
    editFirst(ref);
    expect(container.querySelectorAll('.ssg-body-cell--unsaved')).toHaveLength(0);
    expect(container.querySelector('.ssg-bar-chip--unsaved')).toBeNull();
    expect(ref.current?.getChanges().rowCount).toBe(0);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`trackChanges`'))).toHaveLength(1);
  });

  it('changeTracking だけを入れた構成では印・件数・一覧が出る', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<Controlled Grid={ChangeTrackingOnlyGrid} gridRef={ref} />);
    editFirst(ref);
    expect(container.querySelectorAll('.ssg-body-cell--unsaved')).toHaveLength(1);
    expect(container.querySelector('.ssg-bar-chip--unsaved')?.textContent).toBe('未保存 1 行・1 セル');
    expect(ref.current?.getChanges().rows[0]?.original).toEqual({ id: 1, name: 'alpha' });
  });
});

// 追加(1.13.0): 差分の表示(trackChanges の baseline)。変更の追跡の機能も要る。
describe('差し込み式: diffView', () => {
  // id 1 の名前を変え、id 3 を消し、id 2 は同じ。
  const baseline: Row[] = [...rows, { id: 3, name: 'gamma' }];
  const current: Row[] = [{ id: 1, name: 'ALPHA' }, rows[1]!];

  it('機能セットに無ければ baseline を比べず(グリッドで直した所だけの変更の追跡)、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <ChangeTrackingOnlyGrid
        ref={ref}
        rows={current}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        onRowsChange={() => {}}
        trackChanges={{ baseline, showRemoved: true }}
      />,
    );
    expect(container.querySelector('.ssg-root--diff')).toBeNull();
    expect(container.querySelectorAll('.ssg-body-cell--unsaved')).toHaveLength(0);
    expect(container.querySelector('.ssg-body-row--removed')).toBeNull();
    let moved = true;
    act(() => {
      moved = ref.current?.goToNextChange() ?? true;
    });
    expect(moved).toBe(false);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`trackChanges.baseline`'))).toHaveLength(1);
  });

  it('changeTracking と diffView を入れた構成では変更・削除の行・バーのチップが出る', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <DiffViewGrid ref={ref} rows={current} columns={columns} rowKeyGetter={(r) => r.id} trackChanges={{ baseline, showRemoved: true }} />,
    );
    expect(container.querySelector('.ssg-root--diff')).not.toBeNull();
    expect(container.querySelectorAll('.ssg-body-cell--unsaved')).toHaveLength(1);
    expect(container.querySelector('.ssg-body-row--removed')?.getAttribute('data-row-key')).toBe('3');
    expect(container.querySelector('.ssg-bar-chip--diff')?.textContent).toBe('追加 0 行・削除 1 行・変更 1 セル(1 行)');
    let moved = false;
    act(() => {
      moved = ref.current?.goToNextChange() ?? false;
    });
    expect(moved).toBe(true);
  });
});

// 追加(1.13.0): 範囲の飾り。
describe('差し込み式: rangeDecorations', () => {
  const decorations = [{ id: 'a', rowKeys: [1], columnKeys: ['name'], label: '名札' }];

  it('機能セットに無ければ枠を描かず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <MinimalGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} rangeDecorations={decorations} />,
    );
    expect(container.querySelector('.ssg-range-decoration')).toBeNull();
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`rangeDecorations`'))).toHaveLength(1);
  });

  it('rangeDecorations だけを入れた構成では枠と名札が出る', () => {
    const { container } = render(
      <RangeDecorationsOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} rangeDecorations={decorations} />,
    );
    expect(container.querySelector('.ssg-range-decoration[data-ssg-range-decoration="a"] .ssg-range-decoration-label')?.textContent).toBe(
      '名札',
    );
  });
});

// 追加(1.15.0): ページ送り。
describe('差し込み式: pagination', () => {
  const manyRows: Row[] = Array.from({ length: 45 }, (_, index) => ({ id: index + 1, name: `row-${index + 1}` }));

  it('機能セットに無ければ全部の行を 1 つの表で見せ、ページ送りの部品を出さず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <MinimalGrid ref={ref} rows={manyRows} columns={columns} rowKeyGetter={(r) => r.id} pagination={{ pageSize: 20 }} />,
    );
    expect(container.querySelector('.ssg-pager')).toBeNull();
    expect(ref.current?.getPageInfo()).toBeNull();
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-rowcount')).toBe('46');
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`pagination`'))).toHaveLength(1);
  });

  it('pagination だけを入れた構成では行をページに分け、下部バーの右にページ送りが出る', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <PaginationOnlyGrid ref={ref} rows={manyRows} columns={columns} rowKeyGetter={(r) => r.id} pagination={{ pageSize: 20 }} />,
    );
    expect(ref.current?.getPageInfo()).toEqual({ page: 0, pageCount: 3, pageSize: 20, rowCount: 45, firstRow: 0 });
    const pager = container.querySelector('.ssg-bar--bottom .ssg-pager');
    expect(pager?.getAttribute('aria-label')).toBe('ページ');
    expect(pager?.querySelector('[aria-current="page"]')?.textContent).toBe('1');
    act(() => {
      fireEvent.click(pager?.querySelector('.ssg-pager-button--next') as Element);
    });
    expect(ref.current?.getPageInfo()?.page).toBe(1);
    expect(container.querySelector('.ssg-pager [aria-current="page"]')?.textContent).toBe('2');
  });
});

// 追加(1.16.0): セルの結合。
describe('差し込み式: headerFilters', () => {
  type FilterRow = { id: number; name: string };
  const filterRows: FilterRow[] = [
    { id: 1, name: 'alpha' },
    { id: 2, name: 'beta' },
  ];
  const filterColumns: GridColumn<FilterRow>[] = [{ key: 'name', title: '名前', width: 160, filterType: 'text' }];

  it('機能セットに無ければ headerFilters を渡しても欄を出さず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <FilteringOnlyGrid rows={filterRows} columns={filterColumns} rowKeyGetter={(r) => r.id} headerFilters />,
    );
    expect(container.querySelector('.ssg-header-filter-row')).toBeNull();
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-rowcount')).toBe('3');
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages.filter((message) => message.includes('`headerFilters`'))).toHaveLength(1);
    expect(messages.some((message) => message.includes('headerFilters: headerFiltersFeature'))).toBe(true);
  });

  it('headerFilters だけ(フィルターの機能が無い)では欄を出さず、enableColumnFilter の注意は出さない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <HeaderFiltersOnlyGrid rows={filterRows} columns={filterColumns} rowKeyGetter={(r) => r.id} headerFilters />,
    );
    expect(container.querySelector('.ssg-header-filter-row')).toBeNull();
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages.some((message) => message.includes('enableColumnFilter={false}'))).toBe(false);
    // 列の filterType がフィルターの機能を勧める。
    expect(messages.some((message) => message.includes('filtering: filteringFeature'))).toBe(true);
    // headerFilters の警告もフィルターの機能を勧める(1.17.0 の実アプリの点検 HF2-10)。
    expect(
      messages.some((message) => message.includes('`headerFilters`') && message.includes('filtering: filteringFeature')),
    ).toBe(true);
  });

  it('headerFilters とフィルターの機能を入れた構成では欄が出て、打った文字で絞り込む', async () => {
    const ref = createRef<SpreadsheetGridHandle<FilterRow>>();
    const { container } = render(
      <HeaderFiltersFilteringGrid ref={ref} rows={filterRows} columns={filterColumns} rowKeyGetter={(r) => r.id} headerFilters />,
    );
    const input = container.querySelector<HTMLInputElement>('[data-ssg-header-filter-key="name"] input');
    expect(input).not.toBeNull();
    act(() => {
      input!.focus();
      fireEvent.change(input!, { target: { value: 'bet' } });
      fireEvent.keyDown(input!, { key: 'Enter' });
    });
    expect(ref.current?.getRowCounts().shown).toBe(1);
    expect(container.querySelector('[role="grid"]')?.getAttribute('aria-rowcount')).toBe('3');
  });
});

describe('差し込み式: cellSpan', () => {
  type SpanRow = { id: number; dept: string; name: string };
  const spanRows: SpanRow[] = [
    { id: 1, dept: '営業', name: 'a' },
    { id: 2, dept: '営業', name: 'b' },
    { id: 3, dept: '開発', name: 'c' },
  ];
  const spanColumns: GridColumn<SpanRow>[] = [
    { key: 'dept', title: '部署', width: 120, spanRows: true },
    { key: 'name', title: '名前', width: 120 },
  ];

  it('機能セットに無ければ結合せずに描き、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<MinimalGrid rows={spanRows} columns={spanColumns} rowKeyGetter={(r) => r.id} />);
    expect(container.querySelector('.ssg-body-cell--spanned')).toBeNull();
    expect(container.querySelectorAll('.ssg-body-row [data-ssg-col-key="dept"]')).toHaveLength(3);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`cellSpan: cellSpanFeature`'))).toHaveLength(1);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('セルを結合せずに描きます'))).toHaveLength(1);
  });

  it('cellSpan だけを入れた構成では同じ値の続く行を 1 つのセルに結ぶ', () => {
    const { container } = render(<CellSpanOnlyGrid rows={spanRows} columns={spanColumns} rowKeyGetter={(r) => r.id} />);
    const spanned = container.querySelectorAll('.ssg-body-cell--spanned');
    expect(spanned).toHaveLength(1);
    expect(spanned[0]?.getAttribute('aria-rowspan')).toBe('2');
    expect(spanned[0]?.getAttribute('data-ssg-row-span')).toBe('2');
    expect(container.querySelectorAll('.ssg-body-row [data-ssg-col-key="dept"]')).toHaveLength(2);
  });

  it('serverSide(dataSource)では結ばないことを開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const dataSource: ServerSideDataSource<SpanRow> = {
      getRows: (params) =>
        Promise.resolve({ rows: spanRows.slice(params.startIndex, params.endIndex), totalRowCount: spanRows.length }),
    };
    const FullGrid = createSpreadsheetGrid({ features: { cellSpan: cellSpanFeature, serverSide: serverSideFeature } });
    render(<FullGrid dataSource={dataSource} columns={spanColumns} rowKeyGetter={(r) => r.id} />);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('spanRows / colSpan'))).toHaveLength(1);
  });
});

describe('差し込み式: multiRangeSelection', () => {
  type RangeRow = { id: number; a: number; b: number; c: number };
  const rangeRows: RangeRow[] = [
    { id: 1, a: 1, b: 2, c: 3 },
    { id: 2, a: 4, b: 5, c: 6 },
    { id: 3, a: 7, b: 8, c: 9 },
  ];
  const rangeColumns: GridColumn<RangeRow>[] = [
    { key: 'a', title: 'A', width: 80 },
    { key: 'b', title: 'B', width: 80 },
    { key: 'c', title: 'C', width: 80 },
  ];
  const bottomChips = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.ssg-bar--bottom .ssg-bar-chip'))
      .filter((chip) => chip.closest('.ssg-bar-aggregates') === null)
      .map((chip) => chip.textContent);
  const cellOf = (container: HTMLElement, row: number, key: string) =>
    container.querySelector<HTMLElement>(`[data-row-index="${row}"] [data-ssg-col-key="${key}"]`)!;
  const click = (cell: HTMLElement, init: { ctrlKey?: boolean; metaKey?: boolean } = {}) => {
    fireEvent.pointerDown(cell, { button: 0, pointerType: 'mouse', pointerId: 1, ...init });
    fireEvent.pointerUp(cell, { button: 0, pointerType: 'mouse', pointerId: 1, ...init });
  };

  it('機能セットに無ければ Ctrl + クリックは今までどおり選び直し、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<RangeRow>>();
    const { container } = render(
      <MinimalGrid ref={ref} rows={rangeRows} columns={rangeColumns} rowKeyGetter={(r) => r.id} multiRangeSelection />,
    );
    click(cellOf(container, 0, 'a'));
    click(cellOf(container, 2, 'c'), { ctrlKey: true, metaKey: true });
    expect(ref.current?.getSelectionRanges()).toHaveLength(1);
    expect(container.querySelector('.ssg-selection-overlay--extra')).toBeNull();
    expect(warn.mock.calls.filter(([message]) => String(message).includes('multiRangeSelection: multiRangeSelectionFeature'))).toHaveLength(1);
  });

  it('multiRangeSelection だけを入れた構成では Ctrl + クリックで範囲を足し、枠・セルの印・下部バーに出る', () => {
    const ref = createRef<SpreadsheetGridHandle<RangeRow>>();
    const { container } = render(
      <MultiRangeOnlyGrid ref={ref} rows={rangeRows} columns={rangeColumns} rowKeyGetter={(r) => r.id} multiRangeSelection />,
    );
    click(cellOf(container, 0, 'a'));
    click(cellOf(container, 2, 'c'), { ctrlKey: true, metaKey: true });
    expect(ref.current?.getSelectionRanges()).toHaveLength(2);
    expect(container.querySelectorAll('.ssg-selection-overlay--extra').length).toBeGreaterThan(0);
    expect(cellOf(container, 0, 'a').getAttribute('aria-selected')).toBe('true');
    expect(cellOf(container, 2, 'c').getAttribute('aria-selected')).toBe('true');
    expect(cellOf(container, 1, 'b').getAttribute('aria-selected')).not.toBe('true');
    expect(bottomChips(container).slice(2, 6)).toEqual(['セル C3', '範囲 A1, C3', '2 セル / 2 行', '2 列']);
    // Ctrl を押さずに選び直すと 1 つの範囲に戻る。
    click(cellOf(container, 1, 'b'));
    expect(ref.current?.getSelectionRanges()).toHaveLength(1);
    expect(container.querySelector('.ssg-selection-overlay--extra')).toBeNull();
  });

  it('multiRangeSelection を外したら足した範囲も外す', () => {
    const ref = createRef<SpreadsheetGridHandle<RangeRow>>();
    const view = render(
      <MultiRangeOnlyGrid ref={ref} rows={rangeRows} columns={rangeColumns} rowKeyGetter={(r) => r.id} multiRangeSelection />,
    );
    act(() => {
      ref.current?.selectRanges([
        { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 0, col: 1 } } },
        { type: 'cell', range: { start: { row: 2, col: 2 }, end: { row: 2, col: 2 } } },
      ]);
    });
    expect(ref.current?.getSelectionRanges()).toHaveLength(2);
    view.rerender(<MultiRangeOnlyGrid ref={ref} rows={rangeRows} columns={rangeColumns} rowKeyGetter={(r) => r.id} />);
    expect(ref.current?.getSelectionRanges()).toEqual([
      { type: 'cell', range: { start: { row: 2, col: 2 }, end: { row: 2, col: 2 } } },
    ]);
    expect(view.container.querySelector('.ssg-selection-overlay--extra')).toBeNull();
  });

  const sizeChip = (container: HTMLElement) => bottomChips(container).find((text) => text?.includes('セル /'));

  // 段 3 で直したもの: グループ行のある表で、件数(グループ行を数えない)で範囲の端を詰めて下の範囲を数え落としていた。
  it('行グルーピングの表でも、下の方の範囲を数え落とさない(範囲は表示の行の番号)', () => {
    type GRow = { id: number; name: string; region: string };
    const groupRows: GRow[] = [
      { id: 1, name: 'alpha', region: '東' },
      { id: 2, name: 'beta', region: '西' },
      { id: 3, name: 'gamma', region: '東' },
      { id: 4, name: 'delta', region: '西' },
    ];
    const groupColumns: GridColumn<GRow>[] = [
      { key: 'region', title: '地域', width: 100, rowGroup: true },
      { key: 'name', title: '名前', width: 120 },
    ];
    const ref = createRef<SpreadsheetGridHandle<GRow>>();
    const { container } = render(
      <MultiRangeGroupingGrid ref={ref} rows={groupRows} columns={groupColumns} rowKeyGetter={(r) => r.id} multiRangeSelection />,
    );
    const col = ref.current?.getColIndex('name') ?? -1;
    // 表示の行: 東(グループ)・alpha・gamma・西(グループ)・beta・delta。最後の行は 5(件数の 4 より下)。
    act(() => {
      ref.current?.selectRanges([
        { type: 'cell', range: { start: { row: 1, col }, end: { row: 1, col } } },
        { type: 'cell', range: { start: { row: 5, col }, end: { row: 5, col } } },
      ]);
    });
    expect(ref.current?.getSelectionRanges()).toHaveLength(2);
    expect(sizeChip(container)).toBe('2 セル / 2 行');
  });

  // 別視点の見直し QA-1: ページ送りの表の列の範囲は、そのページの行だけを数える(前のページの行を数えない)。
  it('ページ送りの表で 2 ページ目の列を 2 つ選ぶと、下部バーはそのページの行だけを数える', () => {
    const manyRows: RangeRow[] = Array.from({ length: 5 }, (_, index) => ({ id: index + 1, a: index, b: index, c: index }));
    const ref = createRef<SpreadsheetGridHandle<RangeRow>>();
    const { container } = render(
      <MultiRangePaginationGrid
        ref={ref}
        rows={manyRows}
        columns={rangeColumns}
        rowKeyGetter={(r) => r.id}
        pagination={{ pageSize: 2 }}
        multiRangeSelection
      />,
    );
    act(() => {
      ref.current?.setPage(1);
    });
    act(() => {
      ref.current?.selectRanges([
        { type: 'col', startCol: 0, endCol: 0 },
        { type: 'col', startCol: 2, endCol: 2 },
      ]);
    });
    expect(ref.current?.getSelectionRanges()).toHaveLength(2);
    expect(sizeChip(container)).toBe('4 セル / 2 行');
  });
});

describe('差し込み式: excelShortcuts', () => {
  function Controlled({
    Grid,
    gridRef,
    onRows,
  }: {
    Grid: typeof MinimalGrid;
    gridRef: { current: SpreadsheetGridHandle<Row> | null };
    onRows: (next: Row[]) => void;
  }) {
    const [current, setCurrent] = useState(rows);
    return (
      <Grid
        ref={gridRef}
        rows={current}
        columns={[{ ...columns[0], editable: true }]}
        rowKeyGetter={(r) => r.id}
        onRowsChange={(next) => {
          onRows(next);
          setCurrent(next);
        }}
        excelShortcuts
      />
    );
  }
  const fillDown = (ref: { current: SpreadsheetGridHandle<Row> | null }, container: HTMLElement) => {
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    act(() => {
      fireEvent.keyDown(container.querySelector('.ssg-shell') as HTMLElement, { key: 'd', ctrlKey: true });
    });
  };

  it('機能セットに無ければ 6 つは効かず(切り取りは本体なので効く)、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onRows = vi.fn();
    const { container } = render(<Controlled Grid={MinimalGrid} gridRef={ref} onRows={onRows} />);
    fillDown(ref, container);
    expect(onRows).not.toHaveBeenCalled();
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`excelShortcuts`'))).toHaveLength(1);
    expect(warn.mock.calls.some(([message]) => String(message).includes('excelShortcutsFeature'))).toBe(true);
    // 切り取りは本体で効くことを添える(E2-08)。
    expect(warn.mock.calls.some(([message]) => String(message).includes('cut with Ctrl+X'))).toBe(true);
  });

  it('excelShortcuts だけを入れた構成では効く', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onRows = vi.fn();
    const { container } = render(<Controlled Grid={ExcelShortcutsOnlyGrid} gridRef={ref} onRows={onRows} />);
    fillDown(ref, container);
    expect(onRows).toHaveBeenCalledWith([
      { id: 1, name: 'alpha' },
      { id: 2, name: 'alpha' },
    ]);
  });
});

describe('差し込み式: newRow', () => {
  function Controlled({ Grid, onRows }: { Grid: typeof MinimalGrid; onRows: (next: Row[]) => void }) {
    const [current, setCurrent] = useState(rows);
    return (
      <Grid
        rows={current}
        columns={[{ ...columns[0], editable: true }]}
        rowKeyGetter={(r) => r.id}
        createRow={() => ({ id: 99, name: '' })}
        onRowsChange={(next) => {
          onRows(next);
          setCurrent(next);
        }}
        newRow
      />
    );
  }

  it('機能セットに無ければ入力行は出ず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<Controlled Grid={MinimalGrid} onRows={vi.fn()} />);
    expect(container.querySelectorAll('.ssg-body-row--new')).toHaveLength(0);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`newRow`'))).toHaveLength(1);
    expect(warn.mock.calls.some(([message]) => String(message).includes('newRowFeature'))).toBe(true);
  });

  it('newRow だけを入れた構成では入力行が出て、打つと行が増える', () => {
    const onRows = vi.fn();
    const { container } = render(<Controlled Grid={NewRowOnlyGrid} onRows={onRows} />);
    expect(container.querySelectorAll('.ssg-body-row--new').length).toBeGreaterThan(0);
    const shell = container.querySelector('.ssg-shell') as HTMLElement;
    const cell = container.querySelector('.ssg-body-row--new [data-ssg-col-key="name"]') as HTMLElement;
    fireEvent.pointerDown(cell, { button: 0, pointerId: 1 });
    fireEvent.pointerUp(cell, { button: 0, pointerId: 1 });
    fireEvent.keyDown(shell, { key: 'F2' });
    const input = container.querySelector<HTMLInputElement>('.ssg-cell-editor-input')!;
    fireEvent.change(input, { target: { value: 'gamma' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRows).toHaveBeenCalledWith([...rows, { id: 99, name: 'gamma' }]);
  });
});

describe('差し込み式: treeData', () => {
  type TreeRow = { id: number; parentId: number | null; name: string };
  const treeRows: TreeRow[] = [
    { id: 1, parentId: null, name: '本社' },
    { id: 2, parentId: 1, name: '営業部' },
    { id: 3, parentId: 2, name: '第一課' },
  ];
  const treeColumns: GridColumn<TreeRow>[] = [{ key: 'name', title: '名前', width: 160 }];
  const treeOptions = { getParentKey: (row: TreeRow) => row.parentId, column: 'name' };
  // 行は行番号の列(左のペイン)と中央のペインに 1 つずつ描かれるので、行のキーで数えます。
  const rowKeys = (container: HTMLElement) =>
    [...new Set(Array.from(container.querySelectorAll('.ssg-body-row')).map((el) => el.getAttribute('data-row-key')))];

  it('機能セットに無ければ treeData を渡しても平らな表のままで、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<TreeRow>>();
    const { container } = render(
      <MinimalGrid ref={ref} rows={treeRows} columns={treeColumns} rowKeyGetter={(r) => r.id} treeData={treeOptions} />,
    );
    expect(container.querySelector('[role="treegrid"]')).toBeNull();
    expect(container.querySelectorAll('.ssg-tree-toggle')).toHaveLength(0);
    expect(rowKeys(container)).toEqual(['1', '2', '3']);
    expect(ref.current?.getState().closedTreeRows).toBeUndefined();
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`treeData`'))).toHaveLength(1);
  });

  it('treeData だけを入れた構成では字下げと開閉の印が出て、閉じると子の行が隠れる', () => {
    const ref = createRef<SpreadsheetGridHandle<TreeRow>>();
    const { container } = render(
      <TreeDataOnlyGrid ref={ref} rows={treeRows} columns={treeColumns} rowKeyGetter={(r) => r.id} treeData={treeOptions} />,
    );
    expect(container.querySelector('[role="treegrid"]')).not.toBeNull();
    expect(container.querySelectorAll('.ssg-tree-toggle')).toHaveLength(2);
    fireEvent.click(container.querySelector('.ssg-body-row[data-row-key="1"] .ssg-tree-toggle')!);
    expect(rowKeys(container)).toEqual(['1']);
    expect(ref.current?.getState().closedTreeRows).toEqual([1]);
  });
});

describe('差し込み式: contextMenu', () => {
  const contextMenuItems = () => [{ kind: 'action' as const, key: 'copy', label: 'コピーする', onSelect: () => {} }];
  const bodyCell = (container: HTMLElement) =>
    container.querySelector('[data-row-index="0"] [data-ssg-col-key="name"]') as HTMLElement;

  it('機能セットに無ければ右クリックはブラウザ標準のメニューのまま(独自メニューを出さない)で、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onContextMenuOpen = vi.fn();
    const { container } = render(
      <MinimalGrid
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        enableContextMenu
        getContextMenuItems={contextMenuItems}
        onContextMenuOpen={onContextMenuOpen}
      />,
    );
    // 既定の動作を止めない = ブラウザ標準のメニューが出る。
    expect(fireEvent.contextMenu(bodyCell(container), { clientX: 10, clientY: 10 })).toBe(true);
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(onContextMenuOpen).not.toHaveBeenCalled();
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`enableContextMenu`'));
    expect(warnings).toHaveLength(1);
  });

  it('contextMenu だけを入れた構成では右クリックで独自メニューが開き、対象のセルが渡る', () => {
    const onContextMenuOpen = vi.fn();
    const { container } = render(
      <ContextMenuOnlyGrid
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        enableContextMenu
        getContextMenuItems={contextMenuItems}
        onContextMenuOpen={onContextMenuOpen}
      />,
    );
    expect(fireEvent.contextMenu(bodyCell(container), { clientX: 10, clientY: 10 })).toBe(false);
    expect(document.querySelector('[role="menu"]')?.textContent).toContain('コピーする');
    expect(onContextMenuOpen).toHaveBeenCalledTimes(1);
    expect(onContextMenuOpen.mock.calls[0]?.[0].target).toMatchObject({ type: 'cell', rowIndex: 0, colIndex: 0, value: 'alpha' });
  });
});

describe('差し込み式: standardContextMenu / cellNotes', () => {
  const bodyCell = (container: HTMLElement, rowIndex = 0) =>
    container.querySelector(`[data-row-index="${rowIndex}"] [data-ssg-col-key="name"]`) as HTMLElement;
  const menuLabels = () =>
    Array.from(document.querySelectorAll('[role="menuitem"] .ssg-menu-label')).map((element) => element.textContent);
  const nextFrames = async () => {
    await act(async () => {
      for (let i = 0; i < 3; i += 1) {
        await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    });
  };
  const notes = [{ rowKey: 1, columnKey: 'name', text: 'メモ' }];

  it('standardContextMenu が無ければ enableContextMenu="standard" でもブラウザ標準のメニューのまま、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <ContextMenuOnlyGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} enableContextMenu="standard" />,
    );
    expect(fireEvent.contextMenu(bodyCell(container), { clientX: 10, clientY: 10 })).toBe(true);
    expect(document.querySelector('[role="menu"]')).toBeNull();
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('standardContextMenu: standardContextMenuFeature'));
    expect(warnings).toHaveLength(1);
    // 1.18.0 の点検 MN2-05: 「何もしません」だけだと自分の項目まで出ないと読めるので、出るものを添える。
    expect(String(warnings[0]?.[0])).toContain('prop `enableContextMenu="standard"`');
    expect(String(warnings[0]?.[0])).toContain('標準の項目は出ません');
  });

  it('contextMenu も無ければ enableContextMenu="standard" で 2 つの機能をそれぞれ名指しする(1.18.0 の点検 MN2-05)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<MinimalGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} enableContextMenu="standard" />);
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages.filter((message) => message.includes('contextMenu: contextMenuFeature'))).toHaveLength(1);
    expect(messages.filter((message) => message.includes('standardContextMenu: standardContextMenuFeature'))).toHaveLength(1);
  });

  it('standardContextMenu が無ければ params.defaultItems は空で、名前は項目にならない(自分の項目だけ出る)', () => {
    const getContextMenuItems = vi.fn((params: GridContextMenuParams<Row>): (GridContextMenuItem | GridContextMenuItemName)[] => [
      ...(params.defaultItems ?? []),
      'copy',
      { kind: 'action', id: 'mine', label: '自分の項目', onSelect: () => {} },
    ]);
    const { container } = render(
      <ContextMenuOnlyGrid
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        enableContextMenu
        getContextMenuItems={getContextMenuItems}
      />,
    );
    fireEvent.contextMenu(bodyCell(container), { clientX: 10, clientY: 10 });
    expect(getContextMenuItems.mock.calls[0]?.[0].defaultItems).toEqual([]);
    expect(menuLabels()).toEqual(['自分の項目']);
  });

  it('contextMenu と standardContextMenu を入れた構成では標準の項目が出て、押すと動く', () => {
    const onRowsChange = vi.fn();
    const { container } = render(
      <StandardContextMenuGrid
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        onRowsChange={onRowsChange}
        enableContextMenu="standard"
      />,
    );
    expect(fireEvent.contextMenu(bodyCell(container, 1), { clientX: 10, clientY: 10 })).toBe(false);
    // createRow が無い表なので行の挿入は出ない。列フィルターと並べ替えの機能(filtering は無い構成)= 並べ替えだけ。
    expect(menuLabels()).toEqual(['切り取り', 'コピー', '貼り付け', '行を削除', '内容を消す', '昇順で並び替え', '降順で並び替え']);
    const deleteItem = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find(
      (element) => element.textContent === '行を削除',
    );
    act(() => {
      deleteItem?.click();
    });
    expect(onRowsChange).toHaveBeenCalledWith([rows[0]]);
  });

  it('cellNotes が無ければメモの印も画面も出ず、cellNotes と onCellNotesChange は開発時に 1 回ずつ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <MinimalGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} cellNotes={notes} onCellNotesChange={() => {}} />,
    );
    expect(container.querySelector('.ssg-body-cell--has-note')).toBeNull();
    expect(ref.current?.openCellNote(0, 0)).toBe(false);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('cellNotes: cellNotesFeature'))).toHaveLength(2);
  });

  it('cellNotes だけを入れた構成でもメモの印と Shift+F2 のメモの画面が動き、書いたメモを知らせる', async () => {
    const onCellNotesChange = vi.fn();
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <CellNotesOnlyGrid
        ref={ref}
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        cellNotes={notes}
        onCellNotesChange={onCellNotesChange}
      />,
    );
    expect(bodyCell(container, 0).classList.contains('ssg-body-cell--has-note')).toBe(true);
    act(() => {
      ref.current?.selectCell(1, 0);
    });
    act(() => {
      fireEvent.keyDown(container.querySelector('.ssg-shell') as HTMLElement, { key: 'F2', shiftKey: true });
    });
    await nextFrames();
    const input = document.querySelector<HTMLTextAreaElement>('.ssg-note-editor-input');
    expect(input).not.toBeNull();
    (input as HTMLTextAreaElement).value = '新しいメモ';
    act(() => {
      fireEvent.keyDown(input as HTMLTextAreaElement, { key: 'Enter', ctrlKey: true });
    });
    expect(onCellNotesChange).toHaveBeenCalledWith(
      [...notes, { rowKey: 2, columnKey: 'name', text: '新しいメモ' }],
      expect.objectContaining({ type: 'add', rowKey: 2, columnKey: 'name' }),
    );
  });

  it('3 つを入れた構成では、右クリックにメモの項目が出てメモの画面が開く', async () => {
    const { container } = render(
      <CellNotesMenuGrid
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        cellNotes={notes}
        onCellNotesChange={() => {}}
        enableContextMenu="standard"
      />,
    );
    fireEvent.contextMenu(bodyCell(container, 0), { clientX: 10, clientY: 10 });
    expect(menuLabels()).toEqual(expect.arrayContaining(['メモを編集', 'メモを削除']));
    const edit = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find(
      (element) => element.textContent?.startsWith('メモを編集') === true,
    );
    act(() => {
      edit?.click();
    });
    await nextFrames();
    expect(document.querySelector<HTMLTextAreaElement>('.ssg-note-editor-input')?.value).toBe('メモ');
  });
});

describe('差し込み式: conditionalFormat', () => {
  type Task = { id: number; status: string; qty: number; score: number };
  const taskRows: Task[] = [
    { id: 1, status: 'done', qty: 2, score: 10 },
    { id: 2, status: 'todo', qty: 8, score: 30 },
  ];
  const taskColumns: GridColumn<Task>[] = [
    { key: 'status', title: '状態', width: 120, conditionalFormat: { chips: { done: { tone: 'good', label: '完了' } } } },
    { key: 'qty', title: '数量', width: 100, conditionalFormat: { dataBar: { showValue: false } } },
    { key: 'score', title: '点数', width: 100, conditionalFormat: { colorScale: {} } },
  ];
  const cellOf = (container: HTMLElement, rowIndex: number, key: string) =>
    container.querySelector(`[data-row-index="${rowIndex}"] [data-ssg-col-key="${key}"]`) as HTMLElement;

  it('機能セットに無ければ conditionalFormat を指定した列も素の表示で(帯 / 背景色 / チップなし、値は出す)、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<MinimalGrid rows={taskRows} columns={taskColumns} rowKeyGetter={(r) => r.id} />);
    expect(container.querySelector('.ssg-body-cell--cf-bar, .ssg-body-cell--cf-scale, .ssg-cf-bar, .ssg-chip')).toBeNull();
    expect(cellOf(container, 0, 'status').textContent).toBe('done');
    // showValue: false も無視する(帯が無いのに値まで消さない)。
    expect(cellOf(container, 1, 'qty').textContent).toBe('8');
    const warnings = warn.mock.calls.filter(([message]) => String(message).includes('`columns[].conditionalFormat`'));
    expect(warnings).toHaveLength(1);
  });

  it('conditionalFormat だけを入れた構成ではデータバー / カラースケール / チップが出る', () => {
    const { container } = render(
      <ConditionalFormatOnlyGrid rows={taskRows} columns={taskColumns} rowKeyGetter={(r) => r.id} />,
    );
    expect(cellOf(container, 1, 'qty').classList.contains('ssg-body-cell--cf-bar')).toBe(true);
    expect(cellOf(container, 1, 'qty').textContent).toBe('');
    expect(cellOf(container, 1, 'score').classList.contains('ssg-body-cell--cf-scale')).toBe(true);
    expect(cellOf(container, 0, 'status').querySelector('.ssg-chip')?.textContent).toContain('完了');
  });
});

describe('差し込み式: selectionAggregates', () => {
  type Sales = { id: number; qty: number };
  const salesRows: Sales[] = [
    { id: 1, qty: 2 },
    { id: 2, qty: 3 },
  ];
  const salesColumns: GridColumn<Sales>[] = [{ key: 'qty', title: '数量', width: 100 }];
  const aggregateTexts = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.ssg-bar-aggregates .ssg-bar-chip')).map((chip) => chip.textContent);

  it('機能セットに無ければ範囲を選んでも集計を出さず(slot context も null)、明示した showSelectionAggregates だけ開発時に 1 回警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Sales>>();
    const seen: unknown[] = [];
    const { container, rerender } = render(
      <MinimalGrid ref={ref} rows={salesRows} columns={salesColumns} rowKeyGetter={(r) => r.id} />,
    );
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    expect(container.querySelector('.ssg-bar-aggregates')).toBeNull();
    // 既定(省略)は true なので、省略しただけでは警告しない。
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`showSelectionAggregates`'))).toHaveLength(0);
    rerender(
      <MinimalGrid
        ref={ref}
        rows={salesRows}
        columns={salesColumns}
        rowKeyGetter={(r) => r.id}
        showSelectionAggregates
        renderBottomBar={(context) => {
          seen.push(context.selectionAggregates);
          return null;
        }}
      />,
    );
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((value) => value === null)).toBe(true);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`showSelectionAggregates`'))).toHaveLength(1);
  });

  it('selectionAggregates だけを入れた構成では下部バーに集計が出る', () => {
    const ref = createRef<SpreadsheetGridHandle<Sales>>();
    const { container } = render(
      <SelectionAggregatesOnlyGrid ref={ref} rows={salesRows} columns={salesColumns} rowKeyGetter={(r) => r.id} />,
    );
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 0 } });
    });
    expect(aggregateTexts(container)).toEqual(['平均:2.5', 'データの個数:2', '合計:5']);
  });
});

describe('差し込み式: motionExtras', () => {
  type Sales = { id: number; name: string; qty: number };
  const salesRows: Sales[] = [
    { id: 1, name: 'alpha', qty: 5 },
    { id: 2, name: 'beta', qty: 12 },
  ];
  const salesColumns: GridColumn<Sales>[] = [
    { key: 'name', title: '名前', width: 160 },
    { key: 'qty', title: '数量', width: 100 },
  ];
  const changedRows = salesRows.map((r) => (r.id === 2 ? { ...r, qty: 20 } : r));
  const bodyCellOf = (container: HTMLElement, rowIndex: number, key: string) =>
    container.querySelector(`.ssg-body-row[data-row-index="${rowIndex}"] [data-ssg-col-key="${key}"]`) as HTMLElement;
  const copyRange = async (container: HTMLElement, ref: React.RefObject<SpreadsheetGridHandle<Sales> | null>) => {
    act(() => {
      ref.current?.selectRange({ start: { row: 0, col: 0 }, end: { row: 1, col: 1 } });
    });
    await act(async () => {
      fireEvent.keyDown(container.querySelector('.ssg-shell') as HTMLElement, { key: 'c', ctrlKey: true });
      await Promise.resolve();
      await Promise.resolve();
    });
  };
  let writeText: ReturnType<typeof vi.fn>;
  beforeAll(() => {
    writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  it('機能セットに無ければ変更セルの強調 / コピー範囲の点線 / クロスヘアを出さず、明示した prop だけ開発時に 1 回ずつ警告する', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Sales>>();
    const props = { columns: salesColumns, rowKeyGetter: (r: Sales) => r.id, highlightChanges: true, showCopyRange: true, onRowsChange: () => {} };
    const { container, rerender } = render(
      <MinimalGrid ref={ref} rows={salesRows} hoverHighlight="cross" {...props} />,
    );
    rerender(<MinimalGrid ref={ref} rows={changedRows} hoverHighlight="cross" {...props} />);
    expect(container.querySelector('.ssg-body-cell--changed')).toBeNull();
    expect(container.querySelector('.ssg-root')?.classList.contains('ssg-root--hover-cross')).toBe(false);
    fireEvent.pointerEnter(bodyCellOf(container, 1, 'qty'));
    expect(container.querySelector('.ssg-col-hover-overlay')).toBeNull();
    await copyRange(container, ref);
    expect(writeText).toHaveBeenCalled();
    expect(document.querySelector('.ssg-copy-range-overlay')).toBeNull();
    // 切り取り(本体)の点線は motionExtras が無くても描く(切り取ったことが見えるように。1.10.0 の点検 E2-05)。
    await act(async () => {
      fireEvent.keyDown(container.querySelector('.ssg-shell') as HTMLElement, { key: 'x', ctrlKey: true });
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(document.querySelectorAll('.ssg-copy-range-overlay').length).toBeGreaterThan(0);
    for (const prop of ['highlightChanges', 'showCopyRange', 'hoverHighlight']) {
      expect(warn.mock.calls.filter(([message]) => String(message).includes(`\`${prop}\``))).toHaveLength(1);
    }
  });

  it('既定(showCopyRange 省略 = true)のままなら警告しない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<MinimalGrid rows={salesRows} columns={salesColumns} rowKeyGetter={(r) => r.id} />);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('spreadsheet-grid'))).toHaveLength(0);
  });

  it('motionExtras だけを入れた構成では 3 つとも動く', async () => {
    const ref = createRef<SpreadsheetGridHandle<Sales>>();
    const props = { columns: salesColumns, rowKeyGetter: (r: Sales) => r.id, highlightChanges: true };
    const { container, rerender } = render(
      <MotionExtrasOnlyGrid ref={ref} rows={salesRows} hoverHighlight="cross" {...props} />,
    );
    rerender(<MotionExtrasOnlyGrid ref={ref} rows={changedRows} hoverHighlight="cross" {...props} />);
    expect(bodyCellOf(container, 1, 'qty').classList.contains('ssg-body-cell--changed')).toBe(true);
    expect(container.querySelector('.ssg-root')?.classList.contains('ssg-root--hover-cross')).toBe(true);
    fireEvent.pointerEnter(bodyCellOf(container, 1, 'qty'));
    expect(container.querySelector('.ssg-col-hover-overlay')).not.toBeNull();
    await copyRange(container, ref);
    expect(document.querySelectorAll('.ssg-copy-range-overlay').length).toBeGreaterThan(0);
  });
});

describe('差し込み式: export', () => {
  it('機能セットに無ければ exportCsv / getExportData は空を返し、呼ぶと開発時にメソッドごと 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<MinimalGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    // 描画しただけでは警告しない(メソッドを呼んだときだけ)。
    expect(warn.mock.calls.filter(([message]) => String(message).includes('spreadsheet-grid'))).toHaveLength(0);
    expect(ref.current?.exportCsv()).toBe('');
    expect(ref.current?.exportCsv()).toBe('');
    expect(ref.current?.getExportData()).toEqual({ columns: [], rows: [] });
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`exportCsv()`'))).toHaveLength(1);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`getExportData()`'))).toHaveLength(1);
  });

  it('export だけを入れた構成では CSV と整形済みデータが出る', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    render(<ExportOnlyGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    expect(ref.current?.exportCsv()).toBe('名前\r\nalpha\r\nbeta');
    expect(ref.current?.getExportData().rows.map((cells) => cells.map((cell) => cell.value))).toEqual([['alpha'], ['beta']]);
  });
});

describe('差し込み式: autoHeight', () => {
  // jsdom のレイアウトスタブはどの要素も高さ 600px と答えるため、実測すれば行の高さは 600px になる。
  const autoHeightColumns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 160, autoHeight: true }];
  const firstRowHeight = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('.ssg-body-row[data-row-index="0"]')?.style.height;

  it('機能セットに無ければ autoHeight を渡しても実測せず行の高さは固定のまま、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <MinimalGrid rows={rows} columns={autoHeightColumns} rowKeyGetter={(r) => r.id} rowHeight={30} autoHeight />,
    );
    expect(container.querySelector('[data-autoheight-cell]')).toBeNull();
    expect(firstRowHeight(container)).toBe('30px');
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`autoHeight`'))).toHaveLength(1);
  });

  it('autoHeight だけを入れた構成ではセルを実測して行の高さに反映する', () => {
    const { container } = render(
      <AutoHeightOnlyGrid rows={rows} columns={autoHeightColumns} rowKeyGetter={(r) => r.id} rowHeight={30} autoHeight />,
    );
    expect(container.querySelector('[data-autoheight-cell]')).not.toBeNull();
    expect(firstRowHeight(container)).toBe('600px');
  });
});

describe('差し込み式: filtering', () => {
  const filterColumns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 160, filterType: 'text' }];
  const bodyTexts = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.ssg-body-cell[data-ssg-col-key="name"]')).map((cell) => cell.textContent);
  const searchBox = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input.ssg-bar-input');
  const openColumnMenu = (container: HTMLElement) => {
    const menuButton = container.querySelector<HTMLElement>('[data-ssg-tooltip="列メニュー"]');
    if (!menuButton) throw new Error('列メニューのボタンがありません');
    act(() => {
      fireEvent.pointerDown(menuButton, { button: 0 });
    });
  };
  const menuLabels = () => Array.from(document.querySelectorAll('.ssg-menu-label')).map((el) => el.textContent);
  const columnFilterState = {
    version: GRID_STATE_VERSION,
    columnWidths: {},
    filters: { globalText: '', columnFilters: { name: { kind: 'text' as const, value: 'be' } } },
    sort: [],
  };

  it('機能セットに無ければ検索欄と列メニューの「フィルター…」を出さず行を絞り込まない。明示した prop だけ開発時に 1 回ずつ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onFiltersChange = vi.fn();
    const { container } = render(
      <ColumnMenuOnlyGrid
        rows={rows}
        columns={filterColumns}
        rowKeyGetter={(r) => r.id}
        enableGlobalFilter
        onFiltersChange={onFiltersChange}
        showFilterChipBar
        globalFilterPlaceholder="検索"
      />,
    );
    expect(searchBox(container)).toBeNull();
    expect(container.querySelector('.ssg-filter-chip-bar')).toBeNull();
    expect(bodyTexts(container)).toEqual(['alpha', 'beta']);
    openColumnMenu(container);
    expect(menuLabels()).toContain('昇順で並び替え');
    expect(menuLabels()).not.toContain('フィルター…');
    for (const prop of [
      '`enableGlobalFilter`',
      '`columns[].filterType`',
      '`showFilterChipBar`',
      '`globalFilterPlaceholder`',
    ]) {
      expect(warn.mock.calls.filter(([message]) => String(message).includes(prop))).toHaveLength(1);
    }
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`enableColumnFilter`'))).toHaveLength(0);
    // onFiltersChange は機能が無くても applyState で呼ばれるので警告しない。
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`onFiltersChange`'))).toHaveLength(0);
  });

  // 追加(段階 2 DU-25): 列定義を機能違いのグリッドで共有するとき、filtering の無い方で filterType の警告を消せなかった。
  //   enableColumnFilter={false} を明示したら、列の filterType は使わないと分かっているので警告しない。
  it('enableColumnFilter={false} を明示したら、列の filterType の警告を出さない(列定義を共有できる)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<ColumnMenuOnlyGrid rows={rows} columns={filterColumns} rowKeyGetter={(r) => r.id} enableColumnFilter={false} />);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`columns[].filterType`'))).toHaveLength(0);
  });

  it('機能セットに無い構成で applyState に渡したフィルターは行に効かず、開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<MinimalGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    act(() => {
      ref.current?.applyState(columnFilterState);
    });
    act(() => {
      ref.current?.applyState({ ...columnFilterState, filters: { globalText: 'al', columnFilters: {} } });
    });
    expect(bodyTexts(container)).toEqual(['alpha', 'beta']);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('フィルターの状態'))).toHaveLength(1);
  });

  // 追加(dogfood DF-20): 効いていないフィルターを上部 / 下部バーの「Filter: …」に数えない(「Filter: 1列」と出ていた)。
  it('機能セットに無い構成で applyState に渡したフィルターは、バーの「Filter: …」に数えない(DF-20)', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(<MinimalGrid ref={ref} rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    expect(container.textContent).toContain('絞り込み: なし');
    act(() => {
      ref.current?.applyState({ ...columnFilterState, filters: { globalText: 'al', columnFilters: columnFilterState.filters.columnFilters } });
    });
    expect(container.textContent).toContain('絞り込み: なし');
    expect(container.textContent).not.toContain('1列');
    // 追加(作り直しの確認 lite-1): 見出しの「フィルター適用中」の印(漏斗 / アクセント色)も出さない。
    expect(container.querySelector('.ssg-header-label--filtered')).toBeNull();
    expect(container.querySelector('[data-ssg-tooltip="フィルター適用中"]')).toBeNull();
    // 状態には残る(getState で読める。説明どおり)。
    expect(ref.current?.getState().filters.columnFilters).toEqual(columnFilterState.filters.columnFilters);
  });

  it('filtering を入れた構成では、applyState で渡した列フィルターに見出しの印が付く(lite-1 の対照)', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const { container } = render(
      <FilteringOnlyGrid ref={ref} rows={rows} columns={filterColumns} rowKeyGetter={(r) => r.id} />,
    );
    act(() => {
      ref.current?.applyState({ filters: { globalText: '', columnFilters: columnFilterState.filters.columnFilters } });
    });
    expect(container.querySelector('.ssg-header-label--filtered')).not.toBeNull();
    expect(container.querySelector('[data-ssg-tooltip="フィルター適用中"]')).not.toBeNull();
  });

  it('フィルターの prop を使わなければ警告しない', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<MinimalGrid rows={rows} columns={columns} rowKeyGetter={(r) => r.id} />);
    expect(warn).not.toHaveBeenCalled();
  });

  it('filtering だけを入れた構成では検索欄で行が絞り込まれ、列フィルター(状態の復元)とチップバーも効く', () => {
    const ref = createRef<SpreadsheetGridHandle<Row>>();
    const onFiltersChange = vi.fn();
    const { container } = render(
      <FilteringOnlyGrid
        ref={ref}
        rows={rows}
        columns={filterColumns}
        rowKeyGetter={(r) => r.id}
        onFiltersChange={onFiltersChange}
        showFilterChipBar
      />,
    );
    const input = searchBox(container);
    expect(input).not.toBeNull();
    act(() => {
      fireEvent.change(input as HTMLInputElement, { target: { value: 'alp' } });
    });
    expect(bodyTexts(container)).toEqual(['alpha']);
    act(() => {
      fireEvent.change(input as HTMLInputElement, { target: { value: '' } });
    });
    expect(bodyTexts(container)).toEqual(['alpha', 'beta']);
    act(() => {
      ref.current?.applyState(columnFilterState);
    });
    expect(bodyTexts(container)).toEqual(['beta']);
    expect(container.querySelector('.ssg-header-filtered-mark')).not.toBeNull();
    expect(onFiltersChange).toHaveBeenCalled();
    // チップバーに適用中のフィルターが出て、× で外せる。
    expect(container.querySelector('.ssg-filter-chip-bar')?.textContent).toContain('名前');
    act(() => {
      fireEvent.click(container.querySelector('[aria-label="名前 のフィルターをクリア"]') as HTMLElement);
    });
    expect(bodyTexts(container)).toEqual(['alpha', 'beta']);
    expect(container.querySelector('.ssg-filter-chip-bar')).toBeNull();
  });

  it('列メニューと組み合わせると「フィルター…」でポップオーバーが開き、候補のチェックで絞り込める', () => {
    const setColumns: GridColumn<Row>[] = [{ key: 'name', title: '名前', width: 160, filterType: 'set' }];
    const { container } = render(<ColumnMenuFilteringGrid rows={rows} columns={setColumns} rowKeyGetter={(r) => r.id} />);
    openColumnMenu(container);
    const filterItem = Array.from(document.querySelectorAll<HTMLButtonElement>('.ssg-menu-item')).find((item) =>
      item.textContent?.includes('フィルター…'),
    );
    expect(filterItem).toBeDefined();
    act(() => {
      fireEvent.click(filterItem as HTMLButtonElement);
    });
    const popover = document.querySelector<HTMLElement>('.ssg-filter-popover');
    expect(popover).not.toBeNull();
    // 候補は行から集まる(alpha / beta)。alpha のチェックを外すと beta だけになる。
    const alphaOption = Array.from(popover?.querySelectorAll<HTMLElement>('.ssg-filter-option') ?? []).find(
      (option) => option.textContent === 'alpha',
    );
    expect(alphaOption).toBeDefined();
    act(() => {
      fireEvent.click(alphaOption?.querySelector('input') as HTMLInputElement);
    });
    expect(bodyTexts(container)).toEqual(['beta']);
  });
});

describe('差し込み式: serverSide', () => {
  const nameTexts = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.ssg-body-cell[data-ssg-col-key="name"]')).map((cell) => cell.textContent);
  const createDataSource = (options?: { fail?: boolean }) => {
    const getRows = vi.fn<ServerSideDataSource<Row>['getRows']>((params) =>
      options?.fail
        ? Promise.reject(new Error('失敗'))
        : Promise.resolve({ rows: rows.slice(params.startIndex, params.endIndex), totalRowCount: rows.length }),
    );
    return { getRows } satisfies ServerSideDataSource<Row>;
  };
  const flush = async () => {
    await act(async () => {
      for (let i = 0; i < 4; i += 1) {
        await Promise.resolve();
      }
    });
  };

  it('機能セットに無ければ dataSource を渡しても取得せず空の表(clientSide)のまま、開発時に 1 回だけ警告する', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const dataSource = createDataSource();
    const { container } = render(<MinimalGrid columns={columns} dataSource={dataSource} rowKeyGetter={(r) => r.id} />);
    await flush();
    expect(dataSource.getRows).not.toHaveBeenCalled();
    expect(nameTexts(container)).toEqual([]);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`dataSource`'))).toHaveLength(1);
  });

  it('serverSide だけを入れた構成では getRows で行を取得して描画し、失敗するとエラーバーが出る', async () => {
    const dataSource = createDataSource();
    const view = render(<ServerSideOnlyGrid columns={columns} dataSource={dataSource} rowKeyGetter={(r) => r.id} />);
    await flush();
    expect(dataSource.getRows).toHaveBeenCalled();
    expect(nameTexts(view.container)).toEqual(['alpha', 'beta']);
    view.unmount();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing = createDataSource({ fail: true });
    const { container } = render(<ServerSideOnlyGrid columns={columns} dataSource={failing} rowKeyGetter={(r) => r.id} />);
    await flush();
    expect(container.querySelector('.ssg-ssrm-error-bar')?.textContent).toContain('行の取得に失敗しました');
  });
});

describe('差し込み式: labelRow', () => {
  type LRow = { id: string; name: string; kind?: 'label' };
  // 2 セクション × 5 行(縦スクロール固定を確かめるため、1 セクション目の途中までスクロールする)。
  const labelRows: LRow[] = [];
  for (let s = 1; s <= 2; s += 1) {
    labelRows.push({ id: `s${s}`, name: `セクション ${s}`, kind: 'label' });
    for (let i = 1; i <= 5; i += 1) {
      labelRows.push({ id: `${s}-${i}`, name: `row ${s}-${i}` });
    }
  }
  const labelColumns: GridColumn<LRow>[] = [{ key: 'name', title: '名前', width: 160 }];
  const labelRow = { isLabelRow: (row: LRow) => row.kind === 'label', getLabel: (row: LRow) => row.name, sticky: true };
  const bodyTexts = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.ssg-body-cell[data-ssg-col-key="name"]')).map((cell) => cell.textContent);
  const scrollTo = async (container: HTMLElement, top: number) => {
    const scrollEl = container.querySelector<HTMLElement>('.ssg-scroll-container');
    if (!scrollEl) throw new Error('スクロールコンテナがありません');
    await act(async () => {
      scrollEl.scrollTop = top;
      scrollEl.dispatchEvent(new Event('scroll'));
    });
    await act(async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    });
  };

  it('機能セットに無ければラベル行を作らずデータ行として並べ、labelRow は開発時に 1 回だけ警告する', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <MinimalGrid rows={labelRows} columns={labelColumns} rowKeyGetter={(r) => r.id} rowHeight={30} labelRow={labelRow} />,
    );
    expect(container.querySelector('[data-ssg-label-row]')).toBeNull();
    expect(bodyTexts(container).slice(0, 3)).toEqual(['セクション 1', 'row 1-1', 'row 1-2']);
    await scrollTo(container, 45);
    expect(container.querySelector('[data-ssg-sticky-label]')).toBeNull();
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`labelRow`'))).toHaveLength(1);
  });

  it('機能セットに無ければエクスポートでもラベル行をデータ行として出す(raw / view とも)', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<LRow>>();
    render(<ExportOnlyGrid ref={ref} rows={labelRows} columns={labelColumns} rowKeyGetter={(r) => r.id} labelRow={labelRow} />);
    for (const scope of ['raw', 'view'] as const) {
      const lines = ref.current?.exportCsv({ scope }).split('\r\n') ?? [];
      expect(lines.slice(0, 3)).toEqual(['名前', 'セクション 1', 'row 1-1']);
      expect(lines).toHaveLength(13);
    }
  });

  it('labelRow だけを入れた構成ではラベル行が帯になり(データ行だけがセルを持つ)、縦スクロールで固定される', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <LabelRowOnlyGrid rows={labelRows} columns={labelColumns} rowKeyGetter={(r) => r.id} rowHeight={30} labelRow={labelRow} />,
    );
    const labels = Array.from(container.querySelectorAll('.ssg-body-row[data-ssg-label-row] .ssg-label-row-text')).map(
      (el) => el.textContent,
    );
    expect(labels).toEqual(['セクション 1', 'セクション 2']);
    expect(bodyTexts(container).slice(0, 2)).toEqual(['row 1-1', 'row 1-2']);
    expect(container.querySelector('[data-ssg-sticky-label]')).toBeNull();
    await scrollTo(container, 45);
    const sticky = container.querySelector<HTMLElement>('[data-pane="center"][data-ssg-sticky-label]');
    expect(sticky?.dataset.ssgStickyLabelRowIndex).toBe('0');
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('差し込み式: grouping', () => {
  type GRow = { id: number; name: string; region: string; amount: number };
  const groupRows: GRow[] = [
    { id: 1, name: 'alpha', region: '東', amount: 10 },
    { id: 2, name: 'beta', region: '西', amount: 20 },
    { id: 3, name: 'gamma', region: '東', amount: 30 },
  ];
  const groupColumns: GridColumn<GRow>[] = [
    { key: 'region', title: '地域', width: 100, rowGroup: true },
    { key: 'name', title: '名前', width: 120 },
    { key: 'amount', title: '金額', width: 100, aggFunc: 'sum' },
  ];
  const groupLabels = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('[data-ssg-group-row] .ssg-group-label')).map((el) => el.textContent);
  const cellTexts = (container: HTMLElement, key: string) =>
    Array.from(container.querySelectorAll(`.ssg-body-cell[data-ssg-col-key="${key}"]`)).map((cell) => cell.textContent);

  it('機能セットに無ければグループ行を作らず rowGroup 列もそのまま表示し、columns[].rowGroup は開発時に 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<MinimalGrid rows={groupRows} columns={groupColumns} rowKeyGetter={(r) => r.id} />);
    expect(container.querySelector('[data-ssg-group-row]')).toBeNull();
    expect(cellTexts(container, 'region')).toEqual(['東', '西', '東']);
    expect(cellTexts(container, 'name')).toEqual(['alpha', 'beta', 'gamma']);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`columns[].rowGroup`'))).toHaveLength(1);
  });

  it('機能セットに無ければグループの命令的 API は空 / 何もせず、エクスポートは素の行を出す', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const ref = createRef<SpreadsheetGridHandle<GRow>>();
    const { container } = render(<ExportOnlyGrid ref={ref} rows={groupRows} columns={groupColumns} rowKeyGetter={(r) => r.id} />);
    expect(ref.current?.getGroupRows()).toEqual([]);
    act(() => {
      ref.current?.collapseAllGroups();
      ref.current?.setGroupCollapsed('東', true);
      ref.current?.expandAllGroups();
    });
    expect(cellTexts(container, 'name')).toEqual(['alpha', 'beta', 'gamma']);
    expect(ref.current?.exportCsv().split('\r\n')).toEqual(['地域,名前,金額', '東,alpha,10', '西,beta,20', '東,gamma,30']);
  });

  it('serverSide で動く構成では grouping を勧めない(serverSide は rowGroup に未対応のため)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const dataSource: ServerSideDataSource<GRow> = {
      getRows: (params) =>
        Promise.resolve({ rows: groupRows.slice(params.startIndex, params.endIndex), totalRowCount: groupRows.length }),
    };
    render(<ServerSideOnlyGrid columns={groupColumns} dataSource={dataSource} rowKeyGetter={(r) => r.id} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`columns[].rowGroup`'))).toHaveLength(0);
  });

  it('grouping だけを入れた構成ではグループ行(集計込み)が出て、開閉できる', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(<GroupingOnlyGrid rows={groupRows} columns={groupColumns} rowKeyGetter={(r) => r.id} />);
    expect(groupLabels(container)).toEqual(['東', '西']);
    expect(cellTexts(container, 'name').filter((text) => text !== '')).toEqual(['alpha', 'gamma', 'beta']);
    const eastAmount = container.querySelector('[data-ssg-group-row] .ssg-body-cell[data-ssg-col-key="amount"]');
    expect(eastAmount?.textContent).toBe('40');
    const toggle = container.querySelector<HTMLElement>('[data-ssg-group-row] .ssg-group-toggle');
    if (!toggle) throw new Error('開閉ボタンがありません');
    act(() => {
      fireEvent.click(toggle);
    });
    expect(cellTexts(container, 'name').filter((text) => text !== '')).toEqual(['beta']);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('差し込み式: dateTimeEditors / multiSelect', () => {
  type ERow = { id: number; at: string | null; tags: string[] | null };
  const editorRows: ERow[] = [{ id: 1, at: '09:00', tags: ['b'] }];
  const editorColumns: GridColumn<ERow>[] = [
    { key: 'at', title: '時刻', width: 100, editable: true, editor: { type: 'time' } },
    {
      key: 'tags',
      title: 'タグ',
      width: 160,
      editable: true,
      editor: {
        type: 'select',
        multiple: true,
        options: [
          { value: 'a', label: 'アルファ' },
          { value: 'b', label: 'ベータ' },
        ],
      },
    },
  ];
  const openAt = (Grid: typeof MinimalGrid, col: number) => {
    const ref = createRef<SpreadsheetGridHandle<ERow>>();
    const onRowsChange = vi.fn();
    const { container } = render(
      <Grid ref={ref} rows={editorRows} columns={editorColumns} rowKeyGetter={(r) => r.id} onRowsChange={onRowsChange} />,
    );
    act(() => {
      ref.current?.setActiveCell({ row: 0, col });
    });
    fireEvent.keyDown(container.querySelector<HTMLElement>('.ssg-shell')!, { key: 'F2' });
    return { container, onRowsChange, editor: container.querySelector<HTMLElement>('.ssg-cell-editor-input')! };
  };

  it('機能セットに無ければ文字の入力欄で開き、開発時にそれぞれ 1 回だけ警告する', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const time = openAt(MinimalGrid, 0);
    expect(time.editor.tagName).toBe('INPUT');
    expect(document.querySelector('.ssg-date-editor-popover')).toBeNull();
    cleanup();
    const multi = openAt(MinimalGrid, 1);
    expect(multi.container.querySelector('.ssg-multi-select-chips')).toBeNull();
    expect((multi.editor as HTMLInputElement).value).toBe('b');
    expect(warn.mock.calls.filter(([message]) => String(message).includes('dateTimeEditorsFeature'))).toHaveLength(1);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('`columns[].editor.multiple`'))).toHaveLength(1);
    expect(warn.mock.calls.filter(([message]) => String(message).includes('multiSelectFeature'))).toHaveLength(1);
  });

  it('dateTimeEditors だけ / multiSelect だけを入れた構成ではそれぞれのエディタで開く', () => {
    const time = openAt(DateTimeEditorsOnlyGrid, 0);
    expect(time.editor.getAttribute('inputmode')).toBe('numeric');
    cleanup();
    const multi = openAt(MultiSelectOnlyGrid, 1);
    expect(multi.editor.classList.contains('ssg-cell-editor-input--multi')).toBe(true);
    expect(multi.container.querySelector('.ssg-multi-select-chip')).not.toBeNull();
    fireEvent.keyDown(multi.editor, { key: 'Home' });
    fireEvent.keyDown(multi.editor, { key: ' ' });
    fireEvent.keyDown(multi.editor, { key: 'Enter' });
    expect(multi.onRowsChange.mock.calls[0]?.[0]).toEqual([{ id: 1, at: '09:00', tags: ['a', 'b'] }]);
  });
});