# 検索できる選択エディタ(1.7.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/5775cde4-f721-5cc1-8f9f-71429b8954a8/scratchpad/dogfood-ss`。

## 目的

まだ公開していない 1.7.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は **検索できる選択エディタ**(select エディタの `search` / `allowFreeText` / `loadOptions` / `fillRow`、候補の `description` / `searchText` / `data`。CHANGELOG の「## 未リリース」、ガイド `guides/select-search.mdx`、API リファレンスの「検索できる選択エディタ」節)。この機能を、ほかの機能と組み合わせたときと、普段の入力作業の流れで見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.6.0.tgz` / `ishibashi0112-spreadsheet-grid-1.6.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.6.0.tgz`(Solid 版)。**版の表記は 1.6.0 のままだが、中身は 1.7.0 の候補**(npm の公開版 1.6.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -rl selectSearchFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.6.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.6.0`)を別のディレクトリに。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前と読みがなを含める)を使い、普通の開発者が書く書き方で書く。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。打ち込みは `page.keyboard.type`(速い入力の確かめでは `delay: 0`、人の速さは `delay: 80` 程度)。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`。
   - IME の変換は CDP で模擬する: `const cdp = await page.context().newCDPSession(page); await cdp.send('Input.imeSetComposition', { text: 'とうきょう', selectionStart: 5, selectionEnd: 5 }); await cdp.send('Input.insertText', { text: '東京' });`(変換中 → 確定)。Windows の MS-IME の実機は確かめられないので、模擬の範囲と書く。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1` で撮り、Read で開いて自分の目で見た目を確かめる(候補の一覧の位置・幅・はみ出し・重なり・太字・補足の文字・ハイライト・知らせの行・色)。一覧は見た目の所見が出やすいので、場面ごとに撮って見る。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 検索できる選択エディタと関係なさそうな不具合は、公開版 1.6.0 でも起きるかを確かめて「回帰」/「1.6.0 から」を書く(`search` を書かない select の列で起きるかも)。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測り、`search` の無い select の同じ表と比べてから書く。
10. 既知で報告しなくてよいもの: 値が 1 文字のセル(例「1」)で同じ文字から打ち始めると F2 と同じ開き方になる(前からある。select / date も同じ。見送り済み)。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、検索できる選択エディタの使い方(どの列に `search` / `allowFreeText` / `loadOptions` / `fillRow`、候補の数)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `S1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(検索できる選択エディタで新しく起きる / 1.6.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **検索できる選択エディタを使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかのグリッド(AG Grid の rich select / MUI X / Handsontable の autocomplete 等)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の入力作業の流れ**(キーボードだけで速く何行も入れる等)を重視する。

## S1. 受注入力(Mantine)(ポート 5611)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 受注の明細の入力画面。最初は空の行 20 行 + 「行を追加」のボタン。列: 得意先(`search`。2,000 社、`searchText` に読みがな、`description` に得意先コード)/ 品番(`search`。5,000 品目、`label` = 品番、`description` = 品名、`data` = 品目のオブジェクト、`fillRow` で品名・単位・単価を書く。品名・単位・単価は `editable: false`)/ 数量(number、`validationMode: 'reject'` で 1 以上の整数)/ 金額(`valueGetter`)/ 納期(date)/ 担当(`allowFreeText`。30 人)/ 備考(text)。`totalRow` で金額の合計。`imeDirectInput` を有効に。Mantine の `Modal` の中にも小さなグリッド(得意先の検索の列を含む)を置く。
- 必ず試すこと: キーボードだけで何行も速く入れる流れ(セルを選んで打つ → `Enter` / `Tab` → 次の列、`editorEnterMove` も)、IME の模擬での打ち始め(`imeDirectInput`)と編集中の変換、ダブルクリック / `F2` / `Enter` での開き方、`Escape`、グリッドの外(Mantine のボタン・入力欄)を押したときの取り消し / `allowFreeText` の確定、`fillRow` の後の元に戻す / やり直し(1 回で戻るか)、Excel からの TSV の貼り付け・フィルハンドル・`Delete` を品番の列へ(`fillRow` は呼ばれない = ドキュメントどおりか)、コピー(値か名前か。`clipboard: 'label'` の有無)、得意先の列フィルター(`filterOptions` に同じ配列)とソート、画面の下の方のセルで開いたとき(一覧が上に出るか)、Modal の中の一覧(Modal の上に出るか・クリックできるか)、狭い画面、Mantine のダークの配色、本番ビルド。

## S2. 購買の発注(SSRM + `loadOptions`)(ポート 5612)

- 構成: Vite + React 19 + TypeScript、npm。日本語。グリッドは SSRM(`dataSource` の `getRows` と `updateRows`)。サーバーはブラウザ内の擬似サーバー(発注 50,000 件、300〜800ms の遅延、書き戻しは 10% の確率で失敗。サンプル `$D/docs/examples/server-side` を参考にしてよい)。
- 列: 仕入先(`loadOptions` で擬似サーバーの検索 API を呼ぶ。200〜600ms の遅延、15% で失敗、`signal` で中断を受ける。`options: []` + `valueFormatter` で行の `supplierName` を出す。`fillRow` で仕入先名・支払条件・通貨を書く)/ 品目(`loadOptions` が `row` の仕入先で候補を変える)/ 倉庫(`search` + 静的な候補)/ 状態(`search` の無い select + `fillRow` で承認日を書く)/ 数量・単価(number)。
- 必ず試すこと: 速く何文字も打ってすぐ `Enter`(確定した候補が最後に打った文字の結果か)、打ち直しの途中で前の応答が遅れて届くとき、失敗の「再試行」、読み込み中の `Escape` / ほかのセルのクリック(その後に書き込みが起きないか・要求が中断されるか = 擬似サーバーで中断の回数を数える)、1 語を打つあいだの `loadOptions` の呼び出し回数、`fillRow` のとき `updateRows` が 1 回で全部の項目を含むか(呼び出しの中身を記録)、書き戻しの失敗で埋めた項目も一緒に戻るか、`validationMode: 'reject'` の列(例 支払条件)に `fillRow` が通らない値を返したときの動き(ドキュメント: その項目だけ書かない)、SSRM での元に戻す(無効のはず)、取り直し(`serverSideRefetch` の 'skeleton' / 'keep')の間に編集を開いていたとき、列フィルター・ソートがサーバーへ渡るか、本番ビルド。

## S3. 社員の管理画面(Next.js + `/lite` + 英語)(ポート 3613)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`(shadcn/ui の配色変数をドキュメントどおりに用意)、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 検索できる選択エディタの機能の部品。名前はドキュメントで調べる)。
- 社員 5,000 人。列: Department(`search`。候補はサーバーコンポーネントで作ってデータとして渡す)/ Manager(`loadOptions` で Route Handler `/api/employees?q=` を本当に fetch、`signal` を渡す)/ Title(`allowFreeText`)/ Office(`search` の無い select + `fillRow` で拠点コードとタイムゾーン)。
- 必ず試すこと: まず機能の部品を入れずに `search` を書いたときの開発時の警告の分かりやすさ → 部品を足して動くこと、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字(約 +4KB)と比べる、Server Component と Client Component の境目(`loadOptions` / `fillRow` の関数を含む列の定義をどこに置くか、ドキュメントにあるか)、SSR とハイドレーションの警告、英語の画面に日本語が残っていないか(読み込み中・失敗・再試行・一致なし・aria-label・title)、`next build` + `next start`、ダークモード(next-themes)、幅 390px の画面(一覧の幅の下限が画面をはみ出さないか)、`loadOptions` の待ち中にページを移る(マウント / アンマウント)の繰り返しで例外や警告が出ないか。

## S4. 設備の点検記録(React 18 / 読み上げ・タッチ)(ポート 5614)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 点検記録の表。列: 設備(`search`。800 件、`description` に設置場所、`searchText` に旧コード)/ 点検者(`allowFreeText`)/ 結果(`search` の無い select + `fillRow` で次回点検日)/ 交換部品(`loadOptions`、擬似の遅延)。展開行(`detailRow`)と上の固定行。ハンドルの `ref`(React 18 の forwardRef)。同じグリッドをネイティブの `<dialog>`(`showModal()`)の中にも置く。
- 必ず試すこと: axe-core(npm の `axe-core` をページに注入)で開いた状態を検査(候補あり・読み込み中・一致なし・失敗の 4 つ)、`aria-activedescendant` が `↓` / `PageDown` で動く候補を指すか、一覧をスクロールしたときの `aria-setsize` / `aria-posinset`、知らせの `role="status"` / `role="alert"`、キーボードだけの流れ(Tab でグリッドに入る → 開く → 選ぶ → 出る)、タッチ(`hasTouch` + `isMobile`。候補の行の高さが 44px か、タップで開けるか・候補をタップで選べるか・一覧をタッチでスクロールできるか)、表示倍率(`deviceScaleFactor` 1.25 / 1.5)と `transform: scale(0.8)` の箱の中で一覧の位置とクリックの位置、`forcedColors: 'active'` でハイライトが見えるか、`prefers-reduced-motion`、`<dialog>` の中で一覧が前に出るか・押せるか、ハンドルの `startEditing()` で検索の列を開く、React 18 の StrictMode の警告、本番ビルド。

## S5. 業務の割り当て(Solid 版)(ポート 5615)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。行は `createStore` で持つ(Solid 版の README の store の項)。
- 職員 150 人 × 14 日の割り当て。列: 職員(`search`、読みがな)/ 日ごとの業務(`search`。候補は signal で持ち、画面上の部署の切り替えで変わる)/ 応援先(`loadOptions`)/ 区分・時給(`editable: false`、職員の `fillRow` で書く)。`renderCell` を使う列を 1 つ。
- 必ず試すこと: 一覧を開いたまま候補の signal が変わったとき(ハイライトが保たれるか・例外)、store の行の更新(編集・貼り付け・フィルハンドル・`fillRow` の後の元に戻す)、`<Show>` で表を出し入れ(開いたまま・読み込み中)、IME の模擬での打ち始め、本番ビルド、開発時の Solid の診断(コンソール)。不具合らしいものは React 版(同じ tarball の React 版)の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## S6. 部品表の編集(大きな候補と組み合わせ)(ポート 5616)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(`@import "tailwindcss"` と一緒にグリッドの CSS。`style.layer.css` の形をドキュメントどおりに)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 部品表(製品ごとの構成部品)。列: 部品(`search`。**50,000 件**、`description` に規格)/ 単位(`allowFreeText` + 列の `parseClipboardValue` + `validationMode: 'mark'`)/ 仕入先(`search` + `clipboard: 'label'` + `filterOptions` に同じ配列)/ 区分(select + `conditionalFormat` の chips)。列のグループ(`columnGroups`)の中に検索の列を入れる。製品で `rowGroup`(行のグループ化)、または製品の見出しを `labelRow`(両方は併用できないのでどちらかを選んで理由を書く)。`find`(検索バー)、CSV のエクスポート。
- 必ず試すこと: 50,000 件で開くまでと 1 文字ごとの絞り込みの時間(本番ビルドで 2 回以上。`search` の無い select の同じ候補と比べる)、一覧を開いたまま表を縦 / 横にスクロール・ウィンドウの大きさを変える・列のグループを閉じる、検索の列をグループ化のキーにしたときのグループ行の名前、検索バー(`Ctrl+F`)で候補の名前が当たるか(値か名前か)、CSV に出るのは値か名前か(`clipboard: 'label'` の列とそうでない列)、コピーと貼り付け(名前で貼れるか)、`allowFreeText` の文字が `parseClipboardValue` を通るか・`mark` の印、Tailwind の preflight と一覧の見た目(はみ出し・フォント・枠)、列メニュー・ツールパネル、本番ビルド。
