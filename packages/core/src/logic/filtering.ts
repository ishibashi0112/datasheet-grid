import type {
  ColumnFilterJoin,
  ColumnFilterValue,
  DateFilterPreset,
  DateSetColumnFilterValue,
  GridColumn,
  GridGlobalFilterMatch,
  NumberColumnFilterValue,
  NumberSetColumnFilterValue,
  ParsedDateFilter,
  ParsedNumberFilter,
  ParsedTextFilter,
  SetColumnFilterValue,
  TextSetColumnFilterValue,
} from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
// 追加(preset-opt): dateSet プリセット構成の正規化とビルトイン判定です(依存は gridTypes のみの
//   独立モジュール。dateFilterCondition ⇄ filtering の循環を避けるための配置です)。
import {
  isBuiltinDateFilterPreset,
  normalizeDateFilterPresets,
  type NormalizedDateFilterPreset,
} from './dateFilterPresets';
import {
  formatMultiSelectCellText,
  isMultiSelectCell,
  mayBeMultiSelectColumn,
  resolveMultiSelectConditionTexts,
  toFilterMembershipKeys,
  toMultiSelectValues,
} from './multiSelect';
import { hasRowEditor, resolveColumnEditor, resolveStaticColumnEditor } from './columnEditor';
import { formatDateTimeText } from './dateTimeValues';
import {
  isTextLikeFirstConditionActive,
  joinConditionPredicates,
  readColumnFilterSecond,
  readTextFilterMode,
  toParsedTextFilterFromTextValue,
} from './columnFilterConditions';

// 追加(DS-1 / index ベースパイプライン): 「ビュー順に並んだ元 rows の index 列」です。
//   オブジェクト配列({row, sourceIndex, ...})を各段で割り当て直す従来方式に代えて、
//   フィルタ/ソートはこの index 列(Int32Array)だけを生成・受け渡しします。
//   - 1,000,000 行でも 4MB(= 4byte × N)に収まり、割り当て/GC が行オブジェクト方式から桁で下がります。
//   - 将来 Web Worker へ渡す際に transferable(ゼロコピー)になります。
//   - ビュー位置 i の元行は rows[order[i]] で引きます(この対応付けが後段のシームの土台)。
//   DS-1 は純関数の追加のみで、配線(SpreadsheetGrid 側のチェーン差し替え)は DS-2 で行います。
export type RowOrder = Int32Array;

// 追加(DS-1): 恒等 order [0, 1, ..., rowCount-1] を生成します(パイプラインの起点)。
export const createSourceOrder = (rowCount: number): RowOrder => {
  const order = new Int32Array(rowCount);
  for (let i = 0; i < rowCount; i += 1) {
    order[i] = i;
  }
  return order;
};

// 追加(12-A → 記述子化): set フィルター値の type guard です。
// 変更(記述子化): columnFilters の値が ColumnFilterValue(判別共用体)へ閉じたため、
//   typeof / Array.isArray の実行時ダックタイピングは不要になり、kind の絞り込みだけで足ります。
//   外部呼び出し側(SpreadsheetGrid の表示・署名計算)の narrowing を据え置くため guard は残します。
export const isSetColumnFilterValue = (
  value: ColumnFilterValue | undefined,
): value is SetColumnFilterValue => value?.kind === 'set';

// 追加(filter-ext B): numberSet(条件 AND 選択)記述子の type guard です。
export const isNumberSetColumnFilterValue = (
  value: ColumnFilterValue | undefined,
): value is NumberSetColumnFilterValue => value?.kind === 'numberSet';

// 追加(filter-ext C): textSet(テキスト条件 AND 選択)記述子の type guard です。
export const isTextSetColumnFilterValue = (
  value: ColumnFilterValue | undefined,
): value is TextSetColumnFilterValue => value?.kind === 'textSet';

// 追加(filter-ext D): dateSet(日付条件 AND 選択)記述子の type guard です。
export const isDateSetColumnFilterValue = (
  value: ColumnFilterValue | undefined,
): value is DateSetColumnFilterValue => value?.kind === 'dateSet';

// 追加(filter-ext C): セル値の「空白」判定です(null / undefined / trim 後空文字)。
//   number / text の blank・notBlank 演算子と、比較の空白不参加(coerce)が同じ定義を共有します。
export const isBlankCellValue = (cellValue: unknown): boolean =>
  cellValue === null ||
  cellValue === undefined ||
  String(cellValue).trim() === '';

// 追加(12-A): 列フィルター値が「有効」かを判定する共通 helper です。
// 変更理由: 従来は GridHeaderRow(フィルター済みバッジ) / gridBarHelpers(有効件数) /
//   列フィルタの適用処理がそれぞれ String(value).trim() で判定していました。
//   set フィルター値はオブジェクトのため String() 判定が成立しません
//   (空配列 = 全行除外でも「有効」と数える必要があります)。
//   有効判定をここへ一元化し、3 箇所すべてが同じ規則を共有します。
// 変更(記述子化): 判別共用体の kind で網羅判定します。set / number / custom は存在時点で有効
//   (set/number は reducer/build 側で空を clear 済み、custom は利用者が明示的に set した値)。
//   text / date は trim 後非空、select は値非空のときだけ有効です(旧・生文字列時代と等価)。
export const isActiveColumnFilterValue = (
  value: ColumnFilterValue | undefined,
): boolean => {
  if (!value) {
    return false;
  }
  switch (value.kind) {
    case 'set':
    case 'number':
    case 'custom':
      return true;
    // 追加(filter-ext B/C/D): 複合(条件 AND 選択)は条件か set 制約のどちらかがあれば有効です
    //   (両方 null は commit 側で clear へ正規化済み。ここは防御判定)。
    case 'numberSet':
    case 'textSet':
    case 'dateSet':
      return value.condition !== null || value.set !== null;
    case 'select':
      return value.value.length > 0;
    // 変更(1.17.0): 条件の種類(mode)が空白 / 空白でないなら値が空でも有効です。
    case 'text':
    case 'date':
      return isTextLikeFirstConditionActive(value);
  }
};

// 追加(filter-ext A): number フィルター(comparison / range)の数値化規則です。
//   空白セル(null / undefined / trim 後空文字)は NaN = 比較・範囲に不参加とします。
//   従来は Number(null) / Number('') = 0 で空白セルが「0」として比較に参加していました
//   (undefined だけ NaN という非一貫)。空白の出し入れは blank / notBlank 演算子と
//   set フィルターの「(空白)」項目の責務へ一元化します(条件 AND 選択の合意仕様)。
//   B-2 の Float64 key 構築(SpreadsheetGrid)も本関数を使い、key 有無で合否が
//   食い違わないようにします。
export const coerceNumberFilterCellValue = (cellValue: unknown): number => {
  if (cellValue === null || cellValue === undefined) {
    return Number.NaN;
  }
  if (typeof cellValue === 'string' && cellValue.trim() === '') {
    return Number.NaN;
  }
  return Number(cellValue);
};

// 追加(filter-ext B): 単一値 vs ParsedNumberFilter の合否です(行 predicate の非 key 経路と
//   同一の意味論。等価性はテストで担保)。numberSet の候補連動 ── Set 候補一覧を条件で
//   絞る ── が候補 1 件ずつの判定に使います(候補は文字列 value。'' = 空白項目)。
export const matchesParsedNumberFilter = (
  parsed: ParsedNumberFilter,
  cellValue: unknown,
): boolean => {
  if (parsed.mode === 'blank' || parsed.mode === 'notBlank') {
    return isBlankCellValue(cellValue) === (parsed.mode === 'blank');
  }
  const numericCellValue = coerceNumberFilterCellValue(cellValue);
  if (!Number.isFinite(numericCellValue)) {
    return false;
  }
  if (parsed.mode === 'range') {
    return numericCellValue >= parsed.min && numericCellValue <= parsed.max;
  }
  switch (parsed.operator) {
    case '>':
      return numericCellValue > parsed.value;
    case '>=':
      return numericCellValue >= parsed.value;
    case '<':
      return numericCellValue < parsed.value;
    case '<=':
      return numericCellValue <= parsed.value;
    case '!=':
      return numericCellValue !== parsed.value;
    case '=':
    default:
      return numericCellValue === parsed.value;
  }
};

// 追加(filter-ext C): 単一値 vs ParsedTextFilter の合否です(matchesParsedNumberFilter の
//   テキスト版)。判定は大文字小文字無視(既存 text フィルターの contains と同じ規則)で、
//   textSet の候補連動と行 predicate(compileParsedTextPredicate)が同じ意味論を共有します。
export const matchesParsedTextFilter = (
  parsed: ParsedTextFilter,
  cellValue: unknown,
): boolean => {
  if (parsed.mode === 'blank' || parsed.mode === 'notBlank') {
    return isBlankCellValue(cellValue) === (parsed.mode === 'blank');
  }
  const normalizedCell = String(cellValue ?? '').toLowerCase();
  const needle = parsed.value.toLowerCase();
  switch (parsed.mode) {
    case 'equals':
      return normalizedCell === needle;
    case 'startsWith':
      return normalizedCell.startsWith(needle);
    case 'endsWith':
      return normalizedCell.endsWith(needle);
    case 'contains':
    default:
      return normalizedCell.includes(needle);
  }
};

// ── 日付フィルターの基礎ロジック(filter-ext D) ──────────
//   parse 系を filtering に置くのは number(parseNumberFilterExpression)と同じ配置です。
//   UI draft の合成・復元は logic/dateFilterCondition.ts(こちらを import する側)にあります。

const padDatePart = (value: number): string => String(value).padStart(2, '0');

// Date → 'YYYY-MM-DD'(ローカルタイム基準。toISOString の UTC ずれを避けます)。
export const formatDateKey = (date: Date): string =>
  `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;

// 追加(audit V-06): 指定年月の日数(month は 1 始まり)。UTC で求めるのでタイムゾーンに依存しません。
const daysInMonth = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();

// 追加(filter-ext D): セル値 → 正規化日付キー('YYYY-MM-DD')です。解釈不可は null。
//   受理形式: Date インスタンス / 'YYYY-MM-DD'・'YYYY/M/D' 前方一致(時刻部は無視)。
//   Date.parse への丸投げはしません('2026-13-45' や自由文が環境依存で通るのを防ぐ)。
export const toDateKey = (cellValue: unknown): string | null => {
  if (cellValue === null || cellValue === undefined) {
    return null;
  }
  if (cellValue instanceof Date) {
    return Number.isNaN(cellValue.getTime()) ? null : formatDateKey(cellValue);
  }
  const normalized = String(cellValue).trim();
  if (!normalized) {
    return null;
  }
  const match = normalized.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ].*)?$/,
  );
  if (!match) {
    return null;
  }
  const month = Number(match[2]);
  const day = Number(match[3]);
  // 修正(audit V-06): その月に無い日(2026-02-30 / 2026/4/31)は日付として受理しません(フィルター条件として
  //   確定すると永久に一致せず、カレンダーにも選択日が出なかった)。うるう年は暦どおり(2028-02-29 は可)。
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(Number(match[1]), month)) {
    return null;
  }
  return `${match[1]}-${padDatePart(month)}-${padDatePart(day)}`;
};

// 追加(filter-ext D): dateSet の set 照合キーです。日付セルは正規化キー
//   ('2026/7/1' と '2026-07-01' が同一リーフにまとまる)、空白は ''(「(空白)」項目)、
//   非日付文字列は生値のまま(ルート直下のリーフとして列挙)。
export const toDateSetKey = (cellValue: unknown): string => {
  const dateKey = toDateKey(cellValue);
  if (dateKey !== null) {
    return dateKey;
  }
  if (isBlankCellValue(cellValue)) {
    return '';
  }
  return String(cellValue);
};

// 追加(filter-ext D): 相対プリセットを絶対範囲へ解決します(now 基準・両端含む)。
//   合意済み仕様: プリセットは相対のまま保存し、フィルター評価のたびにここで解決します
//   (翌日開くと範囲が追従する。開いたまま日付が変わったときも追従する = 監査 L-15)。past30days は「今日を含む過去 30 日間」です。
export const resolveDateFilterPreset = (
  preset: DateFilterPreset,
  now: Date,
): { from: string; to: string } => {
  const todayKey = formatDateKey(now);
  switch (preset) {
    case 'today':
      return { from: todayKey, to: todayKey };
    case 'thisMonth': {
      const from = new Date(now.getFullYear(), now.getMonth(), 1);
      const to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { from: formatDateKey(from), to: formatDateKey(to) };
    }
    case 'last30days':
    default: {
      const from = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 29,
      );
      return { from: formatDateKey(from), to: todayKey };
    }
  }
};

// 追加(preset-opt): カスタム resolve が返した端値('YYYY-MM-DD' or Date)を正規化します。
//   解釈不可(不正文字列 / Invalid Date / undefined)は null = その端なし。
const toPresetBoundKey = (bound: string | Date | undefined): string | null =>
  bound === undefined ? null : toDateKey(bound);

// 追加(filter-ext D): preset を range へ解決した「絶対形」を返します(他はそのまま)。
// 変更(preset-opt): カスタムプリセット(列定義の dateFilterPresets)を第 3 引数で受けます。
//   - カスタム ID: resolve(now) の範囲へ解決(片側のみは 以降 / 以前 へ)。
//   - ビルトイン ID: 従来どおり resolveDateFilterPreset。
//   - 解決不能(列定義から消えた ID / 範囲が空): null = 「条件なし」として扱います
//     (保存済みフィルターが列定義変更で全行非表示になる事故を避ける安全側の選択です)。
export const resolveParsedDateFilter = (
  parsed: ParsedDateFilter,
  now: Date,
  presets?: readonly NormalizedDateFilterPreset[],
): Exclude<ParsedDateFilter, { mode: 'preset' }> | null => {
  if (parsed.mode !== 'preset') {
    return parsed;
  }
  const custom = presets?.find((preset) => preset.id === parsed.preset);
  if (custom?.resolve) {
    const range = custom.resolve(now);
    const from = toPresetBoundKey(range.from);
    const to = toPresetBoundKey(range.to);
    if (from !== null && to !== null) {
      return from <= to
        ? { mode: 'range', from, to }
        : { mode: 'range', from: to, to: from };
    }
    if (from !== null) {
      return { mode: 'onOrAfter', value: from };
    }
    if (to !== null) {
      return { mode: 'onOrBefore', value: to };
    }
    return null;
  }
  if (isBuiltinDateFilterPreset(parsed.preset)) {
    return { mode: 'range', ...resolveDateFilterPreset(parsed.preset, now) };
  }
  return null;
};

// 追加(filter-ext D): 単一値 vs ParsedDateFilter の合否です。キーは同形式('YYYY-MM-DD')の
//   文字列比較 = 時系列順で判定します。日付として解釈できないセルは比較系で常に不一致
//   (number の非数値と同じ規則)。dateSet の候補連動(ツリーの絞り)と行 predicate が共有します。
export const matchesParsedDateFilter = (
  parsed: ParsedDateFilter,
  cellValue: unknown,
  now: Date,
  // 追加(preset-opt): カスタムプリセット解決用の正規化済み構成です(未指定 = ビルトインのみ)。
  presets?: readonly NormalizedDateFilterPreset[],
): boolean => {
  const resolved = resolveParsedDateFilter(parsed, now, presets);
  // 追加(preset-opt): 解決不能なプリセットは「条件なし」= 常に合格です。
  if (resolved === null) {
    return true;
  }
  if (resolved.mode === 'blank' || resolved.mode === 'notBlank') {
    return isBlankCellValue(cellValue) === (resolved.mode === 'blank');
  }
  const key = toDateKey(cellValue);
  if (key === null) {
    return false;
  }
  switch (resolved.mode) {
    case 'range':
      return key >= resolved.from && key <= resolved.to;
    case 'onOrAfter':
      return key >= resolved.value;
    case 'onOrBefore':
      return key <= resolved.value;
    case 'notEquals':
      return key !== resolved.value;
    case 'equals':
    default:
      return key === resolved.value;
  }
};

// 追加(監査 L-15): 列フィルターに相対日付プリセット(今日 / 今月 / 過去 30 日 / 列定義のカスタムプリセット)が
//   含まれるか。含まれるときだけ、日付が変わったら行の絞り込みをやり直します(serverSide は取り直し)。
//   プリセットは保存時は相対のまま(評価時に now 基準で解決)のため、日付をまたいで開きっぱなしだと、他の入力が
//   変わるまで前日の範囲が残っていました。
export const columnFiltersUseRelativeDate = (
  columnFilters: Readonly<Record<string, ColumnFilterValue>>,
): boolean =>
  Object.values(columnFilters).some(
    (value) =>
      value?.kind === 'dateSet' &&
      (value.condition?.mode === 'preset' ||
        // 追加(1.17.0): 2 つ目の条件のプリセットも日付が変わったら決め直します。
        readColumnFilterSecond(value)?.condition.mode === 'preset'),
  );

// 追加(監査 L-15): 相対日付プリセットを基準日(dateKey = 'YYYY-MM-DD')で解決した範囲を、列ごとに並べたキーです
//   (プリセットが無ければ '')。行パイプラインはこのキーが変わったときだけ列フィルターを評価し直し、serverSide は
//   queryKey に含めて取り直します。日付が変わっても範囲が同じ(「今月」の月内など)ならキーも同じで、何もしません。
//   - 範囲はフィルター評価と同じ規則(resolveParsedDateFilter + 列の dateFilterPresets)で解決します。時刻は
//     基準日の正午に固定します(ビルトインは日付だけで決まり、深夜 0 時ちょうどの夏時間の飛びも避けられます)。
//   - クライアントで解決できないプリセット(列定義に無い ID = applyState 等で入れたサーバだけが解釈する ID や
//     列定義から消えた ID / resolve が throw した)は、範囲が分からないため基準日そのものをキーに含めます
//     (日ごとに変わる扱い = 安全側)。
export const resolveRelativeDateFilterKey = <T,>(
  columns: readonly GridColumn<T>[],
  columnFilters: Readonly<Record<string, ColumnFilterValue>>,
  dateKey: string,
): string => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  // 変更(1.0.1 のレビュー RA-5): 今の日付はプリセットがあるときだけ読みます(AP-06。描画中に new Date() を呼ばない)。
  //   基準日が空(見張りを始める前)のときは今日の日付キーを基準日にします(解けないプリセットのキーが、見張りを始めて
  //   基準日が入ったときに変わらないように。変わると serverSide が最初のブロックを取り直していた)。
  let now: Date | null = null;
  let effectiveDateKey = dateKey;
  const parts: string[] = [];
  for (const [columnKey, value] of Object.entries(columnFilters)) {
    if (value?.kind !== 'dateSet') {
      continue;
    }
    // 変更(1.17.0): 2 つ目の条件のプリセットも同じ規則でキーに入れます(1 つ目だけの列のキーは 1.16 と同じ形)。
    const second = readColumnFilterSecond(value);
    const presetConditions: [string, ParsedDateFilter][] = [];
    if (value.condition?.mode === 'preset') {
      presetConditions.push([columnKey, value.condition]);
    }
    if (second?.condition.mode === 'preset') {
      presetConditions.push([`${columnKey}#2`, second.condition]);
    }
    if (presetConditions.length === 0) {
      continue;
    }
    if (now === null) {
      now = match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12) : new Date();
      effectiveDateKey = match ? dateKey : formatDateKey(now);
    }
    const column = columns.find((candidate) => candidate.key === columnKey);
    for (const [partKey, condition] of presetConditions) {
      let resolved: ReturnType<typeof resolveParsedDateFilter>;
      try {
        resolved = resolveParsedDateFilter(
          condition,
          now,
          normalizeDateFilterPresets(column?.dateFilterPresets),
        );
      } catch {
        resolved = null;
      }
      parts.push(
        `${partKey}=${resolved === null ? `?${effectiveDateKey}` : JSON.stringify(resolved)}`,
      );
    }
  }
  return parts.join('\u0000');
};

// 追加(filter-ext B): B-2 の Float64 key を構築すべき列フィルター値か(comparison / range を
//   持つ number 系のみ)。SpreadsheetGrid の signature 計算が使います。従来は kind:'number' の
//   存在だけで構築していましたが、key を読まない blank / contains では構築自体を省きます。
export const columnFilterUsesNumericKey = (
  value: ColumnFilterValue | undefined,
): boolean => {
  const parsed =
    value?.kind === 'number'
      ? value.parsed
      : value?.kind === 'numberSet'
        ? value.condition
        : null;
  if (parsed?.mode === 'comparison' || parsed?.mode === 'range') {
    return true;
  }
  // 追加(1.17.0): 2 つ目の条件が比較か範囲でも key を作ります(1 つ目が空白などのとき)。
  const secondMode =
    value?.kind === 'number' || value?.kind === 'numberSet'
      ? readColumnFilterSecond(value)?.condition.mode
      : undefined;
  return secondMode === 'comparison' || secondMode === 'range';
};

// 注記(記述子化): ParsedNumberFilter 型は gridTypes へ移設しました(ColumnFilterValue が
//   number 記述子を内包する都合)。parse の「ロジック」は引き続きこちらにあります。
// 追加: number フィルター式を解釈します。
export const parseNumberFilterExpression = (
  rawValue: string,
): ParsedNumberFilter | null => {
  const normalized = rawValue.trim();
  if (!normalized) {
    return null;
  }

  const rangeMatch = normalized.match(
    /^(-?\d+(?:\.\d+)?)\s*\.\.\s*(-?\d+(?:\.\d+)?)$/,
  );
  if (rangeMatch) {
    const first = Number(rangeMatch[1]);
    const second = Number(rangeMatch[2]);
    if (!Number.isFinite(first) || !Number.isFinite(second)) {
      return null;
    }
    return {
      mode: 'range',
      min: Math.min(first, second),
      max: Math.max(first, second),
    };
  }

  const comparisonMatch = normalized.match(
    /^(<=|>=|=|<|>)?\s*(-?\d+(?:\.\d+)?)$/,
  );
  if (!comparisonMatch) {
    return null;
  }

  return {
    mode: 'comparison',
    operator: (comparisonMatch[1] ?? '=') as '>' | '>=' | '<' | '<=' | '=',
    value: Number(comparisonMatch[2]),
  };
};

// 注記(記述子化 / number): NumberColumnFilterValue 型は gridTypes へ移設しました。
//   raw は再オープン時の draft seed / 現在値表示 / 解釈不可時の contains needle に使い、
//   parsed は commit 時 1 回の parse 結果(B-2 の Float64 key 最適化が依存する形)です。

// 追加(記述子化 / number → 記述子化): number 記述子の type guard です。
// 変更(記述子化): 入力が ColumnFilterValue へ閉じたため kind の絞り込みだけで足ります。
//   外部呼び出し側(B-2 署名計算・現在値表示)の narrowing 据え置きのため guard は残します。
export const isNumberColumnFilterValue = (
  value: ColumnFilterValue | undefined,
): value is NumberColumnFilterValue => value?.kind === 'number';

// 追加(記述子化 / number): 生入力から number 記述子を構築します。
//   - trim 後が空なら null(= フィルターなしへ正規化。呼び出し側で clearColumn 相当に倒す)。
//   - parse は parseNumberFilterExpression 1 回のみ。挙動は従来 applyNumberFilter の
//     「trim → parse → 不可なら contains」と厳密に等価です(raw は trim 済みを保持)。
export const buildNumberColumnFilterValue = (
  rawInput: string,
): NumberColumnFilterValue | null => {
  const raw = rawInput.trim();
  if (!raw) {
    return null;
  }
  return { kind: 'number', raw, parsed: parseNumberFilterExpression(raw) };
};

// 追加(記述子化): 列フィルター値を「テキスト入力の編集用文字列」へ整形します。
//   popover 再オープン時の draft seed の単一窓口です。
// 変更(記述子化): 全種別が記述子になったため kind で分岐します。
//   - number → raw(式そのもの) / text・date・select → value(検索/選択文字列)。
//   - set はチェックボックス UI、custom は自由形 UI のため text 入力 draft を持ちません(空)。
export const columnFilterValueToDraftText = (
  value: ColumnFilterValue | undefined,
): string => {
  if (!value) {
    return '';
  }
  switch (value.kind) {
    case 'number':
      return value.raw;
    case 'text':
    case 'date':
    case 'select':
      return value.value;
    // 変更(filter-ext B/C/D): 複合(条件 AND 選択)は構造化 UI(演算子 + チェックボックス)の
    //   ため text 入力 draft を持ちません(set / custom と同じ)。
    case 'set':
    case 'numberSet':
    case 'textSet':
    case 'dateSet':
    case 'custom':
      return '';
  }
};

// 追加: number 型フィルターの評価です。
export const applyNumberFilter = (
  cellValue: unknown,
  filterValue: unknown,
) => {
  const normalizedFilter = String(filterValue ?? '').trim();
  if (!normalizedFilter) {
    return true;
  }

  const parsedFilter = parseNumberFilterExpression(normalizedFilter);
  if (!parsedFilter) {
    // 追加: 式として解釈できない場合は contains にフォールバックします。
    return String(cellValue ?? '')
      .toLowerCase()
      .includes(normalizedFilter.toLowerCase());
  }

  // 追加(filter-ext A): blank / notBlank は数値化前のセル生値で判定します
  //   (parse 構文からは生成されませんが、ParsedNumberFilter の網羅として処理します)。
  if (parsedFilter.mode === 'blank' || parsedFilter.mode === 'notBlank') {
    return isBlankCellValue(cellValue) === (parsedFilter.mode === 'blank');
  }

  // 変更(filter-ext A): 空白セルは NaN(比較不参加)へ統一します(coerce の注記参照)。
  const numericCellValue = coerceNumberFilterCellValue(cellValue);
  if (!Number.isFinite(numericCellValue)) {
    return false;
  }

  if (parsedFilter.mode === 'range') {
    return (
      numericCellValue >= parsedFilter.min &&
      numericCellValue <= parsedFilter.max
    );
  }

  switch (parsedFilter.operator) {
    case '>':
      return numericCellValue > parsedFilter.value;
    case '>=':
      return numericCellValue >= parsedFilter.value;
    case '<':
      return numericCellValue < parsedFilter.value;
    case '<=':
      return numericCellValue <= parsedFilter.value;
    // 追加(filter-ext A): 等しくない(compileSingleColumnFilter 側と同一規則)。
    case '!=':
      return numericCellValue !== parsedFilter.value;
    case '=':
    default:
      return numericCellValue === parsedFilter.value;
  }
};

// 列フィルターの「行ループ前の事前コンパイル方式」のための型・helper 群です(12-A)。
//   set フィルターは候補が多い列(例: 品番 5,000 種)でも O(1) 判定にしたく、
//   行ループの外で一度だけ Set を構築する必要があります。また有効な列フィルターだけを
//   predicate へ事前コンパイルすることで、行ループは「有効フィルター数 × 行数」に縮小し、
//   フィルター未設定列ぶんの String(...).trim().toLowerCase() 正規化を省けます
//   (text / number / select の判定結果は単一実装で一意です)。
//   現在の利用者は index 版 filterOrderByColumns です
//   (旧オブジェクト配列版は DS-3-8 で削除しました)。
// 変更(B-2): predicate に sourceIndex を渡せるよう第 2 引数を追加します。
//   number(comparison/range)で「事前計算した Float64 key[sourceIndex]」を引くために使います。
//   TS 上 (row) => boolean は (row, sourceIndex) => boolean へ代入可能なので、
//   key を使わない既存クロージャ(filterFn / set / contains / select / text)は無改修のまま通ります。
type CompiledColumnFilterPredicate<T> = (row: T, sourceIndex: number) => boolean;

// 追加(filter-ext B): ParsedNumberFilter 1 件を行 predicate へコンパイルします。
//   kind:'number'(parsed 非 null)と kind:'numberSet'(condition)が同一実装を共有します。
//   合否は matchesParsedNumberFilter と等価で、こちらは mode / operator / 閾値を行ループ外で
//   確定するコンパイル版です(comparison / range は B-2 の numericKey 経路を併設)。
const compileParsedNumberPredicate = <T,>(
  parsed: ParsedNumberFilter,
  column: GridColumn<T>,
  numericKey?: Float64Array,
): CompiledColumnFilterPredicate<T> => {
  // 空白 / 空白でない。数値化ではなくセル生値で判定します(null / undefined / trim 後空文字 =
  //   空白。"abc" のような非数値文字列は「空白でない」)。numericKey(Float64)は空白と
  //   非数値文字列を区別できないため使いません。
  if (parsed.mode === 'blank' || parsed.mode === 'notBlank') {
    const wantBlank = parsed.mode === 'blank';
    return (row) => isBlankCellValue(getCellValue(row, column)) === wantBlank;
  }
  if (parsed.mode === 'range') {
    const { min, max } = parsed;
    // 変更(B-2): numericKey があれば key[sourceIndex] を、無ければセル値の数値化
    //   (coerceNumberFilterCellValue: 空白 = NaN)を読みます。判定本体は不変です。
    return (row, sourceIndex) => {
      const numericCellValue = numericKey
        ? numericKey[sourceIndex]
        : coerceNumberFilterCellValue(getCellValue(row, column));
      return (
        Number.isFinite(numericCellValue) &&
        numericCellValue >= min &&
        numericCellValue <= max
      );
    };
  }
  const { operator, value: threshold } = parsed;
  return (row, sourceIndex) => {
    const numericCellValue = numericKey
      ? numericKey[sourceIndex]
      : coerceNumberFilterCellValue(getCellValue(row, column));
    if (!Number.isFinite(numericCellValue)) {
      return false;
    }
    switch (operator) {
      case '>':
        return numericCellValue > threshold;
      case '>=':
        return numericCellValue >= threshold;
      case '<':
        return numericCellValue < threshold;
      case '<=':
        return numericCellValue <= threshold;
      // 等しくない。他の比較と同じく非数値・空白セルは不一致です。
      case '!=':
        return numericCellValue !== threshold;
      case '=':
      default:
        return numericCellValue === threshold;
    }
  };
};

// 追加(filter-ext C): ParsedTextFilter 1 件を行 predicate へコンパイルします(textSet の
//   condition 用)。合否は matchesParsedTextFilter と等価で、needle の toLowerCase を
//   行ループ外で 1 回だけ行うコンパイル版です。
const compileParsedTextPredicate = <T,>(
  parsed: ParsedTextFilter,
  column: GridColumn<T>,
): CompiledColumnFilterPredicate<T> => {
  // 変更(1.11.0 / レビュー EB-3): 複数選択の列は値ごとの名前と値で比べます(どれかが当たれば残す。空白は何も選んでいない行)。
  const multi = mayBeMultiSelectColumn(column);
  if (parsed.mode === 'blank' || parsed.mode === 'notBlank') {
    const wantBlank = parsed.mode === 'blank';
    return (row) => {
      const value = getCellValue(row, column);
      const texts = multi ? resolveMultiSelectConditionTexts(column, value, row) : null;
      return (texts === null ? isBlankCellValue(value) : texts.length === 0) === wantBlank;
    };
  }
  const needle = parsed.value.toLowerCase();
  const mode = parsed.mode;
  const matches = (text: string): boolean => {
    const normalizedCell = text.toLowerCase();
    switch (mode) {
      case 'equals':
        return normalizedCell === needle;
      case 'startsWith':
        return normalizedCell.startsWith(needle);
      case 'endsWith':
        return normalizedCell.endsWith(needle);
      case 'contains':
      default:
        return normalizedCell.includes(needle);
    }
  };
  return (row) => {
    const value = getCellValue(row, column);
    const texts = multi ? resolveMultiSelectConditionTexts(column, value, row) : null;
    return texts === null ? matches(String(value ?? '')) : texts.some(matches);
  };
};

// 追加(filter-ext B): set 照合(mode + values)を行 predicate へコンパイルします。
//   kind:'set' と kind:'numberSet' / 'textSet' の set 部分が同一実装を共有します。
//   values は mode により「選択値(include)」か「非選択値(exclude)」のいずれか(常に小さい側)。
const compileSetMembershipPredicate = <T,>(
  mode: 'include' | 'exclude' | undefined,
  values: string[],
  column: GridColumn<T>,
): CompiledColumnFilterPredicate<T> => {
  const targetValues = new Set(values);
  // 追加(1.11.0 / 複数選択): 複数選択の列の配列の値は「どれかを含む」(空の配列は空白)。選んだ値(include)のどれかを含む行、
  //   外した値(exclude)の外のどれかを含む行を残します。
  if (mayBeMultiSelectColumn(column)) {
    return (row) => {
      const value = getCellValue(row, column);
      const keys = toFilterMembershipKeys(value);
      if (keys === null) {
        const key = String(value ?? '');
        return mode === 'exclude' ? !targetValues.has(key) : targetValues.has(key);
      }
      return mode === 'exclude' ? keys.some((key) => !targetValues.has(key)) : keys.some((key) => targetValues.has(key));
    };
  }
  if (mode === 'exclude') {
    return (row) => !targetValues.has(String(getCellValue(row, column) ?? ''));
  }
  return (row) => targetValues.has(String(getCellValue(row, column) ?? ''));
};

// 追加(filter-ext D): dateSet の set 照合です。生値ではなく正規化日付キー(toDateSetKey)で
//   照合します('2026/7/1' と '2026-07-01' が同一リーフ。空白 = '' / 非日付 = 生値)。
const compileDateSetMembershipPredicate = <T,>(
  mode: 'include' | 'exclude' | undefined,
  values: string[],
  column: GridColumn<T>,
): CompiledColumnFilterPredicate<T> => {
  const targetValues = new Set(values);
  if (mode === 'exclude') {
    return (row) => !targetValues.has(toDateSetKey(getCellValue(row, column)));
  }
  return (row) => targetValues.has(toDateSetKey(getCellValue(row, column)));
};

// 追加(filter-ext D): ParsedDateFilter 1 件を行 predicate へコンパイルします。
//   preset はコンパイル時(= フィルター再計算のたび)に now 基準で解決し、範囲は
//   同形式キーの文字列比較です。合否は matchesParsedDateFilter と等価です。
// 変更(preset-opt): カスタムプリセットは列定義(dateFilterPresets)から解決します。
//   解決不能(列定義から消えた ID)は「条件なし」= 常に合格の predicate です。
const compileParsedDatePredicate = <T,>(
  parsed: ParsedDateFilter,
  column: GridColumn<T>,
  now: Date,
): CompiledColumnFilterPredicate<T> => {
  const resolved = resolveParsedDateFilter(
    parsed,
    now,
    normalizeDateFilterPresets(column.dateFilterPresets),
  );
  if (resolved === null) {
    return () => true;
  }
  if (resolved.mode === 'blank' || resolved.mode === 'notBlank') {
    const wantBlank = resolved.mode === 'blank';
    return (row) => isBlankCellValue(getCellValue(row, column)) === wantBlank;
  }
  if (resolved.mode === 'range') {
    const { from, to } = resolved;
    return (row) => {
      const key = toDateKey(getCellValue(row, column));
      return key !== null && key >= from && key <= to;
    };
  }
  const { mode, value } = resolved;
  return (row) => {
    const key = toDateKey(getCellValue(row, column));
    if (key === null) {
      return false;
    }
    switch (mode) {
      case 'onOrAfter':
        return key >= value;
      case 'onOrBefore':
        return key <= value;
      case 'notEquals':
        return key !== value;
      case 'equals':
      default:
        return key === value;
    }
  };
};

// 追加(1.17.0 / 2 つの条件): 複合(numberSet / textSet / dateSet)の 1 つ目の述語に 2 つ目をつなぎます
//   (2 つ目が無い・1 つ目が無いときは 1 つ目のまま)。
const joinComboSecondCondition = <T,>(
  value: NumberSetColumnFilterValue | TextSetColumnFilterValue | DateSetColumnFilterValue,
  first: CompiledColumnFilterPredicate<T> | null,
  column: GridColumn<T>,
  numericKey: Float64Array | undefined,
  now: Date | undefined,
): CompiledColumnFilterPredicate<T> | null => {
  if (first === null) {
    return null;
  }
  let second: CompiledColumnFilterPredicate<T> | null = null;
  let join: ColumnFilterJoin = 'and';
  if (value.kind === 'numberSet') {
    const read = readColumnFilterSecond(value);
    if (read !== null) {
      second = compileParsedNumberPredicate(read.condition, column, numericKey);
      join = read.join;
    }
  } else if (value.kind === 'textSet') {
    const read = readColumnFilterSecond(value);
    if (read !== null) {
      second = compileParsedTextPredicate(read.condition, column);
      join = read.join;
    }
  } else {
    const read = readColumnFilterSecond(value);
    if (read !== null) {
      second = compileParsedDatePredicate(read.condition, column, now ?? new Date());
      join = read.join;
    }
  }
  return joinConditionPredicates(first, second, join);
};

// 追加(12-A): 1 列ぶんのフィルター値を predicate へコンパイルします。
//             無効(未設定)なら null を返し、行ループから除外します。
// 変更(記述子化): filterValue を ColumnFilterValue へ閉じ、判別を switch(value.kind) 一本に
//   統一しました(従来の column.filterType 突き合わせ・生文字列 number の後方互換フォールバックを撤去)。
//   合否はいずれも旧経路と厳密に等価です(select=完全一致 / text・date=部分一致 / number=下記)。
const compileSingleColumnFilter = <T,>(
  column: GridColumn<T>,
  filterValue: ColumnFilterValue | undefined,
  // 追加(B-2): この列ぶんの Float64 key(rows 全長・sourceIndex 添字)。
  //   渡されたときだけ comparison/range が key[sourceIndex] を引きます。
  //   未指定(set 列 / key 未構築)なら従来の Number(getCellValue(...)) 経路に倒れ、挙動は等価です。
  numericKey?: Float64Array,
  // 追加(filter-ext D): 相対日付プリセットの解決基準時刻です(既定 = 現在)。テストで固定します。
  now?: Date,
): CompiledColumnFilterPredicate<T> | null => {
  if (!isActiveColumnFilterValue(filterValue)) {
    return null;
  }
  // 注記: isActiveColumnFilterValue を通った時点で filterValue は存在します(undefined 除外)。
  const value = filterValue as ColumnFilterValue;

  // 注記: 従来どおり column.filterFn を最優先します(記述子オブジェクトをそのまま渡す契約。
  //       custom 列の自由形値もここで利用側 filterFn の責務として解釈されます)。
  if (column.filterFn) {
    const filterFn = column.filterFn;
    return (row) => filterFn(row, value);
  }

  switch (value.kind) {
    // 追加(12-A / 反転set): set フィルターは「対象値の Set」を一度だけ構築し、O(1) 照合します。
    // 変更(filter-ext B): 実装は compileSetMembershipPredicate へ抽出しました(numberSet と共有)。
    case 'set': {
      return compileSetMembershipPredicate(value.mode, value.values, column);
    }

    // 追加(記述子化 / number): number 記述子は parse 済みのため、行ループ外で評価器を確定します。
    //   合否は旧 applyNumberFilter と厳密に等価:
    //     - parsed=null  → raw で contains(大文字小文字無視)。
    //     - それ以外     → compileParsedNumberPredicate(filter-ext B で抽出。numberSet と共有)。
    case 'number': {
      const parsed = value.parsed;
      let firstPredicate: CompiledColumnFilterPredicate<T>;
      if (parsed === null) {
        const needle = value.raw.toLowerCase();
        firstPredicate = (row) =>
          String(getCellValue(row, column) ?? '')
            .toLowerCase()
            .includes(needle);
      } else {
        firstPredicate = compileParsedNumberPredicate(parsed, column, numericKey);
      }
      // 追加(1.17.0 / 2 つの条件): 2 つ目があれば かつ / または でつなぎます(無い列は 1 つ目の述語そのまま)。
      const second = readColumnFilterSecond(value);
      if (second === null) {
        return firstPredicate;
      }
      return joinConditionPredicates(
        firstPredicate,
        compileParsedNumberPredicate(second.condition, column, numericKey),
        second.join,
      );
    }

    // 追加(filter-ext B/C/D): 条件 AND 選択の複合です。condition(述語)と set(列挙)を
    //   それぞれコンパイルし、両方あれば AND で合成します。片方 null はもう片方のみ、
    //   両方 null は無効(null 返却 = 行ループから除外。commit 側で clear 済みの防御)。
    case 'numberSet':
    case 'textSet':
    case 'dateSet': {
      const firstConditionPredicate =
        value.kind === 'numberSet'
          ? value.condition
            ? compileParsedNumberPredicate(value.condition, column, numericKey)
            : null
          : value.kind === 'textSet'
            ? value.condition
              ? compileParsedTextPredicate(value.condition, column)
              : null
            : value.condition
              ? compileParsedDatePredicate(
                  value.condition,
                  column,
                  now ?? new Date(),
                )
              : null;
      // 追加(1.17.0 / 2 つの条件): 2 つ目は 1 つ目と かつ / または でつなぎ、その結果と選んだ値を かつ でつなぎます。
      const conditionPredicate = joinComboSecondCondition(value, firstConditionPredicate, column, numericKey, now);
      // dateSet の set 照合は正規化日付キー(toDateSetKey)、他は生値照合です。
      const setPredicate = value.set
        ? value.kind === 'dateSet'
          ? compileDateSetMembershipPredicate(
              value.set.mode,
              value.set.values,
              column,
            )
          : compileSetMembershipPredicate(
              value.set.mode,
              value.set.values,
              column,
            )
        : null;
      if (conditionPredicate && setPredicate) {
        return (row, sourceIndex) =>
          conditionPredicate(row, sourceIndex) &&
          setPredicate(row, sourceIndex);
      }
      return conditionPredicate ?? setPredicate;
    }

    // 追加(記述子化 / select): 完全一致です(旧 String(filterValue ?? '') と等価)。
    case 'select': {
      const expectedValue = value.value;
      // 追加(1.11.0 / 複数選択): 複数選択の列は、その値を含む行(空は空の配列)。
      if (mayBeMultiSelectColumn(column)) {
        return (row) => {
          const cellValue = getCellValue(row, column);
          const keys = toFilterMembershipKeys(cellValue);
          return keys === null ? String(cellValue ?? '') === expectedValue : keys.includes(expectedValue);
        };
      }
      return (row) =>
        String(getCellValue(row, column) ?? '') === expectedValue;
    }

    // 追加(記述子化 / text・date): 部分一致です(旧 text/date と等価)。date は現状 text と
    //   同述語を共有しますが、将来の相対日付は評価時解決の専用分岐をここに足して切り出せます。
    case 'text':
    case 'date': {
      // 追加(1.17.0): 条件の種類(mode)が「含む」以外なら textSet の条件と同じ述語、2 つ目があればつなぎます。
      //   mode を書かない「含む」だけの記述子は下の今までの述語のままです。
      const second = readColumnFilterSecond(value);
      const mode = readTextFilterMode(value);
      if (second !== null || mode !== 'contains') {
        const first = isTextLikeFirstConditionActive(value)
          ? compileParsedTextPredicate(toParsedTextFilterFromTextValue(value), column)
          : null;
        return second === null
          ? first
          : joinConditionPredicates(first, compileParsedTextPredicate(second.condition, column), second.join);
      }
      const normalizedFilter = value.value.trim().toLowerCase();
      // 変更(1.11.0 / レビュー EB-3): 複数選択の列は値ごとの名前と値で比べます。
      if (mayBeMultiSelectColumn(column)) {
        return (row) => {
          const cellValue = getCellValue(row, column);
          const texts = resolveMultiSelectConditionTexts(column, cellValue, row);
          return texts === null
            ? String(cellValue ?? '').toLowerCase().includes(normalizedFilter)
            : texts.some((text) => text.toLowerCase().includes(normalizedFilter));
        };
      }
      return (row) =>
        String(getCellValue(row, column) ?? '')
          .toLowerCase()
          .includes(normalizedFilter);
    }

    // 追加(記述子化 / custom): filterFn 不在の custom 列は、旧 text/custom 経路と等価に
    //   String(value) の部分一致へフォールバックします(filterFn を持つ列は上で処理済み)。
    case 'custom': {
      const needle = String(value.value ?? '')
        .trim()
        .toLowerCase();
      return (row) =>
        String(getCellValue(row, column) ?? '')
          .toLowerCase()
          .includes(needle);
    }
  }
};

// ────────────────────────────────────────────────
// 追加(DS-1 / index ベースパイプライン): order(RowOrder)を受けて order を返すフィルタ群。
//   本体のフィルタ経路はこの index 版に一本化済みです(DS-2 で差し替え、
//   旧オブジェクト配列版は DS-3-8 で削除)。いずれも「合格行を元の相対順で詰め直す」処理で、
//   入出力が {row,...}[] ではなく元 rows + index 列(Int32Array)である点が要点です。
//   「全件通過」のときは同一参照(引数 order)を返し、下流 useMemo のスキップを最大化します
//   (.filter は全通過でも新配列を返すため、参照節約という点でも改善です)。
// ────────────────────────────────────────────────

// 追加(F-async): 1 行がグローバルニードルに一致するか(可視列 some の部分一致)を判定します。
//   normalizedNeedle は呼び出し側で trim + toLowerCase 済み・非空である前提です
//   (空ニードルは全件一致＝呼び出し側が order をそのまま返すため、ここには来ません)。
//   時間分割の非同期フィルタ(useGlobalFilteredOrder)が 1 行ごとにこれを呼び、同期版の
//   filterOrderByGlobalText も内部でこれを使うため、両経路の合否は単一実装で一意になります。
export const rowMatchesGlobalText = <T,>(
  row: T,
  columns: GridColumn<T>[],
  normalizedNeedle: string,
): boolean => {
  const columnCount = columns.length;
  for (let c = 0; c < columnCount; c += 1) {
    const value = getCellValue(row, columns[c]);
    if (String(value ?? '').toLowerCase().includes(normalizedNeedle)) {
      return true;
    }
  }
  return false;
};

// 追加(1.1.0 / 2026-11-09 実アプリの総点検 AP-08 / I-02): グローバルフィルターで画面の文字(valueFormatter の結果)も
//   照らし合わせる列です(globalFilterMatch)。'display' / 'both' のときだけ、valueFormatter のある列の getValue を
//   「照らし合わせる文字」に差し替えた列を返します('both' は値の文字と画面の文字を、検索語に入らない \u0000 でつなぐ =
//   どちらかに当たれば一致、境目をまたいでは当たらない)。'value'(既定)と valueFormatter の無い列はそのまま(参照も同じ)。
//   照らし合わせ(rowMatchesGlobalText)は文字にしてから小文字で比べるので、ここでは文字を返すだけです。
// 変更(1.11.0 / 複数選択): 複数選択の列(valueFormatter で画面の文字を照らし合わせる列を除く)は、値と候補の名前を 1 つずつ
//   \u0000 でつないだ文字で照らし合わせます(セルには名前のチップが出るため。値どうしの境目をまたいでは当たらない)。
export const toGlobalFilterColumns = <T,>(
  columns: GridColumn<T>[],
  match: GridGlobalFilterMatch | undefined,
): GridColumn<T>[] => {
  const display = match === 'display' || match === 'both';
  // 追加(1.11.0 / レビュー EB-5): datetime のエディタの列(valueFormatter の無い列)は、値と画面の文字(「YYYY-MM-DD HH:mm」)の
  //   どちらでも当たります(画面の文字で探すと 0 件だった)。
  const mayBeDateTime = (column: GridColumn<T>) =>
    !column.valueFormatter && (hasRowEditor(column) || resolveStaticColumnEditor(column)?.type === 'datetime');
  if (
    !columns.some(
      (column) => (display && column.valueFormatter) || mayBeMultiSelectColumn(column) || mayBeDateTime(column),
    )
  ) {
    return columns;
  }
  return columns.map((column) => {
    const format = display ? column.valueFormatter : undefined;
    if (!format) {
      const multi = mayBeMultiSelectColumn(column);
      const dateTime = mayBeDateTime(column);
      if (!multi && !dateTime) {
        return column;
      }
      return {
        ...column,
        getValue: (row: T) => {
          const value = getCellValue(row, column);
          const editor = resolveColumnEditor(column, row);
          if (dateTime && editor?.type === 'datetime') {
            const text = formatDateTimeText(value, editor.defaultTime);
            return text === undefined ? value : `${String(value ?? '')}\u0000${text}`;
          }
          if (!multi || !isMultiSelectCell(column, row)) {
            return value;
          }
          const labels = formatMultiSelectCellText(editor, value, row, '\u0000', 'display');
          return `${toMultiSelectValues(value).join('\u0000')}\u0000${labels ?? ''}`;
        },
      };
    }
    return {
      ...column,
      getValue: (row: T) => {
        const value = getCellValue(row, column);
        const text = format({ value, row, column });
        return match === 'both' ? `${String(value ?? '')}\u0000${text}` : text;
      },
    };
  });
};

// 追加(DS-1): グローバルフィルタの index 版です(columns.some の部分一致)。
//   filter 文字列が空なら同一参照を返します。
// 変更(F-async): 1 行判定を rowMatchesGlobalText へ抽出しました(挙動は不変・バイト等価)。
//   これで同期版(本関数)と非同期版(useGlobalFilteredOrder のチャンク走査)が同じ述語を共有します。
export const filterOrderByGlobalText = <T,>(
  rows: T[],
  order: RowOrder,
  columns: GridColumn<T>[],
  globalText: string,
): RowOrder => {
  const normalizedFilter = globalText.trim().toLowerCase();
  if (!normalizedFilter) {
    return order;
  }

  const length = order.length;
  const result = new Int32Array(length);
  let count = 0;

  for (let pos = 0; pos < length; pos += 1) {
    const sourceIndex = order[pos];
    if (rowMatchesGlobalText(rows[sourceIndex], columns, normalizedFilter)) {
      result[count] = sourceIndex;
      count += 1;
    }
  }

  // 全件通過なら参照を変えません(no-op スキップ最大化)。
  if (count === length) {
    return order;
  }
  // 余剰バッファを抱えないよう、右サイズへ slice(コピー)します。
  return result.slice(0, count);
};

// 追加(DS-1): 列フィルタの index 版です(有効フィルタの predicates.every)。
//   事前コンパイルは compileSingleColumnFilter を再利用します
//   (text / number / select / set / filterFn の判定は単一実装)。
//   有効フィルタが 0 件なら同一参照を返します。
export const filterOrderByColumns = <T,>(
  rows: T[],
  order: RowOrder,
  columns: GridColumn<T>[],
  columnFilters: Record<string, ColumnFilterValue>,
  // 追加(B-2): 列キー → Float64 key の table(任意)。number(comparison/range)列のみ収録。
  //   未指定なら全列が従来経路へ倒れ、現状とバイト等価です(set/text/select/filterFn は元から key 不使用)。
  numericKeys?: ReadonlyMap<string, Float64Array>,
  // 追加(filter-ext D): 相対日付プリセットの解決基準時刻です(既定 = 現在。テストで固定します)。
  //   フィルター再計算のたびに解決されるため、日付が変わった後の再計算で範囲が追従します。
  //   変更(監査 L-15): 日付が変わったときの再計算は、行パイプライン(engine/rowPipeline の relativeDateKey)が
  //   controllers/dateRolloverStore の日付キーを memo 入力に足して起こします。
  now?: Date,
): RowOrder => {
  const predicates: CompiledColumnFilterPredicate<T>[] = [];
  // 変更(1.0.1 / 2026-11-09 実アプリの総点検 AP-06): 現在時刻は日付の条件があるときだけ読みます(全列で同じ時刻)。
  //   フィルターが無くても描画中に new Date() を読み、Next.js 16 の既定(cacheComponents)で `next build` が止まっていた。
  let resolveNow = now;
  for (const column of columns) {
    const filterValue = columnFilters[column.key];
    if (resolveNow === undefined && filterValue?.kind === 'dateSet' && filterValue.condition) {
      resolveNow = new Date();
    }
    const predicate = compileSingleColumnFilter(
      column,
      filterValue,
      numericKeys?.get(column.key),
      resolveNow,
    );
    if (predicate) {
      predicates.push(predicate);
    }
  }

  if (predicates.length === 0) {
    return order;
  }

  const length = order.length;
  const predicateCount = predicates.length;
  const result = new Int32Array(length);
  let count = 0;

  for (let pos = 0; pos < length; pos += 1) {
    const sourceIndex = order[pos];
    const row = rows[sourceIndex];
    let ok = true;
    for (let p = 0; p < predicateCount; p += 1) {
      if (!predicates[p](row, sourceIndex)) {
        ok = false;
        break;
      }
    }
    if (ok) {
      result[count] = sourceIndex;
      count += 1;
    }
  }

  if (count === length) {
    return order;
  }
  return result.slice(0, count);
};