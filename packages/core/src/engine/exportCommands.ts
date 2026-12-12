// 追加(差し込み式 段階 2): 命令的 API のエクスポート(exportCsv / downloadCsv / getExportData)の実体です(React 非依存)。
//   gridApi.ts の中にあった scope の解決 / 合成列の除外 / 合計行の出力行 / CSV・整形済みデータの組み立て / ファイル化を
//   そのまま移したもので、gridApi は機能セット(GridCoreFeatures.export)からこの生成関数を受け取ります。機能セットに
//   無い構成では代役(空を返す)が受けます。呼び出し時点の最新の状態は getArgs で読みます(gridApi の update と同じ鮮度)。
import type {
  CsvExportOptions,
  CsvExportScope,
  GridColumn,
  GridGroupRow,
  GridExportData,
  GridExportCellSpan,
  GridExportNote,
  GridExportOptions,
  GridRowKey,
  GridTreeRow,
  RowModel,
  SpreadsheetGridHandle,
} from '../model/gridTypes.unbound';
import { normalizeCellRange, normalizeColumnRange, normalizeRowRange } from '../model/gridSelectors';
import { isSyntheticColumnKey } from '../logic/detailRow';
import { collectGroupingColumns, flattenGroupTree, isGroupOrderValue } from '../logic/grouping';
import { createGroupSubtotalLineGetter, type GroupSubtotalLine } from '../logic/groupExport';
import { serializeRowsToCsv, type LabelExportLine, type TreeExportCell } from '../logic/exportCsv';
import { buildGridExportData } from '../logic/exportData';
import { buildTotalRowExportLine } from '../logic/totalRow';
import { buildColumnGroupExportRows, type ColumnGroupExportCell } from '../logic/columnGroupCells';
import type { GridApiArgs } from './gridApi';
import type { GroupingFeature } from './features';
import type { MultiRangeSelectionCore } from './multiRangeSelection';
import { joinCellNoteTexts, normalizeCellNote } from '../logic/cellNote';
import { getCellValue } from '../utils/permissions';

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

// ダウンロード用の URL を破棄するまでの猶予(FC-34)。
const DOWNLOAD_URL_REVOKE_DELAY_MS = 1000;

export type ExportCommands<T> = {
  exportCsv: SpreadsheetGridHandle<T>['exportCsv'];
  downloadCsv: SpreadsheetGridHandle<T>['downloadCsv'];
  getExportData: SpreadsheetGridHandle<T>['getExportData'];
};

type ExportResolution<T> = {
  getRow: (index: number) => T;
  startRow: number;
  endRow: number;
  columns: GridColumn<T>[];
  // 出力対象行フィルタ(bound 済み述語)。getRow と同じ index 空間。
  isRowIncluded?: (row: T, rowIndex: number) => boolean;
  // 追加(label-row ④): ラベル行の出力行(includeLabelRows: true のときだけ定義)。getRow と同じ index 空間。
  getLabelLine?: (rowIndex: number) => LabelExportLine | undefined;
  // 追加(段階 2 DU-10): 行グルーピング中の 'view' の全展開した表示順とグループ行(小計の行を組み立てる元)と、
  //   グループ元の列の key(階層の順)。
  //   追加(段階 2 の見直し): getSourceRow はグループ元の列の値を列の formatClipboardValue で整えるときの代表の行を引く関数。
  groupDisplay?: {
    order: ArrayLike<number>;
    groups: readonly GridGroupRow[];
    groupColumnKeys: readonly string[];
    getSourceRow: (sourceIndex: number) => T | undefined;
  };
  // 追加(1.9.0 / ツリーデータ): 木の行の深さと集計値(getRow と同じ index 空間)。
  getTreeCell?: (rowIndex: number) => TreeExportCell | undefined;
  // 追加(1.14.0 / エージェントの道具): データの行の行のキー(getRow と同じ index 空間。includeRowKeys のとき使う)。
  getRowKey: (rowIndex: number) => GridRowKey | null;
  // 追加(1.16.0 / セルの結合): getRow と同じ index 空間の行モデル(結合を求める元)。無ければ getRow から組む。
  spanModel?: RowModel<T> | undefined;
  // 追加(1.19.0 / 複数の範囲): 範囲をつないだ 'selection'(getRow の番号 → 今のページの行モデルの番号)。結合は出さない。
  joinedViewRow?: ((index: number) => number) | undefined;
};

// 追加(1.19.0 / 複数の範囲): つなげない範囲を 'selection' で出したとき(開発時だけ 1 回)。
let warnedUnjoinableSelection = false;
const warnUnjoinableSelection = (): void => {
  if (process.env.NODE_ENV === 'production' || warnedUnjoinableSelection) {
    return;
  }
  warnedUnjoinableSelection = true;
  console.warn(
    "[spreadsheet-grid] エクスポートの scope 'selection': 範囲の行か列がそろっていないのでつなげません。最後の範囲だけを出しました。\n" +
      "[spreadsheet-grid] Export scope 'selection': the ranges do not share their rows or columns, so only the last range was exported.",
  );
};

// エクスポート用の「全展開」開閉状態(行グルーピングの 'view' 出力で使用)。
const NO_COLLAPSED_GROUPS: ReadonlySet<string> = new Set();

// 追加(1.0.0): scope の値を 4 つに限ります。型を通さずに渡された値(JavaScript からの呼び出しや、保存した設定。
//   1.0.0 で消した 'all' / 'visible' など)は、分岐ごとにばらばらに扱われないよう 'view' として扱い、開発時だけ警告します。
const toKnownExportScope = (scope: CsvExportScope | undefined): CsvExportScope => {
  if (
    scope === undefined ||
    scope === 'view' ||
    scope === 'raw' ||
    scope === 'rendered' ||
    scope === 'selection' ||
    scope === 'page'
  ) {
    return scope ?? 'view';
  }
  if (process.env.NODE_ENV !== 'production') {
    console.warn(
      `SpreadsheetGrid: エクスポートの scope '${String(scope)}' はありません。'view' として扱います('all' / 'visible' は 1.0.0 で消しました。'view' / 'rendered' を使ってください)。\n` +
        `SpreadsheetGrid: The export scope '${String(scope)}' does not exist, so it is treated as 'view' ('all' / 'visible' were removed in 1.0.0; use 'view' / 'rendered').`,
    );
  }
  return 'view';
};

export const createExportCommands = <T,>(
  getArgs: () => GridApiArgs<T> | null,
  // 機能セットの行グルーピング(小計の行を出力する行だけで組み直すときの buildGroupTree。/lite で行グルーピングの
  //   機能が無い構成ではグループツリー自体が無いので使わない。エクスポートの部品へ直接 import すると、行グルーピングを
  //   使わない構成にも集計の処理が入るため、機能セットから受け取ります)。
  grouping?: GroupingFeature,
  // 追加(1.19.0 / 複数の範囲): 範囲のつなぎ方(機能 multiRangeSelection。無ければ最後の範囲だけ)。
  multiRange?: Pick<MultiRangeSelectionCore, 'planRangeJoin'>,
): ExportCommands<T> => {
  // scope('view' / 'raw' / 'rendered' / 'selection')から、出力対象の行アクセサ /
  //   行レンジ [startRow, endRow) / 列集合を解決します(exportCsv と getExportData で共有)。
  //   scope='selection' で選択が無いときは null。
  const resolveExportScope = (
    scope: CsvExportScope,
    includeLabelRows = false,
    includeGroupRows = false,
    // 追加(1.19.0 / 複数の範囲): scope 'selection' で出す範囲の番号(getSelectionRanges() の番号)。
    rangeIndex?: number,
  ): ExportResolution<T> | null => {
    const s = getArgs();
    if (!s) {
      return null;
    }
    // 追加(1.15.0 / ページ送り): 'view'(と serverSide の 'raw')は全ページ = 区切る前の行モデル、'page' / 'rendered' /
    //   'selection' は今のページの行モデル(番号はページの中。isRowExportable の viewRowIndex は通し番号へ足す)。
    const pageModel = s.rowModel;
    const pageOffset = pageModel.pageStart ?? 0;
    const fullModel = s.pagination ? s.pagination.fullRowModel : pageModel;
    const accessors = (model: typeof pageModel, offset: number) => ({
      spanModel: model,
      getRow: (index: number) => model.getRow(index),
      getRowKey: (index: number): GridRowKey | null => model.getRowKey(index) ?? null,
      // 追加(1.9.0 / ツリーデータ): ビューの行の深さと集計値。
      getTreeCell:
        tree && model.getTreeRow
          ? (index: number): TreeExportCell | undefined => {
              const treeRow = model.getTreeRow?.(index);
              return treeRow ? { level: treeRow.level, aggregates: treeRow.aggregates } : undefined;
            }
          : undefined,
      getLabelLine:
        includeLabelRows && labelExport && model.getLabelRow
          ? (index: number): LabelExportLine | undefined => {
              const label = model.getLabelRow?.(index);
              return label ? toLabelLine(label.row) : undefined;
            }
          : undefined,
      isRowIncluded: isRowExportableProp
        ? (row: T, viewIndex: number) =>
            isRowExportableProp(row, {
              viewRowIndex: viewIndex + offset,
              rowKey: model.getRowKey(viewIndex) ?? viewIndex + offset,
            })
        : undefined,
    });
    const tree = s.treeData;
    // 追加(label-row ④): ラベル行の出力値(includeLabelRows 時)。文字列は先頭列へ、配列は列順にそのまま。
    const labelExport = s.labelRowExport;
    const toLabelLine = (row: T): LabelExportLine => {
      if (!labelExport) {
        return [];
      }
      const text = labelExport.exportText ? labelExport.exportText(row) : labelExport.getLabel(row);
      return typeof text === 'string' ? [text] : text;
    };
    const isRowExportableProp = s.isRowExportable;
    const page = accessors(pageModel, pageOffset);
    const full = accessors(fullModel, 0);
    // 区切る前の行の数(入力行は数えない。ページ送りが無ければ今までどおり viewRowCount)。
    const fullRowCount = s.pagination ? fullModel.getRowCount() : s.viewRowCount;
    const isRowIncludedRaw = isRowExportableProp
      ? (row: T, sourceIndex: number) =>
          isRowExportableProp(row, {
            viewRowIndex: sourceIndex,
            rowKey: s.resolvedRowKeyGetter(row, sourceIndex),
          })
      : undefined;
    // 追加(段階 2 DU-10): 行グルーピング中は、表示から外れているグループ元の列(地域・区分など)を先頭に入れます
    //   (入れないと、どの行がどのグループか分からない平らな表になっていた)。行の全体を出す scope('view' / 'raw' /
    //   'rendered' / 行の選択)だけで、セル / 列の選択は選んだ列のままです。
    const groupColumns = s.groupTree ? collectGroupingColumns(s.columns).groupColumns : [];
    const withGroupColumns = (columns: GridColumn<T>[]): GridColumn<T>[] =>
      groupColumns.length > 0 ? [...groupColumns, ...columns.filter((column) => !groupColumns.includes(column))] : columns;
    if (scope === 'raw') {
      // serverSide はソース行配列を持たない(未ロード行が存在する)ため 'view' 相当へフォールバックし警告。
      if (s.isServerSide) {
        // 変更(英語対応): 開発時だけ警告します(本番の JS から文を除く)。
        if (process.env.NODE_ENV !== 'production') {
          console.warn(
            "SpreadsheetGrid: scope 'raw' は serverSide では未ロード行を取得できないため、'view'(ロード済みビュー行)として扱います。全件エクスポートはサーバ側での実施を推奨します。\n" +
              "SpreadsheetGrid: scope 'raw' cannot read rows that are not loaded with serverSide, so it is treated as 'view' (the loaded rows). Export all rows on the server instead.",
          );
        }
        return {
          spanModel: full.spanModel,
          getRow: full.getRow,
          getRowKey: full.getRowKey,
          startRow: 0,
          endRow: fullRowCount,
          columns: s.orderedColumns,
          isRowIncluded: full.isRowIncluded,
        };
      }
      // 追加(label-row ④): rows 配列にはラベル行が混在するため、データ行としては出さず(undefined)、
      //   includeLabelRows 時だけ getLabelLine で 1 行として出します。
      const isRawLabel = (index: number): boolean =>
        labelExport !== undefined && s.rows[index] !== undefined && labelExport.isLabelRow(s.rows[index], index);
      return {
        getRow: (index: number) => (isRawLabel(index) ? (undefined as unknown as T) : s.rows[index]),
        getRowKey: (index: number) => (s.rows[index] === undefined ? null : s.resolvedRowKeyGetter(s.rows[index], index)),
        startRow: 0,
        endRow: s.rows.length,
        columns: withGroupColumns(s.orderedColumns),
        isRowIncluded: isRowIncludedRaw,
        getLabelLine:
          includeLabelRows && labelExport
            ? (index: number) => (isRawLabel(index) ? toLabelLine(s.rows[index]) : undefined)
            : undefined,
        // 'raw' は rows の順と元の値(親の集計は出さない)。深さだけ添えます。
        getTreeCell: tree
          ? (index: number): TreeExportCell | undefined => {
              const level = tree.stage.structure.depth[index];
              return level === undefined ? undefined : { level, aggregates: undefined };
            }
          : undefined,
      };
    }
    if (scope === 'rendered') {
      return {
        ...page,
        startRow: s.windowFirstRow,
        endRow: s.windowLastRow >= s.windowFirstRow ? s.windowLastRow + 1 : s.windowFirstRow,
        columns: withGroupColumns(s.orderedColumns),
      };
    }
    // 追加(1.15.0 / ページ送り): 今のページの行だけ(入力行は出さない)。ページ送りが無ければ 'view' と同じ。
    if (scope === 'page' && s.pagination) {
      return {
        ...page,
        startRow: 0,
        endRow: pageModel.newRow ? pageModel.newRow.index : s.viewRowCount,
        columns: withGroupColumns(s.orderedColumns),
      };
    }
    if (scope === 'selection') {
      // 変更(1.3.0 / Solid 版の品質の段 2 S4-03): 選択は store の今の値で読みます(selectRange の直後の
      //   exportCsv({ scope: 'selection' }) が、描き直す前の古い選択 = 空で出ていた。getSelection() と同じ)。
      const ui = s.getUiState?.() ?? s.uiState;
      const last = ui.selection;
      if (!last) {
        return null;
      }
      // 追加(1.19.0 / 複数の範囲): rangeIndex があればその範囲だけ。無ければ、範囲が 2 つ以上ならコピーと同じ規則でつなぎます
      //   (つなげなければ最後の範囲だけ。開発時に警告)。
      const extras = ui.extraSelections;
      const sel = rangeIndex === undefined ? last : rangeIndex === (extras?.length ?? 0) ? last : extras?.[rangeIndex];
      if (!sel) {
        return null;
      }
      if (rangeIndex === undefined && extras !== undefined && extras.length > 0) {
        const plan = multiRange?.planRangeJoin([...extras, sel], s.viewRowCount, s.orderedColumns.length) ?? null;
        if (plan !== null) {
          const viewRows: number[] = [];
          for (const [start, end] of plan.rowRuns) {
            for (let row = start; row <= end; row += 1) {
              viewRows.push(row);
            }
          }
          const columns: GridColumn<T>[] = [];
          for (const [start, end] of plan.colRuns) {
            columns.push(...s.orderedColumns.slice(start, end + 1));
          }
          const at = (index: number) => viewRows[index] ?? -1;
          const { getTreeCell, getLabelLine, isRowIncluded } = page;
          return {
            getRow: (index) => page.getRow(at(index)),
            getRowKey: (index) => page.getRowKey(at(index)),
            getTreeCell: getTreeCell && ((index) => getTreeCell(at(index))),
            getLabelLine: getLabelLine && ((index) => getLabelLine(at(index))),
            isRowIncluded: isRowIncluded && ((row, index) => isRowIncluded(row, at(index))),
            startRow: 0,
            endRow: viewRows.length,
            columns,
            joinedViewRow: at,
          };
        }
        warnUnjoinableSelection();
      }
      if (sel.type === 'cell') {
        const r = normalizeCellRange(sel.range);
        return {
          ...page,
          startRow: r.start.row,
          endRow: r.end.row + 1,
          columns: s.orderedColumns.slice(r.start.col, r.end.col + 1),
        };
      }
      if (sel.type === 'row') {
        const r = normalizeRowRange(sel.startRow, sel.endRow);
        return {
          ...page,
          startRow: r.startRow,
          endRow: r.endRow + 1,
          columns: withGroupColumns(s.orderedColumns),
        };
      }
      const r = normalizeColumnRange(sel.startCol, sel.endCol);
      return {
        ...page,
        startRow: 0,
        endRow: s.viewRowCount,
        columns: s.orderedColumns.slice(r.startCol, r.endCol + 1),
      };
    }
    // 'view' + 行グルーピング: 開閉状態に関わらず、フィルター / ソート後の leaf 行をすべて出力します
    //   (折りたたみは見た目の操作で、出力を減らしません。件数表示(leaf 基準)とも揃えます)。
    //   全展開した表示順で走査し、グループ行(負値)は undefined としてスキップします。
    //   isRowExportable の viewRowIndex は「全展開時のビュー行 index」です。
    // 追加(1.9.0 / ツリーデータ): 'view' のツリーデータは、開閉に関わらず見せる行(絞り込みで当たった行とそこまでの親)を
    //   親から順に(全部開いた表示の順で)出します(行グルーピングと同じ)。isRowExportable の viewRowIndex は全部開いたときの
    //   ビューの行の番号です。
    const allOpen = tree?.getAllOpenDisplay() ?? null;
    if (tree && allOpen) {
      const { order } = allOpen;
      const { structure } = tree.stage;
      const aggregates = tree.stage.aggregates;
      return {
        getRow: (index: number) => s.rows[order[index]],
        getRowKey: (index: number) => {
          const sourceIndex = order[index];
          return sourceIndex === undefined ? null : (structure.keys[sourceIndex] ?? null);
        },
        startRow: 0,
        endRow: order.length,
        columns: s.orderedColumns,
        isRowIncluded: isRowExportableProp
          ? (row: T, index: number) =>
              isRowExportableProp(row, {
                viewRowIndex: index,
                rowKey: structure.keys[order[index]],
              })
          : undefined,
        getTreeCell: (index: number): TreeExportCell | undefined => {
          const sourceIndex = order[index];
          if (sourceIndex === undefined) {
            return undefined;
          }
          return {
            level: structure.depth[sourceIndex],
            aggregates: structure.childCount[sourceIndex] > 0 ? aggregates.get(sourceIndex) : undefined,
          };
        },
      };
    }
    if (s.groupTree) {
      const expanded = flattenGroupTree(s.groupTree, NO_COLLAPSED_GROUPS);
      let expandedOrder = expanded.displayOrder;
      let expandedGroups = expanded.groups;
      const isExpandedRowIncluded = isRowExportableProp
        ? (row: T, index: number) =>
            isRowExportableProp(row, {
              viewRowIndex: index,
              rowKey: s.resolvedRowKeyGetter(row, expandedOrder[index] ?? index),
            })
        : undefined;
      let isRowIncluded = isExpandedRowIncluded;
      // 修正(段階 2 の見直し): 小計の行を出すときは、出力しない行(isRowExportable が false)を先に除き、残る行だけで
      //   グループを組み直します(小計は出力する行だけで数え、行が 1 つも残らないグループは小計の行も出さない。
      //   これまでは除いた行も小計に数え、行が無いグループの小計の行も出ていた)。isRowExportable の viewRowIndex は
      //   これまでどおり全展開時のビュー行 index で、各行 1 回だけ呼びます。グループの並びは画面のまま(集計値の
      //   並べ替えをやり直さない)。
      if (includeGroupRows && isExpandedRowIncluded && grouping) {
        const kept: number[] = [];
        let excluded = false;
        for (let index = 0; index < expandedOrder.length; index += 1) {
          const sourceIndex = expandedOrder[index];
          if (sourceIndex === undefined || isGroupOrderValue(sourceIndex)) {
            continue;
          }
          if (isExpandedRowIncluded(s.rows[sourceIndex], index)) {
            kept.push(sourceIndex);
          } else {
            excluded = true;
          }
        }
        if (excluded) {
          const { aggColumns } = collectGroupingColumns(s.columns);
          const rebuilt = flattenGroupTree(
            grouping.buildGroupTree(s.rows, Int32Array.from(kept), groupColumns, aggColumns),
            NO_COLLAPSED_GROUPS,
          );
          expandedOrder = rebuilt.displayOrder;
          expandedGroups = rebuilt.groups;
        }
        isRowIncluded = undefined;
      }
      const order = expandedOrder;
      const getExpandedRow = (index: number): T => {
        const sourceIndex = order[index];
        return (sourceIndex === undefined || isGroupOrderValue(sourceIndex) ? undefined : s.rows[sourceIndex]) as T;
      };
      return {
        getRow: getExpandedRow,
        getRowKey: (index: number) => {
          const sourceIndex = order[index];
          return sourceIndex === undefined || isGroupOrderValue(sourceIndex)
            ? null
            : s.resolvedRowKeyGetter(s.rows[sourceIndex], sourceIndex);
        },
        startRow: 0,
        endRow: order.length,
        columns: withGroupColumns(s.orderedColumns),
        groupDisplay: {
          order,
          groups: expandedGroups,
          groupColumnKeys: groupColumns.map((column) => column.key),
          getSourceRow: (sourceIndex: number) => s.rows[sourceIndex],
        },
        isRowIncluded,
      };
    }
    return {
      ...full,
      startRow: 0,
      endRow: fullRowCount,
      columns: s.orderedColumns,
    };
  };

  // 自動グループ列 / 展開行トグル列(合成列)はエクスポート列から除外します。
  // 変更(1.3.0 / 要望): 列の exportable: false も外します(CSV / TSV と getExportData だけ。範囲のコピーには出す)。
  const stripSyntheticColumns = (exportColumns: GridColumn<T>[]): GridColumn<T>[] =>
    exportColumns.filter((column) => !isSyntheticColumnKey(column.key) && column.exportable !== false);

  // 追加(合計行 3A): 合計行の出力行です。includeTotalRow かつ scope 'view' で、合計行が
  //   有効なときだけ。'raw'(フィルター無視)/ 'rendered' / 'selection' は合計の対象行と一致しないため出しません。
  const resolveTotalLine = (
    scope: CsvExportScope,
    includeTotalRow: boolean | undefined,
    exportColumns: GridColumn<T>[],
  ): unknown[] | undefined => {
    const totalRowExport = getArgs()?.totalRowExport;
    if (includeTotalRow !== true || !totalRowExport || scope !== 'view') {
      return undefined;
    }
    return buildTotalRowExportLine(exportColumns, totalRowExport.cells, totalRowExport.label);
  };

  // 追加(段階 2 DU-10): 小計の行(includeGroupRows かつ行グルーピング中の 'view')。列は合成列を除いた後の出力列。
  const resolveGroupLine = (
    resolved: ExportResolution<T>,
    includeGroupRows: boolean | undefined,
    exportColumns: GridColumn<T>[],
  ): ((index: number) => GroupSubtotalLine | undefined) | undefined =>
    includeGroupRows === true && resolved.groupDisplay
      ? createGroupSubtotalLineGetter({ ...resolved.groupDisplay, columns: exportColumns, texts: getArgs()?.localeTexts })
      : undefined;

  // 追加(1.1.0 / 固定行): 固定行(includePinnedRows のとき。範囲の選択 'selection' には入れない)。
  const resolvePinned = (scope: CsvExportScope, includePinnedRows: boolean | undefined) => {
    const pinned = getArgs()?.pinnedRowsExport;
    return includePinnedRows === true && pinned && scope !== 'selection' ? pinned : undefined;
  };

  // 追加(1.6.0 / 列見出しの多段化): 列のグループの段(includeColumnGroups で columnGroups があるときだけ。出す列の並びで組む)。
  const resolveColumnGroupRows = (
    includeColumnGroups: boolean | undefined,
    exportColumns: GridColumn<T>[],
  ): ColumnGroupExportCell[][] | undefined => {
    const tree = getArgs()?.columnGroupTree;
    if (includeColumnGroups !== true || !tree) {
      return undefined;
    }
    return buildColumnGroupExportRows(tree, exportColumns.map((column) => column.key));
  };

  // 追加(1.9.0 / ツリーデータ): CSV の木の列の字下げ(true = 深さ 1 つに全角の空白 1 つ)。
  const resolveTreeIndent = (
    treeIndent: CsvExportOptions['treeIndent'],
  ): { columnKey: string; unit: string } | undefined => {
    const tree = getArgs()?.treeData;
    if (!tree || treeIndent === undefined || treeIndent === false || treeIndent === '') {
      return undefined;
    }
    return { columnKey: tree.columnKey, unit: treeIndent === true ? '\u3000' : treeIndent };
  };

  const buildCsv = (options?: CsvExportOptions): string => {
    const scope = toKnownExportScope(options?.scope);
    const resolved = resolveExportScope(scope, options?.includeLabelRows === true, options?.includeGroupRows === true);
    if (!resolved) {
      return options?.bom ? '\uFEFF' : '';
    }
    const exportColumns = stripSyntheticColumns(resolved.columns);
    const pinned = resolvePinned(scope, options?.includePinnedRows);
    const groupRows = resolveColumnGroupRows(options?.includeColumnGroups, exportColumns);
    return serializeRowsToCsv({
      getRow: resolved.getRow,
      startRow: resolved.startRow,
      endRow: resolved.endRow,
      columns: exportColumns,
      delimiter: options?.delimiter,
      includeHeaders: options?.includeHeaders,
      bom: options?.bom,
      escapeFormulas: options?.escapeFormulas,
      isRowIncluded: resolved.isRowIncluded,
      getLabelLine: resolved.getLabelLine,
      totalLine: resolveTotalLine(scope, options?.includeTotalRow, exportColumns),
      getGroupLine: resolveGroupLine(resolved, options?.includeGroupRows, exportColumns),
      pinnedTop: pinned?.top,
      pinnedBottom: pinned?.bottom,
      pinnedBottomAfterTotal: pinned?.bottomAfterTotal,
      getTreeCell: resolved.getTreeCell,
      treeIndent: resolveTreeIndent(options?.treeIndent),
      separator: getArgs()?.localeTexts?.multiSelectSeparator,
      headerGroupLines: groupRows?.map((row) => {
        const line: string[] = exportColumns.map(() => '');
        for (const cell of row) {
          line[cell.start] = cell.title;
        }
        return line;
      }),
    });
  };

  // 追加(1.14.0 / 実アプリの点検 AT2-02): serverSide の表の位置の行を読み込んでいないか('raw' も serverSide では表の行を読む)。
  const resolveUnloaded = (
    scope: CsvExportScope,
    joinedViewRow?: (index: number) => number,
  ): ((rowIndex: number) => boolean) | undefined => {
    const s = getArgs();
    if (!s?.isServerSide || scope === 'rendered') {
      return undefined;
    }
    // 変更(1.15.0 / ページ送り): 'view' / 'raw' は全ページの行モデルの番号、'page' / 'selection' は今のページの番号。
    const model = s.pagination && (scope === 'view' || scope === 'raw') ? s.pagination.fullRowModel : s.rowModel;
    // 追加(1.19.0 / 複数の範囲): つないだ範囲は getRow の番号を今のページの番号へ直して読みます。
    const toRow = joinedViewRow ?? ((index: number) => index);
    return (rowIndex) => model.getRow(toRow(rowIndex)) == null && model.getLabelRow?.(toRow(rowIndex)) === undefined;
  };

  const buildExportData = (options?: GridExportOptions): GridExportData => {
    const scope = toKnownExportScope(options?.scope);
    const resolved = resolveExportScope(
      scope,
      options?.includeLabelRows === true,
      options?.includeGroupRows === true,
      options?.rangeIndex,
    );
    if (!resolved) {
      return { columns: [], rows: [] };
    }
    const exportColumns = stripSyntheticColumns(resolved.columns);
    // 追加(1.14.0 / エージェントの道具): rows を指定したときはデータの行だけを出します(ラベル行・小計の行・合計行・固定行は出さない)。
    const rowSlice = options?.rows;
    const pinned = rowSlice ? undefined : resolvePinned(scope, options?.includePinnedRows);
    const groupRows = resolveColumnGroupRows(options?.includeColumnGroups, exportColumns);
    // 追加(1.16.0 / セルの結合): データの行の getRow の番号と rows の中の位置(includeCellSpans のとき)。
    // 変更(1.18.0 / 画面で書けるメモ): includeNotes のときも(メモの行と列の番号は結合と同じ数え方)。
    // 変更(1.19.0 / 複数の範囲): つないだ範囲は結合を出しません(間の行・列を飛ばしているため)。
    const wantSpans = options?.includeCellSpans === true && resolved.joinedViewRow === undefined;
    const wantNotes = options?.includeNotes === true;
    const dataRows: number[] | null = wantSpans || wantNotes ? [] : null;
    const dataOutputs: number[] = [];
    const data = buildGridExportData({
      onDataRow: dataRows
        ? (rowIndex, outputIndex) => {
            dataRows.push(rowIndex);
            dataOutputs.push(outputIndex);
          }
        : undefined,
      getRow: resolved.getRow,
      startRow: resolved.startRow,
      endRow: resolved.endRow,
      columns: exportColumns,
      isRowIncluded: resolved.isRowIncluded,
      getLabelLine: rowSlice ? undefined : resolved.getLabelLine,
      totalLine: rowSlice ? undefined : resolveTotalLine(scope, options?.includeTotalRow, exportColumns),
      getGroupLine: rowSlice ? undefined : resolveGroupLine(resolved, options?.includeGroupRows, exportColumns),
      pinnedTop: pinned?.top,
      pinnedBottom: pinned?.bottom,
      pinnedBottomAfterTotal: pinned?.bottomAfterTotal,
      getTreeCell: resolved.getTreeCell,
      separator: getArgs()?.localeTexts?.multiSelectSeparator,
      getRowKey: options?.includeRowKeys === true ? resolved.getRowKey : undefined,
      rowSlice,
      isRowUnloaded: resolveUnloaded(scope, resolved.joinedViewRow),
    });
    const withGroups = groupRows ? { ...data, columnGroups: groupRows } : data;
    const withSpans =
      dataRows && wantSpans
        ? { ...withGroups, cellSpans: resolveExportCellSpans(resolved, exportColumns, dataRows, dataOutputs) }
        : withGroups;
    return dataRows && wantNotes
      ? { ...withSpans, notes: resolveExportNotes(resolved, exportColumns, dataRows, dataOutputs) }
      : withSpans;
  };

  // 追加(1.18.0 / 画面で書けるメモ): 出した表の中のセルのメモ(rows と columns の中の位置)。文はセルに出すのと同じ(列のメモ
  //   cellNote → 改行 → 書いたメモ cellNotes)。データの行だけ(ラベル行・小計の行・合計行・固定行には付けない)。
  const resolveExportNotes = (
    resolved: ExportResolution<T>,
    exportColumns: GridColumn<T>[],
    dataRows: readonly number[],
    outputs: readonly number[],
  ): GridExportNote[] => {
    const s = getArgs();
    if (!s || dataRows.length === 0) {
      return [];
    }
    const userNotes = s.cellNotes?.active === true ? s.cellNotes : undefined;
    const noteColumns = exportColumns.some((column) => column.cellNote !== undefined);
    if (!userNotes && !noteColumns) {
      return [];
    }
    // 列のメモの ctx の sourceRowIndex(元の rows の位置)。列のメモがあるときだけ引きます。
    let sourceIndexes: Map<T, number> | null = null;
    const sourceIndexOf = (row: T, fallback: number): number => {
      if (sourceIndexes === null) {
        sourceIndexes = new Map(s.rows.map((item, index) => [item, index]));
      }
      return sourceIndexes.get(row) ?? fallback;
    };
    const out: GridExportNote[] = [];
    dataRows.forEach((rowIndex, position) => {
      const outputRow = outputs[position];
      const row = resolved.getRow(rowIndex);
      if (outputRow === undefined || row == null) {
        return;
      }
      const rowKey = resolved.getRowKey(rowIndex);
      const userRow = userNotes && rowKey !== null ? userNotes.getRow(rowKey) : undefined;
      exportColumns.forEach((column, col) => {
        let columnNote: string | null = null;
        if (column.cellNote) {
          const sourceRowIndex = sourceIndexOf(row, rowIndex);
          columnNote = normalizeCellNote(
            column.cellNote({
              row,
              rowIndex,
              sourceRowIndex,
              rowKey: rowKey ?? sourceRowIndex,
              colIndex: s.orderedColumns.indexOf(column),
              value: getCellValue(row, column),
              column,
              isActive: false,
              isSelected: false,
              isEditing: false,
              readOnly: false,
            }),
          );
        }
        const text = joinCellNoteTexts(columnNote, userRow?.get(column.key)?.text ?? null);
        if (text !== null) {
          out.push({ row: outputRow, col, text });
        }
      });
    });
    return out;
  };

  // 追加(1.16.0 / セルの結合): 出した表の中の結合(rows と columns の中の位置)。結合は画面と同じ決まり(serverSide・機能が無い構成は空)。
  const resolveExportCellSpans = (
    resolved: ExportResolution<T>,
    exportColumns: GridColumn<T>[],
    dataRows: readonly number[],
    outputs: readonly number[],
  ): GridExportCellSpan[] => {
    const s = getArgs();
    const controller = s?.cellSpans;
    if (!s || !controller || s.isServerSide || dataRows.length === 0) {
      return [];
    }
    const model = resolved.spanModel ?? exportSpanModel(resolved);
    const index = controller.resolveFull(model, null);
    if (!index.active) {
      return [];
    }
    const placements = index.spansIn(
      dataRows,
      exportColumns.map((column) => s.orderedColumns.indexOf(column)),
    );
    const out: GridExportCellSpan[] = [];
    for (const placement of placements) {
      const row = outputs[placement.row];
      const last = outputs[placement.row + placement.rowSpan - 1];
      // 間に別の種類の行(ラベル行・小計の行)が入ったら結ばない(結合はそこで切れているはず)。
      if (row === undefined || last === undefined || last - row !== placement.rowSpan - 1) {
        continue;
      }
      out.push({ row, col: placement.col, rowSpan: placement.rowSpan, colSpan: placement.colSpan });
    }
    out.sort((left, right) => left.row - right.row || left.col - right.col);
    return out;
  };

  // getRow の番号の行モデル('raw' / 行グルーピング・ツリーデータの全部開いた並び。データの行でない行は getRow が undefined)。
  const exportSpanModel = (resolved: ExportResolution<T>): RowModel<T> => {
    const { getTreeCell } = resolved;
    return {
      getRowCount: () => resolved.endRow,
      getRow: (index) => (index >= resolved.startRow ? resolved.getRow(index) : (undefined as unknown as T)),
      getSourceIndex: (index) => index,
      getRowKey: (index) => resolved.getRowKey(index) ?? index,
      getTreeRow: getTreeCell
        ? (index) => {
            const cell = getTreeCell(index);
            // 変更(1.16.0 の確かめ): 親の集計のセルは画面と同じく結ばない(集計も渡す)。
            return cell ? ({ level: cell.level, aggregates: cell.aggregates } as GridTreeRow) : undefined;
          }
        : undefined,
    };
  };

  return {
    exportCsv: (options) => buildCsv(options),

    downloadCsv: (filename, options) => {
      if (typeof document === 'undefined') {
        return;
      }
      // ファイル化では Excel 互換のため bom 既定を true にします(明示指定があればそれを尊重)。
      const csv = buildCsv({ ...options, bom: options?.bom ?? true });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename ?? 'export.csv';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      // 変更(1.0 前の最終チェック FC-34): URL の破棄はダウンロードが始まってからにします(click の直後に同期で破棄すると、
      //   一部のブラウザ(古い Safari 等)でダウンロードが失敗する)。
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, DOWNLOAD_URL_REVOKE_DELAY_MS);
    },


    getExportData: (options) => buildExportData(options),
  };
};