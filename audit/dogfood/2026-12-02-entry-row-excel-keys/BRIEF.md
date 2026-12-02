# 入力行と Excel のキー(1.10.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/2381fbf4-8146-5fa0-b73b-1ea35d75346b/scratchpad/dogfood-er`。

## 目的

まだ公開していない 1.10.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は 3 つ:

- **入力行**(prop `newRow` / `newRow={{ placeholder }}`、ハンドルの `focusNewRow()`、`/lite` の `newRowFeature`。ガイド `guides/new-row.mdx`、API リファレンスの「入力行(`newRow`)」節)。
- **行の追加と削除の追跡**(`trackChanges={{ rows: true }}`。`getChanges()` の `added` / `removed` / `addedCount` / `removedCount`、`markChangesSaved` / `revertChanges` / `applyRows(next, { asSaved: true })` の行の扱い。ガイド `guides/change-tracking.mdx` の「行の追加と削除も追う」、API リファレンスの「行の追加と削除の追跡」)。
- **Excel のキー**(prop `excelShortcuts`。`Ctrl/⌘+X` の切り取りは既定で効き、`Ctrl+D` / `Ctrl+R` / エディタの `Ctrl+Enter` / `Ctrl+;` / `Shift+Space` / `Ctrl+Space` は書いた表だけ。`/lite` の `excelShortcutsFeature`。ガイド `guides/keyboard.mdx` の「Excel のキー」と `guides/selection-clipboard.mdx` の「切り取り」、API リファレンスの「Excel のキー(`excelShortcuts`)」)。

変更の一覧は `$D/docs/CHANGELOG.md` の「## 未リリース」。この 3 つを、ほかの機能と組み合わせたときと、普段の「打って足して保存する」作業の流れで見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.9.0.tgz` / `ishibashi0112-spreadsheet-grid-1.9.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.9.0.tgz`(Solid 版)。**版の表記は 1.9.0 のままだが、中身は 1.10.0 の候補**(npm の公開版 1.9.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -rl newRowFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.9.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.9.0`)を別のディレクトリに。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前を含める)を使い、普通の開発者が書く書き方で書く。保存は擬似のサーバー(ブラウザ内。遅延と失敗を入れる)へ送る。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。打ち込みは `page.keyboard.type`。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`(切り取りと貼り付けは本物の `Ctrl+X` / `Ctrl+V` で)。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1`(印の見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(入力行の背景と行番号の ＊ / ✎・空の入力行の文字・足した行の行番号の左の縦の線・下部バーの件数・切り取りの点線・アクティブセルの枠・エディタの位置・固定列・ダーク)。
   - 「保存に送る内容が正しいか」を、操作のたびに `getChanges()`(`added` / `rows` / `removed`)と自分の控え(足した行・直したセル・消した行)と照らし合わせて確かめる(並べ替え・絞り込み・元に戻す・外からの差し替え・保存の途中の操作の後も)。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 新しい 3 つと関係なさそうな不具合は、公開版 1.9.0 でも起きるかを確かめて「回帰」/「1.9.0 から」を書く(`newRow` / `excelShortcuts` を付けない同じ表で起きるかも)。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測り、`newRow` を付けない同じ表と比べてから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、入力行・行の追跡・Excel のキーの使い方(保存の流れ・行の id の決め方)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `E1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(行が増えない・二重に増える・下書きが消える・別の行に書く・保存に送る内容がずれる。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(新しい 3 つで新しく起きる / 1.9.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかの表(Excel のテーブル・Google スプレッドシート・AG Grid の pinned input row・Airtable・Handsontable)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## E1. 受注の入力(Mantine)(ポート 5641)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 受注明細 300 行。列: 受注番号(左に固定・読み取り専用・`createRow` で採番)/ 得意先(検索できる選択エディタ `search`、`fillRow` で担当も埋める)/ 品番 / 品名 / 数量(number・`validate`)/ 単価 / 金額(計算列)/ 納期(date)/ 状態(select)/ 備考。`newRow`・`trackChanges={{ rows: true }}`・`excelShortcuts`・合計行(`totalRow`)。上に Mantine の「保存」(擬似サーバーへ挿入・更新・削除をまとめて送る。遅延 800ms、5 回に 1 回失敗)・「選んだ行を消す」(行選択のチェックボックス + `applyRows`)・「行を追加」(`focusNewRow`)・「すべて取り消す」。
- 必ず試すこと: 入力行に 1 行ずつ打って足す(`Enter` / 最後の列の `Tab` / 別の行を押す / グリッドの外のボタンを押す)、下書きの途中で並べ替え・絞り込み・保存ボタン、`Escape` で捨てる、`createRow` の採番が飛ばないか(開いて閉じただけで番号を消費しないか)、Excel から 10 行を入力行へ貼る、保存を待つ間に足した行・直したセル・消した行が保存の後に正しく未保存のまま残るか(`markChangesSaved(changes)`)、保存の失敗、サーバーの応答の行(採番し直した値)を `applyRows(next, { asSaved: true })` で取り込む、`Ctrl+X` → `Ctrl+V` で行の中身を別の行へ移す・元に戻す、`Ctrl+D` で納期を下へ、範囲を選んで状態に「出荷済み」と打って `Ctrl+Enter`、`Ctrl+;` で納期、Mantine のダーク、本番ビルド。

## E2. 経費精算(Next.js + `/lite` + 英語 + スマホの幅)(ポート 3642)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 入力行・変更の追跡・Excel のキーの機能の部品。名前はドキュメントで調べる)。
- 経費 1,000 行。列: 日付(date)/ 区分(select)/ 内容 / 金額(number)/ 税区分 / 領収書(checkbox)/ メモ。初期データはサーバーコンポーネントで作って渡す。保存は Route Handler(`fetch`)、保存の後に `router.refresh()`。
- 必ず試すこと: まず機能の部品を入れずに `newRow` / `trackChanges={{ rows: true }}` / `excelShortcuts` を書いたときの開発時の警告の分かりやすさ(何を足せばよいか分かるか)→ 部品を足して動くこと、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の画面に日本語が残っていないか(入力行の文字・行番号の読み上げの名前・バーの件数・ツールチップ)、SSR とハイドレーションの警告(入力行・未保存の印)、`router.refresh()` で `rows` が新しい配列になったときの入力行の下書き・未保存の行・アクティブセル、幅 390px の画面とタッチ(`hasTouch` + `isMobile`)で入力行に入力して足す、ダークモード(next-themes)、`next build` + `next start`。

## E3. 棚卸し(大きな表と速さ)(ポート 5643)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(グリッドの CSS はドキュメントの Tailwind v4 の書き方で)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 在庫 100,000 行 × 15 列。`newRow`・`trackChanges={{ rows: true }}`・`excelShortcuts`・列フィルター・全体フィルター・並べ替え。
- 必ず試すこと(本番ビルドで 2 回以上、`newRow` / `trackChanges` を付けない同じ表と比べる): 最初の描画、入力行で 1 行足すたびの時間(`onRowsChange` から描き終わるまで。20 行続けて)、`Ctrl+End` で入力行へ・`focusNewRow()`、10,000 行の範囲の `Ctrl+D`、50,000 セルの `Ctrl+Enter`、20,000 行の `Ctrl+X` → 貼り付けと元に戻す、行を 5,000 行まとめて消す(`applyRows`)ときの `getChanges()` と `revertChanges()` の時間、100,000 行で並べ替え中に入力行へ打つ、メモリ(JS ヒープ)、Tailwind の preflight と入力行の見た目。

## E4. 勤怠の打刻表(React 18 / キーボードだけ・読み上げ・IME)(ポート 5644)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 社員 × 日の勤怠 2,000 行。列: 日付(左に固定)/ 社員(select)/ 出勤 / 退勤(text。`HH:mm`)/ 休憩 / 区分(select)/ 備考(複数行の text)。ハンドルの `ref`(React 18 の forwardRef。自分のコンポーネントで包む)。`newRow`・`excelShortcuts`・`imeDirectInput`。同じグリッドをネイティブの `<dialog>`(`showModal()`)の中にも置く。
- 必ず試すこと: マウスを使わずキーボードだけで(`Ctrl+End`・矢印・`Tab`・`Enter`・`F2`・`Escape`)入力行へ行って 3 行足し、元に戻す、`Ctrl+;` で日付、`Ctrl+D` で社員を下へ、`Shift+Space` → `Ctrl+X` → 別の行で `Ctrl+V`、IME オンのまま入力行で打ち始める(CDP の `Input.imeSetComposition` / `Input.insertText` で)、axe-core(npm の `axe-core` をページに注入)で入力行のある表を検査、読み上げの名前(入力行の行番号「新しい行」「新しい行(下書き)」・`aria-rowindex` / `aria-rowcount`)、`forcedColors: 'active'` で入力行と足した行の印が見えるか、`<dialog>` の中で入力行の最後の列の `Tab` がどこへ行くか、React 18 の StrictMode の警告、本番ビルド。Mac の `⌘` の組み合わせ(`Meta+X` / `Meta+D` / `Meta+Enter`)がドキュメントどおりか(Chromium の Linux で `Meta` を押す。ブラウザの判断に頼る部分はドキュメントの書き方と比べる)。

## E5. 見積の明細(Solid 版)(ポート 5645)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 見積明細 5,000 行。列: 品番 / 品名 / 数量 / 単価 / 金額(計算列)/ 区分(select)。行は `createStore` で持つ版と signal の配列で持つ版の両方(Solid 版の README の store の項)。`newRow`・`trackChanges={{ rows: true }}`・`excelShortcuts`。`newRow` を画面上のスイッチで付け外し。
- 必ず試すこと: 縦に少しずつ・大きくスクロールしたあとに入力行・足した行の印(行番号の左の縦の線)・下書きが正しい行に付き続けるか(Solid 版はスクロールで行の要素を使い回す)、入力行で打って足す・貼り付け・元に戻す、`Ctrl+D` / `Ctrl+Enter` / `Ctrl+X`、store の行と signal の行で同じ動きか、`newRow` の付け外し(下書きがあるとき)、`<Show>` で表を出し入れ(下書きがあるとき)、ハンドルの `ref` で `focusNewRow` / `getChanges`、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版(同じ tarball の React 版)の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## E6. 1.9.0 からの上げ(回帰)と組み合わせ(ポート 5646)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`。
- まず **公開版 1.9.0** で、1.9.0 までのやり方のアプリを作る: 末尾に空の行を `rows` に足しておく入力欄、`trackChanges`(`true`)と保存、自前の `onKeyDown`(グリッドを包む要素)で `Ctrl+D` を下へコピーにする、`treeData` の表・`rowGroup` の表・`labelRow` の表・`dataSource`(serverSide)の表・`detailRow` / `enableRowDrag` / `fillHandle` / `find` / 固定行と合計行の表。`getChanges()` を `toEqual` で確かめる Vitest のテストも書く。次に **候補(tarball)へ上げて**、何も書き換えずに同じ操作をして、見た目・動き・通知・型・テストが変わらないか(変わってよいのは既定で効く `Ctrl+X` だけ)を確かめる。
- その後、各表に `newRow` / `excelShortcuts` / `trackChanges={{ rows: true }}` を足して組み合わせを見る: serverSide・`rowGroup` では入力行が出ないこと(開発時の警告)、`treeData` に入力行(足した行はどの親の下に出るか・ドキュメントの記述)、`labelRow` / 固定行 / 合計行と入力行の並び、`detailRow` の展開トグル・`enableRowDrag` のハンドル・`fillHandle` の四角・`find` の検索が入力行に出ないこと、自前の `onKeyDown` の `Ctrl+D` と `excelShortcuts` の `Ctrl+D` が両方あるとき、`readOnly` を切り替えたときの下書き、本番ビルド。