// 追加(1.14.0 / エージェントの道具): 命令的 API の setCellValues(行のキー × 列のキーでセルの値をまとめて書く)の、1 セルの
//   決まりです(React 非依存)。書き込みの規則は貼り付けと置換に合わせます。
//   - 書けないセル(グリッドの readOnly・列の readOnly / editable・canEditCell・計算列)は readOnly。
//   - 文字列は貼り付けと同じく列のパーサで読む。null / undefined は空の文字(Delete と同じ = 空の文字の貼り付け)。
//   - 文字列でない値(別視点のレビュー H-1): 組み込みのエディタの列(エディタの無い列 = text を含む)では、打った文字として読む
//     (数・真偽は String() にして列のパーサへ。42 を text の列へ書くと '42'、true を数の列へ書くと数でない文字 = 検査の印)。
//     ただし数の列の有限の数はそのまま、配列は区切り(localeText の multiSelectSeparator)でつないだ文字、Date などの
//     オブジェクトはそのまま(利用側が型の付いた値を渡す経路)。custom エディタの列はそのまま(ctx.commit と同じ)。
//     これまでは文字列でない値をいつもそのまま書いていて、AI が JSON の数を text の列へ送ると数の値が入っていた。
//   - select の列は候補の値か名前(前後の空白を除く)に合う値だけ。候補に無い値は notOption(allowFreeText の列は書く。
//     parseClipboardValue のある列はその結果)。loadOptions の列は候補を手元で引けないので、列定義の候補に無い値は
//     値としてそのまま書く(別視点のレビュー M-6。これまではすべて notOption だった)。複数選択は値の配列か、区切りでつないだ文字。
//   - 入力の検査(validationMode: 'reject')で断られる値は invalid、今と同じ値は unchanged。'mark' の列で検査に掛かる値は
//     書いて、そのメッセージを invalidMessage で返す(結果の marked。別視点のレビュー M-5)。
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
import { decideCellWrite, getInvalidMessage, hasCellValidation, type ValidationLocaleText } from './validation';

export type CellValueWriteDecision =
  // invalidMessage: 書くが、入力の検査('mark')に掛かる値のメッセージ。
  | { action: 'write'; value: unknown; invalidMessage?: string | undefined }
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

const DEFAULT_SEPARATOR = '、';

// 文字列でない値を、打った文字にします(配列は区切りでつなぐ)。
const toTypedText = (value: unknown, separator: string | undefined): string =>
  Array.isArray(value) ? value.map(toText).join(separator ?? DEFAULT_SEPARATOR) : toText(value);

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
  // loadOptions の列は候補をサーバーが持つので、列定義の候補に無い値もそのまま書きます(M-6)。
  const freeText = editor.allowFreeText === true || editor.loadOptions !== undefined;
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
  // 1 つの値の配列は、その値として読みます(AI が単一選択の列へ ["東京"] と送る)。
  const text = Array.isArray(value) && value.length === 1 ? toText(value[0]) : toTypedText(value, separator);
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

// 文字列でない値をそのまま書くか(H-1)。custom エディタの列・数の列の有限の数・配列でないオブジェクト(Date など)。
const keepsTypedValue = (editor: { type?: unknown } | undefined, value: unknown): boolean => {
  if (editor?.type === 'custom') {
    return true;
  }
  if (typeof value === 'number') {
    return editor?.type === 'number' && Number.isFinite(value);
  }
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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
  } else if (keepsTypedValue(editor, params.value)) {
    nextValue = params.value;
  } else {
    nextValue = resolveCellParser(column, separator)(toTypedText(params.value, separator), row);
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
  // 'mark' の列: 書いて、検査に掛かればメッセージを添えます(画面ではセルに印が付く)。
  if ((column.validationMode ?? 'mark') !== 'reject' && hasCellValidation(column)) {
    const message = getInvalidMessage(column, row, nextValue, validationTexts);
    if (message !== null) {
      return { action: 'write', value: nextValue, invalidMessage: message };
    }
  }
  return { action: 'write', value: nextValue };
};