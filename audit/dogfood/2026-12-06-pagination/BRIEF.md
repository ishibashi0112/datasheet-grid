# 読み込み中の表示とページ送り(1.15.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/6561e27f-9830-449d-a82e-859386122c36/scratchpad/dogfood-pg`。

## 目的

まだ公開していない 1.15.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は 2 つ:

- **読み込み中の表示**(prop `loading`。行が無い間は骨組みの行、行がある間は表を薄くして列見出しの下に動く線。行がある間は編集・貼り付け・`Delete`・フィルハンドル・置換を止める。`aria-busy`、`.ssg-root--loading`、下部バーの「読み込み中」。本体の機能 = `/lite` でも部品なしで使える)。
- **ページ送り**(prop `pagination`(`true` か `{ pageSize, pageSizeOptions, autoPageSize }`)、`onPageChange`、ハンドルの `setPage` / `setPageSize` / `getPageInfo`、状態の `page` / `pageSize`、エクスポートの scope `'page'`、`renderBottomBar` の `ctx.pagination` / `ctx.loading`。既定の下部バーの右にページ送り、下部バーを出さない表は表の下の帯、狭い表は「‹ 3 / 25 ›」。行の番号は全ページの通し番号。キー操作・選択・コピー・貼り付けはページの中、検索と置換・元に戻す・変更を回る ▲ ▼ はページをまたぐ。`/lite` の `paginationFeature`)。

ガイドは `$D/docs/website-docs/guides/pagination.mdx`(英語は `.en.mdx`)、API リファレンスは `pagination` / `loading` / `onPageChange` / ハンドルの `setPage` ほか。変更の一覧は `$D/docs/CHANGELOG.md` の「## 未リリース」(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)。この 2 つを、ほかの機能と組み合わせたときと、普段の「一覧を開いて探して直して保存する」作業の流れで見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.14.0.tgz` / `ishibashi0112-spreadsheet-grid-1.14.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.14.0.tgz`(Solid 版)。**版の表記は 1.14.0 のままだが、中身は 1.15.0 の候補**(npm の公開版 1.14.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -rl paginationFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.14.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.14.0`)を別のディレクトリに(tarball と同じ版の表記なので、npm のキャッシュで取り違えないよう、入った dist に `paginationFeature` が**無い**ことを確かめる)。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`、`$D/docs/SOLID_CHANGELOG.md`、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前を含める)を使い、普通の開発者が書く書き方で書く。行の取得と保存は擬似のサーバー(ブラウザ内。遅延と失敗を入れる)。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。打ち込みは `page.keyboard.type`。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`(コピーと貼り付けは本物の `Ctrl+C` / `Ctrl+V` で)。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1`(見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(ページ送りの位置と並び・狭い幅で縮んだ形・下部バーとの並び・骨組みの行・薄くなった表と動く線・ダーク)。
   - 「保存に送る内容が正しいか」を、操作のたびに `onRowsChange` / `getChanges()` / サーバーへ送った中身と自分の控えと照らし合わせて確かめる(2 ページ目以降での編集・貼り付け・フィルハンドル・元に戻す・置換の後に、**別のページの行**に書いていないか)。ページの番号と行の範囲は `getPageInfo()` / `onPageChange` / 画面の表示 / 見えている行の `aria-rowindex` と行番号を照らし合わせる。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 新しい機能と関係なさそうな不具合は、公開版 1.14.0 でも起きるかを確かめて「回帰」/「1.14.0 から」を書く。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検(とほかの検査)で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測ってから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、読み込み中の表示とページ送りの使い方(書き方・取得と保存の流れ・ページを URL や状態に覚える書き方)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `PG1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(別の値で書く・別の行に書く・確定したのに書かない・保存に送る内容がずれる。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(新しい機能で新しく起きる / 1.14.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかの表(Excel・Google スプレッドシート・AG Grid・MUI X・Handsontable・Airtable・Notion のデータベース)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## PG1. 受注の一覧と取り込み(Mantine)(ポート 5681)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 受注 5,000 行(受注番号(左に固定・読み取り専用)/ 顧客 / 担当 / 受注日(date)/ 状態(select)/ 数量 / 単価 / 金額(計算列)/ メモ)。最初に擬似のサーバーから取ってくる間は `loading`(1〜2 秒)、Mantine の「再読み込み」ボタンで取り直す間も `loading`(行は残る)。ページ送り(`pageSize` 50、表示件数 `[20, 50, 100]`)、今のページと表示件数を URL のクエリ(`?page=3&size=100`)に覚え、開き直したら `initialState` で戻す・ブラウザの戻るでページも戻す。列フィルター・全体フィルター・並べ替え・`trackChanges`・合計行・`find={{ replace: true }}`・CSV の出力(全部 / 今のページ)。保存は Mantine の「保存」で擬似サーバー(遅延 600ms、5 回に 1 回失敗)。
- 必ず試すこと: 取り直しの途中でページを替える / 並べ替える / 編集しようとする / 取り直しの後に今のページが無くなる(件数が減る)、2 ページ目以降で編集・貼り付け・`Delete`・フィルハンドル・元に戻す(ほかのページの行に書かないか)、絞り込み・並べ替えで 1 ページ目へ戻ること、検索と置換がページをまたぐ、`getChanges()` と保存の中身、URL との同期(`onPageChange` の呼ばれ方・最初の描画・戻る)、合計行がページでなく全体の合計か、Mantine のダークと下部バーの並び、骨組みの行の見た目、本番ビルド。

## PG2. 在庫の一覧(Next.js + `/lite` + 英語 + スマホの幅)(ポート 3682)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + ページ送りの機能の部品。名前はドキュメントで調べる)。
- 在庫 2,000 行(品番 / 品名 / 倉庫 / 数量 / 単価 / 更新日)。最初の行はサーバーコンポーネントで作って渡し、絞り込みの条件を変えたら Route Handler から取り直す(`useTransition` か自前の状態で `loading`)。編集でき、保存は Route Handler、保存の後に `router.refresh()`。
- 必ず試すこと: まず機能の部品を入れずに `pagination` を書いたときの開発時の警告の分かりやすさと代わりの動き(ドキュメントどおりか)→ 部品を足して動くこと、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の画面に日本語が残っていないか(ページ送りの文字・表示件数・ボタンの読み上げの名前・「Loading」)、幅 390px の画面とタッチ(`hasTouch` + `isMobile`)でページ送りが縮んで押せるか・下部バーが収まるか・横向き、`showBottomBar={false}` の帯のページ送り、`renderBottomBar` で自前のページ送り(`ctx.pagination`)、サーバーで描いた HTML とハイドレーション(ページ送りと `loading` の骨組みの行がサーバーとブラウザで食い違わないか。コンソールのハイドレーションの警告)、`autoPageSize`(スマホの高さ・アドレスバーの出入り・回転)、`router.refresh()` の後のページ、ダークモード(next-themes)、`next build` + `next start`。

## PG3. 商品マスタ(大きな表・速さ・`autoPageSize`)(ポート 5683)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(グリッドの CSS はドキュメントの Tailwind v4 の書き方で)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 商品マスタ 100,000 行 × 12 列。画面いっぱいの高さ(flex のレイアウト)で `autoPageSize`、切り替えで `pageSize` 100 / 500 / 1,000。列フィルター・全体フィルター・並べ替え・`fillHandle`・`find={{ replace: true }}`・`trackChanges={{ baseline }}`(差分の表示。取り込みで数千のセルを変えた版)・行選択(見出しのチェックボックス)・エクスポート。
- 必ず試すこと(重さは本番ビルドで 2 回以上): ページを替える時間(1 ページ目 → 最後のページ・続けて押す)、`pageSize` 1,000 のスクロール、絞り込みと並べ替えの時間(ページ送りが無いときと比べる)、ウィンドウの大きさを変えたときの `autoPageSize`(数え直しの回数・`onPageChange`・今見ている行が残るか)、検索と置換・差分の ▲ ▼ で遠くのページへ続けて飛ぶ、すべて置換の後の元に戻す、見出しのチェックボックスの行選択が全ページか、`Ctrl+A` + `Ctrl+C` が今のページだけか、エクスポート 10 万行(`'view'`)と今のページ(`'page'`)、`loading` を 10 万行の上で付け外し、メモリ(JS ヒープ)、Tailwind の preflight とページ送り・表示件数の select の見た目。

## PG4. 社員名簿(React 18 / キーボードだけ・読み上げ・ダイアログ)(ポート 5684)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 社員 800 行(社員番号 / 氏名 / 部署(select)/ 入社日 / 内線 / メモ)。ページ送り(`pageSize` 20)。ハンドルの `ref`(React 18 の forwardRef。自分のコンポーネントで包む)で「この社員を探す」(行キーで探して `selectCell` → そのページへ)。同じグリッドをネイティブの `<dialog>`(`showModal()`)の中にも置く(ページ送り付き)。`imeDirectInput`。最初の読み込みで `loading`。
- 必ず試すこと: マウスを使わずキーボードだけで(`Tab` でページ送りのボタン・ページの番号・表示件数へ → `Enter` / `Space` / 矢印)ページを替えられるか、ページを替えた後のフォーカスの位置と表へ戻る方法、ボタンの読み上げの名前(「次のページ」など)・今のページの印(`aria-current` など)・ページが替わったことの読み上げ、表の `aria-rowcount` / `aria-rowindex` が通し番号か、axe-core(npm の `axe-core` をページに注入)でページ送りと骨組みの行を検査、`forcedColors: 'active'` でページ送りと今のページが見えるか、`<dialog>` の中で表示件数の select とページ送り、IME オンのまま(CDP の `Input.imeSetComposition` / `Input.insertText`)2 ページ目で打つ、`loading` の `aria-busy` と骨組みの行が読み上げに出ないか、React 18 の StrictMode の警告、本番ビルド。

## PG5. 予約の一覧(Solid 版)(ポート 5685)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 予約 3,000 行(予約番号 / 日付 / 時間帯 / 顧客 / 店舗(select)/ 人数 / メモ)。擬似のサーバーから取る間は `loading`(Solid の非同期の書き方で。ドキュメントの例を参考に)、店舗を替えたら取り直す。ページ送り(`pageSize` 50 と `autoPageSize` の切り替え)。行は `createStore` で持つ版と signal の配列で持つ版の両方。
- 必ず試すこと: ページを替えた後に行の中身・行番号・未保存の印・選択が正しい行に付くか(Solid 版はスクロールで行の要素を使い回す)、ページの中で縦にスクロールしてから替える、2 ページ目以降の編集・元に戻す・`getChanges()`、store の行と signal の行で同じ動きか、`<Show>` で表を出し入れ(ページは残るか・`initialState`)、ハンドルの `ref` の `setPage` / `getPageInfo`、`renderBottomBar` の `ctx.pagination`、同じ tarball の React 版の同じ表と見た目と動きが同じか(ページ送りの並び・`onPageChange` の呼ばれ方)、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## PG6. 1.14.0 からの上げ(回帰)と組み合わせ(ポート 5686)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`。
- まず **公開版 1.14.0** で、1.14.0 までのやり方のアプリを作る: 自前の「読み込み中」の重ね(グリッドの上に絶対配置の幕)・`dataSource`(serverSide)の表・`treeData` の表・`rowGroup` の表・`labelRow` の表・`newRow`・固定行と合計行・`columnGroups`・`trackChanges`・`fillHandle`・`find={{ replace: true }}`・`excelShortcuts`・`renderBottomBar`・`getState` / `applyState` で状態を保存して戻す・`exportCsv`。Vitest(jsdom + user-event)のテストも書く。次に **候補(tarball)へ上げて**、何も書き換えずに同じ操作をして、見た目・動き・通知(`onStateChange` を含む)・型・テストが変わらないかを確かめる(変わってはいけない。`getState()` の中身が増えていないかも)。
- その後、自前の重ねを `loading` に置き換え、各表に `pagination` を足して: ツリーデータ・行グループ(開閉でページが変わる)・ラベル行・入力行(最後のページだけ)・固定行と合計行(どのページにも出る・合計は全体)・列のグループ・serverSide(今のページのブロックだけ頼む・`getRows` の範囲)・差分の表示の削除の行と ▲ ▼・検索と置換・書式つきのコピー・`excelShortcuts` の `Ctrl+D` がページの端・`validate` の `'reject'` と `canEditCell` の行の番号(通し番号)・`applyState` / `initialState` の `page`、Vitest(jsdom)でページ送りのテストがドキュメント(ガイド `guides/testing.mdx`)のとおりに書けるか(ボタンを `getByRole` で探せるか)、本番ビルド。