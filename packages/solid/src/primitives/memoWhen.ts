// 追加(速さの段階 3-2b): 機能を使う列のセルだけ memo を作ります。100 万行で遠くへスクロールすると見えているセルを毎回作り直す
//   ので、セルごとの memo の数がそのまま手間になります(本番ビルドで React 版の約 1.5 倍かかっていた。memo を作って依存をつなぎ、
//   捨てるときに外す手間と GC)。
//   - 作るときに needed() が真なら、今までどおり memo。
//   - 偽なら memo を作らず、読むたびに needed() を見ます。偽のあいだは empty を返し、初めて真を読んだときに、作ったときの
//     owner(セル)の下で memo を作り、以後はその memo を読みます(同じセルで何度も読んでも計算は 1 回。利用側の validate /
//     cellNote / cellClassName を読むたびに呼ばない)。セルが捨てられた後に読まれたときは memo を作らずその場で計算します。
//   memo の中でも needed() を見るので、memo を作った後に偽になれば empty(compute が needed() を見直さなくてよい)。
import { createMemo, getOwner, isDisposed, runWithOwner, untrack } from 'solid-js';

//   equals(省略可)は memo の値の比べ方(既定は ===)。
export function createMemoWhen<V>(
  needed: () => boolean,
  compute: () => V,
  empty: V,
  equals?: (previous: V, next: V) => boolean,
): () => V {
  const guarded = () => (needed() ? compute() : empty);
  const options = equals ? { equals } : undefined;
  if (untrack(needed)) {
    return createMemo(guarded, options);
  }
  const owner = getOwner();
  let memo: (() => V) | undefined;
  return () => {
    if (memo) {
      return memo();
    }
    if (!needed()) {
      return empty;
    }
    if (!owner || isDisposed(owner)) {
      return compute();
    }
    // 変更(1.16.1): 後から作る memo は transparent にします。Solid 2.0.5 から、セルの中の計算(セルの子孫)の途中でセルへ
    //   runWithOwner で入って作ると開発時に RUN_WITH_ANCESTOR_OWNER が出るため。transparent はハイドレーションの番号を使わない
    //   memo(サーバーが作らない、後から作るもの)の印で、この memo はまさにそれ(ハイドレーションの番号もずらさない)。
    memo = runWithOwner(owner, () => createMemo(guarded, { ...options, transparent: true }));
    return memo();
  };
}