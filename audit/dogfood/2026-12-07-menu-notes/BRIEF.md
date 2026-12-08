# 右クリックメニューの標準の項目と画面で書けるメモ(1.18.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/dogfood-mn`。

## 目的

まだ公開していない 1.18.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は 2 つ

- **右クリックメニューの標準の項目**: `enableContextMenu="standard"` で、セル(と行番号)の右クリックに表計算ソフトと同じ項目(切り取り・コピー・貼り付け・上に / 下に行を挿入・行を削除・内容を消す・メモ・「値」で絞り込む・昇順 / 降順で並び替え・変更の取り消し)を出す。`getContextMenuItems` は項目の代わりに標準の項目の名前(`'copy'` / `'separator'` ほか = `GridContextMenuItemName`)を返せ、`params.defaultItems`(この表とこの対象で使える標準の項目の名前)を広げて自分の項目と混ぜられる。自分の項目に `shortcut`(表示だけのキーの文字)。表として使えない項目は出さず、対象や今の状態(`loading` ほか)で使えない項目は押せない形。`Shift+F10` / メニューキーでも開く。
- **画面で書けるメモ**: `cellNotes`(`{ rowKey, columnKey, text, readOnly? }[]`)+ `onCellNotesChange(next, change)` で、セルにメモを書ける(右クリックの「メモを追加 / 編集 / 削除」・`Shift+F2`・ハンドルの `openCellNote`)。メモの画面は `role="dialog"` のポップアップで `Ctrl/⌘+Enter` で保存・`Esc` でやめる・外を押すと保存。メモは元に戻すの履歴に入らない。列の `cellNote`(列の定義から決めるメモ)と並べて出る。エクスポートの `getExportData({ includeNotes: true })` で `notes`。読み取り専用の表でも書ける。
- `/lite` では `contextMenuFeature` + `standardContextMenuFeature`、メモは `cellNotesFeature`(どれも `standardFeatures` には入っていない)。

ガイドは `$D/docs/website-docs/guides/context-menu.mdx` と `guides/cell-notes.mdx`(英語は `.en.mdx`)、ほかに `guides/keyboard.mdx` / `guides/export.mdx` / `guides/testing.mdx` / `guides/accessibility.mdx`。API リファレンスは `$D/docs/API_REFERENCE.md` の「コンテキストメニュー(`enableContextMenu` / `getContextMenuItems`)」「画面で書けるメモ(`cellNotes`)」「セルのメモ(`cellNote`)」と props / ハンドル / 文言の表(英語は `API_REFERENCE.en.md`)。変更履歴は `$D/docs/CHANGELOG.md` の「## 未リリース」。

この機能は右クリック・キー(`Shift+F10` / `Shift+F2`)・クリップボード・行の書き換え(`onRowsChange`)・ポップアップのフォーカスに手を入れているので、**新しい props を使わない表(`enableContextMenu={true}` + 自分の `getContextMenuItems` だけの表を含む)が前の版(公開版 1.17.0)とまったく同じに動くこと**も大事な点検の対象(とくに MN6)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.17.0.tgz` / `ishibashi0112-spreadsheet-grid-1.17.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.17.0.tgz`(Solid 版)。**版の表記は 1.17.0 のままだが、中身は 1.18.0 の候補**(npm の公開版 1.17.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -l standardContextMenuFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.17.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.17.0`)を別のディレクトリに。tarball と同じ版の表記なので、npm のキャッシュで取り違えないよう、公開版のディレクトリでも `grep -l standardContextMenuFeature ...` が**何も出さない**ことを確かめる。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`、`$D/docs/SOLID_CHANGELOG.md`、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前を含める)を使い、普通の開発者が書く書き方で書く。行とメモの取得と保存は擬似のサーバー(ブラウザ内。遅延と失敗を入れる)。まずドキュメントを読んで書き、詰まったらドキュメントのどこで迷ったかを記録する。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。右クリックは `page.mouse.click(x, y, { button: 'right' })`、キーは `Shift+F10` / `ContextMenu` / `Shift+F2`。打ち込みは `page.keyboard.type`。**日本語の変換**(メモの画面で)は CDP(`page.context().newCDPSession(page)` の `Input.imeSetComposition` → `Input.insertText`)で「変換中 → 確定」を流す。クリップボードは `context.grantPermissions(['clipboard-read', 'clipboard-write'])` で本物を使う(メニューの「貼り付け」は `navigator.clipboard.readText` を読む)。
   - メニューは**マウスで開く**ときと**キーで開く**とき(`Shift+F10` / メニューキー)の両方、メニューの中では `↑` / `↓` / `Home` / `End` / `Enter` / `Esc` / 頭文字。範囲の**中**で右クリックしたとき・**外**で右クリックしたとき・行番号で右クリックしたとき、を分けて試す。
   - メモの画面は、開く(メニュー / `Shift+F2` / `openCellNote`)・書く(改行を含む・長い文・日本語の変換)・保存(`Ctrl/⌘+Enter` / 外を押す / 表を流す)・やめる(`Esc`)・消す・読み取り専用のメモ、を試し、`onCellNotesChange` の `next` と `change` を毎回記録して、画面の印(セルの右上の三角)・ツールチップと照らし合わせる。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1`(見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(メニューの並び・区切り・押せない項目・削除の色・キーの文字の位置・メモの画面の位置(セルの横 / 右端では左)・印・ダーク・固定列の上・狭い画面)。
   - 「項目が正しく効いたか」を、操作のたびに `onRowsChange` に届いた行・`getState()`・クリップボードの中身・`onCellNotesChange` と自分で計算した期待値で照らし合わせる(**メニューに見えている対象と実際に書き換わった行・セルが同じか**が一番大事)。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見にする)。
7. 新しい機能と関係なさそうな不具合は、公開版 1.17.0 でも起きるかを確かめて「回帰」/「1.17.0 から」を書く。**新しい props を使わない表で 1.17.0 と違う動きを見つけたら、それは高い重要度の回帰として扱う。**
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検(とほかの検査)で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測ってから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、メニューとメモの使い方(どの表にどの項目・自分の項目の混ぜ方・メモの保存と戻し方)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `MN1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った行やセルを書き換える・消す / メモが別のセルに付く・消える / 例外で落ちる / よくある構成で機能が使えない(回避策なし)/ 新しい props を使わない表の回帰。**中** = 現実的な場面で明らかに困る(回避策あり)/ ドキュメントのとおりに書いて動かない。**低** = 細かい見た目・使いにくさ・ドキュメントの不足。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(新しい機能で新しく起きる / 1.17.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかの表(Excel の右クリックとメモ・Google スプレッドシートのメモ・AG Grid の `getContextMenuItems` の既定の項目・Handsontable の contextMenu と comments)を知っている人が期待しそうで無かった動き(無くてよいかの意見も)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## MN1. 部品の在庫表(Mantine・メモをサーバーへ保存)(ポート 5781)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 部品 3,000 行(品番(左に固定)/ 品名 / 区分(select)/ 単価(number)/ 在庫(number)/ 入荷日(date)/ 状態(select・右に固定)/ 備考)。`enableContextMenu="standard"`・`createRow`・`onRowsChange`・`enableColumnFilter`・`enableSorting`・`trackChanges`(保存ボタンと `markChangesSaved`)。メモは擬似のサーバー(遅延 300〜800ms・10 回に 1 回失敗)から読み、`onCellNotesChange` で楽観的に反映して保存し、失敗したら戻して Mantine の通知で知らせる。列の `cellNote`(在庫が 0 のセルに「在庫切れ」)も並べる。Mantine の `Modal` の中にもう 1 つ小さな表(`popupContainer` の既定)を置き、そこでもメニューとメモを使う。
- 必ず試すこと: 範囲の中 / 外 / 行番号の右クリックと各項目の対象、切り取り → 別の所で貼り付け(メニューとキーを混ぜる)→ `Ctrl+Z`、行の挿入(何行か選んで)と削除が `rows` のどこに入るか(並べ替え・絞り込みの間も)、「値」で絞り込む → チップと列フィルターの画面、変更の取り消しの項目、メモの追加 → 保存の失敗で戻る間にもう一度書く、メモのある行を消す・並べ替える・絞り込むとメモが付いていくか、ダイアログの中の表のメニューとメモの画面の位置とフォーカス、ダーク(Mantine の color scheme)。

## MN2. 英語の受注一覧(Next.js + `/lite` + Mac の表記 + スマホの幅)(ポート 3782)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 必要な部品を自分で足す)。
- 受注 5,000 行(order no. / customer / region(select)/ amount(number)/ ordered at(date)/ status(select)/ note)。メモは `localStorage` に保存。
- 必ず試すこと: まず部品を入れずに `enableContextMenu="standard"` と `cellNotes` を書いたときの開発時の警告の分かりやすさと代わりの動き → `contextMenuFeature` だけ / `standardContextMenuFeature` も / `cellNotesFeature` も、と足して動くこと、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の項目名とキーの文字(**Mac の表記**: Playwright の `userAgent` を macOS の Chrome にし、`navigator.platform` も Mac に見えるようにして ⌘ の表記と `Meta+C` の効き方)、狭い幅(390px)とタッチ(`hasTouch` + `isMobile` で長押し・`page.touchscreen.tap`)でメニューとメモの画面が画面の中に収まるか、スマホのキーボードを想定した高さの変化(`page.setViewportSize` で高さを縮める)でメモの画面が隠れないか、サーバーコンポーネントから渡した `cellNotes` の初期値、本番ビルド。

## MN3. 大きな明細(組み合わせ・React 18・キーボードと読み上げ)(ポート 5783)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript + **Tailwind CSS v4**(グリッドの CSS はドキュメントの Tailwind v4 の書き方で)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 取引明細 200,000 行(日付 / 部門 / 勘定科目 / 摘要 / 金額 / 担当 / 状態)。`enableContextMenu="standard"`・メモ。切り替えで: ページ送り(`pagination`)/ 行グループ(`rowGroup` + `aggFunc`)/ ツリーデータ / 入力行(`newRow`)/ セルの結合(`spanRows`)/ 見出しのフィルター欄(`headerFilters`)/ 変更の追跡と差分の表示 / 固定行と合計行 / `readOnly` / `loading`。
- 必ず試すこと: 組み合わせごとにメニューに出る項目と押せない項目がドキュメントの表と同じか(とくにツリーデータ・行グループ・入力行・結合したセル・ページ送りの別のページ・`loading`)、20 万行で行の挿入 / 削除 / 内容を消す / 貼り付けの時間(本番ビルドで 2 回以上)、1,000 行を超える範囲の挿入、**マウスを使わずキーボードだけ**で範囲を選ぶ → `Shift+F10` → 項目 → メモを `Shift+F2` で書いて閉じる → 表に戻る(フォーカスの戻り先)、読み上げの名前(`getByRole('menuitem', { name })`・`aria-keyshortcuts`・メモの画面の `role="dialog"` と名前)、axe-core(npm の `axe-core` をページへ入れて)でメニューとメモの画面、強制カラー(`page.emulateMedia({ forcedColors: 'active' })`)。

## MN4. serverSide の顧客台帳と AI の道具(ポート 5784)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid` + **`/ai` の `useGridAgentTools`**(読む / 書く道具を許す。AI は呼ばず、道具の関数を自分で呼ぶテストのページ)。
- 顧客 100,000 件を serverSide(`dataSource` + `updateRows`)で。ブラウザ内の擬似サーバーは遅延 300〜800ms、10 回に 1 回失敗。`serverSideRefetch` を `'keep'` と既定で切り替え。メモはサーバーに置き、行のキーで持つ(見えていない行のメモも配列に入れる)。`getContextMenuItems` は `params.defaultItems` と自分の項目(「顧客の詳細を開く」`shortcut: 'Enter'`、「メールを送る」)を混ぜ、対象によって項目を変える(名前だけの配列も試す)。
- 必ず試すこと: serverSide で出る / 出ない項目(行の挿入・削除は出ない、貼り付け・切り取り・内容を消すは `updateRows` へ)、未ロードの行と取り直しの間(`'keep'` の間・スケルトンの間)のメニューと押せない項目、保存の失敗で戻ったときのメモと値、ページの遠くの行のメモを `openCellNote` で開く、絞り込みと並べ替え(メニューから)がサーバーの `query` に正しく出るか、AI の道具の `setCellValues` で書いた後のメモ、エクスポートの `includeNotes`(見えていない行・未ロードの行のメモ)。

## MN5. 当番の申し送り(Solid 版)(ポート 5785)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 申し送り 20,000 行(日付 / 店舗(select)/ 担当 / 区分(select)/ 件数(number)/ 内容)。`enableContextMenu="standard"`・`createRow`・メモ(`createSignal` で持つ)。行は `createStore` で持つ版と signal の配列で持つ版の両方。
- 必ず試すこと: メニューの各項目とメモ(MN1 と同じ流れ)、横に長い表でメモの画面を開いたまま横に流す・ページを流す、列の入れ替え、`<Show>` で表を出し入れした後のメニューとメモ、store の行と signal の行で同じ動きか(行の挿入 / 削除 / 切り取りの後の `Ctrl+Z`)、ハンドルの `ref` の `openCellNote`、同じ tarball の React 版の同じ表と見た目と動きが同じか、開発時の Solid の診断(コンソール)、本番ビルド。

## MN6. 1.17.0 からの上げ(回帰)と Vitest のテスト(ポート 5786)

- 構成: Vite + React 19 + TypeScript、npm。日本語。
- まず **公開版 1.17.0** で、1.17.0 までのやり方のアプリを作る(新しい props を使わない): `enableContextMenu={true}` + 自分の `getContextMenuItems`(コピー・行の削除・`params.revertItems`・区切り・見出し・`danger`・`disabled`)、列の `cellNote`、`Shift+F10` / メニューキー、キーの切り取り / コピー / 貼り付け / `Delete`、`trackChanges`、`popupContainer`、エクスポート、ツールパネル・列メニュー・列フィルター、行選択、`onCellClick` ほか。操作の一覧を Playwright で記録(DOM・コールバックの順番・クリップボード・スクリーンショット)。
- 次に同じアプリの依存を tarball(1.18.0 の候補)に替えて、**同じ操作で同じ結果か**を比べる(違いはすべて記録する。新しい props を使わない表での違いは高い重要度)。
- その後、同じアプリを `enableContextMenu="standard"` と `cellNotes` に書き換え(自分の項目を `params.defaultItems` と混ぜる)、ドキュメント(ガイド `guides/testing.mdx` とメニュー・メモのガイド)のとおりに Vitest(jsdom + user-event)でメニューとメモのテストを書く(右クリック・`getByRole('menuitem', { name: 'コピー' })`・メモの画面を探す・打つ・`Ctrl+Enter`・`onCellNotesChange`・クリップボードのモック)。テストが書きにくい所はドキュメントの所見にする。型(`GridContextMenuItemName` / `GridCellNote` / `GridCellNoteChange`)の書き心地も。本番ビルド。
