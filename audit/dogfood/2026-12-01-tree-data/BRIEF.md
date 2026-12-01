# ツリーデータ(1.9.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/5775cde4-f721-5cc1-8f9f-71429b8954a8/scratchpad/dogfood-td`。

## 目的

まだ公開していない 1.9.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は **ツリーデータ**(prop `treeData={{ getParentKey, column, defaultOpenDepth }}` / `onTreeRowOpenChange`、ハンドルの `setTreeRowOpen()` / `expandAllTreeRows()` / `collapseAllTreeRows()` / `revealRow()`、状態の `closedTreeRows`(`getState` / `applyState` / `initialState` / `onStateChange`)、`renderCell` の `ctx.tree`、エクスポートの `treeIndent` / `getExportData` の `treeLevels`、`/lite` の `treeDataFeature`。CHANGELOG の「## 未リリース」、ガイド `guides/tree-data.mdx`、API リファレンスの「ツリーデータ(`treeData`)」節)。この機能を、ほかの機能と組み合わせたときと、普段の作業の流れで見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.8.0.tgz` / `ishibashi0112-spreadsheet-grid-1.8.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.8.0.tgz`(Solid 版)。**版の表記は 1.8.0 のままだが、中身は 1.9.0 の候補**(npm の公開版 1.8.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -rl treeDataFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.8.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.8.0`)を別のディレクトリに。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前を含める)を使い、普通の開発者が書く書き方で書く。保存があるなら擬似のサーバー(ブラウザ内。遅延と失敗を入れる)へ送る。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。打ち込みは `page.keyboard.type`。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1`(字下げや印の見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(字下げ・開閉の印・子の無い行の頭のそろい・集計のセル・薄い文字の親・アクティブセルの枠・エディタの位置・固定列・ダーク)。
   - 「描いている木が正しいか」を、操作のたびに DOM(行の `data-row-key` と `aria-level` / `aria-expanded` / `aria-posinset` / `aria-setsize`、木の列のセルの字下げの幅・開閉の印 `aria-expanded`)と、自分のデータから求めた期待値(深さ・親・子の有無・集計)と照らし合わせて確かめる(スクロール・開閉・並べ替え・絞り込みの後も)。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. ツリーデータと関係なさそうな不具合は、公開版 1.8.0 でも起きるかを確かめて「回帰」/「1.8.0 から」を書く(`treeData` を付けない同じ表で起きるかも)。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測り、`treeData` を付けない同じ表(平らな表)と比べてから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、ツリーデータの使い方(親の決め方・開閉の保存・集計・編集)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `T1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(行が違う親の下に出る・開閉が効かない・集計がずれる・アクティブセルが別の行へ飛ぶ。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(ツリーデータで新しく起きる / 1.8.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **ツリーデータを使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかのグリッド(AG Grid の Tree Data / MUI X の Tree data / Handsontable の Nested rows / 表計算アプリのグループ化)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## T1. 部署別の予算表(Mantine)(ポート 5631)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 会社 → 本部 → 部 → 課 → チームの 5 段、約 2,000 行(部署は親の ID を持つ)。列: 部署名(木の列・編集できる)/ 責任者 / 人数(`aggFunc: 'sum'`)/ 予算(`sum`、`numberFormatter` で円)/ 実績(`sum`)/ 消化率(計算列 `getValue`。親は自分の行の値)/ 状態(select)/ メモ。合計行(`totalRow`)、変更の追跡(`trackChanges`)と保存(擬似サーバー)、全体フィルター・列フィルター、検索(`find`)、CSV(`treeIndent`)、上に Mantine の「全部開く / 全部閉じる」と部署を探して見せる Autocomplete(`revealRow`)。開閉を localStorage に保存(`onStateChange` か `onTreeRowOpenChange` と `initialState.closedTreeRows`。ドキュメントのやり方で)。
- 必ず試すこと: 末端の予算を直すと親の集計と合計行が変わる、親の集計のセルを直そうとしたとき(読み取り専用の見せ方・説明)、親の行の自分の値の列(責任者など)を直す、貼り付け(Excel の TSV を親と子にまたがる範囲へ)・フィルハンドル・`Delete`、未保存の印と開閉(閉じた中に未保存がある)、絞り込み中の開閉と外した後、並べ替え(人数・予算・部署名)、検索で閉じた中の部署へ移る、`revealRow`、リロードで開閉が戻る、Mantine のダーク、本番ビルド。

## T2. ファイルブラウザ(大きく深い木・速さ)(ポート 5632)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(`@import "tailwindcss"` と一緒にグリッドの CSS。`style.layer.css` の形をドキュメントどおりに)、npm。日本語。全部入りの `SpreadsheetGrid`。
- フォルダとファイル 200,000 行(深さは最大 12、フォルダの中に数千のファイルがある所もある)。列: 名前(木の列。`renderCell` で拡張子のアイコン。`ctx.tree` でフォルダとファイルを分ける)/ サイズ(`sum`、バイトを KB / MB に)/ 種類 / 更新日時(`max` の集計がドキュメントにあれば)/ 所有者。`defaultOpenDepth: 1`。新しいファイルが 1 秒ごとに届く(`rows` を差し替える)、フォルダを別のフォルダへ移す(親の ID を変える)、フォルダを消す(子も消す)。
- 必ず試すこと(本番ビルドで 2 回以上、同じ件数の平らな表と比べる): 最初の描画、全部開く / 全部閉じる、深いフォルダの `revealRow`、全体フィルターに 1 文字ずつ打つときの遅れ、サイズで並べ替え、縦の連続スクロールのフレームの時間と `Ctrl+End`、`rows` の差し替え(1 行足す)のたびの時間、移したフォルダが正しい所に出るか・開閉の状態が残るか、消したフォルダの中にアクティブセルや選択があったとき、メモリ(JS ヒープ)、列幅の自動調整(深い行の名前が切れないか)、Tailwind の preflight と字下げ・印の見た目。

## T3. プロジェクトの WBS(Next.js + `/lite` + 英語)(ポート 3633)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`(shadcn/ui の配色変数をドキュメントどおりに用意)、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + ツリーデータの機能の部品 + 必要な部品。名前はドキュメントで調べる)。
- タスク 3,000 件(フェーズ → タスク → サブタスクの 3〜4 段)。列: タスク名(木の列)/ 担当 / 開始日 / 終了日(date)/ 工数(`sum`)/ 進捗(`avg`)/ 完了(checkbox)。初期データはサーバーコンポーネントで作って渡す。保存は Route Handler(`fetch`)。行を足す(選んだタスクの下にサブタスク)・消す・別のフェーズへ移す。
- 必ず試すこと: まず機能の部品を入れずに `treeData` を書いたときの開発時の警告の分かりやすさ → 部品を足して動くこと、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の画面に日本語が残っていないか(開閉の印の読み上げ・ツールチップ・バー・メニュー)、SSR とハイドレーションの警告(開閉の状態・字下げ)、`router.refresh()` で `rows` が新しい配列になったときの開閉とアクティブセル、ページを移って戻る、`next build` + `next start`、ダークモード(next-themes)、幅 390px の画面(深い行の字下げで名前が読めるか)。

## T4. 勘定科目表(React 18 / 読み上げ・キーボードだけ)(ポート 5634)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 勘定科目 600 行(大区分 → 中区分 → 小区分 → 科目)。列: コード(左に固定)/ 科目名(木の列)/ 借方 / 貸方(`sum`)/ 残高(計算列)/ 税区分(select)/ 備考(custom エディタ)。ハンドルの `ref`(React 18 の forwardRef。自分のコンポーネントで包む)。同じグリッドをネイティブの `<dialog>`(`showModal()`)の中にも置く。`rowGroup` / `labelRow` / `enableRowDrag` / `detailRow` を一緒に書いたときの警告と挙動(ドキュメントの「一緒に使えないもの」どおりか)。
- 必ず試すこと: axe-core(npm の `axe-core` をページに注入)で treegrid を検査、マウスを使わずキーボードだけで(矢印・`Home` / `End`・`Ctrl+矢印`・`PageUp` / `PageDown`・`Alt+Shift+↓` / `↑`・`F2`・`Enter`・`Tab`)閉じた科目を開いて直して閉じる、読み上げの名前(印の「〜を開く / 閉じる」・行の `aria-level` / `aria-expanded` / `aria-setsize` / `aria-posinset`)がアクティブセルの移動で正しい作りか、閉じたときアクティブセルが親へ移る、`forcedColors: 'active'` と `prefers-contrast` で印と字下げが見えるか、トークン `--ssg-tree-indent` を変える、タッチ(`hasTouch` + `isMobile`)で印を押す・長押し、表示倍率(`deviceScaleFactor` 1.25 / 1.5)で字下げと印、固定列(コード)と木の列、React 18 の StrictMode の警告、本番ビルド。

## T5. 製品の部品表 BOM(Solid 版)(ポート 5635)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 製品 → 組立品 → 部品 → 材料の部品表 20,000 行(深さ 6 まで)。列: 品番 / 品名(木の列)/ 数量 / 単価 / 金額(`sum`)/ 仕入先(select)。行は `createStore` で持つ版と signal の配列で持つ版の両方(Solid 版の README の store の項)。`treeData` を画面上のスイッチで付け外し、`defaultOpenDepth` を選べる。
- 必ず試すこと: 縦に少しずつ・大きくスクロールしたときに字下げ・印・集計が正しい行に付き続けるか(Solid 版はスクロールで行の要素を使い回す)、開閉した直後のスクロール、store の行の編集・貼り付け・フィルハンドル・元に戻すで集計が追従するか、`treeData` の付け外し(付けた直後に木の列のセルが字下げされるか)、`<Show>` で表を出し入れ、ハンドルの `ref` で `revealRow`、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版(同じ tarball の React 版)の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## T6. 組織図の編集(親を変える・構造の壊れ)(ポート 5636)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`。
- 社員 5,000 人の組織(上司の ID で親を決める)。列: 氏名(木の列)/ 社員番号 / 役職 / 上司(select か検索できる選択 `search` で上司を選ぶ = 親が変わる)/ 部署 / 入社日。行選択(チェックボックス)、右クリックメニュー、元に戻す / やり直す、`getExportData`、`applyState` での開閉。
- 必ず試すこと: 上司を変えて社員(と部下)を別の上司の下へ移す(移した後の開閉・アクティブセル・選択・元に戻す)、自分の部下を上司にして循環させる・いない上司の ID を入れる(開発時の警告と、その行がどこに出るか)、上司を空にする、社員を消す(部下はどうなるか)、行を足す、貼り付けで上司の列をまとめて変える、行選択の全選択と絞り込み(閉じた中の行・当たっていない親)、選択した行を `getExportData` で出す、`initialState` / `applyState` の `closedTreeRows` に無いキー・子の無い行のキーを入れる、`onTreeRowOpenChange` が呼ばれる操作と呼ばれない操作がドキュメントどおりか、本番ビルド。
