# 変更の追跡(1.8.0)

2026-12-01 開始。ユーザーが次の機能の候補から選んだ 3 つ(1.7.0 検索できる選択エディタ / 1.8.0 変更の追跡 / 1.9.0 ツリーデータ)の 2 つ目。仕様は引き継ぎの Claude Doc「次の機能の引き継ぎ」の案で、ユーザーは判断を「全ておすすめで良い」(2026-11-30)。進め方は 1.7.0 と同じ(PR・別視点のレビュー・実ブラウザのハーネス・アプリを作っての確認・サイトのデモとプレイグラウンド。2026-12-01 のユーザーの「はい、それでは、初めてほしいです。」)。

## 決まったこと

| 項目 | 決まった案 |
| --- | --- |
| 1. 印 | 未保存のセルの左上に三角、その行の行番号の左に点(アクセント色)。既定の下部バーに「未保存 2 行・3 セル」 |
| 2. 元の値へ戻したとき | 印が消える(保存済みの値と `Object.is` で比べる) |
| 3. 追う範囲 | v1 はセルの値の変更だけ(行の追加・削除は追わない) |
| 4. 版 | 1 つの minor に 1 つの機能(1.8.0) |
| 5. 外からの更新 | 未保存の行に外から新しい値が届いたら、触っていない列は外の値、変えた列は保存済みの値を残して比べ続ける |
| 6. `getChanges()` の形 | 行ごとに `row`(今の行)・`original`(保存済みの値の行)・変えた列のキー |

## 設計(実装のときの判断)

- 名前は `--unsaved`(`.ssg-body-cell--unsaved` ほか)。`--changed` は `highlightChanges` の光らせる印に使っているため。
- core `logic/changeTracking.ts`(純関数)と `controllers/changeTracker.ts`(状態)。控えは「グリッドが変えた列の、最初に変わる前の値」だけ(行のキー → 列のキー → 保存済みの値)。手間と記憶は変えたセルの数に比例する(変わらない行は同じオブジェクトなので参照で飛ばす)。
- 控えの記録は `historyController` の `onGridRowsChange(prev, next)`(グリッドが出した変更だけ = 編集・貼り付け・クリア・フィル・チェックボックス・`renderCell` の `setValue`・元に戻す / やり直す・`applyRows`)。外からの `rows` の差し替えと `applyRows(next, { undoable: false })` は控えない(仕様 5 がそのまま成り立つ)。
- 描いた後(レイアウト effect)の `update` で、描いた rows に控えを合わせる(値が戻った列・比べなくなった列を外す、空の控えと外から消えた行を捨てる。グリッドの変更で消えた行は `present: false` で残し、元に戻すで戻ると印も戻る)。印は描画が控えと行の値から決めるので、合わせる前に描かれても行の値と食い違わない。
- `onChangesChange` は passive の effect で件数が前に知らせたときから変わったときだけ。
- `getChanges().rows[].columnKeys` は `columns` の順(控えは変えた順なので並べ直す。ハーネスで見つけて直した)。
- `markChangesSaved(changes)` は送った値を保存済みの値にする(今の値が送った値と同じなら控えを外す、違えば送った値を保存済みにして未保存のまま)。
- `revertChanges` / 右クリックの取り消しは `applyRows`(履歴 1 つ・`onRowsChange` 1 回)。戻すセルが無ければ何もしない。
- 右クリックの項目は `params.revertItems`(型の上は省略可 = 自前で params を組み立てる利用側のテストを壊さないため。グリッドはいつも入れる)。文言は「取り消す」(「元に戻す」は undo と紛らわしい)。
- core の機能の表 `GridCoreFeatures.changeTracking`(無いときは何も控えない代役)。React 版 / Solid 版の `/lite` の部品 `changeTrackingFeature`。`standardFeatures` には入れない。
- ハンドルの 3 つのメソッドは、効いていないときは何もせず、開発時にグリッドごと・メソッドごとに 1 回警告(グリッドごとの Set。モジュールの Set だと React 版と Solid 版を同じページで比べるテストで片方しか警告しなかった)。
- 印の CSS は三角を `border` で描く子要素(グラデーションの背景は Windows のハイコントラストで `background-image` が `none` になり消えるため採らなかった)。ハイコントラストでは `Highlight` の色。
- Solid 版: 行ごとのセルを `<Show when={追跡が効いている}>` で切り替え(付け外しで行の要素を作り直さない = 行のフェードインを出さない)、印の要素は追跡が効いているときに作ったセルだけ。行の控えの memo は `createMemoWhen`(追跡が効いているときだけ作る。等しさの関数を足した)。セルは行の memo だけを読む(セルごとに控えを読むと開発時の `HUGE_FAN_OUT`)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 0 | ベースライン(tsc 0 / eslint 0 / test 全緑) | 済み |
| 1 | core・React 版・Solid 版・API リファレンス | 済み(a5906b0。core のテスト 28 本、React 版の結合 8 本 + 機能なし / その機能だけの構成 2 本、Solid 版の比較 `src/parity/changeTracking.parity.test.tsx` 6 場面と `devWarnings` の比較) |
| 2 | ガイド・デモ・プレイグラウンド・README・Skill・CHANGELOG・型テスト | 済み(types:check 21 通り ok、examples:check 4 つ ok、サイトの本番ビルド ok。ガイド `guides/change-tracking` とデモ、プレイグラウンドのトグル `trackChanges`、Skill(両版)、README(英語 / 日本語)、CHANGELOG の「未リリース」、型テスト `type-tests/src/changeTracking.tsx` / `type-tests/solid/src/changeTracking.tsx`) |
| 3 | ハーネス | `audit/harness/t-change-tracking.mjs`(59 項目。`?tc=1`)。React 版・Solid 版とも Chromium 59 / 59、Firefox(geckodriver)と WebKitGTK 58 / 58(ハイコントラストの 1 項目は Playwright の Chromium だけなので SKIP)。最初の回で `columnKeys` が変えた順だったのを見つけて `columns` の順に直した | 済み |
| 4 | 大きさ | 1.7.0 → 今: full 167.50 → 171.10KB(+3.60)、lite 94.57 → 95.49KB(+0.92。本体の配線・セルの印の描画・バーのチップ・ハンドルのメソッド)、standard 118.61 → 119.58KB、solid-full 184.79 → 188.54KB、solid-lite 101.11 → 102.36KB、solid-standard 129.14 → 130.40KB。`changeTrackingFeature` は lite +2.8KB(Solid 版 +2.5KB)。上限は最後にユーザーに聞く | 測った |
| 5 | 別視点のレビューと修正 | 進行中 |
| 6 | アプリを作っての確認と修正 | まだ |
| 7 | ゲート全部・`audit:test` 全体・PR | まだ |