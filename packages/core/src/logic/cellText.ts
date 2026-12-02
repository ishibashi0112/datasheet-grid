// 追加(1.11.0 / 時刻と日時のエディタ): 既定のセルの文字です(列の valueFormatter が無いとき)。datetime のエディタの値は
//   'YYYY-MM-DD HH:mm'(T を空白に)、ほかは値の文字(null / undefined は '')。セルの表示・検索・列幅の自動調整・変化の光り・
//   フィルハンドルの見本・行ドラッグの名前・変更の追跡の説明・グループの名前が同じ文字を使います。
//   エディタは editorForRow があれば行で決めます(行が無ければ列の editor)。
import type { GridColumn, GridColumnEditor } from '../model/gridTypes.unbound';
//   変更(1.11.0 / 複数選択): 複数選択の select の値は、候補の名前を区切り(localeText の multiSelectSeparator。渡さなければ
//   既定の「、」)でつないだ文字(logic/multiSelect)。
import { resolveColumnEditor } from './columnEditor';
import { formatDateTimeText } from './dateTimeValues';
import { formatMultiSelectCellText } from './multiSelect';

// エディタの種類で決まる値の文字(valueFormatter を見ない)。
export const formatEditorValueText = <T,>(
  editor: GridColumnEditor<T> | undefined,
  value: unknown,
  row?: T,
  separator?: string,
): string =>
  (editor?.type === 'datetime'
    ? formatDateTimeText(value, editor.defaultTime)
    : editor?.type === 'select'
      ? formatMultiSelectCellText(editor, value, row, separator, 'display')
      : undefined) ?? String(value ?? '');

// セルの文字(valueFormatter があればその返り値)。
export const formatCellText = <T,>(column: GridColumn<T>, value: unknown, row: T | undefined, separator?: string): string =>
  column.valueFormatter
    ? column.valueFormatter({ value, row: row as T, column })
    : formatEditorValueText(resolveColumnEditor(column, row), value, row, separator);
