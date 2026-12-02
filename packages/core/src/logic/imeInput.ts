// 追加(G-2): IME オンのままの直接入力(imeDirectInput)の判定です(React 非依存の純関数)。
//   入力受けで IME の変換が始まったとき、アクティブセルへそのまま入力(変換確定後に編集を開始)してよいかを決めます。
//   対象は text エディタ(editor 未指定 / type 'text')と number エディタ、`imeDirectInput: true` の custom エディタの編集可能な
//   データセルだけです(1.7.0 から検索できる select の列も)。それ以外の select / date / checkbox / それ以外の custom の列、グループ行 / ラベル行 / 未ロード行、合成列(展開トグル・行ドラッグハンドル・自動
//   グループ列)では入力しません(変換は捨てる = 従来どおり何も入らない)。
// 変更(全角数値): number エディタの列を対象に加えました(従来は変換を捨てていた)。確定した文字列は全角の数字・
//   符号・小数点・3 桁区切りを半角へ直し、数値として読めるときだけ編集を始めます(resolveImeEditText。かな / 漢字
//   など数値でない変換は捨てる)。
import type { CellCoord, GridColumn, RowModel, SpreadsheetGridProps } from '../model/gridTypes.unbound';
import { isSyntheticColumnKey } from './detailRow';
import { isNumberInputPrefix, normalizeNumberText, toNumberInputText } from './editorValues';
import { isColumnEditable, isViewCellEditable } from '../utils/permissions';
import { peekEditRow, resolveEditRow } from './newRow';
import { hasRowEditor, isDateTimeEditor, resolveColumnEditor } from './columnEditor';
import type { GridColumnEditor } from '../model/gridTypes.unbound';
import { isSearchSelectEditor } from './selectEditorState';
import { isMultiSelectEditor } from './multiSelect';

export type ImeEditTargetContext<T> = {
  rowModel: RowModel<T>;
  // 論理列 index 空間(視覚順)の列。
  columns: readonly GridColumn<T>[];
  readOnly: boolean;
  canEditCell: SpreadsheetGridProps<T>['canEditCell'];
};

export const canStartImeEdit = <T,>(ctx: ImeEditTargetContext<T>, cell: CellCoord): boolean => {
  const { rowModel, columns, readOnly, canEditCell } = ctx;
  if (cell.row < 0 || cell.row >= rowModel.getRowCount()) {
    return false;
  }
  if (rowModel.getGroupRow?.(cell.row) || rowModel.getLabelRow?.(cell.row)) {
    return false;
  }
  const column = columns[cell.col];
  if (!column || isSyntheticColumnKey(column.key)) {
    return false;
  }
  // 変更(1.2.0 / 2026-11-09 実アプリの総点検 F-06): custom エディタは `imeDirectInput: true` を付けた列だけ入力します(確定した
  //   文字は ctx.initialText へ。付けない列は従来どおり捨てる)。
  // 追加(1.7.0 / 検索できる選択エディタ): 検索できる select の列も入力します(確定した文字で絞った一覧から開く)。
  // 変更(1.11.0 / 行ごとのエディタ): editorForRow のある列は、行を読んでからその行のエディタで決めます。
  if (!hasRowEditor(column) && !acceptsImeInput(resolveColumnEditor(column, undefined))) {
    return false;
  }
  // 変更(1.10.0 / 入力行): 入力行は下書きの行(無ければ createRow で作った行)で決めます。
  const row = resolveEditRow(rowModel, cell.row, isColumnEditable(readOnly, column));
  if (!row || !acceptsImeInput(resolveColumnEditor(column, row))) {
    return false;
  }
  return isViewCellEditable({ readOnly, canEditCell }, rowModel, cell.row, cell.col, row, column);
};

// IME の変換を受けるエディタか(text / number / imeDirectInput: true の custom / 検索できる select / 複数選択 / 時刻・日時・カレンダーの日付)。
// 変更(1.11.0 / 複数選択): 複数選択の列も入力します(確定した文字で候補を探して開く)。
// 変更(1.11.0): 時刻・日時・カレンダーの日付の列も入力します(確定した「１２／５」「９時」を読む。機能が無い構成の time / datetime は
//   文字の入力欄、calendar の date はブラウザの日付の入力欄の文字の欄で開く)。
const acceptsImeInput = <T,>(editor: GridColumnEditor<T> | undefined): boolean =>
  editor === undefined ||
  editor.type === 'text' ||
  editor.type === 'number' ||
  (editor.type === 'custom' && editor.imeDirectInput === true) ||
  isSearchSelectEditor(editor) ||
  isMultiSelectEditor(editor) ||
  isDateTimeEditor(editor);

// 追加(全角数値): 確定した文字列から編集の初期値を決めます(null = 変換を捨てる)。text エディタの列はそのまま、
//   number エディタの列は半角の数値表記へ直し(「１２．５」→ "12.5" / 「ー５」→ "-5" / 「１，２３４」→ "1234")、
//   数値として読めなければ null です。
// 変更(数値の打ち始め): 数値の書き始め(「ー」「－」「。」だけの確定)は半角の "-" / "." にして編集を始めます(キーの
//   「-」「.」で始めたときと同じ。続けて打った数字と合わせて数値になる)。
// 変更(1.11.0 / 行ごとのエディタ): rowModel を渡すと、editorForRow のある列もその行のエディタで決めます。
export const resolveImeEditText = <T,>(
  columns: readonly GridColumn<T>[],
  cell: CellCoord,
  text: string,
  rowModel?: Pick<RowModel<T>, 'getRow' | 'newRow'>,
): string | null => {
  const column = columns[cell.col];
  const row = column !== undefined && rowModel !== undefined && hasRowEditor(column) ? peekEditRow(rowModel, cell.row) : undefined;
  if (column !== undefined && resolveColumnEditor(column, row)?.type === 'number') {
    const prefix = normalizeNumberText(text);
    return toNumberInputText(text) ?? (isNumberInputPrefix(prefix) ? prefix : null);
  }
  return text;
};