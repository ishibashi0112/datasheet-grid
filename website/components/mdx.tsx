import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';
import { BasicGridDemo } from '@/components/demo/basic-grid-demo';
import { EditingDemo } from '@/components/demo/editing-demo';
import { FilterSortDemo } from '@/components/demo/filter-sort-demo';
import { LargeDataDemo } from '@/components/demo/large-data-demo';
import { GroupingDemo } from '@/components/demo/grouping-demo';
import { ThemingDemo } from '@/components/demo/theming-demo';
import { ExportDemo } from '@/components/demo/export-demo';
import { SSRMDemo } from '@/components/demo/ssrm-demo';
import { CustomCellsDemo } from '@/components/demo/custom-cells-demo';
import { CustomBarsDemo } from '@/components/demo/custom-bars-demo';
import { CustomEditorDemo } from '@/components/demo/custom-editor-demo';
import { ContextMenuDemo } from '@/components/demo/context-menu-demo';
import { DialogDemo } from '@/components/demo/dialog-demo';
import { ValueLabelsDemo } from '@/components/demo/value-labels-demo';
import { ScrollHintDemo } from '@/components/demo/scroll-hint-demo';
import { DetailRowDemo } from '@/components/demo/detail-row-demo';
import { RowDragDemo } from '@/components/demo/row-drag-demo';
import { ColumnDragDemo } from '@/components/demo/column-drag-demo';
import { ColumnGroupsDemo } from '@/components/demo/column-groups-demo';
import { HeaderAlignDemo } from '@/components/demo/header-align-demo';
import { LabelRowDemo } from '@/components/demo/label-row-demo';
import { TotalRowDemo } from '@/components/demo/total-row-demo';
import { PinnedRowsDemo } from '@/components/demo/pinned-rows-demo';
import { PaginationDemo } from '@/components/demo/pagination-demo';
import { CellSpanDemo } from '@/components/demo/cell-span-demo';
import { StandardContextMenuDemo } from '@/components/demo/standard-context-menu-demo';
import { CellNotesDemo } from '@/components/demo/cell-notes-demo';
import { MultiRangeSelectionDemo } from '@/components/demo/multi-range-selection-demo';
import { HeaderFiltersDemo } from '@/components/demo/header-filters-demo';
import { FillHandleDemo } from '@/components/demo/fill-handle-demo';
import { SelectSearchDemo } from '@/components/demo/select-search-demo';
import { DateTimeEditorsDemo } from '@/components/demo/date-time-editors-demo';
import { MultiSelectDemo } from '@/components/demo/multi-select-demo';
import { EditorForRowDemo } from '@/components/demo/editor-for-row-demo';
import { ChangeTrackingDemo } from '@/components/demo/change-tracking-demo';
import { DiffViewDemo } from '@/components/demo/diff-view-demo';
import { RangeDecorationsDemo } from '@/components/demo/range-decorations-demo';
import { NewRowDemo } from '@/components/demo/new-row-demo';
import { ExcelKeysDemo } from '@/components/demo/excel-keys-demo';
import { TreeDataDemo } from '@/components/demo/tree-data-demo';
import { SizingDemo } from '@/components/demo/sizing-demo';
import { CellEventsDemo } from '@/components/demo/cell-events-demo';
import { MotionDemo } from '@/components/demo/motion-demo';
import { FindDemo } from '@/components/demo/find-demo';
import { FindReplaceDemo } from '@/components/demo/find-replace-demo';
import { RichCopyDemo } from '@/components/demo/rich-copy-demo';
import { LocaleDemo } from '@/components/demo/locale-demo';
import { ConditionalFormatDemo } from '@/components/demo/conditional-format-demo';
import { LiteDemoLoader } from '@/components/demo/lite-demo-loader';
import { AiFilterDemoLoader } from '@/components/demo/ai-filter-demo-loader';
import { AiAgentDemoLoader } from '@/components/demo/ai-agent-demo-loader';
import { DesignSystemsDemo } from '@/components/demo/design-systems-demo';
import { SelectionClipboardDemo } from '@/components/demo/selection-clipboard-demo';
import { ValidationDemo } from '@/components/demo/validation-demo';
import { StateDemo } from '@/components/demo/state-demo';
import { LiveSortDemo } from '@/components/demo/live-sort-demo';
import { LogTailDemo } from '@/components/demo/log-tail-demo';
import { FrameworkCodeBlockTabs } from '@/components/framework-code-tabs';
import { SolidBasicGridDemo } from '@/components/demo/solid-basic-grid-demo';
import { ApiFrameworkNote } from '@/components/api-framework-note';
import { FrameworkOnly } from '@/components/framework-only';

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    // React / Solid のコードのタブは選んだフレームワークで開く(lib/framework)
    CodeBlockTabs: FrameworkCodeBlockTabs,
    // ライブデモ(MDX から <XxxDemo /> で埋め込み)
    BasicGridDemo,
    EditingDemo,
    FilterSortDemo,
    LargeDataDemo,
    GroupingDemo,
    ThemingDemo,
    ExportDemo,
    SSRMDemo,
    CustomCellsDemo,
    CustomBarsDemo,
    CustomEditorDemo,
    ContextMenuDemo,
    DialogDemo,
    ValueLabelsDemo,
    ScrollHintDemo,
    DetailRowDemo,
    RowDragDemo,
    ColumnDragDemo,
    ColumnGroupsDemo,
    HeaderAlignDemo,
    LabelRowDemo,
    TotalRowDemo,
    PinnedRowsDemo,
    PaginationDemo,
    CellSpanDemo,
    StandardContextMenuDemo,
    CellNotesDemo,
    MultiRangeSelectionDemo,
    HeaderFiltersDemo,
    FillHandleDemo,
    SelectSearchDemo,
    DateTimeEditorsDemo,
    MultiSelectDemo,
    EditorForRowDemo,
    ChangeTrackingDemo,
    DiffViewDemo,
    RangeDecorationsDemo,
    NewRowDemo,
    ExcelKeysDemo,
    TreeDataDemo,
    SizingDemo,
    CellEventsDemo,
    MotionDemo,
    FindDemo,
    FindReplaceDemo,
    RichCopyDemo,
    LocaleDemo,
    ConditionalFormatDemo,
    LiteDemo: LiteDemoLoader,
    AiFilterDemo: AiFilterDemoLoader,
    AiAgentDemo: AiAgentDemoLoader,
    DesignSystemsDemo,
    SelectionClipboardDemo,
    ValidationDemo,
    StateDemo,
    LiveSortDemo,
    LogTailDemo,
    SolidBasicGridDemo,
    // API リファレンスの先頭の React / Solid の注記(scripts/sync-api-pages.mjs が入れる)
    ApiFrameworkNote,
    // 片方のフレームワークだけの話の印
    FrameworkOnly,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
