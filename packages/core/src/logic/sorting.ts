import type { GridColumn, GridSortState } from '../model/gridTypes.unbound';
import { getCellValue } from '../utils/permissions';
import type { RowOrder } from './filtering';
import { resolveColumnEditor } from './columnEditor';
import { DEFAULT_MULTI_SELECT_SEPARATOR, resolveMultiSelectChipLabels } from './multiSelect';

// 追加(DS-1 / perf): 文字列比較用の共有コレーターです。
//   従来は compareUnknownValues 内で String.prototype.localeCompare(_, 'ja', opts) を
//   ペアごとに呼んでおり、これが文字列ソートの致命的なボトルネックでした
//   (20 万行・文字列キーの実測で約 7.5 秒)。同一オプションの Intl.Collator を
//   モジュールスコープで 1 度だけ生成して使い回すと、照合順序は localeCompare と
//   等価のまま約 30 倍高速になります(同条件で約 0.25 秒)。
//   仕様上 String.prototype.localeCompare(that, 'ja', opts) は
//   new Intl.Collator('ja', opts).compare(this, that) と同じ照合(符号が一致)です。
// 変更(Set Filter perf): getColumnSelectOptions の候補ソートからも再利用するため
//   export します(照合オプションは不変・並び順は従来と等価)。
export const STRING_COLLATOR = new Intl.Collator('ja', {
  numeric: true,
  sensitivity: 'base',
});

// 追加(監査 L-07 / L-08): sortOrder の fallback が値を分類する種別(数値 < 文字列。空値は方向によらず末尾)。
const SORT_KIND_NUMBER = 0;
const SORT_KIND_STRING = 1;
const SORT_KIND_BLANK = 2;

// 追加(監査 L-07): ソート上の「空値」判定です(null / undefined / 空白のみの文字列)。
//   フィルターの isBlankCellValue と同じ規則ですが、filtering ⇄ sorting の依存を増やさないためここに置きます。
const isBlankSortValue = (value: unknown): boolean =>
  value === null || value === undefined || String(value).trim() === '';

// 追加(1.11.0 の実アプリの点検 ED3-09 / ED2-10): 複数選択の列(値が配列)は画面の文字(候補の順に並べた名前を「、」で
//   つないだ文字)で並べます(値のコードをつないだ文字の順になり、画面からは読めない並びだった)。何も選んでいなければ空。
const toSortValue = <T,>(column: GridColumn<T>, value: unknown, row: T | undefined): unknown => {
  if (!Array.isArray(value)) {
    return value;
  }
  const labels = resolveMultiSelectChipLabels(resolveColumnEditor(column, row), value, row);
  if (labels === undefined) {
    return value;
  }
  return labels.length === 0 ? null : labels.join(DEFAULT_MULTI_SELECT_SEPARATOR);
};

// 追加(1.13.0 / 差分の表示): 2 つの行を今の並べ替えで比べる比較子(削除の行を並べ替えた表へ差し込む。decorate しない少ない行用)。
//   並べ替えが無い / 有効な列が無ければ null。比べ方は sortOrder と同じ(列ごとに toSortValue → compareSortValues)。
export const createRowSortComparator = <T,>(
  columns: readonly GridColumn<T>[],
  sort: GridSortState,
): ((a: T, b: T) => number) | null => {
  const resolved = sort.flatMap((entry) => {
    const column = columns.find((item) => item.key === entry.columnKey);
    return column ? [{ column, multiplier: entry.direction === 'asc' ? 1 : -1 }] : [];
  });
  if (resolved.length === 0) {
    return null;
  }
  return (a, b) => {
    for (const { column, multiplier } of resolved) {
      const result = compareSortValues(
        toSortValue(column, getCellValue(a, column), a),
        toSortValue(column, getCellValue(b, column), b),
        multiplier,
      );
      if (result !== 0) {
        return result;
      }
    }
    return 0;
  };
};

// 追加: 値比較を行います(昇順の比較子)。
// 変更(DS-1 / perf): 文字列フォールバックを共有 Intl.Collator 経由にしました。
// 変更(監査 L-07 / L-08): 値を「数値 / 文字列 / 空値」に分類してから比較する全順序にしました。
//   - 空値(null / undefined / 空白のみ)は最大(昇順で末尾)。従来は null / '' が Number() で 0 になり
//     数値の途中に、undefined だけが先頭に並んでいました。
//   - 数値(Number(値) が有限)< 文字列。同種内だけを比較します(数値は差、文字列は STRING_COLLATOR)。
//     従来はペアごとに数値 / 文字列比較を切り替えていたため、非数値が 1 件混ざると比較が循環し
//     (1.25 < 1.5 < '1.5x' < 1.25)、Array.prototype.sort の前提が崩れて他の数値の順序まで乱れました。
//   ソートで「空値は降順でも末尾」にするのは compareSortValues 側の責務です。
export const compareUnknownValues = (left: unknown, right: unknown) => {
  const leftBlank = isBlankSortValue(left);
  const rightBlank = isBlankSortValue(right);
  if (leftBlank || rightBlank) {
    return leftBlank === rightBlank ? 0 : leftBlank ? 1 : -1;
  }
  const leftNumber = Number(left);
  const rightNumber = Number(right);
  const leftNumeric = Number.isFinite(leftNumber);
  const rightNumeric = Number.isFinite(rightNumber);
  if (leftNumeric && rightNumeric) {
    return leftNumber - rightNumber;
  }
  if (leftNumeric !== rightNumeric) {
    return leftNumeric ? -1 : 1;
  }
  return STRING_COLLATOR.compare(String(left), String(right));
};

// 追加(監査 L-07): ソート方向込みの比較です。空値は昇順でも降順でも末尾に固定し(Excel と同じ)、
//   それ以外は compareUnknownValues に方向(multiplier = 1 / -1)を掛けます。sortOrder の正解定義です。
export const compareSortValues = (left: unknown, right: unknown, multiplier: number) => {
  const leftBlank = isBlankSortValue(left);
  const rightBlank = isBlankSortValue(right);
  if (leftBlank || rightBlank) {
    return leftBlank === rightBlank ? 0 : leftBlank ? 1 : -1;
  }
  return compareUnknownValues(left, right) * multiplier;
};

// 追加(MS-2 / マルチソート本体): ソートエントリ配列の「次状態」を返す純関数です。
//   発火口を 1 か所に集約し、列メニュー(単一置換)とヘッダー Shift+click(トグル)で
//   同じロジックを共有します。入力配列は破壊せず、常に新しい配列を返します。
//
//   additive=false (列メニュー / 単一置換):
//     - 現在がちょうど [{columnKey, direction}] の「単一・同方向」なら [](解除)。
//     - それ以外は [{columnKey, direction}] へ置換します(他列のソートは捨てます)。
//     ⇒ MS-1 の handleColumnMenuSortChange の inline 判定と完全同値です。
//
//   additive=true (ヘッダー Shift+click / トグル):
//     - 当該列が未登録            → 末尾(最低優先)に {columnKey, direction} を追加。
//     - 登録済みで direction が別  → 位置を保ったまま direction を更新。
//     - 登録済みで direction が同じ → 当該列のエントリのみ除去。
//   呼び出し側(controller)が direction を
//     existingDir ? 'desc' : 'asc'
//   で決めることで、ユーザー体験としては none → asc → desc → none の
//   サイクルになります(desc のときは direction='desc' を渡し、上記「同方向 → 除去」で
//   消えます)。
export const nextSortEntries = (
  current: GridSortState,
  columnKey: string,
  direction: 'asc' | 'desc',
  additive: boolean,
): GridSortState => {
  if (!additive) {
    const isSameSingle =
      current.length === 1 &&
      current[0].columnKey === columnKey &&
      current[0].direction === direction;
    return isSameSingle ? [] : [{ columnKey, direction }];
  }

  const index = current.findIndex((entry) => entry.columnKey === columnKey);
  if (index === -1) {
    // 未登録 → 末尾(最低優先)に追加。
    return [...current, { columnKey, direction }];
  }
  if (current[index].direction !== direction) {
    // 別方向 → 位置を保ったまま方向だけ更新。
    return current.map((entry, i) =>
      i === index ? { columnKey, direction } : entry,
    );
  }
  // 同方向 → 当該列のみ除去(残りの優先順位は維持)。
  return current.filter((_, i) => i !== index);
};

// 追加(MS-3-1 / 並び替え管理パネル): 管理パネルの明示編集用の純関数群です。
//   nextSortEntries(additive=true) は「同方向＝除去」のトグル意味論で Shift ジェスチャ
//   向けのため、ドロップダウン編集(同方向の再選択は no-op であるべき)・列差し替え・
//   優先順位の入れ替えには素直に乗りません。そこで管理パネル用に下記を分離します。
//   - すべて入力非破壊(常に新しい配列を返す)・単体テスト可で、nextSortEntries と同じ規約です。
//   - 単一ソース(uiState.sort)は不変。呼び出し側(SpreadsheetGrid)が結果を
//     setSort / clearSort へ流します(reducer / actions は不変)。
//
// addSortEntry: 末尾(最低優先)へレベルを追加します。
//   既に同じ列が含まれている場合は何もしません(パネル側は未使用列だけを「追加」候補に
//   出すため通常は起きませんが、純関数としての不変条件『1 列につき高々 1 エントリ』を守ります)。
export const addSortEntry = (
  current: GridSortState,
  columnKey: string,
  direction: 'asc' | 'desc',
): GridSortState => {
  if (current.some((entry) => entry.columnKey === columnKey)) {
    return current;
  }
  return [...current, { columnKey, direction }];
};

// setSortEntryDirection: 指定レベルの方向を「冪等にセット」します(トグルしません)。
//   index 範囲外や同方向(変化なし)のときは元配列をそのまま返します(無駄な参照変化を抑止)。
export const setSortEntryDirection = (
  current: GridSortState,
  index: number,
  direction: 'asc' | 'desc',
): GridSortState => {
  if (index < 0 || index >= current.length) {
    return current;
  }
  if (current[index].direction === direction) {
    return current;
  }
  return current.map((entry, i) =>
    i === index ? { ...entry, direction } : entry,
  );
};

// setSortEntryColumn: 指定レベルの対象列を差し替えます(Excel のレベル列変更相当)。
//   - 方向は当該レベルのものを維持します。
//   - 差し替え先の列が他レベルで既に使われている場合は、その他レベルを除去して
//     『1 列につき高々 1 エントリ』を保ちます(当該レベルの位置・優先順位は維持)。
//     パネル側は他レベルで使用中の列を選択肢から除くため通常は起きませんが、保険です。
//   - index 範囲外、または変化なし(同一列)のときは元配列をそのまま返します。
export const setSortEntryColumn = (
  current: GridSortState,
  index: number,
  columnKey: string,
): GridSortState => {
  if (index < 0 || index >= current.length) {
    return current;
  }
  if (current[index].columnKey === columnKey) {
    return current;
  }
  return current
    .map((entry, i) => (i === index ? { ...entry, columnKey } : entry))
    .filter((entry, i) => i === index || entry.columnKey !== columnKey);
};

// removeSortEntryAt: 指定レベルを除去します(残りの優先順位は維持)。
//   index 範囲外のときは元配列をそのまま返します。
export const removeSortEntryAt = (
  current: GridSortState,
  index: number,
): GridSortState => {
  if (index < 0 || index >= current.length) {
    return current;
  }
  return current.filter((_, i) => i !== index);
};

// 追加(MS-3-2 / 優先順位 DnD): 指定レベルを from から to へ移動します(配列 move)。
//   - 標準的な「配列 move」意味論です。to は除去後の挿入先 index(0..length-1)。
//     ドロップ位置(挿入スロット 0..length)からの -1 補正は呼び出し側(管理パネルの
//     finishDrag)が担います。ColumnChooser で computeSectionReorderedKeys が補正を持ち、
//     配列プリミティブを汚さない役割分担と同じです。
//   - すべて入力非破壊(常に新しい配列を返す)・単体テスト可で、他の sort 純関数と同規約です。
//   - from / to が範囲外、または from === to(動かない)のときは元配列をそのまま返します
//     (no-op ドラッグで参照を変えないため。setSort へ流しても再レンダーを誘発しません)。
export const moveSortEntry = (
  current: GridSortState,
  from: number,
  to: number,
): GridSortState => {
  if (from < 0 || from >= current.length || to < 0 || to >= current.length) {
    return current;
  }
  if (from === to) {
    return current;
  }
  const next = [...current];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
};

// 追加(DS-1 / index ベースパイプライン): order(RowOrder) を受け、並べ替えた order を
//   返す多列ソートです(本体のソート経路はこれに一本化済み。旧オブジェクト配列版は
//   DS-3-8 で削除)。規約:
//     - 多列の優先順位適用(resolved を先頭から比較、0 のとき次のキーへ)、
//     - 未解決(列が見つからない)エントリのスキップ、有効キー 0 件なら元 order を返す、
//     - 最終タイブレークは元 source index(= order[pos])で安定化、
//   sort が空 / 有効キー 0 件のときは同一参照を返します。
//
//   パフォーマンス上の要点(decorate-sort-undecorate / B-1: 数値列 Float64 typed key):
//     - 比較子の内側で getCellValue を毎回呼ぶ素朴な実装だと、呼び出し回数が
//       O(行数 × log 行数 × ソート列数) に膨らみます。アクティブ sort 列ごとに
//       「order 各位置のセル値」を事前に 1 回だけ取り出して配列化(decorate)し、
//       比較は decorate 済み値に対して行うことで O(行数 × ソート列数) に下げます。
//     - B-1(Float64 typed key): さらに「全アクティブ sort 列が数値」のときは、
//       decorate を unknown[] ではなく Float64Array(typed key)で行い、比較を
//       純粋な数値差分(分岐レス)にします。compareUnknownValues は比較ごとに
//       Number(...) を 2 回・Number.isFinite を 2 回呼ぶため、数値が文字列で
//       hydrate された列(CSV 由来など)では再 coercion が O(行数 × log 行数 × 列数)
//       に膨らみます。typed key 化でこれを「列ごと 1 回(O(行数))」へ前倒しし、比較は
//       key[a] - key[b] のみになります(500k 実測で約 +30〜57%。文字列で持つ数値列ほど効く)。
//     - 等価性: compareUnknownValues は両値が Number.isFinite のときだけ数値比較し、
//       片方でも非有限なら STRING_COLLATOR へフォールバックします(列単位ではなく
//       ペア単位の判定)。よって Float64 経路は「列の全値が Number.isFinite」のときに
//       限り compareUnknownValues の数値枝と恒等です(key は Number(値) を格納し、
//       key[a]-key[b] は Number(a)-Number(b) とビット等価)。非有限値が 1 つでも混じる
//       列があれば、その列だけでなく全体を従来の unknown[] + compareUnknownValues 経路へ
//       フォールバックさせ、コンパレータを単形(分岐レス)に保ちます(混在ソートの安全側)。
//     - 数値判定は filterType に依存させず、compareUnknownValues と同じ「値駆動」で
//       行います(挙動の決定権は一貫して値側にあります)。
//     - 実際の sort 対象は「位置(0..length-1)の number[]」で、確定後に
//       result[i] = order[positions[i]] で undecorate して Int32Array へ書き戻します。
// 変更(監査 B-10): 本体を decorateSortKeys(キーの前計算)と sortPositionsByKeys(位置の並べ替え)へ分けました。
//   行パイプライン(engine/rowPipeline)が前回の decorate 結果を持ち、1 セル編集のように rows だけが変わったときは
//   キーを比べて「並びが変わらない(ソート列以外の編集)なら前回の結果をそのまま」「数行だけ変わったならその行だけ
//   差し込み直す」ようにするためです。本関数の結果と性能は従来と同じです(同じ decorate / 比較子をそのまま使う)。
export const sortOrder = <T,>(
  rows: T[],
  order: RowOrder,
  columns: GridColumn<T>[],
  sort: GridSortState,
): RowOrder => {
  const keys = decorateSortKeys(rows, order, columns, sort);
  if (keys === null) {
    return order;
  }
  return undecorateSortedPositions(order, sortPositionsByKeys(keys, order));
};

// 追加(監査 B-10): sortOrder の decorate 結果(order の位置ごとのソートキー)です。
//   - numeric: 全ソート列が数値か空値だけ(空値は NaN)。Float64 の key だけで比較します(B-1 の fast path)。
//   - mixed: 1 列でも空値以外の非数値を含む。全列を種別(数値 / 文字列 / 空値)+ 値で持ちます(fallback)。
export type DecoratedSortKeys =
  | { length: number; multipliers: number[]; numeric: true; keys: Float64Array[] }
  | {
      length: number;
      multipliers: number[];
      numeric: false;
      kinds: Uint8Array[];
      numbers: Float64Array[];
      strings: string[][];
    };

// 追加(監査 B-10): ソートキーを order の位置ごとに前計算します。sort が空 / 有効な列が無ければ null(並べ替えない)。
// 変更(1.9.0 / ツリーデータ): valueAt を渡すと、セルの値の代わりにその値で並べます(ツリーデータの親の行は、集計のある列を
//   集計値で比べる)。
export const decorateSortKeys = <T,>(
  rows: T[],
  order: RowOrder,
  columns: GridColumn<T>[],
  sort: GridSortState,
  valueAt?: (sourceIndex: number, column: GridColumn<T>) => unknown,
): DecoratedSortKeys | null => {
  if (sort.length === 0) {
    return null;
  }

  // 列解決はソート前に 1 回だけ(比較関数内で find を毎回呼ばない)。
  const resolved = sort
    .map((entry) => {
      const column = columns.find((item) => item.key === entry.columnKey);
      return column
        ? { column, multiplier: entry.direction === 'asc' ? 1 : -1 }
        : null;
    })
    .filter(
      (item): item is { column: GridColumn<T>; multiplier: number } =>
        item !== null,
    );

  if (resolved.length === 0) {
    return null;
  }

  const length = order.length;
  const columnCount = resolved.length;

  const multipliers = resolved.map((item) => item.multiplier);

  // decorate(B-1): まず「全アクティブ sort 列が数値」かを試行しつつ、数値列の
  //   typed key(Float64Array)を構築します。各列は最初の非有限値で打ち切るため、
  //   文字列列はほぼ先頭で抜け(実質ゼロコスト)、全数値列のみ全長を走査します。
  //   非有限値を 1 つでも含む列に当たった時点で allNumeric=false にして以降の列も
  //   試さず、下の fallback(従来 unknown[] 経路)へ倒します(構築済みの typed key は
  //   破棄。fallback は稀かつ Collator 律速のため、この破棄コストは無視できます)。
  const numericKeyColumns: Float64Array[] = new Array<Float64Array>(columnCount);
  let allNumeric = true;
  for (let c = 0; c < columnCount; c += 1) {
    const column = resolved[c].column;
    const keys = new Float64Array(length);
    let columnIsNumeric = true;
    for (let pos = 0; pos < length; pos += 1) {
      const row = rows[order[pos]];
      const value = toSortValue(column, valueAt ? valueAt(order[pos], column) : getCellValue(row, column), row);
      // 変更(監査 L-07): 空値は NaN キー(比較子で常に末尾へ)。空値以外の非有限値は fallback へ。
      if (isBlankSortValue(value)) {
        keys[pos] = Number.NaN;
        continue;
      }
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) {
        columnIsNumeric = false;
        break;
      }
      keys[pos] = numeric;
    }
    if (!columnIsNumeric) {
      allNumeric = false;
      break;
    }
    numericKeyColumns[c] = keys;
  }

  if (allNumeric) {
    return { length, multipliers, numeric: true, keys: numericKeyColumns };
  }

  // fallback: 1 列でも空値以外の非数値を含む。全列を「種別(数値 / 文字列 / 空値)+ 値」へ decorate し、
  //   compareSortValues と同じ規則で比較します(監査 L-07 / L-08。分類は列ごと 1 回で、比較子では
  //   String() / trim() を呼びません)。
  const kindColumns: Uint8Array[] = new Array<Uint8Array>(columnCount);
  const numberColumns: Float64Array[] = new Array<Float64Array>(columnCount);
  const stringColumns: string[][] = new Array<string[]>(columnCount);
  for (let c = 0; c < columnCount; c += 1) {
    const column = resolved[c].column;
    const kinds = new Uint8Array(length);
    const numbers = new Float64Array(length);
    const strings = new Array<string>(length);
    for (let pos = 0; pos < length; pos += 1) {
      const row = rows[order[pos]];
      const value = toSortValue(column, valueAt ? valueAt(order[pos], column) : getCellValue(row, column), row);
      if (isBlankSortValue(value)) {
        kinds[pos] = SORT_KIND_BLANK;
        continue;
      }
      const numeric = Number(value);
      if (Number.isFinite(numeric)) {
        kinds[pos] = SORT_KIND_NUMBER;
        numbers[pos] = numeric;
      } else {
        kinds[pos] = SORT_KIND_STRING;
        strings[pos] = String(value);
      }
    }
    kindColumns[c] = kinds;
    numberColumns[c] = numbers;
    stringColumns[c] = strings;
  }
  return {
    length,
    multipliers,
    numeric: false,
    kinds: kindColumns,
    numbers: numberColumns,
    strings: stringColumns,
  };
};

// 追加(監査 B-10): decorate 済みのキーで位置(0..length-1)を並べ替えます(戻り値は並べ替えた位置の配列)。
//   比較は decorate 済みキー、タイブレークは元 source index(order[a]/order[b])で安定化します。
export const sortPositionsByKeys = (decorated: DecoratedSortKeys, order: RowOrder): number[] => {
  const { length, multipliers } = decorated;
  const columnCount = multipliers.length;
  const positions = new Array<number>(length);
  for (let i = 0; i < length; i += 1) {
    positions[i] = i;
  }

  if (decorated.numeric) {
    const numericKeyColumns = decorated.keys;
    // fast path: 全列が数値。Float64 typed key の差分のみで比較します(分岐レス)。
    //   単一列ソートは最頻ケースのため、列ループ・列添字を畳んだ専用形へ特化します
    //   (この特化で単一数値列でも従来 boxed 経路に対し非回帰になります)。
    //   変更(監査 L-07): 空値は NaN キー。NaN を含む比較だけ分岐し、空値を方向によらず末尾へ置きます
    //   (NaN の自己不一致 key !== key で判定)。
    if (columnCount === 1) {
      const keys = numericKeyColumns[0];
      const multiplier = multipliers[0];
      positions.sort((a, b) => {
        const left = keys[a];
        const right = keys[b];
        const diff = left - right;
        if (diff !== 0) {
          if (diff !== diff) {
            if (left === left) {
              return -1;
            }
            if (right === right) {
              return 1;
            }
            return order[a] - order[b];
          }
          return diff * multiplier;
        }
        return order[a] - order[b];
      });
    } else {
      positions.sort((a, b) => {
        for (let c = 0; c < columnCount; c += 1) {
          const left = numericKeyColumns[c][a];
          const right = numericKeyColumns[c][b];
          const diff = left - right;
          if (diff !== 0) {
            if (diff !== diff) {
              if (left === left) {
                return -1;
              }
              if (right === right) {
                return 1;
              }
              continue;
            }
            return diff * multipliers[c];
          }
        }
        return order[a] - order[b];
      });
    }
    return positions;
  }

  const { kinds: kindColumns, numbers: numberColumns, strings: stringColumns } = decorated;
  positions.sort((a, b) => {
    for (let c = 0; c < columnCount; c += 1) {
      const leftKind = kindColumns[c][a];
      const rightKind = kindColumns[c][b];
      if (leftKind === SORT_KIND_BLANK || rightKind === SORT_KIND_BLANK) {
        if (leftKind !== rightKind) {
          // 空値は方向によらず末尾。
          return leftKind === SORT_KIND_BLANK ? 1 : -1;
        }
        continue;
      }
      let compared: number;
      if (leftKind !== rightKind) {
        compared = leftKind - rightKind;
      } else if (leftKind === SORT_KIND_NUMBER) {
        compared = numberColumns[c][a] - numberColumns[c][b];
      } else {
        compared = STRING_COLLATOR.compare(stringColumns[c][a], stringColumns[c][b]);
      }
      if (compared !== 0) {
        return compared * multipliers[c];
      }
    }
    return order[a] - order[b];
  });
  return positions;
};

// undecorate: 並べ替えた位置を元 source index へ戻して Int32Array を組み立てます。
export const undecorateSortedPositions = (order: RowOrder, positions: readonly number[]): RowOrder => {
  const length = positions.length;
  const result = new Int32Array(length);
  for (let i = 0; i < length; i += 1) {
    result[i] = order[positions[i]];
  }
  return result;
};

// ── 追加(監査 B-10): rows だけが変わったときの差分ソート ─────────────────────
//   1 セル編集で rows の参照が変わるたびに全行をソートし直していた(100 万行で編集 1 回 = O(n log n))のを、
//   前回の decorate 結果と今回のキーを比べて省きます。キーの比較は値で行うため、行オブジェクトをその場で
//   書き換えて新しい配列を渡す使い方でも結果は全件ソートと同じです。

// 位置 pos・列 c のキーを「種別 + 値」へ正規化して読むための小道具(numeric / mixed の差を吸収)。
const keyKindAt = (decorated: DecoratedSortKeys, c: number, pos: number): number => {
  if (decorated.numeric) {
    const key = decorated.keys[c][pos];
    return key !== key ? SORT_KIND_BLANK : SORT_KIND_NUMBER;
  }
  return decorated.kinds[c][pos];
};
const keyNumberAt = (decorated: DecoratedSortKeys, c: number, pos: number): number =>
  decorated.numeric ? decorated.keys[c][pos] : decorated.numbers[c][pos];
// 種別が文字列のときだけ読みます(numeric は文字列を持たない)。
const keyStringAt = (decorated: DecoratedSortKeys, c: number, pos: number): string =>
  decorated.numeric ? '' : decorated.strings[c][pos];

// 2 つの decorate 結果が「同じ並べ方」を表すか(列数と各列の方向が同じ)。違えば位置ごとの比較に意味が無い。
// 変更(1.0.1 / AP-25): 末尾に足した order(前回の order が今回の先頭と同じ)も比べられるように、前回が今回より短くてもよい。
const isSameSortShape = (a: DecoratedSortKeys, b: DecoratedSortKeys): boolean =>
  a.length <= b.length &&
  a.multipliers.length === b.multipliers.length &&
  a.multipliers.every((multiplier, c) => multiplier === b.multipliers[c]);

// 追加(1.0.1 / 2026-11-09 実アプリの総点検 AP-25): prev が next の先頭と同じか(行を末尾に足した / 列フィルターの段が
//   足した行だけを通した)。差分ソートの前提(位置 = order の添字が前後で同じ行を指す)を確かめます。O(prev の長さ)。
export const isOrderPrefix = (prev: RowOrder, next: RowOrder): boolean => {
  if (prev === next) {
    return true;
  }
  if (prev.length > next.length) {
    return false;
  }
  for (let i = 0; i < prev.length; i += 1) {
    if (prev[i] !== next[i]) {
      return false;
    }
  }
  return true;
};

// 追加(監査 B-10): キーが変わった位置を返します。並べ方が違う / limit 件を超えたら null(全件ソートへ)。
//   同じ order に対して decorate した 2 つの結果を比べる前提です(位置 = order の添字)。
// 変更(1.0.1 / AP-25): next が prev より長い(末尾に足した)ときは、足した位置をすべて「変わった位置」に数えます。
export const diffSortKeys = (
  prev: DecoratedSortKeys,
  next: DecoratedSortKeys,
  limit: number,
): number[] | null => {
  if (!isSameSortShape(prev, next)) {
    return null;
  }
  const changed: number[] = [];
  const columnCount = next.multipliers.length;
  if (next.length - prev.length > limit) {
    return null;
  }
  for (let pos = 0; pos < next.length; pos += 1) {
    if (pos >= prev.length) {
      changed.push(pos);
      if (changed.length > limit) {
        return null;
      }
      continue;
    }
    for (let c = 0; c < columnCount; c += 1) {
      const kind = keyKindAt(next, c, pos);
      let same = kind === keyKindAt(prev, c, pos);
      if (same && kind === SORT_KIND_NUMBER) {
        same = keyNumberAt(next, c, pos) === keyNumberAt(prev, c, pos);
      } else if (same && kind === SORT_KIND_STRING) {
        same = keyStringAt(next, c, pos) === keyStringAt(prev, c, pos);
      }
      if (!same) {
        changed.push(pos);
        if (changed.length > limit) {
          return null;
        }
        break;
      }
    }
  }
  return changed;
};

// 追加(監査 B-10): 位置 a・b の比較(昇順の比較子)。sortPositionsByKeys の 3 つの比較子(numeric 単一列 /
//   numeric 多列 / mixed)と同じ全順序です(空値は方向によらず末尾、数値 < 文字列、最後は元 source index)。
const comparePositionsByKeys = (
  decorated: DecoratedSortKeys,
  order: RowOrder,
  a: number,
  b: number,
): number => {
  const { multipliers } = decorated;
  for (let c = 0; c < multipliers.length; c += 1) {
    const leftKind = keyKindAt(decorated, c, a);
    const rightKind = keyKindAt(decorated, c, b);
    if (leftKind === SORT_KIND_BLANK || rightKind === SORT_KIND_BLANK) {
      if (leftKind !== rightKind) {
        return leftKind === SORT_KIND_BLANK ? 1 : -1;
      }
      continue;
    }
    let compared: number;
    if (leftKind !== rightKind) {
      compared = leftKind - rightKind;
    } else if (leftKind === SORT_KIND_NUMBER) {
      compared = keyNumberAt(decorated, c, a) - keyNumberAt(decorated, c, b);
    } else {
      compared = STRING_COLLATOR.compare(keyStringAt(decorated, c, a), keyStringAt(decorated, c, b));
    }
    if (compared !== 0) {
      return compared * multipliers[c];
    }
  }
  return order[a] - order[b];
};

// 追加(監査 B-10): 前回の並べ替え結果(prevPositions)から、キーが変わった位置(changed)だけを抜いて
//   新しいキーで差し込み直します。変わっていない位置どうしの順序は前後で同じ(キーが同じ = 比較結果が同じ)ため、
//   結果は全件ソート(sortPositionsByKeys)と一致します。比較は O(k log n)、組み立ては O(n)。
// 変更(1.0.1 / AP-25): 末尾に足した位置(prevPositions に無い位置 = prevPositions.length 以上)も changed に入れて
//   差し込みます(結果の長さは decorated.length)。
export const repositionSortedPositions = (
  prevPositions: readonly number[],
  changed: readonly number[],
  decorated: DecoratedSortKeys,
  order: RowOrder,
): number[] => {
  if (changed.length === 0 && prevPositions.length === decorated.length) {
    return prevPositions.slice();
  }
  const isChanged = new Uint8Array(decorated.length);
  for (const pos of changed) {
    isChanged[pos] = 1;
  }
  const remaining: number[] = [];
  for (const pos of prevPositions) {
    if (isChanged[pos] === 0) {
      remaining.push(pos);
    }
  }
  const sortedChanged = changed
    .slice()
    .sort((a, b) => comparePositionsByKeys(decorated, order, a, b));
  const result = new Array<number>(decorated.length);
  let out = 0;
  let from = 0;
  for (const pos of sortedChanged) {
    // remaining[from..] のうち pos より前に来る最後の位置の次(lower bound)。sortedChanged は昇順なので from は単調。
    let lo = from;
    let hi = remaining.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (comparePositionsByKeys(decorated, order, remaining[mid], pos) < 0) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    for (let i = from; i < lo; i += 1) {
      result[out] = remaining[i];
      out += 1;
    }
    result[out] = pos;
    out += 1;
    from = lo;
  }
  for (let i = from; i < remaining.length; i += 1) {
    result[out] = remaining[i];
    out += 1;
  }
  return result;
};