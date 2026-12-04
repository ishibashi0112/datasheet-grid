// 追加(1.14.0 / エージェントの道具): 命令的 API の setCellValues(行のキー × 列のキーでセルの値をまとめて書く)の、1 セルの
//   決まりです(React 非依存)。書き込みの規則は貼り付けと置換に合わせます。
//   - 書けないセル(グリッドの readOnly・列の readOnly / editable・canEditCell・計算列)は readOnly。
//   - 文字列は貼り付けと同じく列のパーサで読む。文字列でない値はそのまま(カスタムエディタの ctx.commit と同じ)。null / undefined は
//     空の文字(Delete と同じ = 空の文字の貼り付け)。
//   - select の列は候補の値か名前(前後の空白を除く)に合う値だけ。候補に無い値は notOption(allowFreeText の列は書く。
//     parseClipboardValue のある列はその結果)。複数選択は値の配列か、区切りでつないだ文字。
//   - 入力の検査(validationMode: 'reject')で断られる値は invalid、今と同じ値は unchanged。
import type { GridCellValueSkipReason } from '../model/gridTypes.core';
import type { GridColumn, GridSelectEditorOption } from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
import { resolveColumnEditor } from './columnEditor';
import { resolveCellParser } from './editorValues';
import {
  isMultiSelectEditor,
  isSameMultiSelectValue,
  orderMultiSelectValues,
  resolveSelectEditorOptions,
  toMultiSelectValues,
} from './multiSelect';
import { decideCellWrite, type ValidationLocaleText } from './validation';

export type CellValueWriteDecision =
  | { action: 'write'; value: unknown }
  | { action: 'skip'; reason: Exclude<GridCellValueSkipReason, 'notShown' | 'noColumn'>; message?: string | undefined };

export type ResolveCellValueWriteParams<T> = {
  column: GridColumn<T>;
  row: T;
  value: unknown;
  // このセルへ書けるか(グリッドの readOnly・列の readOnly / editable・canEditCell)。
  editable: boolean;
  validationTexts?: ValidationLocaleText | undefined;
};

// 計算列(getValue だけで setValue の無い列。書いても表示が変わらない)。
const isComputedColumn = <T,>(column: GridColumn<T>): boolean =>
  column.getValue !== undefined && column.setValue === undefined;

const toText = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

// 候補の値か名前(前後の空白を除く)で引きます(値が先)。
const matchOption = (options: readonly GridSelectEditorOption[], text: string): string | undefined => {
  const byValue = options.find((option) => option.value === text);
  if (byValue) {
    return byValue.value;
  }
  const trimmed = text.trim();
  return trimmed === '' ? undefined : options.find((option) => option.label.trim() === trimmed)?.value;
};

type SelectEditor<T> = Extract<NonNullable<GridColumn<T>['editor']>, { type: 'select' }>;

// select の列の値を決めます(書けなければ null)。
const resolveSelectValue = <T,>(
  column: GridColumn<T>,
  editor: SelectEditor<T>,
  row: T,
  value: unknown,
  separator: string | undefined,
): { value: unknown } | null => {
  const options = resolveSelectEditorOptions(editor, row);
  const freeText = editor.allowFreeText === true;
  if (isMultiSelectEditor(editor)) {
    // 配列はそのまま、文字は区切りで分けて(列のパーサ = 貼り付けと同じ)、それ以外は 1 つの値として読みます。
    const raw =
      Array.isArray(value)
        ? value.map(toText)
        : typeof value === 'string'
          ? toMultiSelectValues(resolveCellParser(column, separator)(value, row))
          : toMultiSelectValues(value);
    const picked: string[] = [];
    for (const item of raw) {
      if (item.trim() === '') {
        continue;
      }
      const hit = matchOption(options, item);
      if (hit !== undefined) {
        picked.push(hit);
      } else if (freeText) {
        picked.push(item);
      } else {
        return null;
      }
    }
    return { value: orderMultiSelectValues(picked, options) };
  }
  const text = toText(value);
  if (text.trim() === '') {
    return { value: resolveCellParser(column, separator)('', row) };
  }
  if (column.parseClipboardValue) {
    return { value: column.parseClipboardValue(text, row) };
  }
  const hit = matchOption(options, text);
  if (hit !== undefined) {
    return { value: hit };
  }
  return freeText ? { value: text } : null;
};

/** setCellValues の 1 セル: 書く値か、書かない理由を決めます。 */
export const resolveCellValueWrite = <T,>(params: ResolveCellValueWriteParams<T>): CellValueWriteDecision => {
  const { column, row, editable, validationTexts } = params;
  if (!editable || isComputedColumn(column)) {
    return { action: 'skip', reason: 'readOnly' };
  }
  const separator = validationTexts?.multiSelectSeparator;
  const editor = resolveColumnEditor(column, row);
  let nextValue: unknown;
  if (editor?.type === 'select') {
    const resolved = resolveSelectValue(column, editor, row, params.value, separator);
    if (resolved === null) {
      return { action: 'skip', reason: 'notOption' };
    }
    nextValue = resolved.value;
  } else if (params.value === null || params.value === undefined || typeof params.value === 'string') {
    nextValue = resolveCellParser(column, separator)(toText(params.value), row);
  } else {
    nextValue = params.value;
  }
  const current = getCellValue(row, column);
  const unchanged = isMultiSelectEditor(editor)
    ? isSameMultiSelectValue(current, nextValue)
    : Object.is(current, nextValue);
  if (unchanged) {
    return { action: 'skip', reason: 'unchanged' };
  }
  const decision = decideCellWrite(column, row, nextValue, validationTexts);
  if (decision.action === 'reject') {
    return { action: 'skip', reason: 'invalid', message: decision.message };
  }
  return { action: 'write', value: nextValue };
};