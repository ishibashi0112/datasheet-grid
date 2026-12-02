import type { GridColumn } from '../model/gridTypes.unbound';
import { editorKindOf, hasRowEditor, resolveColumnEditor } from './columnEditor';
import { resolveCellParser } from './editorValues';
import { formatCellClipboardText } from './selectLabels';

// 追加(1.11.0 / レビュー EA-9): 配列(複数選択の値)と Date は写す先ごとに写します(同じ実体を複数の行で共有すると、1 つの行の
//   値を書き換えたときにほかの行も変わる)。
export const copyCellValue = (value: unknown): unknown =>
  Array.isArray(value) ? value.slice() : value instanceof Date ? new Date(value.getTime()) : value;

export type CellValueTransferEnd<T> = { column: GridColumn<T>; row: T | undefined };

// 写す元と写す先で、行ごとのエディタの種類が違うか(どちらの列にも editorForRow が無ければ違わない = 1.10 と同じく値のまま)。
export const isEditorKindChange = <T,>(source: CellValueTransferEnd<T>, target: CellValueTransferEnd<T>): boolean =>
  (hasRowEditor(source.column) || hasRowEditor(target.column)) &&
  editorKindOf(resolveColumnEditor(source.column, source.row)) !==
    editorKindOf(resolveColumnEditor(target.column, target.row));

// 追加(1.11.0 の実アプリの点検 ED4-01): あるセルの値をほかのセルへ写すとき(Ctrl+D / Ctrl+R / フィルハンドル / エディタの
//   Ctrl+Enter)の値です。行ごとのエディタ(editorForRow)の列で、写す先のエディタの種類が写す元と違えば(数値の行の 12 を
//   チェックボックスの行へ など)、貼り付けと同じ文字にしてから写す先の行のパーサで読みます(型の違う値をそのまま書かない)。
//   種類が同じとき・どちらの列にも editorForRow が無いときは値のまま(配列と Date は写し)。
export const transferCellValue = <T,>(
  value: unknown,
  source: CellValueTransferEnd<T>,
  target: CellValueTransferEnd<T>,
  separator?: string,
): unknown => {
  if (target.row === undefined || !isEditorKindChange(source, target)) {
    return copyCellValue(value);
  }
  const text = formatCellClipboardText(source.column, value, source.row, separator);
  return resolveCellParser(target.column, separator)(text, target.row);
};