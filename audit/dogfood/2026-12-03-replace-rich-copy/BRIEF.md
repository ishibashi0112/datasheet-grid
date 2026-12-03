# 検索と置換・書式つきのコピー(1.12.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/2381fbf4-8146-5fa0-b73b-1ea35d75346b/scratchpad/dogfood-rc`。

## 目的

まだ公開していない 1.12.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は 2 つ(どちらも opt-in):

- **検索と置換**(`find={{ replace: true }}`。検索バーの左端の ▸ で置換の段を開閉、`Ctrl+H` は開いた形・`Ctrl+F` は閉じた形、置換 / すべて置換、「選んだ範囲だけ」、ハンドルの `openFind({ query, replace: true })` / `replaceNext(text)` / `replaceAll(text)`。`/lite` の `findReplaceFeature`。ガイド `guides/find.mdx` の置換の節、API リファレンスの検索の節)。
- **書式つきのコピー**(`copyFormat="rich"` で TSV と一緒に罫線・色の付いた表(text/html)もクリップボードへ、`copyHeaders` で列の名前の行(列のグループの段も)。`/lite` の `richCopyFeature`。ガイド `guides/rich-copy.mdx`、API リファレンスの `copyFormat` / `copyHeaders`)。

変更の一覧は `$D/docs/CHANGELOG.md` の「## 未リリース」(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)。この 2 つを、ほかの機能と組み合わせたときと、普段の「探して直して保存する」「表の一部をメールや Excel へ写す」作業の流れで見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.11.0.tgz` / `ishibashi0112-spreadsheet-grid-1.11.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.11.0.tgz`(Solid 版)。**版の表記は 1.11.0 のままだが、中身は 1.12.0 の候補**(npm の公開版 1.11.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -rl richCopyFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.11.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.11.0`)を別のディレクトリに。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`、`$D/docs/SOLID_CHANGELOG.md`、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前を含める)を使い、普通の開発者が書く書き方で書く。保存は擬似のサーバー(ブラウザ内。遅延と失敗を入れる)へ送る。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。打ち込みは `page.keyboard.type`。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`(コピーと貼り付けは本物の `Ctrl+C` / `Ctrl+V` で)。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1`(見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(検索バーと置換の段・「選んだ範囲だけ」の薄い色・知らせ・固定列・ダーク、書式つきのコピーを貼った表)。
   - 「保存に送る内容が正しいか」を、操作のたびに `onRowsChange` / `getChanges()` / サーバーへ送った中身と自分の控えと照らし合わせて確かめる(置換・すべて置換・元に戻すの後。書いてはいけないセルが変わっていないか)。クリップボードは `navigator.clipboard.read()` で text/plain と text/html の両方を読み、HTML は別のページ(または contenteditable)に貼って見た目をスクリーンショットで確かめる。本物の Excel・Google スプレッドシート・Gmail はコンテナから使えないので、HTML の中身(罫線・色・`mso-number-format`・rowspan / colspan)を読んで、貼ったときにどうなりそうかを書く。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 新しい機能と関係なさそうな不具合は、公開版 1.11.0 でも起きるかを確かめて「回帰」/「1.11.0 から」を書く。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測ってから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、置換と書式つきのコピーの使い方(書き方・保存の流れ)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `ED1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(別の値で書く・別の行に書く・確定したのに書かない・保存に送る内容がずれる。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(新しい機能で新しく起きる / 1.11.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかの表(Excel・Google スプレッドシート・AG Grid・MUI X・Handsontable・Airtable・Notion のデータベース)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## RC1. 受注の一覧(Mantine)(ポート 5661)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 受注 2,000 行。列: 受注番号(左に固定・読み取り専用)/ 取引先(文字)/ 担当(select。`valueFormatter` で名前)/ 品名 / 数量(number)/ 単価(number・`numberFormatter`)/ 状態(select + 条件付き書式のチップ)/ 前月比(number + カラースケール)/ 納期(date)/ 備考。列のグループ(「金額」= 数量・単価・前月比)。`find={{ replace: true }}`・`copyFormat="rich"`・`copyHeaders`・`trackChanges`・合計行。上に Mantine の「保存」(擬似サーバー。遅延 600ms、5 回に 1 回失敗)。
- 必ず試すこと: 取引先名の言い換え(「(株)」→「株式会社」)を置換 / すべて置換で、担当の名前の置換(候補の名前どうし・候補に無い名前)、数量や受注番号の当たりが飛ばされて知らせが出るか、「選んだ範囲だけ」、元に戻す、`trackChanges` の印と `getChanges()` が置換の後に正しいか、保存の失敗の後、範囲をコピーして HTML を確かめる(見出しの段・チップとカラースケールの色・数値の寄せ・`mso-number-format`)、Mantine のダークでコピーした色、本番ビルド。

## RC2. 問い合わせの管理(Next.js + `/lite` + 英語 + スマホの幅)(ポート 3662)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 置換と書式つきのコピーの機能の部品。名前はドキュメントで調べる)。
- 問い合わせ 1,500 行(件名 / 顧客 / 状態 / 担当 / 本文の要約 / 受付日)。初期データはサーバーコンポーネントで作って渡す。保存は Route Handler、保存の後に `router.refresh()`。
- 必ず試すこと: まず機能の部品を入れずに `find={{ replace: true }}` と `copyFormat="rich"` を書いたときの開発時の警告の分かりやすさと代わりの動き(ドキュメントどおりか)→ 部品を足して動くこと(置換の部品に検索の部品も要ることがドキュメントから分かるか)、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の画面に日本語が残っていないか(置換の段・知らせ・読み上げの名前)、幅 390px の画面とタッチ(`hasTouch` + `isMobile`)でキーの無い利用者が置換を使えるか(ガイドのボタンの書き方)、検索バーと置換の段が狭い画面に収まるか、`router.refresh()` で `rows` が新しい配列になった後の検索と置換、ダークモード(next-themes)、`next build` + `next start`。

## RC3. 商品マスタ(大きな表・速さ)(ポート 5663)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(グリッドの CSS はドキュメントの Tailwind v4 の書き方で)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 商品 100,000 行 × 14 列(品番 / 品名 / 分類(select)/ メーカー / 規格 / 色 / 単価 / 在庫 / 説明 ほか)。列フィルター・全体フィルター・並べ替え・`fillHandle`・`trackChanges`・`find={{ replace: true }}`・`copyFormat="rich"` + `copyHeaders`。
- 必ず試すこと(重さは本番ビルドで 2 回以上): 10 万行で当たりが 1 万件を超える文字のすべて置換(検索の印の上限とすべて置換の件数の関係がドキュメントどおりか・時間・その間に画面が固まらないか・ボタンが止まるか・その間にセルを直したら / 並べ替えたら / フィルターを変えたらどうなるか・元に戻すの時間)、フィルター中のすべて置換(見えている行だけか)、置換の後の並べ替えとフィルターの結果、20,000 セル付近の範囲のコピー(上限の前後で書く形・かかる時間)、全部の行を選んだコピー、メモリ(JS ヒープ)、Tailwind の preflight と検索バー・置換の段の見た目。

## RC4. 社内の用語集(React 18 / キーボードだけ・読み上げ・IME・ダイアログ)(ポート 5664)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 用語 800 行(用語 / 読み / 分類 / 説明 / 英語 / 更新日)。ハンドルの `ref`(React 18 の forwardRef。自分のコンポーネントで包む)。`imeDirectInput`。同じグリッドをネイティブの `<dialog>`(`showModal()`)の中にも置く。`find={{ replace: true }}`・`copyFormat="rich"`・`copyHeaders`。
- 必ず試すこと: マウスを使わずキーボードだけで(`Ctrl+H` → 打つ → `Tab` で置換後の欄・ボタン・チェックボックス → `Enter` / `Space` → `Esc` でグリッドへ戻る)置換を最後まで使えるか、フォーカスの順と戻り先、axe-core(npm の `axe-core` をページに注入)で置換の段を開いた状態も検査、読み上げの名前と `aria-live` の知らせ、`forcedColors: 'active'` で「選んだ範囲だけ」の薄い色と検索の印が見えるか、IME オンのまま(CDP の `Input.imeSetComposition` / `Input.insertText`)検索の欄と置換後の欄に打つ(変換中の `Enter` で置換されないか)、`<dialog>` の中で `Ctrl+H` と置換とコピー、React 18 の StrictMode の警告、本番ビルド。

## RC5. 備品の貸し出し(Solid 版)(ポート 5665)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 貸し出し 5,000 行(備品 / 貸出先 / 部署(select)/ 状態(チップ)/ 貸出日 / 返却予定 / メモ)。行は `createStore` で持つ版と signal の配列で持つ版の両方。`find={{ replace: true }}`・`copyFormat="rich"`・`copyHeaders`・`trackChanges`・列のグループ。
- 必ず試すこと: 縦に少しずつ・大きくスクロールしたあとに検索の印と置換した値が正しい行に付き続けるか(Solid 版はスクロールで行の要素を使い回す)、すべて置換・元に戻す、store の行と signal の行で同じ動きか、`<Show>` で表を出し入れ(置換の段を開いたまま)、ハンドルの `ref`、コピーの HTML が React 版(同じ tarball の React 版の同じ表)と同じか、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## RC6. 1.11.0 からの上げ(回帰)と組み合わせ(ポート 5666)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`。
- まず **公開版 1.11.0** で、1.11.0 までのやり方のアプリを作る: `find`(置換なし)・ふつうのコピー(`Ctrl+C` の TSV)と貼り付け・`dataSource`(serverSide)の表・`treeData` の表・`rowGroup` の表・`labelRow` の表・固定行と合計行・`newRow`・`fillHandle`・`trackChanges`・`excelShortcuts`。コピーと検索を確かめる Vitest(jsdom + user-event)のテストも書く(クリップボードはガイド `guides/testing.mdx` のとおりに)。次に **候補(tarball)へ上げて**、何も書き換えずに同じ操作をして、見た目・動き・通知・型・テストが変わらないかを確かめる(変わってはいけない。特に `Ctrl+C` が今までどおり `writeText` だけか、`Ctrl+H` を横取りしないか)。
- その後、`find={{ replace: true }}`・`copyFormat="rich"`・`copyHeaders` を足して: ツリーデータ(閉じた中の行の当たりと置換)・行グループ・ラベル行・固定行・合計行・入力行が置換とコピーの対象外か、`validate` の `'reject'`・`canEditCell`・`editorForRow`(行ごとに select と text)・複数選択・`allowFreeText` の列の置換、serverSide の表(開発時の警告)、`excelShortcuts` の `Ctrl+X` と書式つき、Vitest(jsdom)で置換と書式つきのコピーのテストがドキュメントのとおりに書けるか、本番ビルド。
