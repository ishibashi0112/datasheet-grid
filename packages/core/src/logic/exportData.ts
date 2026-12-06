import type { GridColumn, GridExportData, GridRowKey } from '../model/gridTypes.unbound';
import type { GroupSubtotalLine } from './groupExport';
import { getCellValue } from '../utils/permissions';
import { formatCellClipboardText } from './selectLabels';
import {
  labelExportCellText,
  totalExportCellText,
  treeExportCellValue,
  type LabelExportLine,
  type TreeExportCell,
} from './exportCsv';

// 追加(imperative API: getExportData): エクスポート用「整形済みデータ」の純ロジックです。ハンドル
//   (SpreadsheetGridHandle の getExportData)から呼ばれ、DOM や副作用には一切触れません(列メタ +
//   2 次元セル配列を返すだけ)。xlsx 等の生成はライブラリを同梱せず consumer 側に委ね、ここでは
//   「現在の表(フィルター/ソート/可視列/固定順/scope 反映後)」をシリアライズ非依存のデータとして
//   渡します(導線)。consumer は exceljs / hucre / SheetJS など任意のライブラリへ流し込みます。
//   値整形は CSV と同じ規則に揃えます: 各セルは生値 value(getCellValue)と文字列 text の双方を持ち、
//   text は formatClipboardValue があればそれ、無ければ String(value ?? '')。生値 value があることで、
//   consumer は数値を数値・日付を日付のまま型付きセルとして書け、Excel 側の数値書式を効かせられます。

export type BuildGridExportDataParams<T> = {
  // 行モデルシーム。viewIndex の行を引きます(SSRM 未ロード行は undefined → スキップ)。
  getRow: (viewIndex: number) => T;
  // 出力対象のビュー行レンジ [startRow, endRow)(end 排他)です。
  startRow: number;
  endRow: number;
  // 出力対象の列(視覚順 = orderedColumns の部分集合)です。columns / 各行セルの順序もこの配列順です。
  columns: GridColumn<T>[];
  // 追加(proposals ⑪): 出力対象行フィルタ(bound 済み述語)です。false の行は行ごと除きます
  //   (serializeRowsToCsv と同じ契約。ctx の解決は呼び出し側)。
  isRowIncluded?: (row: T, rowIndex: number) => boolean;
  // 追加(label-row ④): ラベル行の出力行(serializeRowsToCsv と同じ契約)。指定時は rowKinds も返します。
  getLabelLine?: (rowIndex: number) => LabelExportLine | undefined;
  // 追加(合計行 3A): 末尾に出す合計行の値(serializeRowsToCsv と同じ契約)。指定時は rowKinds も返します。
  totalLine?: ReadonlyArray<unknown>;
  // 追加(段階 2 DU-10): グループの小計の行(serializeRowsToCsv と同じ契約)。指定時は rowKinds も返します。
  getGroupLine?: (rowIndex: number) => GroupSubtotalLine | undefined;
  // 追加(1.1.0 / 固定行): 上の固定行(見出しの次)と下の固定行(本体の行の後・合計行の前)。指定時は rowKinds も返します。
  pinnedTop?: readonly T[] | undefined;
  pinnedBottom?: readonly T[] | undefined;
  // 追加(1.2.0 / RV3-要望): 下の固定行を合計行の後に出すか(pinnedBottomRowsPlacement: 'belowTotal')。
  pinnedBottomAfterTotal?: boolean | undefined;
  // 追加(1.9.0 / ツリーデータ): 木の行の深さと集計値(serializeRowsToCsv と同じ契約)。指定時は treeLevels も返します。
  getTreeCell?: ((rowIndex: number) => TreeExportCell | undefined) | undefined;
  // 追加(1.11.0 / 複数選択): 複数選択の値をつなぐ区切り(serializeRowsToCsv と同じ)。
  separator?: string | undefined;
  // 追加(1.14.0 / エージェントの道具): データの行の行のキー(getRow と同じ index 空間)。指定時は rowKeys も返します
  //   (データの行でない行は null)。
  getRowKey?: ((rowIndex: number) => GridRowKey | null) | undefined;
  // 追加(1.14.0 / エージェントの道具): 出すデータの行を、出す順の番号 start から count 行に絞ります(ラベル行・小計の行・
  //   合計行・固定行は呼び出し側が渡さない)。見つけた count 行で走査をやめます。
  rowSlice?: { start: number; count: number } | undefined;
  // 追加(1.14.0 / 実アプリの点検 AT2-02): serverSide の読み込んでいない行か(getRow が undefined の行のうち)。数えて
  //   unloadedRows に返し、rowSlice では位置として数えて、範囲の中で出会ったら止めます。
  isRowUnloaded?: ((rowIndex: number) => boolean) | undefined;
  // 追加(1.16.0 / セルの結合): データの行を出すたびに、getRow の番号と rows の中の位置を知らせます(結合の位置を求める)。
  onDataRow?: ((rowIndex: number, outputIndex: number) => void) | undefined;
};

// 行レンジ × 列集合から、列メタ(key / title)と 2 次元セル(value / text)を生成します。
export const buildGridExportData = <T,>({
  getRow,
  startRow,
  endRow,
  columns,
  isRowIncluded,
  getLabelLine,
  totalLine,
  getGroupLine,
  pinnedTop,
  pinnedBottom,
  pinnedBottomAfterTotal,
  getTreeCell,
  separator,
  getRowKey,
  rowSlice,
  isRowUnloaded,
  onDataRow,
}: BuildGridExportDataParams<T>): GridExportData => {
  // 列メタは key(オブジェクト系ライブラリ用)と title(ヘッダー表示用)の双方を持たせます。
  const exportColumns = columns.map((column) => ({
    key: column.key,
    // 修正(audit L-12): title が空文字の列は key にフォールバックします(ヘッダー表示等と同じ ||)。
    title: column.title || column.key,
  }));

  const rows: GridExportData['rows'] = [];
  // 追加(label-row ④): ラベル行を含める指定(getLabelLine)があるときだけ行種配列を付けます。
  //   追加(合計行 3A): 合計行を出すとき(totalLine)も付けます。
  //   追加(段階 2 DU-10): 小計の行を出すとき(getGroupLine)も付けます。
  const rowKinds: NonNullable<GridExportData['rowKinds']> | undefined =
    getLabelLine || totalLine || getGroupLine || pinnedTop || pinnedBottom ? [] : undefined;
  // 追加(1.9.0 / ツリーデータ): rows と同じ長さの木の深さ(データの行でない行は null)。
  const treeLevels: (number | null)[] | undefined = getTreeCell ? [] : undefined;
  // 追加(1.14.0 / エージェントの道具): rows と同じ長さの行のキー(データの行でない行は null)。
  const rowKeys: (GridRowKey | null)[] | undefined = getRowKey ? [] : undefined;
  // 追加(1.14.0 / エージェントの道具): rowSlice の読み飛ばす数と残りの数。
  const toCount = (value: number): number => (Number.isNaN(value) ? 0 : Math.max(0, Math.floor(value)));
  let skip = rowSlice ? toCount(rowSlice.start) : 0;
  let remaining = rowSlice ? toCount(rowSlice.count) : Number.POSITIVE_INFINITY;
  let unloadedRows = 0;
  const dataCells = (row: T, tree?: TreeExportCell) =>
    columns.map((column) => {
      const value = tree ? treeExportCellValue(row, column, tree) : getCellValue(row, column);
      return { value, text: formatCellClipboardText(column, value, row, separator) };
    });
  // 追加(1.1.0 / 固定行): 固定行は本体の行と同じ規則のセル(行種は 'pinned')。
  const pushPinned = (pinnedRows: readonly T[] | undefined) => {
    for (const row of pinnedRows ?? []) {
      rows.push(dataCells(row));
      rowKinds?.push('pinned');
      treeLevels?.push(null);
      rowKeys?.push(null);
    }
  };
  pushPinned(pinnedTop);
  for (let rowIndex = startRow; rowIndex < endRow && remaining > 0; rowIndex += 1) {
    const row = getRow(rowIndex);
    // SSRM 未ロード行(undefined)はスキップします。clientSide では常に行が存在します。
    // 追加(label-row ④): ラベル行(getRow が undefined)は getLabelLine が値を返せば 1 行として出力します。
    if (!row) {
      if (isRowUnloaded?.(rowIndex)) {
        if (rowSlice && skip > 0) {
          skip -= 1;
          continue;
        }
        unloadedRows += 1;
        if (rowSlice) {
          break;
        }
        continue;
      }
      const groupLine = getGroupLine?.(rowIndex);
      if (groupLine) {
        rows.push(
          columns.map((_, index) => ({ value: groupLine.values[index] ?? null, text: groupLine.texts[index] ?? '' })),
        );
        rowKinds?.push('group');
        treeLevels?.push(null);
        rowKeys?.push(null);
        continue;
      }
      const line = getLabelLine?.(rowIndex);
      if (line) {
        rows.push(
          columns.map((_, index) => {
            const value = line[index];
            return { value: value ?? null, text: labelExportCellText(value) };
          }),
        );
        rowKinds?.push('label');
        treeLevels?.push(null);
        rowKeys?.push(null);
      }
      continue;
    }
    // 追加(proposals ⑪): 出力対象外の行は行ごと除きます。
    if (isRowIncluded && !isRowIncluded(row, rowIndex)) {
      continue;
    }
    if (skip > 0) {
      skip -= 1;
      continue;
    }
    remaining -= 1;
    onDataRow?.(rowIndex, rows.length);
    rowKinds?.push('data');
    rowKeys?.push(getRowKey?.(rowIndex) ?? null);
    if (getTreeCell) {
      const tree = getTreeCell(rowIndex);
      rows.push(dataCells(row, tree));
      treeLevels?.push(tree ? tree.level : null);
      continue;
    }
    rows.push(dataCells(row));
  }
  if (pinnedBottomAfterTotal !== true) {
    pushPinned(pinnedBottom);
  }

  // 追加(合計行 3A): 合計行は末尾に 1 行(value は生値。見出しは文字列)。
  if (totalLine) {
    rows.push(
      columns.map((_, index) => {
        const value = totalLine[index];
        return { value: value ?? null, text: totalExportCellText(value) };
      }),
    );
    rowKinds?.push('total');
    treeLevels?.push(null);
    rowKeys?.push(null);
  }
  // 追加(1.2.0 / RV3-要望): 下の固定行を合計行の下に置くときは、合計行の後へ。
  if (pinnedBottomAfterTotal === true) {
    pushPinned(pinnedBottom);
  }

  const data: GridExportData = rowKinds ? { columns: exportColumns, rows, rowKinds } : { columns: exportColumns, rows };
  const withTree = treeLevels ? { ...data, treeLevels } : data;
  const withKeys = rowKeys ? { ...withTree, rowKeys } : withTree;
  return unloadedRows > 0 ? { ...withKeys, unloadedRows } : withKeys;
};