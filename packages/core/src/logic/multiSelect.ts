// 追加(1.11.0 / 複数選択): select エディタの `multiple: true`(値は候補の value の配列 = string[])の値の扱いです。エディタの部品
//   (multiSelect の機能)が無い構成でも、貼り付け・コピー・CSV・検索・フィルターで同じ形にするため本体に置きます。
//   - 値の形: 何も選んでいなければ []。null / undefined / '' は [] として扱い、配列でない値 1 つは [その文字]。配列の中の順番は
//     候補(options)の並びの順にそろえ、候補に無い値は後ろに元の順で残します(黙って消さない)。同じ値は 1 つにします。
//   - 文字: 画面・検索は候補の label を区切り(localeText の multiSelectSeparator。既定「、」、英語「, 」)でつなぎ、コピー・CSV・
//     エクスポートは値をつなぎます(`clipboard: 'label'` の列は label)。候補に無い値はその値の文字です。
//   - 貼り付け: 区切り(「、」「,」「，」と、localeText の区切り)で分けて候補に当てます(値か label。`clipboard: 'label'` の列は
//     label を先に見る)。文字全体が候補 1 つの label / 値と同じならその候補(label に区切りの文字が入っていても分けない)。
//     当たらない文字はその文字のまま値に入れます(1 つ選ぶ select の貼り付けと同じく、生のまま)。
//   - 比べ方: 配列は Object.is では毎回違う値なので、何も変えない確定・変更の追跡・変化の光りは、複数選択の列だけ中身(集合)で
//     比べます(並びの違いだけは同じ)。
import type { GridColumn, GridColumnEditor, GridSelectEditorOption } from '../model/gridTypes.unbound';
import { hasRowEditor, resolveColumnEditor, resolveStaticColumnEditor } from './columnEditor';

export const DEFAULT_MULTI_SELECT_SEPARATOR = '、';
// エディタの一覧で見せる候補の行の数(下に操作の案内の 1 行を足して、ほかの select の一覧と同じ 8 行の高さ)。
export const MULTI_SELECT_VISIBLE_ROWS = 7;

const EMPTY_VALUES: readonly string[] = [];
const EMPTY_OPTIONS: readonly GridSelectEditorOption[] = [];
const EMPTY_KEY: readonly string[] = [''];

type SelectEditor<T> = Extract<GridColumnEditor<T>, { type: 'select' }>;

/**
 * 複数選択の select エディタか(1.11.0 から)。
 */
export const isMultiSelectEditor = <E extends { type?: unknown }>(editor: E | undefined): boolean =>
  editor?.type === 'select' && (editor as { multiple?: unknown }).multiple === true;

// この列のどこかの行で複数選択になりうるか(editorForRow のある列は true)。行を読む前の早い判定に使います。
export const mayBeMultiSelectColumn = <T,>(column: GridColumn<T>): boolean =>
  hasRowEditor(column) || isMultiSelectEditor(resolveStaticColumnEditor(column));

// この行のこの列が複数選択か(editorForRow はその行で決める。行が無ければ列の editor)。
export const isMultiSelectCell = <T,>(column: GridColumn<T>, row: T | undefined): boolean =>
  isMultiSelectEditor(resolveColumnEditor(column, row));

// select エディタの候補(行に依る候補は行が無ければ [])。
export const resolveSelectEditorOptions = <T,>(
  editor: SelectEditor<T>,
  row: T | undefined,
): readonly GridSelectEditorOption[] => {
  if (typeof editor.options !== 'function') {
    return Array.isArray(editor.options) ? editor.options : EMPTY_OPTIONS;
  }
  if (row === undefined) {
    return EMPTY_OPTIONS;
  }
  const options = editor.options(row);
  return Array.isArray(options) ? options : EMPTY_OPTIONS;
};

/**
 * 複数選択の値を文字の配列へ(1.11.0 から)。null / undefined / '' は []、配列は要素を文字へ(null / undefined / '' の要素は
 * 外す)、配列でない値 1 つは [その文字]。中身がすでに空でない文字だけの配列は、その配列をそのまま返す。
 */
export const toMultiSelectValues = (value: unknown): readonly string[] => {
  if (value === null || value === undefined || value === '') {
    return EMPTY_VALUES;
  }
  if (!Array.isArray(value)) {
    return [String(value)];
  }
  let clean = true;
  for (const item of value) {
    if (typeof item !== 'string' || item === '') {
      clean = false;
      break;
    }
  }
  if (clean) {
    return value as readonly string[];
  }
  const out: string[] = [];
  for (const item of value) {
    if (item !== null && item !== undefined && item !== '') {
      out.push(String(item));
    }
  }
  return out;
};

type OptionLookup = {
  size: number;
  indexByValue: Map<string, number>;
  labelByValue: Map<string, string>;
  // 前後の空白を外した label → 値(空の label は入れない)。
  valueByLabel: Map<string, string>;
  // 区切りの形(正規表現の source)→ 候補がまたがる区切りの数 + 1(maxOptionSpan)。
  spans?: Map<string, number>;
};

// 候補の配列ごとの表(同じ配列なら作り直さない。後から候補を足した = 数が変わったときは作り直す。同じ値 / label が 2 つあれば先の候補)。
const lookups = /* @__PURE__ */ new WeakMap<readonly GridSelectEditorOption[], OptionLookup>();

const lookupOf = (options: readonly GridSelectEditorOption[]): OptionLookup => {
  let lookup = lookups.get(options);
  if (!lookup || lookup.size !== options.length) {
    lookup = { size: options.length, indexByValue: new Map(), labelByValue: new Map(), valueByLabel: new Map() };
    options.forEach((option, index) => {
      if (!lookup!.indexByValue.has(option.value)) {
        lookup!.indexByValue.set(option.value, index);
        lookup!.labelByValue.set(option.value, option.label);
      }
      const label = option.label.trim();
      if (label !== '' && !lookup!.valueByLabel.has(label)) {
        lookup!.valueByLabel.set(label, option.value);
      }
    });
    lookups.set(options, lookup);
  }
  return lookup;
};

/**
 * 値を候補の並びの順へ(1.11.0 から)。候補に無い値は後ろに元の順で、同じ値は 1 つに。
 */
export const orderMultiSelectValues = (
  values: readonly string[],
  options: readonly GridSelectEditorOption[],
): string[] => {
  const { indexByValue } = lookupOf(options);
  const seen = new Set<string>();
  const known: Array<{ value: string; index: number }> = [];
  const unknown: string[] = [];
  for (const value of values) {
    if (seen.has(value)) {
      continue;
    }
    seen.add(value);
    const index = indexByValue.get(value);
    if (index === undefined) {
      unknown.push(value);
    } else {
      known.push({ value, index });
    }
  }
  known.sort((left, right) => left.index - right.index);
  return [...known.map((entry) => entry.value), ...unknown];
};

/**
 * 2 つの複数選択の値が同じ中身か(1.11.0 から)。並びの違いと null / [] の違いは同じとみなす。
 */
export const isSameMultiSelectValue = (left: unknown, right: unknown): boolean => {
  if (Object.is(left, right)) {
    return true;
  }
  const leftValues = toMultiSelectValues(left);
  const rightValues = toMultiSelectValues(right);
  if (leftValues.length === 0 || rightValues.length === 0) {
    return leftValues.length === rightValues.length;
  }
  const leftSet = new Set(leftValues);
  const rightSet = new Set(rightValues);
  if (leftSet.size !== rightSet.size) {
    return false;
  }
  for (const value of leftSet) {
    if (!rightSet.has(value)) {
      return false;
    }
  }
  return true;
};

// 列のこの行のセルの値が同じか(複数選択のセルは中身、ほかは Object.is)。変更の追跡・変化の光り・何も変えない確定が使います。
// 変更(1.13.0 の実アプリでの点検 RD2-01): Date は時刻で比べます(サーバーの応答や RSC が別のインスタンスに作り直すと、同じ日時でも
//   すべて「変更」になっていた)。
export const isSameCellValue = <T,>(column: GridColumn<T>, row: T | undefined, left: unknown, right: unknown): boolean =>
  Object.is(left, right) ||
  (left instanceof Date && right instanceof Date && Object.is(left.getTime(), right.getTime())) ||
  (isMultiSelectCell(column, row) && isSameMultiSelectValue(left, right));

// 値 1 つの名前(候補に無い / 名前が空なら値の文字)。
export const labelOfMultiSelectValue = (value: string, options: readonly GridSelectEditorOption[]): string => {
  const label = lookupOf(options).labelByValue.get(value);
  return label === undefined || label.trim() === '' ? value : label;
};

/**
 * 複数選択の値の文字(1.11.0 から)。`useLabel` で候補の label(候補に無い値は値の文字)、そうでなければ値を、区切りでつなぐ。
 */
export const formatMultiSelectText = (
  value: unknown,
  options: readonly GridSelectEditorOption[],
  separator: string = DEFAULT_MULTI_SELECT_SEPARATOR,
  useLabel = true,
): string => {
  const values = toMultiSelectValues(value);
  if (values.length === 0) {
    return '';
  }
  const ordered = orderMultiSelectValues(values, options);
  return (useLabel ? ordered.map((item) => labelOfMultiSelectValue(item, options)) : ordered).join(separator);
};

// 追加(1.11.0 / レビュー EB-3): 列フィルターの文字の条件(含む / 等しい / 始まる / 終わる / 空白)で比べる文字です。値ごとの
//   名前と値(名前が値と同じなら 1 つ)。どれかが当たれば残します(値を「,」でつないだ文字と比べていたので、「TypeScript を
//   含む」が 0 件だった)。複数選択のセルでなければ null。
export const resolveMultiSelectConditionTexts = <T,>(
  column: GridColumn<T>,
  value: unknown,
  row: T | undefined,
): string[] | null => {
  const editor = resolveColumnEditor(column, row);
  if (editor?.type !== 'select' || !isMultiSelectEditor(editor)) {
    return null;
  }
  const options = resolveSelectEditorOptions(editor, row);
  const texts: string[] = [];
  for (const item of toMultiSelectValues(value)) {
    const label = labelOfMultiSelectValue(item, options);
    texts.push(item);
    if (label !== item) {
      texts.push(label);
    }
  }
  return texts;
};

// 列のこの行の複数選択のセルの文字(画面・検索・列幅は label、コピー・CSV は `clipboard: 'label'` でなければ値)。複数選択の
//   セルでなければ undefined。
export const formatMultiSelectCellText = <T,>(
  editor: GridColumnEditor<T> | undefined,
  value: unknown,
  row: T | undefined,
  separator: string | undefined,
  purpose: 'display' | 'clipboard',
): string | undefined => {
  if (editor?.type !== 'select' || !isMultiSelectEditor(editor)) {
    return undefined;
  }
  const useLabel = purpose === 'display' || editor.clipboard === 'label';
  return formatMultiSelectText(value, resolveSelectEditorOptions(editor, row), separator, useLabel);
};

// 分ける文字(いつも分ける「、」「,」「，」と、localeText の区切りの前後の空白を外したもの)。
const SPLIT_CHARS = /[、,，]/;

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const splitPattern = (separator: string | undefined): RegExp => {
  const core = separator?.trim();
  return core && core !== '' && !SPLIT_CHARS.test(core) ? new RegExp(`${escapeRegExp(core)}|[、,，]`) : SPLIT_CHARS;
};

// 追加(1.11.0 / レビュー EA-3): 区切りの文字を含む候補(「東京, 本社」など)がいくつの区切りにまたがるか(含む候補が無ければ 1)。
//   候補の表に区切りごとに控えます(貼り付けのセルごとに数え直さない)。
const maxOptionSpan = (options: readonly GridSelectEditorOption[], pattern: RegExp): number => {
  const lookup = lookupOf(options);
  const cached = lookup.spans?.get(pattern.source);
  if (cached !== undefined) {
    return cached;
  }
  let span = 1;
  for (const option of options) {
    for (const text of [option.value, option.label]) {
      if (typeof text === 'string') {
        span = Math.max(span, text.split(pattern).length);
      }
    }
  }
  (lookup.spans ??= new Map()).set(pattern.source, span);
  return span;
};

/**
 * 貼り付けた文字を複数選択の値へ(1.11.0 から)。空(空白だけ)は []。区切りで分けて候補の値か label に当て(`preferLabel` で
 * label を先に見る)、当たらない文字はその文字のまま。文字全体が候補 1 つと同じならその候補。区切りの文字を含む候補は、続く文字を
 * つないだものが当たればその候補。並びは候補の順。
 */
export const parseMultiSelectText = (
  raw: string,
  options: readonly GridSelectEditorOption[],
  separator?: string,
  preferLabel = false,
): string[] => {
  const text = raw.trim();
  if (text === '') {
    return [];
  }
  const { labelByValue, valueByLabel } = lookupOf(options);
  const match = (piece: string): string | undefined => {
    if (preferLabel) {
      return valueByLabel.get(piece) ?? (labelByValue.has(piece) ? piece : undefined);
    }
    return labelByValue.has(piece) ? piece : valueByLabel.get(piece);
  };
  const whole = match(text);
  if (whole !== undefined) {
    return [whole];
  }
  const pattern = splitPattern(separator);
  // 区切りも残して分けます(偶数番目 = 文字、奇数番目 = 区切り)。
  const parts = text.split(new RegExp(`(${pattern.source})`));
  const pieceCount = (parts.length + 1) / 2;
  const maxSpan = maxOptionSpan(options, pattern);
  const values: string[] = [];
  for (let index = 0; index < pieceCount; ) {
    // 変更(1.11.0 / レビュー EA-3): 区切りの文字を含む候補は、続く文字を元の区切りでつないだものが候補に当たれば 1 つにします
    //   (長いものから)。当たらなければ 1 つずつ。
    let taken = 1;
    let matched: string | undefined;
    for (let span = Math.min(maxSpan, pieceCount - index); span >= 2; span -= 1) {
      const joined = parts.slice(index * 2, (index + span) * 2 - 1).join('').trim();
      matched = match(joined);
      if (matched !== undefined) {
        taken = span;
        break;
      }
    }
    if (matched !== undefined) {
      values.push(matched);
    } else {
      const trimmed = parts[index * 2]!.trim();
      if (trimmed !== '') {
        values.push(match(trimmed) ?? trimmed);
      }
    }
    index += taken;
  }
  return orderMultiSelectValues(values, options);
};

// 列のこの行の複数選択の既定のパーサ(複数選択のセルでなければ undefined)。
export const parseMultiSelectCellText = <T,>(
  editor: GridColumnEditor<T> | undefined,
  raw: string,
  row: T | undefined,
  separator: string | undefined,
): string[] | undefined => {
  if (editor?.type !== 'select' || !isMultiSelectEditor(editor)) {
    return undefined;
  }
  return parseMultiSelectText(raw, resolveSelectEditorOptions(editor, row), separator, editor.clipboard === 'label');
};

// 列フィルターの値の一覧を集めるときの候補(複数選択になりうる列だけ。列の editor が複数選択ならその候補(行に依る候補は [])、
//   行ごとのエディタだけの列は [] = 配列を要素ごとに集めるだけ)。
export const resolveMultiSelectFilterOptions = <T,>(
  column: GridColumn<T> | null | undefined,
): readonly GridSelectEditorOption[] | undefined => {
  if (!column || !mayBeMultiSelectColumn(column)) {
    return undefined;
  }
  const editor = resolveStaticColumnEditor(column);
  return editor?.type === 'select' && isMultiSelectEditor(editor) ? resolveSelectEditorOptions(editor, undefined) : EMPTY_OPTIONS;
};

// 列フィルター(値の一覧)の照合のキー: 複数選択の列の配列の値は要素ごと(空の配列は空白 = '')、ほかは値の文字。
export const toFilterMembershipKeys = (value: unknown): readonly string[] | null => {
  if (!Array.isArray(value)) {
    return null;
  }
  const values = toMultiSelectValues(value);
  return values.length === 0 ? EMPTY_KEY : values;
};
// 追加(1.11.0): セルのチップの名前(画面の文字と同じ並び = 候補の順。候補に無い値は値の文字)。複数選択のセルでなければ undefined。
export const resolveMultiSelectChipLabels = <T,>(
  editor: GridColumnEditor<T> | undefined,
  value: unknown,
  row: T | undefined,
): string[] | undefined => {
  if (editor?.type !== 'select' || !isMultiSelectEditor(editor)) {
    return undefined;
  }
  const options = resolveSelectEditorOptions(editor, row);
  return orderMultiSelectValues(toMultiSelectValues(value), options).map((item) => labelOfMultiSelectValue(item, options));
};

// 追加(1.11.0): 検索のヒットの範囲(セルの文字 = 名前を separator でつないだ文字の中の位置)を、チップごとの範囲へ分けます
//   (チップの名前の中の位置へずらし、区切りにかかる所は切る)。
export const splitRangesByChips = <R extends { start: number; length: number }>(
  labels: readonly string[],
  separatorLength: number,
  ranges: readonly R[],
): R[][] => {
  const out: R[][] = labels.map(() => []);
  let offset = 0;
  labels.forEach((label, index) => {
    const end = offset + label.length;
    for (const range of ranges) {
      const start = Math.max(range.start, offset);
      const stop = Math.min(range.start + range.length, end);
      if (stop > start) {
        out[index]!.push({ ...range, start: start - offset, length: stop - start });
      }
    }
    offset = end + separatorLength;
  });
  return out;
};
// 追加(1.11.0): 複数選択の列でこの版では効かない書き方(開発時の警告。id ごとにグリッド 1 つにつき 1 回)。allowFreeText と
//   fillRow は複数選択では使わず、行のグループ化(rowGroup)は値の組み合わせごとのグループになります。
export const describeMultiSelectColumnProblems = <T,>(
  columns: readonly GridColumn<T>[],
): { id: string; message: string }[] => {
  const problems: { id: string; message: string }[] = [];
  for (const column of columns) {
    const editor = resolveStaticColumnEditor(column);
    if (editor?.type !== 'select' || !isMultiSelectEditor(editor)) {
      continue;
    }
    const key = String(column.key);
    if (editor.allowFreeText === true) {
      problems.push({
        id: `multiSelect:allowFreeText:${key}`,
        message:
          `[SpreadsheetGrid] 列「${key}」: 複数選択(multiple: true)では allowFreeText は使えません(候補だけを選べます)。\n` +
          `[SpreadsheetGrid] Column "${key}": allowFreeText does not work with multiple: true. Only the options can be chosen.`,
      });
    }
    if (editor.fillRow !== undefined) {
      problems.push({
        id: `multiSelect:fillRow:${key}`,
        message:
          `[SpreadsheetGrid] 列「${key}」: 複数選択(multiple: true)では fillRow は使えません(ほかの列は埋めません)。\n` +
          `[SpreadsheetGrid] Column "${key}": fillRow does not work with multiple: true. Other columns are not filled.`,
      });
    }
    if (column.rowGroup === true) {
      problems.push({
        id: `multiSelect:rowGroup:${key}`,
        message:
          `[SpreadsheetGrid] 列「${key}」: 複数選択の列の行のグループ化(rowGroup)は、選んだ値の組み合わせごとのグループになります(値ごとには分けません)。\n` +
          `[SpreadsheetGrid] Column "${key}": row grouping (rowGroup) on a multiple-select column groups rows by the whole combination of values, not by each value.`,
      });
    }
  }
  return problems;
};