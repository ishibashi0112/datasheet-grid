import type { GridColumn } from '../model/gridTypes.unbound';
import type { ServerSideCellEditInput } from '../logic/serverSideEdits';
import {
  normalizeCellRange,
  normalizeColumnRange,
  normalizeRowRange,
} from '../model/gridSelectors';
import { createCellWriteDraft, getCellValue, writeCellValue } from './permissions';
import { resolveCellParser } from '../logic/editorValues';
import { formatCellClipboardText } from '../logic/selectLabels';
import { decideCellWrite, type ValidationLocaleText } from '../logic/validation';
import { isSyntheticColumnKey } from '../logic/detailRow';
import { getDeepActiveElement } from './shadowDom';
import {
  buildColumnGroupExportRows,
  type ColumnGroupExportCell,
  type ColumnGroupTree,
} from '../logic/columnGroupCells';

// 追加: TSV の行列データ型です。
export type ClipboardMatrix = string[][];

// 追加: text/plain の TSV を 2次元配列へ変換します。
// 変更(監査 L-03 / L-04): Excel / Google スプレッドシート互換の解釈にしました。
//   - 空行を保持します(従来は全空行を捨てていたため、途中に空セルだけの行がある範囲を貼ると行がずれた)。
//     落とすのは末尾の改行が作る最後の空行 1 つだけです(Excel のコピーは末尾に改行が付く)。
//   - 先頭が " のセルは引用符付きセルとして読みます(中の改行 / タブはセル内の文字、"" は " 1 文字)。
//     閉じ " の後ろに文字が続く崩れた形は、その文字をそのまま後ろへ連結します。閉じ " が無いまま末尾に
//     達した場合は引用符として扱わず、そのセルを先頭の " から文字どおりに読み直します。
//   改行コードは \r\n / \r を \n へ正規化します(引用符内のセル内改行も \n になる)。
export const parseClipboardText = (text: string): ClipboardMatrix => {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized) {
    return [];
  }
  const matrix: ClipboardMatrix = [];
  let row: string[] = [];
  let field = '';
  let i = 0;
  const length = normalized.length;
  // 閉じ " の無い引用符付きセルを文字どおりに読み直すときの、そのセルの開始位置です。
  let literalFieldStart = -1;
  let fieldStart = 0;
  while (i < length) {
    const ch = normalized[i];
    if (field === '' && ch === '"' && i === fieldStart && i !== literalFieldStart) {
      // 引用符付きセル。
      let j = i + 1;
      let quoted = '';
      let closed = false;
      while (j < length) {
        const inner = normalized[j];
        if (inner === '"') {
          if (normalized[j + 1] === '"') {
            quoted += '"';
            j += 2;
            continue;
          }
          closed = true;
          j += 1;
          break;
        }
        quoted += inner;
        j += 1;
      }
      if (!closed) {
        // 閉じていない: このセルは先頭の " から文字どおりに読む。
        literalFieldStart = i;
        continue;
      }
      field = quoted;
      i = j;
      continue;
    }
    if (ch === '\t') {
      row.push(field);
      field = '';
      i += 1;
      fieldStart = i;
      continue;
    }
    if (ch === '\n') {
      row.push(field);
      matrix.push(row);
      row = [];
      field = '';
      i += 1;
      fieldStart = i;
      continue;
    }
    field += ch;
    i += 1;
  }
  // 末尾が改行で終わる場合(Excel のコピー)は、それが作る最後の空行を落とします。
  if (!(field === '' && row.length === 0 && normalized.endsWith('\n'))) {
    row.push(field);
    matrix.push(row);
  }
  return matrix;
};

// 追加(監査 L-04): TSV の 1 セルを Excel / Google スプレッドシート互換でエスケープします。
//   改行 / タブ / " を含むセルだけを " で囲み、中の " は "" にします(それ以外は従来どおり無加工)。
export const escapeTsvField = (value: string): string =>
  /[\t\n\r"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

// 追加(監査 L-04): セル列を TSV の 1 行へ連結します(各セルを escapeTsvField)。
export const joinTsvRow = (cells: string[]): string => cells.map(escapeTsvField).join('\t');

// 追加(1.0.2 / 2026-11-09 実アプリの総点検の確かめ直し RV-C1): 行を改行でつなぎます。最後の行のセルがすべて空なら、
//   末尾に改行を 1 つ足します(Excel のコピーと同じ形)。貼り付け(このグリッド / Excel / Google スプレッドシート)は
//   末尾の改行 1 つを「最後の行の終わり」として読むため、足さないと 1 列の範囲の最後の空のセルが貼り付けで消えて
//   いました(例: 「a」と空の 2 行が「a」の 1 行に)。最後の行に値があるときは今までどおり改行を足しません。
//   空のセルは '' のまま、タブや改行を含むセルは引用符で囲むので、タブだけの行 = すべて空の行です。
// 変更(レビュー QA-10): 全体の選択のコピー(clipboardController の serializeWholeGridToTsv)でも使うので export します。
export const joinTsvLines = (lines: string[]): string => {
  const last = lines[lines.length - 1];
  const text = lines.join('\n');
  return last !== undefined && /^\t*$/.test(last) ? `${text}\n` : text;
};

// 追加(1.0 前の最終チェック FC-03): コピー / 貼り付けの対象にする列か。ライブラリの合成列(行ドラッグハンドル /
//   展開トグル / 自動グループ列)は値を持たないので、コピーの TSV に空の列を作らず、貼り付けでも 1 列と数えません
//   (エクスポート / 集計 / フィルハンドルと同じ扱い。Excel に貼ったときに列がずれないようにする)。
const isClipboardColumn = <T,>(column: GridColumn<T> | undefined): column is GridColumn<T> =>
  column !== undefined && !isSyntheticColumnKey(column.key);

// 追加(FC-03): 貼り付けの列オフセット 0..width-1 → 書き込む列の index。startColIndex から合成列を飛ばして数えます。
//   列の数を超えたぶんは連番のまま(はみ出し列 = createOverflowColumn で足す列)。
export const resolvePasteColumnIndexes = <T,>(
  columns: GridColumn<T>[],
  startColIndex: number,
  width: number,
): number[] => {
  const indexes: number[] = [];
  for (let colIndex = startColIndex; indexes.length < width; colIndex += 1) {
    const column = columns[colIndex];
    if (column === undefined || isClipboardColumn(column)) {
      indexes.push(colIndex);
    }
  }
  return indexes;
};

// コピーするセルの文字列(formatClipboardValue があればその返り値、無ければ生値の文字列)。
// 変更(1.1.0 / AP-08): select エディタの `clipboard: 'label'` の列は候補の label(logic/selectLabels)。
// 変更(1.11.0 / 複数選択): separator = 複数選択の値をつなぐ区切り(localeText の multiSelectSeparator)。
export const formatClipboardCell = <T,>(row: T, column: GridColumn<T>, separator?: string): string =>
  formatCellClipboardText(column, getCellValue(row, column), row, separator);

// 追加(FC-03): 全体選択のコピー(と行選択)で出す列。合成列を除きます。
export const filterClipboardColumns = <T,>(columns: GridColumn<T>[]): GridColumn<T>[] =>
  columns.filter(isClipboardColumn);

// 追加(1.12.0 / copyHeaders): コピーの見出しの形です。groupRows = 列のグループの段(上の段から。コピーする列に掛かるグループが
//   無い段は入れない = 入れ子のグループは上から詰まるので、空になるのは下の段だけ)、depths = 列ごとの祖先のグループの数
//   (列の名前のセルが何段目から始まるか。書式つきのコピーの rowspan)。グループの無い表(columnGroups 無し / 機能が無い)は段なし。
export type ClipboardHeaderLayout = { groupRows: ColumnGroupExportCell[][]; depths: number[] };

export const resolveClipboardHeaderLayout = <T,>(
  tree: ColumnGroupTree | null | undefined,
  columns: readonly GridColumn<T>[],
): ClipboardHeaderLayout => {
  const groupRows = tree
    ? buildColumnGroupExportRows(
        tree,
        columns.map((column) => column.key),
      ).filter((row) => row.length > 0)
    : [];
  return {
    groupRows,
    depths: columns.map((column) => Math.min(tree?.pathByColumn.get(column.key)?.length ?? 0, groupRows.length)),
  };
};

// 追加(1.12.0 / 書式つきコピー): 書式つきにするセルの数の上限(超えたら文字だけ。大きな HTML はクリップボードと貼り付け先を
//   重くする)。本体の clipboardController が数えるのでここに置きます(logic/clipboardHtml は機能の部品)。
export const RICH_COPY_MAX_CELLS = 20_000;

// 列の名前(エクスポートと同じく、空の title は key)。
export const clipboardHeaderTitle = <T,>(column: GridColumn<T>): string => column.title || column.key;

// 見出しの行の TSV(グループの段 → 列の名前の段。グループの名前は最初の列に書き、残りは空。CSV のエクスポートと同じ形)。
export const buildClipboardHeaderText = <T,>(layout: ClipboardHeaderLayout, columns: readonly GridColumn<T>[]): string =>
  [
    ...layout.groupRows.map((row) => {
      const line = columns.map(() => '');
      for (const cell of row) {
        line[cell.start] = cell.title;
      }
      return joinTsvRow(line);
    }),
    joinTsvRow(columns.map(clipboardHeaderTitle)),
  ].join('\n');

// 追加: 選択範囲の rows/columns から TSV を生成します。
export const serializeSelectionToTsv = <T,>(
  // 変更(DS-3-10): rows: T[] → getRow/viewRowCount の seam-native 署名へ。
  //   呼び出し側のビュー行 materialize を不要にします(関数側は選択レンジ or
  //   0..viewRowCount-1 のみを getRow で引きます)。
  getRow: (viewIndex: number) => T,
  viewRowCount: number,
  columns: GridColumn<T>[],
  selection:
    | {
        type: 'cell';
        range: {
          start: { row: number; col: number };
          end: { row: number; col: number };
        };
      }
    | { type: 'row'; startRow: number; endRow: number }
    | { type: 'col'; startCol: number; endCol: number }
    | null,
  // 追加(proposals ⑪): 出力対象行フィルタ(bound 済み述語)です。false の行は行ごと除きます。
  //   rowKey の解決(ctx 組み立て)は呼び出し側(useGridClipboardController)が行い、純ロジック層は
  //   (row, viewRowIndex) の形だけを受けます。未指定は全行対象(従来どおり)。
  isRowIncluded?: (row: T, viewRowIndex: number) => boolean,
  // 追加(1.9.0 / ツリーデータ): ビューの行の集計値(子を持つ行の集計のある列は、画面と同じく集計値をコピーする)。
  aggregatesAt?: (viewRowIndex: number) => Record<string, unknown> | undefined,
  // 追加(1.11.0 / 複数選択): 複数選択の値をつなぐ区切り(localeText の multiSelectSeparator)。
  separator?: string,
): string => {
  if (!selection) {
    return '';
  }

  const lines: string[] = [];
  const cellText = (row: T, column: GridColumn<T>, rowIndex: number): string => {
    const aggregates = aggregatesAt?.(rowIndex);
    return aggregates !== undefined && column.key in aggregates
      ? formatCellClipboardText(column, aggregates[column.key], row, separator)
      : formatClipboardCell(row, column, separator);
  };

  // 追加: セル範囲選択のコピーです。
  // 変更(FC-03): 合成列は出しません(範囲が合成列だけなら何もコピーしない)。
  if (selection.type === 'cell') {
    const normalizedRange = normalizeCellRange(selection.range);
    const copyColumns = columns
      .slice(normalizedRange.start.col, normalizedRange.end.col + 1)
      .filter(isClipboardColumn);
    if (copyColumns.length === 0) {
      return '';
    }
    for (
      let rowIndex = normalizedRange.start.row;
      rowIndex <= normalizedRange.end.row;
      rowIndex += 1
    ) {
      const row = getRow(rowIndex);
      if (!row) {
        continue;
      }
      if (isRowIncluded && !isRowIncluded(row, rowIndex)) {
        continue;
      }
      lines.push(joinTsvRow(copyColumns.map((column) => cellText(row, column, rowIndex))));
    }
    return joinTsvLines(lines);
  }

  // 追加: 行選択のコピーです。選択された行 × visible columns 全体を対象にします。
  if (selection.type === 'row') {
    const normalizedRange = normalizeRowRange(selection.startRow, selection.endRow);
    const rowCopyColumns = columns.filter(isClipboardColumn);
    if (rowCopyColumns.length === 0) {
      return '';
    }
    for (
      let rowIndex = normalizedRange.startRow;
      rowIndex <= normalizedRange.endRow;
      rowIndex += 1
    ) {
      const row = getRow(rowIndex);
      if (!row) {
        continue;
      }
      if (isRowIncluded && !isRowIncluded(row, rowIndex)) {
        continue;
      }
      lines.push(joinTsvRow(rowCopyColumns.map((column) => cellText(row, column, rowIndex))));
    }
    return joinTsvLines(lines);
  }

  // 追加: 列選択のコピーです。visible rows × 選択列 を対象にします。
  const normalizedRange = normalizeColumnRange(selection.startCol, selection.endCol);
  const colCopyColumns = columns
    .slice(normalizedRange.startCol, normalizedRange.endCol + 1)
    .filter(isClipboardColumn);
  if (colCopyColumns.length === 0) {
    return '';
  }
  for (let rowIndex = 0; rowIndex < viewRowCount; rowIndex += 1) {
    const row = getRow(rowIndex);
    if (!row) {
      continue;
    }
    if (isRowIncluded && !isRowIncluded(row, rowIndex)) {
      continue;
    }
    lines.push(joinTsvRow(colCopyColumns.map((column) => cellText(row, column, rowIndex))));
  }

  return joinTsvLines(lines);
};

// 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-09): 貼り付けで書かなかったセル 1 つぶんの知らせです(呼び出し側が
//   onPasteSkipped の GridPasteSkippedCell へ直します)。rowIndex は貼り付け先の行位置(clientSide は filteredRowIndex、
//   serverSide はビュー行 index)。'readOnly' はパーサを呼ばない(value は undefined)。
export type PasteSkip<T> = {
  rowIndex: number;
  sourceRowIndex: number | undefined;
  colIndex: number;
  row: T;
  column: GridColumn<T>;
  text: string;
  reason: 'readOnly' | 'invalid';
  value?: unknown;
  message?: string | undefined;
};

// 追加: 貼り付け matrix を rows へ適用します。
// 変更(1.3.0 / Solid 版の品質の段 2 S1-03): 1 つのセルも書かなかったときは、渡した rows をそのまま返します(呼び出し側は
//   `next === rows` で onRowsChange と履歴を省く。書けるセルの無い貼り付けでも onRowsChange と空の「元に戻す」が積まれていた)。
export const applyClipboardMatrixToRows = <T extends object,>(
  rows: T[],
  // 変更(DS-3-10): sourceRowIndexes: number[] → view→source 解決クロージャへ。
  //   N 個の配列 materialize を撤去します。範囲外 viewIndex に定義値が返っても、
  //   下の !currentRow ガードで skip され従来の undefined→continue と同結果です。
  resolveSourceIndex: (viewIndex: number) => number | undefined,
  columns: GridColumn<T>[],
  matrix: ClipboardMatrix,
  startRowIndex: number,
  startColIndex: number,
  // 変更(audit RD-4): 第 5 引数に貼り付け先の行位置(startRowIndex + 行オフセット = resolveSourceIndex へ渡す値)を
  //   足しました。呼び出し側はこれをビュー行 index へ換算して canEditCell へ渡します。
  canWriteCell: (
    originalRowIndex: number,
    colIndex: number,
    row: T,
    column: GridColumn<T>,
    filteredRowIndex: number,
  ) => boolean,
  // 追加(1.1.0 / AP-09): 書かなかったセルの知らせ(省略可)と、そのメッセージの文言(localeText。省略は日本語の既定)。
  onSkip?: (skip: PasteSkip<T>) => void,
  validationTexts?: ValidationLocaleText,
): T[] => {
  if (matrix.length === 0) {
    return rows;
  }

  const nextRows = [...rows];
  let anyRowChanged = false;
  // 変更(FC-03): 列オフセット → 列 index は合成列を飛ばして数えます。
  const columnIndexes = resolvePasteColumnIndexes(
    columns,
    startColIndex,
    matrix.reduce((max, matrixRow) => Math.max(max, matrixRow.length), 0),
  );

  for (let rowOffset = 0; rowOffset < matrix.length; rowOffset += 1) {
    const filteredRowIndex = startRowIndex + rowOffset;
    const originalRowIndex = resolveSourceIndex(filteredRowIndex);
    if (originalRowIndex === undefined) {
      continue;
    }

    const currentRow = nextRows[originalRowIndex];
    if (!currentRow) {
      continue;
    }

    // 変更(1.8.0 の実アプリでの点検 C6-07): 行を写すのは 1 回だけ(列ごとに写すと幅の広い行への貼り付けが遅い)。
    const nextRow = createCellWriteDraft(currentRow);
    let rowChanged = false;

    for (let colOffset = 0; colOffset < matrix[rowOffset].length; colOffset += 1) {
      const colIndex = columnIndexes[colOffset];
      const column = columns[colIndex];
      if (!column) {
        continue;
      }

      const rawValue = matrix[rowOffset][colOffset];
      if (!canWriteCell(originalRowIndex, colIndex, currentRow, column, filteredRowIndex)) {
        onSkip?.({
          rowIndex: filteredRowIndex,
          sourceRowIndex: originalRowIndex,
          colIndex,
          row: currentRow,
          column,
          text: rawValue,
          reason: 'readOnly',
        });
        continue;
      }

      // 変更(editor 基盤): パーサ解決を logic/editorValues.ts の共通規則へ集約しました。
      const parsedValue = resolveCellParser(column, validationTexts?.multiSelectSeparator)(rawValue, currentRow);

      // 追加(validation): reject 列は検証 NG のセルのみスキップします(readonly セルの
      //   canWriteCell skip と同じ意味論 — reject 列の「不正値は決して入らない」契約を
      //   ペースト経由でも維持します)。mark 列(既定)はそのまま書き込みます。
      const decision = decideCellWrite(column, currentRow, parsedValue, validationTexts);
      if (decision.action === 'reject') {
        onSkip?.({
          rowIndex: filteredRowIndex,
          sourceRowIndex: originalRowIndex,
          colIndex,
          row: currentRow,
          column,
          text: rawValue,
          reason: 'invalid',
          value: parsedValue,
          message: decision.message,
        });
        continue;
      }

      writeCellValue(nextRow, column, parsedValue);
      rowChanged = true;
    }

    if (rowChanged) {
      nextRows[originalRowIndex] = nextRow.row;
      anyRowChanged = true;
    }
  }

  return anyRowChanged ? nextRows : rows;
};

// 追加(SSRM 書き戻し): serverSide 用に「ペーストすべきセル編集の集合」を作ります
//   (applyClipboardMatrixToRows のビュー走査版。rows 再構築の代わりに ServerSideCellEditInput を
//   返し、書き込みはフックの applyCellEdits が担います)。ガード(canWriteCell)・パーサ解決・
//   reject スキップの規則は clientSide 版と同一です。差分は 2 点:
//   - 未ロード行(getRow undefined = スケルトン)はスキップします。
//   - 行/列の自動拡張は行いません(SSRM の行追加は「サーバ反映後に refreshServerSide()」運用)。
export const buildClipboardCellEdits = <T extends object,>(
  getRow: (viewIndex: number) => T | undefined,
  columns: GridColumn<T>[],
  matrix: ClipboardMatrix,
  startRowIndex: number,
  startColIndex: number,
  // SSRM に source 空間は無いため、第 1 引数は view index です(getSourceIndex 恒等と同義)。
  canWriteCell: (
    viewIndex: number,
    colIndex: number,
    row: T,
    column: GridColumn<T>,
  ) => boolean,
  // 追加(1.1.0 / AP-09): 書かなかったセルの知らせ(省略可。rowIndex はビュー行 index)と、そのメッセージの文言。
  onSkip?: (skip: PasteSkip<T>) => void,
  validationTexts?: ValidationLocaleText,
): ServerSideCellEditInput<T>[] => {
  const edits: ServerSideCellEditInput<T>[] = [];
  // 変更(FC-03): 列オフセット → 列 index は合成列を飛ばして数えます(clientSide 版と同じ)。
  const columnIndexes = resolvePasteColumnIndexes(
    columns,
    startColIndex,
    matrix.reduce((max, matrixRow) => Math.max(max, matrixRow.length), 0),
  );
  for (let rowOffset = 0; rowOffset < matrix.length; rowOffset += 1) {
    const viewIndex = startRowIndex + rowOffset;
    const row = getRow(viewIndex);
    if (!row) {
      continue;
    }
    for (let colOffset = 0; colOffset < matrix[rowOffset].length; colOffset += 1) {
      const colIndex = columnIndexes[colOffset];
      const column = columns[colIndex];
      if (!column) {
        continue;
      }
      const rawValue = matrix[rowOffset][colOffset];
      if (!canWriteCell(viewIndex, colIndex, row, column)) {
        onSkip?.({ rowIndex: viewIndex, sourceRowIndex: undefined, colIndex, row, column, text: rawValue, reason: 'readOnly' });
        continue;
      }
      const parsedValue = resolveCellParser(column, validationTexts?.multiSelectSeparator)(rawValue, row);
      const decision = decideCellWrite(column, row, parsedValue, validationTexts);
      if (decision.action === 'reject') {
        onSkip?.({
          rowIndex: viewIndex,
          sourceRowIndex: undefined,
          colIndex,
          row,
          column,
          text: rawValue,
          reason: 'invalid',
          value: parsedValue,
          message: decision.message,
        });
        continue;
      }
      edits.push({ viewIndex, column, value: parsedValue });
    }
  }
  return edits;
};

// 追加(copy fallback): 一時 textarea + document.execCommand('copy') によるコピーです。
//   非セキュアコンテキスト(http イントラ配信等)では navigator.clipboard が存在しないため、
//   その環境で動く唯一の手段としてフォールバックに使います(execCommand は deprecated ですが
//   全ブラウザで現役。採用は意図的)。keydown ハンドラ内の同期実行が前提です(ユーザー
//   ジェスチャー要件)。textarea は readonly + position: fixed + 不可視の定石構成にします
//   (モバイルのキーボード表示・スクロールジャンプ防止)。
// 変更(1.12.0 / 書式つきコピー): html を渡すと、copy イベントで text/plain と text/html の両方を書きます(ClipboardItem の無い
//   ブラウザ = Firefox 126 まで の書式つきコピーの道。logic/clipboardHtml の writeRichToClipboard)。
export const copyTextViaExecCommand = (text: string, html?: string): boolean => {
  const { body } = document;
  // 変更(1.3.0 / S11-02): Shadow root の中のフォーカス(document.activeElement は host)へ戻します。
  const activeElement = getDeepActiveElement();
  if (!body) {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  textarea.style.opacity = '0';
  body.appendChild(textarea);

  // 追加(1.12.0 / 書式つきコピー): execCommand が起こす copy イベントで両方の形を書きます(既定の動き = 選んだ文字は止める)。
  let wroteBoth = false;
  const writeBoth = (event: ClipboardEvent) => {
    if (html === undefined || !event.clipboardData) {
      return;
    }
    event.clipboardData.setData('text/plain', text);
    event.clipboardData.setData('text/html', html);
    event.preventDefault();
    event.stopImmediatePropagation();
    wroteBoth = true;
  };
  if (html !== undefined) {
    document.addEventListener('copy', writeBoth, true);
  }
  let succeeded: boolean;
  try {
    textarea.select();
    succeeded = document.execCommand('copy');
  } catch {
    succeeded = false;
  } finally {
    if (html !== undefined) {
      document.removeEventListener('copy', writeBoth, true);
    }
    body.removeChild(textarea);
    // select() が textarea へ奪ったフォーカスを元の要素に戻します(グリッドのキーボード操作を
    // 継続させるため)。
    if (activeElement instanceof HTMLElement) {
      activeElement.focus();
    }
  }
  // 書式つきは copy イベントで書けたときだけ成功(書けなければ呼び出し側が文字だけで書き直す)。
  return html === undefined ? succeeded : succeeded && wroteBoth;
};

// 追加(copy fallback): クリップボード書き込みの二段構えです。
//   ① navigator.clipboard.writeText(セキュアコンテキスト)を try/catch で試行
//   ② 不在(非セキュアコンテキスト)or reject(NotAllowedError: Document is not focused 等)
//      なら copyTextViaExecCommand へフォールバック
//   両方失敗したときのみ console.warn します(従来のサイレント no-op / unhandled rejection の廃止)。
export const writeTextToClipboard = async (text: string): Promise<boolean> => {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // フォールバックへ続行します(セキュアコンテキストでもフォーカス喪失等で reject し得ます)。
    }
  }
  if (copyTextViaExecCommand(text)) {
    return true;
  }
  // 変更(英語対応): 文は日本語の行と英語の行の 2 行です(コピーの失敗は本番でも出します)。
  console.warn(
    '[SpreadsheetGrid] クリップボードへのコピーに失敗しました(navigator.clipboard が利用できず、execCommand フォールバックも失敗)。\n' +
      '[SpreadsheetGrid] Failed to copy to the clipboard (navigator.clipboard is unavailable and the execCommand fallback failed).',
  );
  return false;
};