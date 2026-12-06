import type {
  CanEditCellContext,
  GridColumn,
  RowModel,
  SpreadsheetGridProps,
} from '../model/gridTypes.unbound';

type EditPermissionProps<T> = Pick<SpreadsheetGridProps<T>, 'readOnly' | 'canEditCell'>;

// グリッド全体 / 列の静的な条件(canEditCell より前に判定し、false ならコールバックを呼びません)。
// 変更(Solid 版の速さ): グリッドの readOnly と列だけで判定する形も公開します(Solid 版のセルは、これが false のときは
//   行や位置を読まずに読み取り専用と決める。行や位置を読むと、それが変わるたびにセルの属性を計算し直すため)。
export const isColumnEditable = <T,>(readOnly: boolean | undefined, column: GridColumn<T>): boolean =>
  !readOnly && !column.readOnly && column.editable !== false;
const isEditableByProps = <T,>(props: EditPermissionProps<T>, column: GridColumn<T>): boolean =>
  isColumnEditable(props.readOnly, column);

// 追加: Grid 全体 / 列 / セル単位の条件をまとめて編集可否を判定します。
// 変更(audit RD-4): rowIndex はビュー行 index。canEditCell へは第 5 引数 context(元 rows の index / rowKey)も
//   渡します。context 未指定は後方互換のため rowIndex を流用します(グリッド内部の呼び出しは常に渡します)。
export const isCellEditable = <T,>(
  props: EditPermissionProps<T>,
  rowIndex: number,
  colIndex: number,
  row: T,
  column: GridColumn<T>,
  context?: CanEditCellContext,
): boolean => {
  if (!isEditableByProps(props, column)) {
    return false;
  }

  if (props.canEditCell) {
    return props.canEditCell(
      rowIndex,
      colIndex,
      row,
      column,
      context ?? { sourceRowIndex: rowIndex, rowKey: rowIndex },
    );
  }

  return true;
};

// 追加(audit RD-4): ビュー行 index から canEditCell の context を解決します(行が実在する index で呼ぶこと。
//   rowKeyGetter が row を読む実装だと、未ロード / 範囲外の index で throw し得るため)。
// 変更(1.10.0 / 入力行): 入力行(rows にまだ無い行)の sourceRowIndex は -1 です。
export const resolveCanEditCellContext = <T,>(
  rowModel: Pick<RowModel<T>, 'getSourceIndex' | 'getRowKey' | 'newRow'>,
  viewIndex: number,
): CanEditCellContext => ({
  sourceRowIndex: rowModel.getSourceIndex(viewIndex) ?? (rowModel.newRow?.index === viewIndex ? -1 : viewIndex),
  rowKey: rowModel.getRowKey(viewIndex) ?? viewIndex,
});

// 追加(audit RD-4): ビュー行 index で編集可否を判定します(context は canEditCell があるときだけ rowModel から解決)。
export const isViewCellEditable = <T,>(
  props: EditPermissionProps<T>,
  rowModel: Pick<RowModel<T>, 'getSourceIndex' | 'getRowKey' | 'newRow' | 'pageStart'>,
  viewIndex: number,
  colIndex: number,
  row: T,
  column: GridColumn<T>,
): boolean => {
  if (!isEditableByProps(props, column)) {
    return false;
  }
  if (!props.canEditCell) {
    return true;
  }
  // 変更(1.15.0 / ページ送り): 利用側へ渡す行の番号は全ページの通し番号(ページの中の番号 + ページの先頭の行)。
  return props.canEditCell(
    viewIndex + (rowModel.pageStart ?? 0),
    colIndex,
    row,
    column,
    resolveCanEditCellContext(rowModel, viewIndex),
  );
};

// 追加: 列定義からセル値を取り出します。getValue 未指定時は key ベースで取得します。
export const getCellValue = <T,>(row: T, column: GridColumn<T>): unknown => {
  if (column.getValue) {
    return column.getValue(row);
  }

  return (row as Record<string, unknown>)[column.key];
};

// 型だけの宣言です(ブラウザに process は無く、利用側のバンドラが process.env.NODE_ENV を文字列へ置き換える)。
declare const process: { env: { NODE_ENV?: string } };

const warnedComputedColumns = new Set<string>();

// 追加(dogfood DD-05): getValue だけの列(計算列)へ書き込むと、行に無いプロパティ row[key] が足され、表示は getValue の
//   ままで変わりません。編集させない / setValue を渡す、のどちらかに気づけるよう、開発時だけ列ごとに 1 回知らせます。
//   行に key のプロパティが既にある列(getValue で読み方だけ変えている列)は、key へ書くのが意図どおりなので知らせません。
const warnComputedColumnWrite = (row: unknown, key: string): void => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  if (warnedComputedColumns.has(key) || typeof row !== 'object' || row === null || Object.hasOwn(row, key)) {
    return;
  }
  warnedComputedColumns.add(key);
  console.warn(
    `[spreadsheet-grid] 列 \`${key}\` は getValue だけで setValue が無いため、書き込んだ値は行に新しいプロパティ ` +
      `\`${key}\` として足され、表示(getValue)は変わりません。編集させないなら \`editable: false\`、` +
      '書き戻すなら `setValue` を渡してください。\n' +
      `[spreadsheet-grid] Column \`${key}\` has getValue but no setValue, so a written value is added to the row as a new property ` +
      `\`${key}\` and the display (getValue) does not change. Pass \`editable: false\` to prevent editing, or \`setValue\` to write the value back.`,
  );
};

// 追加: 列定義を使ってセル値を書き換えます。setValue 未指定時は key ベース shallow copy を行います。
export const setCellValue = <T,>(
  row: T,
  column: GridColumn<T>,
  value: unknown,
): T => {
  if (column.setValue) {
    return column.setValue(row, value);
  }
  if (column.getValue) {
    warnComputedColumnWrite(row, column.key);
  }

  return {
    ...(row as Record<string, unknown>),
    [column.key]: value,
  } as T;
};

// 追加(1.8.0 の実アプリでの点検 C6-01 / C6-07): 1 行の複数の列へ続けて書くときの下書きです。setCellValue を列ごとに呼ぶと、
//   書くたびに行全体を写すので「書く列の数 × 行の幅」かかります(200 列の行の 20 列で、getChanges() の original が 1 秒)。
//   key で書く列は行を 1 回だけ写して書き足し、setValue の列(と getValue だけの列)は setCellValue を通します(写しは利用側の
//   関数が作るので、続く key の列は写し直す)。owned = row が自分で作った写し(書き足してよい)。
export type CellWriteDraft<T> = { row: T; owned: boolean };

export const createCellWriteDraft = <T,>(row: T): CellWriteDraft<T> => ({ row, owned: false });

export const writeCellValue = <T,>(draft: CellWriteDraft<T>, column: GridColumn<T>, value: unknown): void => {
  if (column.setValue || column.getValue) {
    draft.row = setCellValue(draft.row, column, value);
    draft.owned = false;
    return;
  }
  if (!draft.owned) {
    draft.row = { ...(draft.row as Record<string, unknown>) } as T;
    draft.owned = true;
  }
  (draft.row as Record<string, unknown>)[column.key] = value;
};