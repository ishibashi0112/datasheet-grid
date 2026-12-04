// 追加(1.12.0 / 検索と置換): 1 つのセルの置換を決める純粋ロジックです(React 非依存)。
//   - 探す文字と当たりの範囲は検索(logic/find の resolveFindCellText / findRangesInCell)と同じものを受け取ります(検索の印と
//     置換の対象をそろえるため。大文字と小文字・複数選択の名前ごとの当たりも検索と同じ)。
//   - 置換するのは文字の列(値が文字で、画面の文字が値と同じ)と選択の列(候補の名前を置き換え、結果が候補の名前か値の
//     ときだけ書く。`allowFreeText` の列は置き換えた文字を書く)だけ。ほかの列(数値・日付・時刻・日時・チェックボックス・
//     自作のエディタ・複数選択)・表示を書き換えた列・計算の列は書かず、理由を返します。
//   - 書く値は貼り付けと同じ規則で決めます(列の `parseClipboardValue` / 既定のパーサ・`validationMode: 'reject'` の検査)。
//   - 1 つのセルの当たりはすべて置き換えます(引き継ぎの「実装しながら決める点」の決まり)。正規表現は使いません。
import type { GridColumn, GridColumnEditor, GridSelectEditorOption } from '../model/gridTypes.unbound';
import { createCellWriteDraft, getCellValue, writeCellValue } from '../utils/permissions';
import { resolveColumnEditor } from './columnEditor';
import { resolveCellParser } from './editorValues';
import { isMultiSelectEditor } from './multiSelect';
import { decideCellWrite, type ValidationLocaleText } from './validation';

// 書かなかった理由: 変更できないセル / 置換できない種類の列(数値・日付・表示を書き換えた列など)/ 選択の列で候補に無い名前に
//   なる / 入力の検査(`validationMode: 'reject'`)で断られる / 置き換えても値が変わらない(1.12.0 の実アプリの点検 RC4-06。
//   controllers/findReplaceController が決める)。
export type FindReplaceSkipReason = 'readOnly' | 'unsupported' | 'notOption' | 'invalid' | 'unchanged';

export type CellReplacement =
  | { action: 'write'; value: unknown; count: number }
  | { action: 'skip'; reason: FindReplaceSkipReason; count: number; message?: string | undefined };

export type FindReplaceRange = { start: number; length: number };

// text の ranges(重ならず前から順)を replacement に置き換えた文字です。
export const replaceTextRanges = (text: string, ranges: readonly FindReplaceRange[], replacement: string): string => {
  let out = '';
  let cursor = 0;
  for (const range of ranges) {
    out += text.slice(cursor, range.start) + replacement;
    cursor = range.start + range.length;
  }
  return out + text.slice(cursor);
};

// 計算の列(getValue だけで setValue が無い列)。書いても表示が変わらないので置換しません。
const isComputedColumn = <T,>(column: GridColumn<T>): boolean => column.getValue !== undefined && column.setValue === undefined;

const selectOptionsOf = <T,>(
  editor: Extract<GridColumnEditor<T>, { type: 'select' }>,
  row: T,
): readonly GridSelectEditorOption[] => {
  const options = typeof editor.options === 'function' ? editor.options(row) : editor.options;
  return Array.isArray(options) ? options : [];
};

export type ResolveCellReplacementParams<T> = {
  column: GridColumn<T>;
  row: T;
  // 検索で探した文字(resolveFindCellText)と、その中の当たり(findRangesInCell)。
  text: string;
  ranges: readonly FindReplaceRange[];
  replacement: string;
  // このセルへ書けるか(グリッドの readOnly・列の readOnly / editable・canEditCell)。
  editable: boolean;
  separator?: string | undefined;
  validationTexts?: ValidationLocaleText | undefined;
};

// 1 つのセルの置換。当たりが無ければ null。
export const resolveCellReplacement = <T,>(params: ResolveCellReplacementParams<T>): CellReplacement | null => {
  const { column, row, text, ranges, replacement, editable, separator, validationTexts } = params;
  const count = ranges.length;
  if (count === 0) {
    return null;
  }
  if (!editable) {
    return { action: 'skip', reason: 'readOnly', count };
  }
  if (isComputedColumn(column)) {
    return { action: 'skip', reason: 'unsupported', count };
  }
  const editor = resolveColumnEditor(column, row);
  const value = getCellValue(row, column);
  const nextText = replaceTextRanges(text, ranges, replacement);
  let nextValue: unknown;
  if (editor === undefined || editor.type === 'text') {
    // 画面の文字が値そのもの(valueFormatter・チップの label で変えていない)の文字の列だけ。
    if (typeof value !== 'string' || value !== text) {
      return { action: 'skip', reason: 'unsupported', count };
    }
    nextValue = resolveCellParser(column, separator)(nextText, row);
  } else if (editor.type === 'select' && !isMultiSelectEditor(editor)) {
    const options = selectOptionsOf(editor, row);
    const current = value === null || value === undefined ? '' : String(value);
    const currentLabel = options.find((option) => option.value === current)?.label;
    // 探した文字が今の値の名前か値そのもののときだけ(valueFormatter で別の文字を出している列は書かない)。
    if (text !== currentLabel && text !== current) {
      return { action: 'skip', reason: 'unsupported', count };
    }
    const trimmed = nextText.trim();
    const parsed = column.parseClipboardValue ? column.parseClipboardValue(nextText, row) : undefined;
    const byParsed =
      parsed !== undefined && typeof parsed === 'string' ? options.find((option) => option.value === parsed) : undefined;
    const byLabel = trimmed === '' ? undefined : options.find((option) => option.label.trim() === trimmed);
    const byValue = options.find((option) => option.value === nextText);
    const hit = byParsed ?? byLabel ?? byValue;
    if (hit !== undefined) {
      nextValue = hit.value;
    } else if (editor.allowFreeText === true) {
      nextValue = parsed !== undefined ? parsed : nextText;
    } else {
      return { action: 'skip', reason: 'notOption', count };
    }
  } else {
    return { action: 'skip', reason: 'unsupported', count };
  }
  const decision = decideCellWrite(column, row, nextValue, validationTexts);
  if (decision.action === 'reject') {
    return { action: 'skip', reason: 'invalid', count, message: decision.message };
  }
  return { action: 'write', value: nextValue, count };
};

// 置換で書くセル(rows の index・列・値)。
export type FindReplaceWrite<T> = { sourceIndex: number; column: GridColumn<T>; value: unknown };

// 書くセルを rows へ当てた次の rows です(行は 1 回だけ写す。値が今と同じ書き込みは捨て、1 つも変わらなければ rows をそのまま返す)。
export const applyFindReplaceWrites = <T,>(rows: readonly T[], writes: readonly FindReplaceWrite<T>[]): T[] => {
  const byRow = new Map<number, FindReplaceWrite<T>[]>();
  for (const write of writes) {
    const row = rows[write.sourceIndex];
    if (row === undefined || Object.is(getCellValue(row, write.column), write.value)) {
      continue;
    }
    const list = byRow.get(write.sourceIndex);
    if (list) {
      list.push(write);
    } else {
      byRow.set(write.sourceIndex, [write]);
    }
  }
  if (byRow.size === 0) {
    return rows as T[];
  }
  const next = [...rows];
  for (const [sourceIndex, list] of byRow) {
    const draft = createCellWriteDraft(next[sourceIndex] as T);
    for (const write of list) {
      writeCellValue(draft, write.column, write.value);
    }
    next[sourceIndex] = draft.row;
  }
  return next;
};