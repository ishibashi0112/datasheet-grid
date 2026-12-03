import type { GridColumn } from '../model/gridTypes.unbound';
import type { GroupSubtotalLine } from './groupExport';
import { getCellValue } from '../utils/permissions';
import { formatCellClipboardText } from './selectLabels';

// 追加(imperative API #1): CSV エクスポートの純ロジックです。ハンドル(SpreadsheetGridHandle の
//   exportCsv / downloadCsv)から呼ばれ、DOM や副作用には一切触れません(文字列を返すだけ)。
//   値整形は既存のコピー(クリップボード)と同じ規則に揃えます: getCellValue → formatClipboardValue
//   があればそれ、無ければ String(value ?? '')。表示用 valueFormatter ではなくデータ寄りの
//   formatClipboardValue を使うことで、コピーとエクスポートの内容が一致します。

// RFC 4180 準拠のフィールドエスケープです。区切り文字 / ダブルクォート / 改行(CR or LF)を含む
//   フィールドのみ "..." で囲み、内部の " は "" へ二重化します。
const escapeCsvField = (value: string, delimiter: string): string => {
  const needsQuote =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r');
  if (!needsQuote) {
    return value;
  }
  return `"${value.replace(/"/g, '""')}"`;
};

// 追加(audit L-20): CSV インジェクション対策(escapeFormulas: true のときだけ)。表計算ソフトが数式として
//   解釈する先頭文字(= + - @ とタブ / CR。OWASP の推奨)で始まる値の先頭に ' を付けます。数値として
//   読める値(-5 / +1.5 / -1e3 など)は数式にならないためそのまま出します。
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
export const escapeCsvFormula = (value: string): string =>
  FORMULA_TRIGGER.test(value) && !PLAIN_NUMBER.test(value) ? `'${value}` : value;

// セル 1 個ぶんのエクスポート文字列を、コピーと同じ規則で求めます(1.1.0 から select の `clipboard: 'label'` も同じ)。
// 変更(1.11.0 / 複数選択): separator = 複数選択の値をつなぐ区切り(localeText の multiSelectSeparator)。
const exportCellText = <T,>(row: T, column: GridColumn<T>, separator?: string): string =>
  formatCellClipboardText(column, getCellValue(row, column), row, separator);

// 追加(1.9.0 / ツリーデータ): 木の行の出力の情報(深さと、子を持つ行の集計値。集計のある列は画面と同じく集計値を出す)。
export type TreeExportCell = {
  level: number;
  aggregates: Record<string, unknown> | undefined;
};

// 追加(1.9.0): 木の行のセルの値(子を持つ行の集計のある列は集計値)。
export const treeExportCellValue = <T,>(row: T, column: GridColumn<T>, tree: TreeExportCell | undefined): unknown =>
  tree?.aggregates !== undefined && column.key in tree.aggregates ? tree.aggregates[column.key] : getCellValue(row, column);

export type SerializeRowsToCsvParams<T> = {
  // 行モデルシーム。viewIndex の行を引きます(SSRM 未ロード行は undefined → スキップ)。
  getRow: (viewIndex: number) => T;
  // 出力対象のビュー行レンジ [startRow, endRow)(end 排他)です。
  startRow: number;
  endRow: number;
  // 出力対象の列(視覚順 = orderedColumns の部分集合)です。ヘッダー / 各セルの順序もこの配列順です。
  columns: GridColumn<T>[];
  // 区切り文字(既定 ',')です。
  delimiter?: string;
  // 先頭にヘッダー行(列タイトル)を付けるか(既定 true)です。
  includeHeaders?: boolean;
  // 先頭に UTF-8 BOM を付けるか(既定 false)です。Excel での文字化けを防ぎたいとき true にします。
  bom?: boolean;
  // 追加(audit L-20): 数式として解釈される値の先頭に ' を付けるか(既定 false)。ヘッダー行は対象外です。
  escapeFormulas?: boolean;
  // 追加(proposals ⑪): 出力対象行フィルタ(bound 済み述語)です。false の行は行ごと除きます。
  //   rowIndex は行レンジと同じ index 空間(通常はビュー行 / scope 'raw' はソース行)です。
  //   ctx(rowKey)の解決は呼び出し側(SpreadsheetGrid の resolveExportScope)が行います。
  isRowIncluded?: (row: T, rowIndex: number) => boolean;
  // 追加(label-row ④): ラベル行の出力行です(includeLabelRows: true のとき呼び出し側が渡す)。getRow が
  //   undefined を返した index に対して呼ばれ、値の列(エクスポート列順。不足分は空 / 余りは切り捨て)を
  //   返せばその行を 1 行として出力します。undefined ならスキップ(未ロード行と同じ)。
  getLabelLine?: (rowIndex: number) => LabelExportLine | undefined;
  // 追加(合計行 3A): 末尾に出す合計行の値です(エクスポート列順。includeTotalRow のとき呼び出し側が渡す)。
  totalLine?: ReadonlyArray<unknown>;
  // 追加(段階 2 DU-10): グループの小計の行です(includeGroupRows のとき呼び出し側が渡す)。getRow が undefined を
  //   返した index に対して getLabelLine より先に呼ばれ、値の列(エクスポート列順)を返せばその行を出力します。
  getGroupLine?: (rowIndex: number) => GroupSubtotalLine | undefined;
  // 追加(1.1.0 / 固定行): 上の固定行(見出しの次)と下の固定行(本体の行の後・合計行の前)。
  pinnedTop?: readonly T[] | undefined;
  pinnedBottom?: readonly T[] | undefined;
  // 追加(1.2.0 / RV3-要望): 下の固定行を合計行の後に出すか(pinnedBottomRowsPlacement: 'belowTotal')。
  pinnedBottomAfterTotal?: boolean | undefined;
  // 追加(1.6.0 / 列見出しの多段化): 見出しの行の前に出す列のグループの段(列順。includeHeaders のときだけ)。
  headerGroupLines?: ReadonlyArray<ReadonlyArray<string>> | undefined;
  // 追加(1.9.0 / ツリーデータ): 木の行の深さと集計値(getRow と同じ index 空間)。
  getTreeCell?: ((rowIndex: number) => TreeExportCell | undefined) | undefined;
  // 追加(1.9.0): 木の列の値の前に入れる字下げ(深さの数だけ unit を繰り返す。CsvExportOptions.treeIndent)。
  treeIndent?: { columnKey: string; unit: string } | undefined;
  // 追加(1.11.0 / 複数選択): 複数選択の値をつなぐ区切り(localeText の multiSelectSeparator。省略は「、」)。
  separator?: string | undefined;
};

// 追加(label-row ④): ラベル行 1 行ぶんの出力値です(列順)。
export type LabelExportLine = ReadonlyArray<string | number | null | undefined>;

// ラベル行のセル値 → 文字列(null / undefined は空)。
export const labelExportCellText = (value: string | number | null | undefined): string =>
  value == null ? '' : String(value);

// 追加(合計行 3A): 合計行のセル値 → 文字列(null / undefined は空)。
export const totalExportCellText = (value: unknown): string => (value == null ? '' : String(value));

// 行レンジ × 列集合から CSV 文字列を生成します。行区切りは RFC 4180 に従い CRLF です。
export const serializeRowsToCsv = <T,>({
  getRow,
  startRow,
  endRow,
  columns,
  delimiter = ',',
  includeHeaders = true,
  bom = false,
  escapeFormulas = false,
  isRowIncluded,
  getLabelLine,
  totalLine,
  getGroupLine,
  pinnedTop,
  pinnedBottom,
  pinnedBottomAfterTotal,
  headerGroupLines,
  getTreeCell,
  treeIndent,
  separator,
}: SerializeRowsToCsvParams<T>): string => {
  const lines: string[] = [];
  // 追加(audit L-20): セル(とラベル行)の値に適用する無害化。ヘッダーは consumer の列タイトルなので対象外です。
  const cellField = (text: string): string =>
    escapeCsvField(escapeFormulas ? escapeCsvFormula(text) : text, delimiter);

  if (includeHeaders) {
    for (const groupLine of headerGroupLines ?? []) {
      lines.push(groupLine.map((text) => escapeCsvField(text, delimiter)).join(delimiter));
    }
    lines.push(
      columns
        // 修正(audit L-12): title が空文字の列は key にフォールバックします(ヘッダー表示 / 列メニュー等と同じ ||)。
        .map((column) => escapeCsvField(column.title || column.key, delimiter))
        .join(delimiter),
    );
  }

  // 追加(1.1.0 / 固定行): 固定行は本体の行と同じ規則のセル。
  const pushPinned = (pinnedRows: readonly T[] | undefined) => {
    for (const row of pinnedRows ?? []) {
      lines.push(columns.map((column) => cellField(exportCellText(row, column, separator))).join(delimiter));
    }
  };
  pushPinned(pinnedTop);
  for (let rowIndex = startRow; rowIndex < endRow; rowIndex += 1) {
    const row = getRow(rowIndex);
    // SSRM 未ロード行(undefined)はスキップします。clientSide では常に行が存在します。
    // 追加(label-row ④): ラベル行(getRow が undefined)は getLabelLine が値を返せば 1 行として出力します。
    if (!row) {
      const groupLine = getGroupLine?.(rowIndex);
      if (groupLine) {
        lines.push(columns.map((_, index) => cellField(groupLine.texts[index] ?? '')).join(delimiter));
        continue;
      }
      const line = getLabelLine?.(rowIndex);
      if (line) {
        lines.push(
          columns.map((_, index) => cellField(labelExportCellText(line[index]))).join(delimiter),
        );
      }
      continue;
    }
    // 追加(proposals ⑪): 出力対象外の行は行ごと除きます。
    if (isRowIncluded && !isRowIncluded(row, rowIndex)) {
      continue;
    }
    if (getTreeCell) {
      const tree = getTreeCell(rowIndex);
      const cells = columns.map((column) => {
        const text = formatCellClipboardText(column, treeExportCellValue(row, column, tree), row, separator);
        return cellField(
          treeIndent && tree && column.key === treeIndent.columnKey ? treeIndent.unit.repeat(tree.level) + text : text,
        );
      });
      lines.push(cells.join(delimiter));
      continue;
    }
    const cells = columns.map((column) => cellField(exportCellText(row, column, separator)));
    lines.push(cells.join(delimiter));
  }

  if (pinnedBottomAfterTotal !== true) {
    pushPinned(pinnedBottom);
  }
  // 追加(合計行 3A): 合計行は末尾に 1 行(値は生値の文字列表現。空値は空)。
  if (totalLine) {
    lines.push(columns.map((_, index) => cellField(totalExportCellText(totalLine[index]))).join(delimiter));
  }
  // 追加(1.2.0 / RV3-要望): 下の固定行を合計行の下に置くときは、合計行の後へ。
  if (pinnedBottomAfterTotal === true) {
    pushPinned(pinnedBottom);
  }

  const body = lines.join('\r\n');
  return bom ? `\uFEFF${body}` : body;
};