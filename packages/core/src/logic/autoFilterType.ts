// 追加(1.17.0 / 見出しのフィルター欄): filterType: 'auto' の列の種類を決める所です(React 版・Solid 版のフィルター画面と見出しの
//   フィルター欄が 1 つを共有し、どちらで先に決めても同じ種類になる)。
//   優先順位: 掛かっている記述子の kind > 控え > 列の editor / 値の見本(logic/inferFilterType)。材料が無かった回(行がまだ無い
//   など。conclusive = false)は控えず、次に決め直します(欄は text として描き、行が来たら決め直す)。
import type { ColumnFilterUiType, ColumnFilterValue, GridColumn } from '../model/gridTypes.unbound';
import { inferColumnFilterType } from './inferFilterType';
import { resolveStaticColumnEditor } from './columnEditor';
import { getCellValue } from '../utils/permissions';

export type AutoColumnFilterTypeInputs<T> = {
  columnFilters: Readonly<Record<string, ColumnFilterValue>>;
  isServerSide: boolean;
  rows: readonly T[];
  isLabelRow?: ((row: T, index: number) => boolean) | undefined;
};

export type AutoColumnFilterTypeResolver<T> = (column: GridColumn<T>, inputs: AutoColumnFilterTypeInputs<T>) => ColumnFilterUiType;

export const createAutoColumnFilterTypeResolver = <T,>(): AutoColumnFilterTypeResolver<T> => {
  // 列キー → 決めた種類。
  const cache = new Map<string, ColumnFilterUiType>();
  return (column, { columnFilters, isServerSide, rows, isLabelRow }) => {
    // 「掛かっている記述子が先」は applyState で戻した状態(フィルター画面を一度も開いていない列に条件がある)でも画面と記述子を
    //   そろえるためです。
    const currentValue = columnFilters[column.key];
    if (
      currentValue?.kind === 'numberSet' ||
      currentValue?.kind === 'textSet' ||
      currentValue?.kind === 'dateSet' ||
      currentValue?.kind === 'text'
    ) {
      return currentValue.kind;
    }
    const cached = cache.get(column.key);
    if (cached) {
      return cached;
    }
    const result = inferColumnFilterType({
      // 行の無い所なので、列の editor で推定します(editorForRow は見ない)。
      editorType: resolveStaticColumnEditor(column)?.type,
      isServerSide,
      rowCount: rows.length,
      // ラベル行は空として数えます(見出しの文字で数値の列が文字の列に推定されないように)。
      getRawValueAt: (index) => {
        const row = rows[index];
        return isLabelRow && row !== undefined && isLabelRow(row, index) ? undefined : getCellValue(row, column);
      },
    });
    if (result.conclusive) {
      cache.set(column.key, result.filterType);
    }
    return result.filterType;
  };
};