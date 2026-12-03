// 追加(F-2 / セル内検索): 表示文字列に対する部分一致検索の純粋ロジックです(React 非依存)。
//   - 走査対象は「ビュー行 × 可視列(合成列を除く)」の表示文字列(valueFormatter 適用後 = 画面に見えている文字)。
//   - 1 セル内の複数ヒットも個別のヒット(FindMatch)として数えます(順送りの単位 = ヒット)。
//   - buildFindIndex は描画側(renderCellContent)が O(1) で「このセルのヒット範囲」を引くための索引です。
import type { CellStyleContext, GridColumn } from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
import { resolveChipSpec } from './conditionalFormat';
import { resolveColumnEditor } from './columnEditor';
import { formatCellText } from './cellText';
import { DEFAULT_MULTI_SELECT_SEPARATOR, isMultiSelectEditor, resolveMultiSelectChipLabels } from './multiSelect';

export type FindMatch = {
  rowIndex: number;
  colIndex: number;
  columnKey: string;
  // 表示文字列内の位置(文字単位)。
  start: number;
  length: number;
};

export type FindRange = { start: number; length: number; matchIndex: number };

// rowIndex → colIndex → そのセル内のヒット範囲(表示順)。
export type FindIndex = ReadonlyMap<number, ReadonlyMap<number, readonly FindRange[]>>;

// 追加(1.0.2 / G-16): チップの関数(`conditionalFormat.chips` の関数版)へ渡す、行の位置。セルの状態(アクティブ /
//   選択 / 編集中 / 読み取り専用)は検索では見ないので false で渡します。
export type FindChipPosition = Pick<CellStyleContext<unknown>, 'rowIndex' | 'sourceRowIndex' | 'rowKey' | 'colIndex'>;

// 既定セルの表示文字列(renderCellContent の既定分岐と同じ規則)。
// 変更(1.0.2 / 2026-11-09 実アプリの総点検 G-16): 状態チップ(`conditionalFormat.chips`)の `label` で文字を変えた
//   セルは、画面に出ている label を探します(これまでは label の前の値を探し、「FATAL!」と出ているのに「FATAL!」では
//   見つからなかった)。renderCell の列はチップを描かないので対象外。
// 変更(1.11.0 / 複数選択): 複数選択のセルは候補の label を separator(文言の `multiSelectSeparator`)でつないだ文字。
export const resolveFindCellText = <T,>(
  column: GridColumn<T>,
  row: T,
  chipPosition?: FindChipPosition,
  separator?: string,
): string => {
  const value = getCellValue(row, column);
  // 変更(1.11.0): datetime は画面と同じ 'YYYY-MM-DD HH:mm'(logic/cellText)。
  const text = formatCellText(column, value, row, separator);
  const chips = column.renderCell === undefined ? column.conditionalFormat?.chips : undefined;
  if (chips !== undefined && chipPosition !== undefined) {
    const label = resolveChipSpec<T>(chips, {
      ...chipPosition,
      row,
      value,
      column,
      isActive: false,
      isSelected: false,
      isEditing: false,
      readOnly: false,
    })?.label;
    if (label !== undefined) {
      return label;
    }
  }
  return text;
};

// 追加(1.0 前の最終チェック FC-26): 検索の対象にする列か。合成列のほか、文字を出さない列(チェックボックスのエディタ =
//   チェックの印だけ / データバーの showValue: false = 帯だけ)は外します(見えない "true" / 数値にヒットしていた)。
//   renderCell の列は renderCell が中身を描く(この 2 つより先に効く)ので、従来どおり対象にします。
//   変更(1.0.2 / レビュー QB-1): 条件付き書式を描かない構成(`/lite` で機能が無い)では、データバーの showValue: false の
//   列も値の文字を出すので対象にします(conditionalFormatShown = false)。
//   変更(1.11.0 / 行ごとのエディタ): row を渡すと、editorForRow のある列もその行のエディタで決めます。
export const isFindableColumn = <T,>(column: GridColumn<T>, conditionalFormatShown = true, row?: T): boolean =>
  column.renderCell !== undefined ||
  (resolveColumnEditor(column, row)?.type !== 'checkbox' &&
    (!conditionalFormatShown || column.conditionalFormat?.dataBar?.showValue !== false));

// 追加(1.11.0 の実アプリの点検 ED3-02): セルの文字(resolveFindCellText)の中のヒットの範囲です。複数選択のチップのセル
//   (文字が名前を区切りでつないだもの)は名前ごとに探します(区切りの文字と、名前の境目をまたいだ文字には当たらない。
//   グローバルフィルターと同じ)。範囲はつないだ文字の中の位置。
export const findRangesInCell = <T,>(
  column: GridColumn<T>,
  row: T,
  text: string,
  query: string,
  caseSensitive: boolean,
  separator?: string,
): Array<{ start: number; length: number }> => {
  const editor = column.valueFormatter === undefined && query.length > 0 ? resolveColumnEditor(column, row) : undefined;
  if (isMultiSelectEditor(editor)) {
    const labels = resolveMultiSelectChipLabels(editor, getCellValue(row, column), row);
    const joiner = separator ?? DEFAULT_MULTI_SELECT_SEPARATOR;
    if (labels !== undefined && labels.join(joiner) === text) {
      const ranges: Array<{ start: number; length: number }> = [];
      let offset = 0;
      for (const label of labels) {
        for (const range of findRangesInText(label, query, caseSensitive)) {
          ranges.push({ start: range.start + offset, length: range.length });
        }
        offset += label.length + joiner.length;
      }
      return ranges;
    }
  }
  return findRangesInText(text, query, caseSensitive);
};

// text 内の query の出現位置(重ならない範囲)を返します。query が空なら空配列。
export const findRangesInText = (
  text: string,
  query: string,
  caseSensitive: boolean,
): Array<{ start: number; length: number }> => {
  if (query.length === 0 || text.length === 0) {
    return [];
  }
  let haystack = caseSensitive ? text : text.toLowerCase();
  let needle = caseSensitive ? query : query.toLowerCase();
  // 変更(1.12.0 のレビュー): 小文字にすると長さが変わる文字(İ など)があると、小文字の文字の位置が元の文字の位置と
  //   ずれる(印と置換の位置がずれてセルが壊れる)。そのときは 1 文字ずつ小文字にして、元の文字の位置へ写します。
  let startOf: number[] | null = null;
  let endOf: number[] | null = null;
  if (!caseSensitive && haystack.length !== text.length) {
    const lowered = lowerByCharacter(text);
    haystack = lowered.text;
    startOf = lowered.startOf;
    endOf = lowered.endOf;
    needle = lowerByCharacter(query).text;
  }
  const ranges: Array<{ start: number; length: number }> = [];
  let from = 0;
  while (needle.length > 0 && from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from);
    if (index < 0) {
      break;
    }
    if (startOf !== null && endOf !== null) {
      const start = startOf[index] ?? 0;
      ranges.push({ start, length: (endOf[index + needle.length - 1] ?? start) - start });
    } else {
      ranges.push({ start: index, length: needle.length });
    }
    from = index + needle.length;
  }
  return ranges;
};

// 1 文字ずつ小文字にした文字と、小文字の文字の各位置が元の文字のどこから(startOf)どこまで(endOf)か。
const lowerByCharacter = (text: string): { text: string; startOf: number[]; endOf: number[] } => {
  let out = '';
  const startOf: number[] = [];
  const endOf: number[] = [];
  for (let index = 0; index < text.length; ) {
    const char = String.fromCodePoint(text.codePointAt(index) ?? 0);
    const lower = char.toLowerCase();
    for (let k = 0; k < lower.length; k += 1) {
      startOf.push(index);
      endOf.push(index + char.length);
    }
    out += lower;
    index += char.length;
  }
  return { text: out, startOf, endOf };
};

// 変更(1.9.0 / ツリーデータ): toViewRow があれば、ヒットの行(探した行モデルの番号)を描いている表のビューの行へ写します
//   (負 = 閉じた中の行で描かれていないので索引に入れない)。
export const buildFindIndex = (
  matches: readonly FindMatch[],
  toViewRow?: ((rowIndex: number) => number) | undefined,
): FindIndex => {
  const index = new Map<number, Map<number, FindRange[]>>();
  matches.forEach((match, matchIndex) => {
    const rowIndex = toViewRow ? toViewRow(match.rowIndex) : match.rowIndex;
    if (rowIndex < 0) {
      return;
    }
    let row = index.get(rowIndex);
    if (!row) {
      row = new Map();
      index.set(rowIndex, row);
    }
    let ranges = row.get(match.colIndex);
    if (!ranges) {
      ranges = [];
      row.set(match.colIndex, ranges);
    }
    ranges.push({ start: match.start, length: match.length, matchIndex });
  });
  return index;
};

// 表示文字列をヒット範囲で分割します(描画側が <mark> を差し込むため)。
export type FindTextSegment = { text: string; range: FindRange | null };
export const splitTextByFindRanges = (text: string, ranges: readonly FindRange[]): FindTextSegment[] => {
  const segments: FindTextSegment[] = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start > cursor) {
      segments.push({ text: text.slice(cursor, range.start), range: null });
    }
    segments.push({ text: text.slice(range.start, range.start + range.length), range });
    cursor = range.start + range.length;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), range: null });
  }
  return segments;
};

// 直前のカレントヒットと同じセル・位置が新しい結果にあればその index、なければ 0(結果が空なら null)。
export const resolveCurrentAfterRescan = (
  matches: readonly FindMatch[],
  previous: FindMatch | null,
): number | null => {
  if (matches.length === 0) {
    return null;
  }
  if (previous) {
    const found = matches.findIndex(
      (m) =>
        m.rowIndex === previous.rowIndex &&
        m.colIndex === previous.colIndex &&
        m.start === previous.start,
    );
    if (found >= 0) {
      return found;
    }
  }
  return 0;
};

export const stepFindIndex = (current: number | null, count: number, delta: 1 | -1): number | null => {
  if (count === 0) {
    return null;
  }
  if (current === null) {
    return delta > 0 ? 0 : count - 1;
  }
  return (current + delta + count) % count;
};
