// 追加(段 3-2 / S1-01): rows に Solid の store(createStore)を渡したときの読み方です。
//
//   グリッドは React 版と同じく、編集の結果を onRowsChange で新しい配列として返し、渡した配列がそのまま rows へ戻ってきたかで
//   「自分の編集」か「外からの差し替え」かを見分けます(元に戻すの履歴は外からの差し替えで消える)。store に入れると、戻って
//   くる rows は渡した配列ではなく store のプロキシになるので、どの編集も外からの差し替えに見えて元に戻すが効かず、グリッドの
//   計算がプロキシを通して全部の行を読むので、開発時に Solid の知らせ(HUGE_FAN_IN / STRICT_READ_UNTRACKED)が大量に出ていました。
//
//   そこで store のときは、グリッドの計算にはプロキシではなく中身(snapshot。手を付けていない部分は元の配列と行そのもの)を
//   渡します。`setStore((s) => { s.rows = next })` や `reconcile(next, 'id')(s.rows)` で戻した rows の中身は、グリッドが渡した
//   配列そのものなので、signal のときと同じく元に戻すが効きます。store の中を直接変えたとき(`s.rows[0].name = …` / push /
//   splice)は、中身が新しい配列になるので外からの変更として映ります(React 版で親が rows を差し替えたときと同じ)。
//
//   中を直接変えたことに気づくため、全部の行を追います:
//   - 配列の並び(足す・消す・入れ替える)は配列の $TRACK(Solid の store の「入れ物」の印)を読む 1 つの effect で追う。
//   - 行の中身(項目を変える)は Solid の deep で行ごとに追う(1 行につき 2 つほどの元)。1 つの計算で全部を追うと 1,000 行ほどから
//     開発時に HUGE_FAN_IN が出るので、ROWS_PER_TRACKER 行ずつ別の effect(追いかけ)で追い、行の項目を変えたときに読み直すのも
//     その組だけにする。追いかけは行(のプロキシ)ごとに作るので、編集で戻ってきた新しい配列(手を付けていない行は同じ)でも、
//     中の行が変わらない組はそのまま使い回す(1 行の編集で作り直すのは 1 組 = 300 行だけ)。
//   store は行ごとに追いかけの部品を持つので、数十万行より多いときは signal で持つほうが軽くなります(README に書く)。
//
//   変更(段 3-9 のレビュー): 中身の変化は memo ではなく effect で追い、effect の中の書き込み(storeRowsContents)でグリッドの
//   計算へ知らせます。`action` の中で `reconcile(next, 'id')(s.rows)` と戻したり項目を変えたりすると、その書き込みは保存(遷移)が
//   終わるまで保留されます。memo で追うと、保留中の中身を読んだ計算は latest で読んでも遷移に入り、そこから先のグリッドの計算が
//   すべて止まって(選択も貼り付けも映らない)、保存中の次の編集は古い行から作られて前の編集を上書きしていました(S4-21 と同じ形。
//   0.1.2 では起きない)。effect が latest(保留中でも今の値)で読み、effect の中で書けば遷移に入りません(SpreadsheetGrid の
//   relayRows と同じ形)。グリッドの計算は store の中身を読まず、知らせを受けて snapshot を latest で取り直します。
//
//   変更(1.16.1 / CS5-05): Solid 2.0.5(@solidjs/signals 2.0.5)から、`reconcile(next, 'id')(s.rows)` で戻した store の
//   snapshot は、グリッドが渡した配列そのものではなく、中身の同じ新しい配列(書き換えた行も新しいオブジェクトのことがある)に
//   なり、取るたびに別の配列になります。グリッドは渡した配列が戻ってきたかで自分の編集を見分けるので、どの編集も外からの
//   差し替えに見えて履歴が消え、元に戻すが効きませんでした(2.0.4 までは渡した配列そのものが返っていた)。そこで、取った
//   snapshot が最近グリッドが渡した配列(prepareEmit で控える)か前に返した配列と行ごとに同じ中身なら、その配列を返します
//   (行は同じオブジェクトか、項目が同じ値。配列とふつうのオブジェクトは中まで、Date は時刻で比べる)。
//   もう 1 つ、Solid 2.0.5 の store は、前に持っていた行と同じオブジェクトを reconcile で戻すと値が戻りません(行のプロキシを
//   読んだ後に別のオブジェクトで書き、元のオブジェクトで戻したとき。元に戻すで初めの行を戻すのがこれ)。store のときは、
//   今の行に無い行を写して渡します(prepareEmit)。
import { $PROXY, $TRACK, createEffect, createMemo, createRoot, createSignal, deep, getOwner, latest, onCleanup, runWithOwner, snapshot, untrack } from 'solid-js';
import { outsideGraphApply } from './effectApply';

// store のプロキシか(Solid の store のプロキシは $PROXY を持つ)。
export const isSolidStore = (value: unknown): value is object =>
  typeof value === 'object' && value !== null && $PROXY in value;

// 1 つの追いかけで追う行の数です。項目が値だけの行は 1 行につき 2 つほどの元なので 600 個、行の中に配列やオブジェクトが
//   いくつかあっても Solid の HUGE_FAN_IN の 2,000 より下。
const ROWS_PER_TRACKER = 300;

// これより多い行を store で渡したら、開発時に 1 回 signal を勧めます(10 万行で編集 1 回 0.1 秒ほど。2026-11-23 の計測)。
const LARGE_STORE_ROWS = 50_000;

type Tracker = { items: readonly unknown[]; dispose: () => void };

// 追加(1.16.1 / CS5-05): グリッドが渡した配列を覚えておく数です。保存の action の中で戻すと、戻るまでに続けて渡すことがある。
const MAX_EMITTED_ROWS = 16;

// 項目の値が同じか。配列とふつうのオブジェクト(Object / null を原型に持つもの)は中まで、Date は時刻で比べ、ほかは同じもの
//   (Object.is)だけを同じとします(Map / Set やクラスのインスタンスは store が包まないので、同じものが残る)。
const sameValue = (a: unknown, b: unknown, depth: number): boolean => {
  if (Object.is(a, b)) {
    return true;
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || depth > 8) {
    return false;
  }
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && Object.is(a.getTime(), b.getTime());
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    for (let index = 0; index < a.length; index += 1) {
      if (!sameValue(a[index], b[index], depth + 1)) {
        return false;
      }
    }
    return true;
  }
  const proto = Object.getPrototypeOf(a) as unknown;
  if ((proto !== Object.prototype && proto !== null) || Object.getPrototypeOf(b) !== proto) {
    return false;
  }
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) {
    return false;
  }
  for (const key of keys) {
    if (
      !Object.prototype.hasOwnProperty.call(b, key) ||
      !sameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], depth + 1)
    ) {
      return false;
    }
  }
  return true;
};

// 行の並びと中身が同じか(同じ行のオブジェクトなら中を見ない)。
const sameRows = (a: readonly unknown[], b: readonly unknown[]): boolean => {
  if (a === b) {
    return true;
  }
  if (a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index] && !sameValue(a[index], b[index], 0)) {
      return false;
    }
  }
  return true;
};

const sameItems = (a: readonly unknown[], b: readonly unknown[]): boolean => {
  if (a.length !== b.length) {
    return false;
  }
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) {
      return false;
    }
  }
  return true;
};

// 追いかけは組ごとの root に置きます(配列が変わって並びを読み直しても、中の行が同じ組は作り直さない)。effect の apply の
//   中で作るので、親はグリッドの owner を明示します(apply には owner が無い)。要らなくなったとき(組の中の行が変わった)は
//   自分で片付け、グリッドを外したときは親と一緒に片付きます。compute は毎回新しい値を返すので、中身が変わるたびに apply が
//   走ります(最初の 1 回は作ったときの中身なので知らせない)。
const createTracker = (owner: ReturnType<typeof getOwner>, items: readonly unknown[], changed: () => void): Tracker =>
  runWithOwner(owner, () =>
    createRoot((dispose) => {
      let first = true;
      createEffect(
        () =>
          latest(() => {
            for (const item of items) {
              deep(item);
            }
            return {};
          }),
        outsideGraphApply(() => {
          if (first) {
            first = false;
            return;
          }
          changed();
        }),
        { name: 'storeRowsTracker' },
      );
      return { items, dispose };
    }),
  );

export type PlainRows<T> = {
  // グリッドの計算が読む行(store なら中身。signal ならそのまま)。
  rows: () => readonly T[] | undefined;
  // 追加(1.16.1 / CS5-05): グリッドが onRowsChange へ渡す配列を、渡す直前に控え、利用者へ渡す配列を返します(store の
  //   ときは、今の行に無い行を写した配列。signal のときと、写す行が無いときは同じ配列)。
  prepareEmit: (rows: T[]) => T[];
};

// 行を写します(ふつうのオブジェクトと配列だけ。中の値はそのまま)。store が包まない値(クラスのインスタンスなど)は写さない。
const copyRow = <T,>(row: T): T => {
  if (Array.isArray(row)) {
    return row.slice() as T;
  }
  if (typeof row !== 'object' || row === null) {
    return row;
  }
  const proto = Object.getPrototypeOf(row) as unknown;
  if (proto !== Object.prototype && proto !== null) {
    return row;
  }
  return Object.assign(Object.create(proto) as object, row) as T;
};

export function createPlainRows<T>(read: () => readonly T[] | undefined): PlainRows<T> {
  const owner = getOwner();
  let trackers: Tracker[] = [];
  let warnedLarge = false;
  // 追加(1.16.1 / CS5-05): グリッドが渡した配列(古い順)と、前に返した配列。
  let emitted: (readonly unknown[])[] = [];
  let lastResult: readonly unknown[] | undefined;
  // store を読んでいるか(signal のときは控えない。古い配列を持ち続けないため)。
  let storeMode = false;
  // 渡す配列を控え、今の行(前に返した配列)に無い行を写して渡します。Solid 2.0.5 の store は、前に持っていた行と同じ
  //   オブジェクトを reconcile で戻すと、その後に書いた値のまま残します(元に戻すで初めの行を戻しても画面が戻らない)。写した
  //   行なら別のオブジェクトとして中身を比べて書くので戻ります。今の行と同じオブジェクトは中身も同じなので写しません(行の
  //   並べ替えなどは同じ配列のまま渡る)。控えるのは写す前の配列なので、戻ってきた中身は写す前の配列として読みます。
  const prepareEmit = (rows: T[]): T[] => {
    if (!storeMode) {
      return rows;
    }
    emitted.push(rows);
    if (emitted.length > MAX_EMITTED_ROWS) {
      emitted.shift();
    }
    const current = new Set<unknown>(lastResult ?? []);
    let copied: T[] | null = null;
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index] as T;
      if (current.has(row)) {
        continue;
      }
      const copy = copyRow(row);
      if (copy !== row) {
        copied ??= rows.slice();
        copied[index] = copy;
      }
    }
    return copied ?? rows;
  };
  // 取った snapshot と中身の同じ配列があれば、その配列を返す(グリッドが渡した配列を新しい順に → 前に返した配列)。渡した
  //   配列が戻ってきたら、それと前に渡したものは控えから外す。
  const adoptKnownRows = (snap: readonly unknown[]): readonly unknown[] => {
    if (snap === lastResult) {
      return snap;
    }
    for (let index = emitted.length - 1; index >= 0; index -= 1) {
      const candidate = emitted[index]!;
      if (sameRows(snap, candidate)) {
        emitted = emitted.slice(index + 1);
        return candidate;
      }
    }
    if (lastResult !== undefined && sameRows(snap, lastResult)) {
      return lastResult;
    }
    return snap;
  };
  // 追いかけている store(配列のプロキシ)。別の store(配列の差し替え)は下の memo が rows の変化として読むので知らせない。
  let watched: object | null = null;
  const [contents, setContents] = createSignal(0, { name: 'storeRowsContents' });
  const changed = () => {
    setContents((count) => count + 1);
  };
  const disposeAll = () => {
    for (const tracker of trackers) {
      tracker.dispose();
    }
    trackers = [];
  };
  onCleanup(disposeAll);
  const track = (rows: readonly unknown[]) => {
    const next: Tracker[] = [];
    const kept = new Set<Tracker>();
    untrack(() =>
      latest(() => {
        const length = rows.length;
        if (process.env.NODE_ENV !== 'production' && !warnedLarge && length > LARGE_STORE_ROWS) {
          warnedLarge = true;
          console.warn(
            `[SpreadsheetGrid] rows に ${LARGE_STORE_ROWS.toLocaleString('en-US')} 行を超える Solid の store(createStore)を渡しています。store の中を直接変えたことに気づくため行ごとに追うので、行が多いと編集のたびに時間がかかります(10 万行で 1 回 0.1 秒ほど)。多い行は createSignal で持ち、受け取った配列をそのまま set してください。\n` +
              `[SpreadsheetGrid] rows is a Solid store (createStore) with more than ${LARGE_STORE_ROWS.toLocaleString('en-US')} rows. The grid tracks each row to notice changes made inside the store, so every edit takes longer with many rows (about 0.1s per edit with 100,000 rows). Keep many rows in a createSignal and set the array you receive as is.`,
          );
        }
        for (let start = 0, chunk = 0; start < length; start += ROWS_PER_TRACKER, chunk += 1) {
          const items: unknown[] = [];
          const end = Math.min(start + ROWS_PER_TRACKER, length);
          for (let index = start; index < end; index += 1) {
            items.push(rows[index]);
          }
          const previous = trackers[chunk];
          if (previous !== undefined && !kept.has(previous) && sameItems(previous.items, items)) {
            kept.add(previous);
            next.push(previous);
          } else {
            next.push(createTracker(owner, items, changed));
          }
        }
      }),
    );
    for (const tracker of trackers) {
      if (!kept.has(tracker)) {
        tracker.dispose();
      }
    }
    trackers = next;
  };
  // 並び(足す・消す・入れ替える)を追う。項目の変更では変わらない。
  createEffect(
    () =>
      latest(() => {
        const value = read();
        if (!isSolidStore(value)) {
          return { rows: null };
        }
        const rows = value as readonly unknown[] & { [$TRACK]?: unknown };
        void rows[$TRACK];
        return { rows };
      }),
    outsideGraphApply(({ rows }) => {
      if (rows === null) {
        watched = null;
        disposeAll();
        return;
      }
      const sameStore = rows === watched;
      watched = rows;
      track(rows);
      if (sameStore) {
        changed();
      }
    }),
    { name: 'storeRowsStructure' },
  );
  const rows = createMemo(
    () => {
      const value = read();
      if (!isSolidStore(value)) {
        storeMode = false;
        lastResult = undefined;
        emitted = [];
        return value;
      }
      storeMode = true;
      contents();
      const result = adoptKnownRows(untrack(() => latest(() => snapshot(value))) as readonly unknown[]);
      lastResult = result;
      return result as readonly T[];
    },
    { name: 'storeRows' },
  );
  return { rows, prepareEmit };
}