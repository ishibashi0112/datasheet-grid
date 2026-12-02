// 追加(1.7.0 / 検索できる選択エディタ): select エディタの fillRow(候補を選んだとき、ほかの項目も同じ 1 回の編集で書く)の
//   書く項目を決めます(core controllers/editController の確定が使う)。
//   - fillRow が返した項目を行へそのまま重ねます(列の setValue は通さない。返すのは行の項目の名前と値)。
//   - 編集しているこの列の項目は、選んだ候補の値が勝つので外します。
//   - `validationMode: 'reject'` の列の項目で検査を通らない値は書きません(列ごとに飛ばす。貼り付けと同じ)。検査の row は
//     選ぶ前の行です。
//   - 今の行と同じ値の項目は書きません(変わらない項目を書き戻しの changes に入れない)。
//   - 値が変わらない確定・打った文字の確定(候補が無い)・貼り付け・フィルでは呼びません(呼ぶ側が option を渡さない)。
import type { GridColumn, GridRowKey, GridSelectEditorOption } from '../model/gridTypes.unbound';
import { decideCellWrite, type ValidationLocaleText } from './validation';
import { resolveColumnEditor } from './columnEditor';

export const resolveSelectFillRow = <T,>(
  column: GridColumn<T>,
  row: T,
  rowKey: GridRowKey,
  option: GridSelectEditorOption | undefined,
  columns: readonly GridColumn<T>[],
  texts?: ValidationLocaleText,
): Record<string, unknown> | null => {
  // 変更(1.11.0 / 行ごとのエディタ): editor はその行(選ぶ前の行)で解決します。
  const editor = resolveColumnEditor(column, row);
  if (option === undefined || editor?.type !== 'select' || editor.fillRow === undefined) {
    return null;
  }
  const patch = editor.fillRow(option, { row, rowKey }) as unknown;
  if (typeof patch !== 'object' || patch === null) {
    return null;
  }
  let out: Record<string, unknown> | null = null;
  for (const key of Object.keys(patch)) {
    if (key === column.key) {
      continue;
    }
    const value = (patch as Record<string, unknown>)[key];
    // 今と同じ値は書きません(セルの確定と同じく、変わらない項目を書き戻しの changes と保存の印に入れない。1.7.0 の実アプリの点検 S2-05)。
    if (Object.is((row as Record<string, unknown> | null)?.[key], value)) {
      continue;
    }
    const target = columns.find((candidate) => candidate.key === key);
    if (target !== undefined && decideCellWrite(target, row, value, texts).action === 'reject') {
      continue;
    }
    (out ??= {})[key] = value;
  }
  return out;
};

// fillRow の項目を書くための列(行の項目へそのまま書く = setValue / getValue を持たない列)。serverSide の書き戻しは列ごとの
//   変更で渡すため。
export const toFillRowColumn = <T,>(key: string): GridColumn<T> => ({ key, title: key }) as GridColumn<T>;