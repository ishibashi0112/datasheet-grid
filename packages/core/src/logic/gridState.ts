import type {
  ColumnFilterJoin,
  ColumnFilterSecond,
  ColumnFilterValue,
  GridColumn,
  GridColumnPinned,
  GridColumnState,
  GridFilterState,
  GridRowKey,
  GridSortState,
  GridState,
  ParsedDateFilter,
  ParsedNumberFilter,
  ParsedTextFilter,
} from '../model/gridTypes.unbound';
// 追加(state v2): 列メタ適用時、pinned/order を AG Grid 互換の視覚順(left→center→right)へ
//   正規化するために再利用します。grid 本体の reorder 経路と同じ関数で、適用結果の pane 連結を
//   一致させます(視覚順 = 論理 index 空間の不変条件を applyState でも守るため)。
import { isSyntheticColumnKey } from './detailRow';
import {
  isColumnFilterSecondShape,
  isParsedDateFilterShape,
  isParsedNumberFilterShape,
  isParsedTextFilterShape,
} from './columnFilterConditions';
import { reorderColumnsByPaneKeepingGroupOrder } from './geometry';

// 追加(state #1): 列状態のシリアライズ(getState / applyState)の純ロジックです。ハンドル
//   (SpreadsheetGridHandle)から呼ばれ、DOM や reducer には触れません(値の組み立て / 複製 /
//   正規化だけを行います)。永続化(localStorage 等)は consumer に委ね、ここは「純粋な snapshot と、
//   外部入力を現行スキーマへ畳む migrate」だけを提供します。

// 状態スキーマのバージョンです。GridState.version に焼き、将来形式が変わったとき applyState 側で
//   旧バージョンを移行できるようにします。
//   - v1: columnWidths(手動リサイズ幅)/ filters / sort のみ。
//   - v2: 上記に加え columns(列メタ: 可視 / 順序 / ピン)を含めます。flex / width は含めません
//     (flex は grid UI で不変・width は columnWidths でカバー済みのため。詳細は GridColumnState 型参照)。
//   v1 保存値(columns フィールド無し)は migrateGridState で columns:undefined となり、列メタを
//   触らず幅 / フィルター / ソートのみ適用します(完全後方互換)。
export const GRID_STATE_VERSION = 2;

// 列フィルター値(判別共用体)を 1 段深くコピーします。getState の snapshot / applyState の正規化で、
//   reducer の現在オブジェクトと consumer 保持オブジェクトが参照を共有しないようにするためです。
//   - set    : values 配列を複製(mode はプリミティブ)。
//   - number : parsed(入れ子オブジェクト)も複製(null はそのまま)。
//   - text / date / select : 浅いコピーで十分(中身はプリミティブ)。
//   - custom : value は unknown(任意形)のため参照共有のまま(深いコピーは consumer 責務)。
export const cloneColumnFilterValue = (
  value: ColumnFilterValue,
): ColumnFilterValue => {
  switch (value.kind) {
    case 'set':
      return { ...value, values: [...value.values] };
    case 'number':
      return withClonedSecond({ ...value, parsed: value.parsed ? { ...value.parsed } : null });
    // 追加(filter-ext B/C): 複合(条件 AND 選択)は condition(入れ子)と set(values 配列)を
    //   複製します。numberSet / textSet で同形ですが、condition の型判別(数値 / テキスト)を
    //   保つため case は分けています(まとめると union spread で型が緩みます)。
    case 'numberSet':
      return withClonedSecond({
        ...value,
        condition: value.condition ? { ...value.condition } : null,
        set: value.set ? { ...value.set, values: [...value.set.values] } : null,
      });
    case 'textSet':
      return withClonedSecond({
        ...value,
        condition: value.condition ? { ...value.condition } : null,
        set: value.set ? { ...value.set, values: [...value.set.values] } : null,
      });
    case 'dateSet':
      return withClonedSecond({
        ...value,
        condition: value.condition ? { ...value.condition } : null,
        set: value.set ? { ...value.set, values: [...value.set.values] } : null,
      });
    case 'text':
    case 'date':
      return withClonedSecond({ ...value });
    case 'select':
      return { ...value };
    case 'custom':
      return { ...value };
  }
};

// 追加(1.17.0 / 2 つの条件): 2 つ目の条件(second)も 1 段深くコピーします(無い記述子はそのまま)。
const withClonedSecond = <V extends { second?: { join: ColumnFilterJoin; condition: object } | undefined }>(
  value: V,
): V => (value.second ? { ...value, second: { ...value.second, condition: { ...value.second.condition } } } : value);

// 追加(audit L-09): 外部入力の列フィルター値が「既知の kind + shape」かを判定します。
//   変更(1.0 前の最終チェック FC-06): 絞り込みが読むフィールドの型まで検査します(文字列であるべき value / raw /
//   values の要素、条件の mode と数値)。旧実装は配列 / 入れ子だけを見ていたため、{ kind: 'text' }(value 欠け)や
//   value が数値の値を通し、絞り込みで TypeError になってグリッドごと落ちていた(壊れた入力は捨てる = applyState の
//   「耐える」契約)。値の意味(日付として読めるか等)までは見ません(絞り込み側が読めない条件を無視する)。
// 変更(1.17.0): 条件の形の検査は logic/columnFilterConditions と共有します(2 つ目の条件の検査も同じ規則)。
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';
const isSetMode = (x: unknown): boolean => x === undefined || x === 'include' || x === 'exclude';
const isStringArray = (x: unknown): boolean => Array.isArray(x) && x.every((item) => typeof item === 'string');
const isParsedNumberFilter = (x: unknown): boolean => x === null || isParsedNumberFilterShape(x);
const isParsedTextFilter = (x: unknown): boolean => x === null || isParsedTextFilterShape(x);
const isParsedDateFilter = (x: unknown): boolean => x === null || isParsedDateFilterShape(x);
const isSetPart = (x: unknown): boolean => x === null || (isRecord(x) && isSetMode(x.mode) && isStringArray(x.values));
const isAcceptableColumnFilterValue = (value: unknown): value is ColumnFilterValue => {
  if (!isRecord(value) || !('kind' in value)) {
    return false;
  }
  const v = value;
  switch (v.kind) {
    case 'set':
      return isSetMode(v.mode) && isStringArray(v.values);
    case 'number':
      return typeof v.raw === 'string' && isParsedNumberFilter(v.parsed ?? null);
    case 'numberSet':
      return isParsedNumberFilter(v.condition ?? null) && isSetPart(v.set ?? null);
    case 'textSet':
      return isParsedTextFilter(v.condition ?? null) && isSetPart(v.set ?? null);
    case 'dateSet':
      return isParsedDateFilter(v.condition ?? null) && isSetPart(v.set ?? null);
    case 'text':
    case 'date':
    case 'select':
      return typeof v.value === 'string';
    case 'custom':
      return true;
    default:
      return false;
  }
};

// 追加(1.17.0 / 2 つの条件): 外から来た記述子の、形の合わない 2 つ目の条件と読めない条件の種類(text / date の mode)を
//   外します(記述子の残りは使う = 「形の合わない second は捨てる」)。形の合う second は 1 つ目が無くてもそのまま残し、
//   絞り込みと要約が 1 つ目のあるときだけ読みます。
const TEXT_FILTER_MODES = new Set(['contains', 'equals', 'startsWith', 'endsWith', 'blank', 'notBlank']);
export const dropMalformedConditionParts = (value: ColumnFilterValue): ColumnFilterValue => {
  const raw = value as ColumnFilterValue & { second?: unknown; mode?: unknown };
  const badSecond = raw.second !== undefined && !isColumnFilterSecondShape(raw.kind, raw.second);
  const badMode =
    (raw.kind === 'text' || raw.kind === 'date') && raw.mode !== undefined && !TEXT_FILTER_MODES.has(raw.mode as string);
  if (!badSecond && !badMode) {
    return value;
  }
  const next: Record<string, unknown> = { ...raw };
  if (badSecond) {
    delete next.second;
  }
  if (badMode) {
    delete next.mode;
  }
  return next as ColumnFilterValue;
};

// columnFilters マップを値ごと clone して新規マップを返します(キー集合は同一)。
export const cloneColumnFilters = (
  columnFilters: Record<string, ColumnFilterValue>,
): Record<string, ColumnFilterValue> => {
  const next: Record<string, ColumnFilterValue> = {};
  for (const key of Object.keys(columnFilters)) {
    next[key] = cloneColumnFilterValue(columnFilters[key]);
  }
  return next;
};

// 追加(state v2): GridColumnState 1 件を新規オブジェクトとして複製します(buildGridState の
//   「全フィールド新規」契約のため)。未指定(undefined)フィールドは付与しません。
const cloneColumnStateEntry = (entry: GridColumnState): GridColumnState => {
  const next: GridColumnState = { key: entry.key };
  if (entry.visible !== undefined) {
    next.visible = entry.visible;
  }
  if (entry.pinned !== undefined) {
    next.pinned = entry.pinned;
  }
  if (entry.rowGroup !== undefined) {
    next.rowGroup = entry.rowGroup;
  }
  return next;
};

// 追加(state v2): columns prop(consumer 所有・GridColumn 配列)から、シリアライズ対象の列メタ
//   (key / visible / pinned)だけを配列順で抽出します(純粋・read-only)。
//   - 配列順 = 列順です(grid は reorderColumnsByPane で pane 連結正規化済みの順序を columns へ載せます)。
//   - visible / pinned が未指定(undefined)のエントリは当該フィールドを省略し、JSON 往復後の形
//     (フィールド absent)と一致させます。これにより isSameColumnStateArray の比較が対称になります。
//   - flex / width は意図的に含めません(flex は grid UI で不変・width は columnWidths でカバー済み)。
// 変更(1.2.0 / H-04): includeGrouping(includeGroupingInState)のときは、rowGroup を書いた列の rowGroup も入れます。
export const extractColumnState = <T,>(
  columns: GridColumn<T>[],
  includeGrouping = false,
): GridColumnState[] =>
  columns.map((column) => {
    const entry: GridColumnState = { key: column.key };
    if (column.visible !== undefined) {
      entry.visible = column.visible;
    }
    if (column.pinned !== undefined) {
      entry.pinned = column.pinned;
    }
    if (includeGrouping && column.rowGroup !== undefined) {
      entry.rowGroup = column.rowGroup;
    }
    return entry;
  });

// 現在の永続スライス(手動リサイズ幅 / フィルター / ソート)+ 列メタ(v2)から GridState snapshot を
//   組み立てます(純粋・副作用なし)。返り値は全フィールドが新規オブジェクト/配列で、consumer がその
//   まま mutate しても reducer の内部状態へは波及しません(逆も同様)。そのまま JSON.stringify して
//   保存できます。columns は extractColumnState で抽出済みの GridColumnState 配列を渡します
//   (空配列でも version は v2 のまま=列メタ「全列なし」ではなく「空グリッド」の意。実運用では
//   getState が常に全列を渡すため、空配列は列ゼロのグリッドだけです)。
// 変更(1.2.0 / H-04): collapsedGroups(折りたたんだグループのキー)を渡したときだけ、その複製を入れます
//   (includeGroupingInState のとき。渡さなければ 1.1 までと同じ形)。
export const buildGridState = (
  columnWidths: Record<string, number>,
  filters: GridFilterState,
  sort: GridSortState,
  columns: GridColumnState[] = [],
  version: number = GRID_STATE_VERSION,
  collapsedGroups?: Iterable<string>,
  // 追加(1.6.0 / 列見出しの多段化): 閉じている列のグループ(開閉できるグループがあるときだけ渡す)。
  closedColumnGroups?: Iterable<string>,
  // 追加(1.9.0 / ツリーデータ): 閉じている親の行のキー(ツリーデータのときだけ渡す)。
  closedTreeRows?: Iterable<GridRowKey>,
  // 追加(1.15.0 / ページ送り): 今のページと 1 ページの行の数(ページ送りが効いているときだけ渡す)。
  pagination?: { page: number; pageSize: number } | null,
): GridState => {
  const state: GridState = {
    version,
    columnWidths: { ...columnWidths },
    filters: {
      globalText: filters.globalText,
      columnFilters: cloneColumnFilters(filters.columnFilters),
    },
    // エントリ(columnKey / direction)も複製します。
    sort: sort.map((entry) => ({ ...entry })),
    // 列メタも 1 件ずつ新規オブジェクトへ複製します(呼び出し側が共有配列を渡しても安全)。
    columns: columns.map(cloneColumnStateEntry),
  };
  if (collapsedGroups !== undefined) {
    state.collapsedGroups = Array.from(collapsedGroups);
  }
  if (closedColumnGroups !== undefined) {
    state.closedColumnGroups = Array.from(closedColumnGroups);
  }
  if (closedTreeRows !== undefined) {
    state.closedTreeRows = Array.from(closedTreeRows);
  }
  if (pagination) {
    state.page = pagination.page;
    state.pageSize = pagination.pageSize;
  }
  return state;
};

// applyState に渡る外部入力(localStorage 等の deserialize 結果)を、現行スキーマの GridState へ
//   防御的に正規化します。型不一致 / 欠損フィールドは既定へ畳み、reducer が消費できる形へ揃えます。
//   - columnWidths : 0 以上の有限数値のエントリだけ採用(それ以外は捨てる)。
//   - filters      : globalText は string(既定 '')、columnFilters は kind を持つオブジェクトだけ採用。
//                    値の kind 中身までは検証しません(getState 出力の往復を前提とします)。
//   - sort         : columnKey(string)+ direction('asc' | 'desc')のエントリだけ採用。
//   version は入力値に関わらず現行(GRID_STATE_VERSION)へ揃えます。返り値は新規オブジェクト/配列で、
//   consumer 保持オブジェクトと参照を共有しません(applyState の dispatch ペイロードとして安全)。
export const migrateGridState = (input: unknown): GridState => {
  const source =
    input && typeof input === 'object'
      ? (input as Record<string, unknown>)
      : {};

  // columnWidths: number(有限)値のみ採用します。
  // 修正(audit L-17): 負の幅は捨てます(描画側の `columnWidths[key] ?? column.width` をすり抜けて列が潰れていた)。
  //   0 は `minWidth: 0` の列を手動で縮めた幅として往復しうるため採用します。
  const columnWidths: Record<string, number> = {};
  const rawWidths = source.columnWidths;
  if (rawWidths && typeof rawWidths === 'object') {
    const widthMap = rawWidths as Record<string, unknown>;
    for (const key of Object.keys(widthMap)) {
      const w = widthMap[key];
      if (typeof w === 'number' && Number.isFinite(w) && w >= 0) {
        columnWidths[key] = w;
      }
    }
  }

  // filters: globalText(string)+ columnFilters(object)を防御的に取り出します。
  const rawFilters =
    source.filters && typeof source.filters === 'object'
      ? (source.filters as Record<string, unknown>)
      : {};
  const globalText =
    typeof rawFilters.globalText === 'string' ? rawFilters.globalText : '';
  const columnFilters: Record<string, ColumnFilterValue> = {};
  const rawColumnFilters = rawFilters.columnFilters;
  if (rawColumnFilters && typeof rawColumnFilters === 'object') {
    const filterMap = rawColumnFilters as Record<string, unknown>;
    for (const key of Object.keys(filterMap)) {
      const v = filterMap[key];
      // 変更(audit L-09): 既知の kind かつ最小限の shape(配列であるべき values 等)を満たすものだけ採用し、
      //   それ以外は捨てます。旧実装は「kind を持つオブジェクト」を無条件に clone していたため、未知 kind
      //   (将来版の保存 state を旧版が読む)では undefined を格納して次の getState / onStateChange で
      //   TypeError、values 欠損では clone 自体が throw していました。値は clone して参照を切ります。
      if (isAcceptableColumnFilterValue(v)) {
        columnFilters[key] = cloneColumnFilterValue(dropMalformedConditionParts(v));
      }
    }
  }

  // sort: 配列のうち columnKey(string)+ direction('asc' | 'desc')のエントリだけ採用します。
  const sort: GridSortState = [];
  const rawSort = source.sort;
  if (Array.isArray(rawSort)) {
    for (const entry of rawSort) {
      if (entry && typeof entry === 'object') {
        const e = entry as Record<string, unknown>;
        if (
          typeof e.columnKey === 'string' &&
          (e.direction === 'asc' || e.direction === 'desc')
        ) {
          sort.push({ columnKey: e.columnKey, direction: e.direction });
        }
      }
    }
  }

  // 追加(state v2): columns(列メタ)。配列のときだけ、各エントリを防御的に正規化します。
  //   - key は string 必須(無し/非 string は drop)。
  //   - visible は boolean のときだけ採用(それ以外は省略 = 未指定)。
  //   - pinned は 'left' | 'right' のときだけ採用(それ以外は省略 = 非固定)。
  //   columns フィールドが配列なら正規化済み配列(全無効なら空配列)を、配列でない / 非存在なら undefined を
  //   返します。undefined = 列メタ未適用(v1 後方互換: v1 保存値は columns フィールドが無いため undefined)。
  //   空配列([])は「present だが列メタ無し(0 列 or 全無効)」で、buildGridState 出力との往復一致のため
  //   undefined へ潰しません(applyState では [] 適用=実質 no-op)。
  //   - 同じ key が 2 回以上あれば最初の 1 つだけ使います(追加: 段階 2 の確かめ直し S-N2。手で書いた / 壊れた保存値で
  //     列が二重に並んでいた)。
  let columns: GridColumnState[] | undefined;
  const rawColumns = source.columns;
  if (Array.isArray(rawColumns)) {
    const normalized: GridColumnState[] = [];
    const seenKeys = new Set<string>();
    for (const item of rawColumns) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const e = item as Record<string, unknown>;
      if (typeof e.key !== 'string' || seenKeys.has(e.key)) {
        continue;
      }
      seenKeys.add(e.key);
      const entry: GridColumnState = { key: e.key };
      if (typeof e.visible === 'boolean') {
        entry.visible = e.visible;
      }
      if (e.pinned === 'left' || e.pinned === 'right') {
        entry.pinned = e.pinned;
      }
      // 追加(1.2.0 / H-04): rowGroup は boolean のときだけ採用します。
      if (typeof e.rowGroup === 'boolean') {
        entry.rowGroup = e.rowGroup;
      }
      normalized.push(entry);
    }
    columns = normalized;
  }

  const state: GridState = {
    version: GRID_STATE_VERSION,
    columnWidths,
    filters: { globalText, columnFilters },
    sort,
    columns,
  };
  // 追加(1.2.0 / H-04): collapsedGroups は配列のときだけ、文字列のキーを重なりなしで採用します。
  if (Array.isArray(source.collapsedGroups)) {
    state.collapsedGroups = Array.from(
      new Set(source.collapsedGroups.filter((key): key is string => typeof key === 'string')),
    );
  }
  // 追加(1.6.0 / 列見出しの多段化): closedColumnGroups も同じ(配列のときだけ、文字列のキーを重なりなし)。
  if (Array.isArray(source.closedColumnGroups)) {
    state.closedColumnGroups = Array.from(
      new Set(source.closedColumnGroups.filter((key): key is string => typeof key === 'string')),
    );
  }
  // 追加(1.9.0 / ツリーデータ): closedTreeRows は配列のときだけ、文字列か有限の数のキーを重なりなしで採用します。
  if (Array.isArray(source.closedTreeRows)) {
    state.closedTreeRows = Array.from(
      new Set(
        source.closedTreeRows.filter(
          (key): key is GridRowKey => typeof key === 'string' || (typeof key === 'number' && Number.isFinite(key)),
        ),
      ),
    );
  }
  // 追加(1.15.0 / ページ送り): page は 0 以上の数、pageSize は 1 以上の数のときだけ(小数は切り捨て)。
  if (typeof source.page === 'number' && Number.isFinite(source.page) && source.page >= 0) {
    state.page = Math.floor(source.page);
  }
  if (typeof source.pageSize === 'number' && Number.isFinite(source.pageSize) && source.pageSize >= 1) {
    state.pageSize = Math.floor(source.pageSize);
  }
  return state;
};

// 追加(dogfood DU-06): applyState の入力を、渡されたスライスだけを持つ形へ正規化します(渡さないスライスは今のまま
//   残すため)。値の正規化は migrateGridState と同じで、ここでは「どのスライスが渡されたか」だけを足します。
//   - 渡された = そのキーの値が undefined でない(null なども「渡された」= 既定へ戻す。従来どおり)。
//   - filters がオブジェクトなら globalText / columnFilters を別々に見ます(片方だけ変えられる)。オブジェクトでない
//     (null 等)ときは両方を既定へ戻します(従来どおり)。
//   - columns は migrateGridState のまま(配列のときだけ。v1 互換)。
export type NormalizedGridStatePatch = {
  columnWidths?: Record<string, number>;
  filters?: { globalText?: string; columnFilters?: Record<string, ColumnFilterValue> };
  sort?: GridSortState;
  columns?: GridColumnState[];
  collapsedGroups?: string[];
  closedColumnGroups?: string[];
  closedTreeRows?: GridRowKey[];
  page?: number;
  pageSize?: number;
};

export const migrateGridStatePatch = (input: unknown): NormalizedGridStatePatch => {
  const full = migrateGridState(input);
  const source =
    input && typeof input === 'object'
      ? (input as Record<string, unknown>)
      : {};
  const patch: NormalizedGridStatePatch = {};
  if (source.columnWidths !== undefined) {
    patch.columnWidths = full.columnWidths;
  }
  if (source.filters !== undefined) {
    const rawFilters = source.filters;
    if (rawFilters && typeof rawFilters === 'object') {
      const filters = rawFilters as Record<string, unknown>;
      const next: NonNullable<NormalizedGridStatePatch['filters']> = {};
      if (filters.globalText !== undefined) {
        next.globalText = full.filters.globalText;
      }
      if (filters.columnFilters !== undefined) {
        next.columnFilters = full.filters.columnFilters;
      }
      if (next.globalText !== undefined || next.columnFilters !== undefined) {
        patch.filters = next;
      }
    } else {
      patch.filters = { ...full.filters };
    }
  }
  if (source.sort !== undefined) {
    patch.sort = full.sort;
  }
  if (full.columns !== undefined) {
    patch.columns = full.columns;
  }
  if (full.collapsedGroups !== undefined) {
    patch.collapsedGroups = full.collapsedGroups;
  }
  if (full.closedColumnGroups !== undefined) {
    patch.closedColumnGroups = full.closedColumnGroups;
  }
  if (full.closedTreeRows !== undefined) {
    patch.closedTreeRows = full.closedTreeRows;
  }
  if (full.page !== undefined) {
    patch.page = full.page;
  }
  if (full.pageSize !== undefined) {
    patch.pageSize = full.pageSize;
  }
  return patch;
};

// 追加(dogfood DF-04): 今の列定義(columns prop)に無い列キーの幅 / 列フィルター / ソートを捨てます。古い保存状態を
//   戻したとき、無い列のフィルターが残って 0 件になり、チップにもフィルターの管理にも出ないので画面から外せなかった
//   ため。捨てた列キー(重複なし・見つけた順)も返します(開発時の警告用)。columns(列メタ)は applyColumnState が
//   無い列を捨てるのでここでは触りません。
// 変更(別視点のレビュー): ライブラリが足す列(自動グループ列など)の幅は捨てません(自動グループ列は手で幅を変えられ、
//   getState() の columnWidths に入るため。捨てると applyState(getState()) で幅が戻り、見当違いの警告も出ていた)。
export const dropUnknownColumnKeys = (
  patch: NormalizedGridStatePatch,
  knownKeys: ReadonlySet<string>,
): { patch: NormalizedGridStatePatch; dropped: string[] } => {
  const dropped: string[] = [];
  const drop = (key: string) => {
    if (!dropped.includes(key)) {
      dropped.push(key);
    }
  };
  const next: NormalizedGridStatePatch = { ...patch };
  if (patch.columnWidths) {
    const widths: Record<string, number> = {};
    for (const key of Object.keys(patch.columnWidths)) {
      if (knownKeys.has(key) || isSyntheticColumnKey(key)) {
        widths[key] = patch.columnWidths[key] as number;
      } else {
        drop(key);
      }
    }
    next.columnWidths = widths;
  }
  if (patch.filters?.columnFilters) {
    const columnFilters: Record<string, ColumnFilterValue> = {};
    for (const key of Object.keys(patch.filters.columnFilters)) {
      const value = patch.filters.columnFilters[key];
      if (knownKeys.has(key) && value) {
        columnFilters[key] = value;
      } else {
        drop(key);
      }
    }
    next.filters = { ...patch.filters, columnFilters };
  }
  if (patch.sort) {
    next.sort = patch.sort.filter((entry) => {
      if (knownKeys.has(entry.columnKey)) {
        return true;
      }
      drop(entry.columnKey);
      return false;
    });
  }
  return { patch: next, dropped };
};

// 追加(state v2): 保存列メタ(GridColumnState[])を現在の columns 定義へ key ベースでマージし、
//   新しい columns 配列を返します(純粋・副作用なし)。applyState から onColumnsChange へ渡す前提です。
//   方針:
//   - 保存メタの key 順で現 columns を並べ替えます(reorder の復元)。保存に在って現 columns に無い
//     key は drop(削除列)。現 columns に在って保存に無い key は末尾へ追加(新規列・相対順を保持)。
//   - 各列へ保存の visible / pinned を適用します(undefined もそのまま反映 = 既定へ戻す)。新規列(保存
//     メタ無し)は consumer 宣言の visible / pinned を保持します。
//   - render fn / title / filterType / flex など非シリアライズ項目は現 columns から引き継ぎます
//     ({ ...column } で spread。flex は触らないため素通しです)。
//   - 【幅の保全】savedWidths(v1 columnWidths)にエントリがある列は column.width へ焼き込みます。
//     列定義の width も保存幅に揃えておくことで、columns 変化時の列幅 state 整合(reconcileColumnWidths。
//     width が「エントリと異なる値」へ変わった列だけエントリを捨てる)でエントリが保全されます
//     (grid 本体の pin / visible / reorder ハンドラと同じ"保全"方向。監査 RD-5 / M-03 で全置換から整合へ)。
//   - 最後に reorderColumnsByPane で pane 連結正規化します(視覚順 = 論理 index 空間。grid の reorder
//     経路と一致させ、pinned 復元後のグルーピングを確定します)。
export const applyColumnState = <T,>(
  currentColumns: GridColumn<T>[],
  savedColumnState: GridColumnState[],
  savedWidths: Record<string, number>,
): GridColumn<T>[] => {
  const byKey = new Map(currentColumns.map((column) => [column.key, column]));
  const consumedKeys = new Set<string>();

  // 1 列分の適用(meta 有無 / 保存幅有無で分岐)。変更不要なら参照を保持します。
  const applyOne = (
    column: GridColumn<T>,
    meta: GridColumnState | undefined,
  ): GridColumn<T> => {
    const savedWidth = savedWidths[column.key];
    const hasSavedWidth = typeof savedWidth === 'number';
    if (!meta && !hasSavedWidth) {
      return column;
    }
    const next: GridColumn<T> = { ...column };
    if (meta) {
      // visible / pinned は保存値(undefined 含む)をそのまま反映=保存時のレイアウトへ復元。
      next.visible = meta.visible;
      next.pinned = meta.pinned;
      // 追加(1.2.0 / H-04): rowGroup は保存にある列だけ戻します(includeGroupingInState で保存したとき。無ければ列定義のまま)。
      if (meta.rowGroup !== undefined) {
        next.rowGroup = meta.rowGroup;
      }
    }
    if (hasSavedWidth) {
      next.width = savedWidth;
    }
    return next;
  };

  // 1) 保存 key 順で並べ替え(現 columns に在るものだけ。無い key=削除列は drop)。
  const ordered: GridColumn<T>[] = [];
  for (const meta of savedColumnState) {
    const column = byKey.get(meta.key);
    // 同じ key が重なっていたら最初の 1 つだけ(migrateGridState でも捨てるが、直接渡されたときのため)。
    if (!column || consumedKeys.has(meta.key)) {
      continue;
    }
    consumedKeys.add(meta.key);
    ordered.push(applyOne(column, meta));
  }
  // 2) 保存に無い新規列を末尾へ(現 columns の相対順を保持。consumer 宣言の visible/pinned は維持)。
  for (const column of currentColumns) {
    if (consumedKeys.has(column.key)) {
      continue;
    }
    ordered.push(applyOne(column, undefined));
  }
  // 3) pane 連結正規化(grid の reorder と同じ視覚順)。
  // 変更(1.2.0 の見直し QG-3): グループ元の列どうしの順(= グループ化の階層)は保存のまま保ちます(固定のペインごとに
  //   並べ直すと、列メニューで「中央の列 → 左固定の列」の順にグループ化した階層が入れ替わり、開閉のキーも合わなくなっていた)。
  return reorderColumnsByPaneKeepingGroupOrder(ordered);
};

// 追加(1.3.0 / Solid 版の品質の段 2 S10-01): applyColumnState の結果が今の列と同じ並び・表示・固定・幅・グループ化か
//   (applyState が onColumnsChange を呼ぶかを決める)。同じなら呼ばない(2 つの表の列を互いの onColumnsChange → applyState で
//   そろえると、何も変わらなくても呼び合いが止まらず、スタックが溢れていた)。
export const isSameColumnLayout = <T,>(current: readonly GridColumn<T>[], next: readonly GridColumn<T>[]): boolean =>
  current.length === next.length &&
  current.every((column, index) => {
    const other = next[index];
    return (
      other !== undefined &&
      (column === other ||
        (column.key === other.key &&
          column.visible === other.visible &&
          column.pinned === other.pinned &&
          column.width === other.width &&
          column.rowGroup === other.rowGroup))
    );
  });

// 追加(段階 2 の確かめ直し): 保存した状態(getState() の値)の列メタ(並び / 表示 / 固定)を列定義へ当てた新しい配列を返す
//   公開の関数です。initialState は列メタを使わない(列は columns prop で決める)ので、マウントの前にこれで columns を作ります
//   (これまでは方法が無く、アプリが同じ関数を自作していた)。applyState と同じ規則(保存に無い列は末尾、今の列に無い保存の
//   列は捨てる、固定列ごとに並べ直す)で、幅は列定義へ焼き込みません(initialState の columnWidths で戻す)。保存した columns が
//   無い / 読めないときは渡した配列をそのまま返します。
// 変更(段階 2 の確かめ直し): readonly の配列(as const の列定義など)も受けます。そのまま返すときも columns prop へ渡せるよう
//   型は C[] にします(グリッドは columns を書き換えない)。
// 変更(1.0 の準備): pinned の型は公開型の GridColumnPinned で書きます(内部用の束縛の GridColumn から引くと、利用側が
//   推論のまま export したときの d.ts が core の内部のパスを指すため)。
// 変更(1.0.2 の確かめ直し): 省略可の項目に `| undefined` を足します(K-08。利用側の exactOptionalPropertyTypes で、
//   GridColumn<T>[](visible / pinned が `X | undefined`)を渡すと型エラーになっていた)。
export const restoreColumnsFromState = <
  C extends { key: string; visible?: boolean | undefined; pinned?: GridColumnPinned | undefined },
>(
  columns: readonly C[],
  state: unknown,
): C[] => {
  if (state === null || typeof state !== 'object') {
    return columns as C[];
  }
  const saved = migrateGridStatePatch(state).columns;
  if (!saved) {
    return columns as C[];
  }
  return applyColumnState(columns as unknown as GridColumn<unknown>[], saved, {}) as unknown as C[];
};
// 追加(filter-ext C): ParsedTextFilter(テキスト条件)の構造等価です。
const isSameParsedTextFilter = (
  a: ParsedTextFilter | null,
  b: ParsedTextFilter | null,
): boolean => {
  if (a === null || b === null) {
    return a === b;
  }
  if (
    a.mode === 'blank' ||
    a.mode === 'notBlank' ||
    b.mode === 'blank' ||
    b.mode === 'notBlank'
  ) {
    return a.mode === b.mode;
  }
  return a.mode === b.mode && a.value === b.value;
};

// 追加(filter-ext D): ParsedDateFilter(日付条件)の構造等価です。
const isSameParsedDateFilter = (
  a: ParsedDateFilter | null,
  b: ParsedDateFilter | null,
): boolean => {
  if (a === null || b === null) {
    return a === b;
  }
  if (a.mode !== b.mode) {
    return false;
  }
  if (a.mode === 'range' && b.mode === 'range') {
    return a.from === b.from && a.to === b.to;
  }
  if (a.mode === 'preset' && b.mode === 'preset') {
    return a.preset === b.preset;
  }
  if (a.mode === 'blank' || a.mode === 'notBlank') {
    return true;
  }
  return (
    'value' in a && 'value' in b && a.value === b.value
  );
};

// 追加(filter-ext C): 複合フィルター(numberSet / textSet / dateSet)の set 部分の構造等価です
//   (mode 既定 include + values 順序込み比較。null = 全選択)。
const isSameComboSetPart = (
  a: { mode?: 'include' | 'exclude'; values: string[] } | null,
  b: { mode?: 'include' | 'exclude'; values: string[] } | null,
): boolean => {
  if (a === null || b === null) {
    return a === b;
  }
  return (
    (a.mode ?? 'include') === (b.mode ?? 'include') &&
    a.values.length === b.values.length &&
    a.values.every((v, i) => v === b.values[i])
  );
};

// 追加(state #2 / onStateChange): number フィルターの parsed(解釈結果)の構造等価です。
//   どちらか null なら参照(= null 同士)で判定。mode 不一致は不等、同一 mode は中身を比較します。
const isSameParsedNumberFilter = (
  a: ParsedNumberFilter | null,
  b: ParsedNumberFilter | null,
): boolean => {
  if (a === null || b === null) {
    return a === b;
  }
  if (a.mode === 'comparison' && b.mode === 'comparison') {
    return a.operator === b.operator && a.value === b.value;
  }
  if (a.mode === 'range' && b.mode === 'range') {
    return a.min === b.min && a.max === b.max;
  }
  // 追加(filter-ext A): blank / notBlank は mode 自体が中身のすべてです(値を持たない)。
  if (a.mode === 'blank' || a.mode === 'notBlank') {
    return a.mode === b.mode;
  }
  return false;
};

// 追加(state #2 / onStateChange): 列フィルター値(判別共用体)の構造等価です。
//   kind が異なれば不等。各 kind の中身(set の values 配列・number の raw/parsed・text/date/select の
//   value)を比較します。custom の value(unknown)は深い比較が不能なため Object.is(参照同一)で判定し、
//   buildGridState が参照共有でコピーする規約と整合させます(同じ filter なら同一参照 → 等価)。
// 変更(監査 B-11): reducer の filter/setColumn の同値判定にも使うため export します。
export const isSameColumnFilterValue = (
  a: ColumnFilterValue,
  b: ColumnFilterValue,
): boolean => {
  switch (a.kind) {
    case 'set':
      return (
        b.kind === 'set' &&
        (a.mode ?? 'include') === (b.mode ?? 'include') &&
        a.values.length === b.values.length &&
        a.values.every((v, i) => v === b.values[i])
      );
    case 'number':
      return (
        b.kind === 'number' &&
        a.raw === b.raw &&
        isSameParsedNumberFilter(a.parsed, b.parsed) &&
        isSameSecond(a.second, b.second, isSameParsedNumberFilter)
      );
    // 追加(filter-ext B/C): 複合(条件 AND 選択)は condition と set(mode + values)を
    //   それぞれ構造比較します(set 部分の規則は kind:'set' と同一)。
    case 'numberSet':
      return (
        b.kind === 'numberSet' &&
        isSameParsedNumberFilter(a.condition, b.condition) &&
        isSameComboSetPart(a.set, b.set) &&
        isSameSecond(a.second, b.second, isSameParsedNumberFilter)
      );
    case 'textSet':
      return (
        b.kind === 'textSet' &&
        isSameParsedTextFilter(a.condition, b.condition) &&
        isSameComboSetPart(a.set, b.set) &&
        isSameSecond(a.second, b.second, isSameParsedTextFilter)
      );
    case 'dateSet':
      return (
        b.kind === 'dateSet' &&
        isSameParsedDateFilter(a.condition, b.condition) &&
        isSameComboSetPart(a.set, b.set) &&
        isSameSecond(a.second, b.second, isSameParsedDateFilter)
      );
    // 変更(1.17.0): 条件の種類(省く = 含む)と 2 つ目の条件も比べます。
    case 'text':
      return (
        b.kind === 'text' &&
        a.value === b.value &&
        (a.mode ?? 'contains') === (b.mode ?? 'contains') &&
        isSameSecond(a.second, b.second, isSameParsedTextFilter)
      );
    case 'date':
      return (
        b.kind === 'date' &&
        a.value === b.value &&
        (a.mode ?? 'contains') === (b.mode ?? 'contains') &&
        isSameSecond(a.second, b.second, isSameParsedTextFilter)
      );
    case 'select':
      return b.kind === 'select' && a.value === b.value;
    case 'custom':
      return b.kind === 'custom' && Object.is(a.value, b.value);
  }
};

// 追加(1.17.0 / 2 つの条件): 2 つ目の条件の構造等価です(無い同士は等しい)。
const isSameSecond = <C,>(
  a: ColumnFilterSecond<C> | undefined,
  b: ColumnFilterSecond<C> | undefined,
  isSameCondition: (x: C | null, y: C | null) => boolean,
): boolean => {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  return a.join === b.join && isSameCondition(a.condition, b.condition);
};

// number レコード(columnWidths)の構造等価です(キー集合 + 各値が一致)。
const isSameNumberRecord = (
  a: Record<string, number>,
  b: Record<string, number>,
): boolean => {
  const aKeys = Object.keys(a);
  if (aKeys.length !== Object.keys(b).length) {
    return false;
  }
  for (const key of aKeys) {
    if (!(key in b) || a[key] !== b[key]) {
      return false;
    }
  }
  return true;
};

// 列フィルターマップの構造等価です(キー集合 + 各値が isSameColumnFilterValue で一致)。
const isSameColumnFilters = (
  a: Record<string, ColumnFilterValue>,
  b: Record<string, ColumnFilterValue>,
): boolean => {
  const aKeys = Object.keys(a);
  if (aKeys.length !== Object.keys(b).length) {
    return false;
  }
  for (const key of aKeys) {
    if (!(key in b) || !isSameColumnFilterValue(a[key], b[key])) {
      return false;
    }
  }
  return true;
};

// 追加(state v2): columns(列メタ)配列の構造等価です。順序 + key + visible + pinned を比較します。
//   - undefined 同士は等価。片方だけ undefined は不等(v1↔v2 の取り違え / 列メタ有無の差を検出)。
//   - visible / pinned は未指定(extractColumnState で省略 → 値は undefined)同士も等価になります。
const isSameColumnStateArray = (
  a: GridColumnState[] | undefined,
  b: GridColumnState[] | undefined,
): boolean => {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (
      a[i].key !== b[i].key ||
      a[i].visible !== b[i].visible ||
      a[i].pinned !== b[i].pinned ||
      a[i].rowGroup !== b[i].rowGroup
    ) {
      return false;
    }
  }
  return true;
};

// 追加(state #2 / onStateChange): GridState 同士の構造等価です。version / columnWidths /
//   filters(globalText + columnFilters)/ sort / columns(v2 列メタ)をすべて深く比較します。
//   onStateChange の「永続スライスが実際に変化したか」判定に使います(参照比較では毎回不等になり得る
//   ため)。columns は順序 + visible + pinned の変化を検出します(列の可視 / 順序 / ピン変更で発火)。
// 追加(change-callbacks): フィルタースライス(globalText + columnFilters)の構造等価です。
//   onFiltersChange の「実際に変化したか」判定と isSameGridState が共有します。
export const isSameFilterState = (a: GridFilterState, b: GridFilterState): boolean =>
  a.globalText === b.globalText && isSameColumnFilters(a.columnFilters, b.columnFilters);

// 追加(change-callbacks): ソートスライスの構造等価です(順序 + columnKey + direction)。
export const isSameSortState = (a: GridSortState, b: GridSortState): boolean => {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].columnKey !== b[i].columnKey || a[i].direction !== b[i].direction) {
      return false;
    }
  }
  return true;
};

// 追加(change-callbacks): onFiltersChange / onSortChange へ渡す複製です(buildGridState と同じ複製規則。
//   consumer がそのまま保存 / 保持しても内部 state と共有されない)。
export const cloneFilterState = (filters: GridFilterState): GridFilterState => ({
  globalText: filters.globalText,
  columnFilters: cloneColumnFilters(filters.columnFilters),
});
export const cloneSortState = (sort: GridSortState): GridSortState => sort.map((entry) => ({ ...entry }));

// 追加(1.2.0 / H-04): 文字列の集まりの等しさ(順は問わない。片方だけ undefined なら違う)。
const isSameStringSet = <K extends GridRowKey>(a: K[] | undefined, b: K[] | undefined): boolean => {
  if (a === undefined || b === undefined) {
    return a === b;
  }
  if (a.length !== b.length) {
    return false;
  }
  const set = new Set(a);
  return b.every((key) => set.has(key));
};

// 追加(1.6.0 / 列見出しの多段化): GridState.closedColumnGroups に入れる値。開閉できるグループがあるときだけ、今の定義の開閉できる
//   グループの key だけを入れます(無いときは undefined = 入れない)。
export const resolveClosedColumnGroupsForState = (
  tree: { readonly hasCollapsible: boolean; readonly groups: ReadonlyMap<string, { readonly collapsible: boolean }> } | null | undefined,
  closedKeys: ReadonlySet<string> | null | undefined,
): string[] | undefined => {
  if (!tree || !tree.hasCollapsible) {
    return undefined;
  }
  const keys: string[] = [];
  closedKeys?.forEach((key) => {
    if (tree.groups.get(key)?.collapsible === true) {
      keys.push(key);
    }
  });
  return keys;
};

export const isSameGridState = (a: GridState, b: GridState): boolean => {
  if (a.version !== b.version) {
    return false;
  }
  if (!isSameNumberRecord(a.columnWidths, b.columnWidths)) {
    return false;
  }
  if (!isSameFilterState(a.filters, b.filters)) {
    return false;
  }
  if (!isSameSortState(a.sort, b.sort)) {
    return false;
  }
  if (!isSameColumnStateArray(a.columns, b.columns)) {
    return false;
  }
  // 追加(1.2.0 / H-04): 折りたたんだグループのキー(順は問わない)。
  if (!isSameStringSet(a.collapsedGroups, b.collapsedGroups)) {
    return false;
  }
  // 追加(1.6.0 / 列見出しの多段化): 閉じている列のグループ(順は問わない)。
  if (!isSameStringSet(a.closedColumnGroups, b.closedColumnGroups)) {
    return false;
  }
  // 追加(1.9.0 / ツリーデータ): 閉じている親の行(順は問わない)。
  if (!isSameStringSet(a.closedTreeRows, b.closedTreeRows)) {
    return false;
  }
  // 追加(1.15.0 / ページ送り): 今のページと 1 ページの行の数。
  if (a.page !== b.page || a.pageSize !== b.pageSize) {
    return false;
  }
  return true;
};

// 追加(state #2 / onStateChange): onStateChange を発火すべきかの判定結果です。
//   emit=発火するか / nextLast=次に保持すべき「最後に通知した state」(発火しない場合も更新規約あり)。
export type StateChangeDecision = {
  emit: boolean;
  nextLast: GridState | null;
};

// 追加(state #2 / onStateChange): onStateChange の発火可否を純粋に判定します(副作用なし)。
//   - isDragging(列リサイズ / 選択のドラッグ中): 確定前なので発火せず、lastEmitted も据え置きます
//     (prevLast を返す)。これで列リサイズの毎フレーム更新を握りつぶし、確定後 1 回に集約します。
//   - prevLast === null(初回): 発火せず、現在値を記録(nextLast=current)。マウント直後の通知を防ぎます。
//   - 前回通知と構造等価: 発火せず、記録は current で更新(参照だけ変わったケースを弾く)。
//   - それ以外: 発火し(emit=true)、current を記録します。
export const decideStateChangeEmit = (
  prevLast: GridState | null,
  current: GridState,
  isDragging: boolean,
): StateChangeDecision => {
  if (isDragging) {
    return { emit: false, nextLast: prevLast };
  }
  if (prevLast === null) {
    return { emit: false, nextLast: current };
  }
  if (isSameGridState(prevLast, current)) {
    return { emit: false, nextLast: current };
  }
  return { emit: true, nextLast: current };
};