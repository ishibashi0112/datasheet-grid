# セルの結合(1.16.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/15067812-4872-4eea-9110-5ea5fb90669f/scratchpad/dogfood-cs`。

## 目的

まだ公開していない 1.16.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は **セルの結合**:

- 列の `spanRows`(`true` で今の並びの隣り合う同じ値の行を縦に 1 つのセルに。関数 `({ valueA, valueB, rowA, rowB, column }) => boolean` でも)と `colSpan`(`(ctx: { row, rowIndex, rowKey, column, value }) => number` で右の列まで広げる)。行のデータは変えず見え方だけ。
- 押すと左上・範囲は結合を含むように広がる・キーは入った行を覚える・エディタは結合の見えている一番上の 1 行・確定 / チェックボックス / 貼り付け / 切り取り / `Delete` / 置換は結合のすべての行へ 1 回の `onRowsChange`(元に戻すも 1 回)・ふつうのコピーと CSV は行ごとに同じ値・書式つきのコピー(`copyFormat="rich"`)は `rowspan` / `colspan`・`getExportData({ includeCellSpans: true })` の `cellSpans`(ExcelJS の `mergeCells` の例はガイド「エクスポート」)・検索は 1 つと数える・文字は結合の上に寄せて縦のスクロールで留まる・グループ行 / ラベル行 / 入力行 / 展開行 / ツリーの深さ / ページの境で切れる・serverSide では効かない・行のドラッグの間は外す。
- 公開の CSS `.ssg-body-cell--spanned` / `.ssg-cell-span-content`、属性 `data-ssg-row-span` / `data-ssg-col-span`、`aria-rowspan` / `aria-colspan`。`/lite` の部品 `cellSpanFeature`(`standardFeatures` には入っていない)。

ガイドは `$D/docs/website-docs/guides/cell-span.mdx`(英語は `.en.mdx`)、API リファレンスは `$D/docs/API_REFERENCE.md` の「セルの結合(`spanRows` / `colSpan`)」節と列の表の `spanRows` / `colSpan`。変更の一覧は `$D/docs/CHANGELOG.md` の「## 未リリース」(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)。**結合をほかの機能と組み合わせたときと、普段の作業の流れ**で見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

この機能は表の描き方・選択・書き込みの深い所に手を入れているので、**結合を使わない表が前の版(公開版 1.15.0)とまったく同じに動くこと**も大事な点検の対象(とくに CS6)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.15.0.tgz` / `ishibashi0112-spreadsheet-grid-1.15.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.15.0.tgz`(Solid 版)。**版の表記は 1.15.0 のままだが、中身は 1.16.0 の候補**(npm の公開版 1.15.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -l cellSpanFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.15.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.15.0`)を別のディレクトリに。tarball と同じ版の表記なので、npm のキャッシュで取り違えないよう、入った dist に `cellSpanFeature` が**無い**ことを確かめる。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`、`$D/docs/SOLID_CHANGELOG.md`、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前を含める)を使い、普通の開発者が書く書き方で書く。行の取得と保存は擬似のサーバー(ブラウザ内。遅延と失敗を入れる)。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。打ち込みは `page.keyboard.type`。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`(コピーと貼り付けは本物の `Ctrl+C` / `Ctrl+V` で)。
   - **結合のセルを押すときは、結合の見えている所のいろいろな位置**(左上の行・真ん中・下の端・ほかの結合と重なる所・画面の上で切れている所)を押す。`document.elementFromPoint` で押した所の要素も確かめる。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1`(見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(結合の枠線・文字の位置・縦にスクロールしたときに文字が留まるか・選択の塗りとアクティブセルの枠・ホバー・固定列の境・ダーク)。
   - 「保存に送る内容が正しいか」を、操作のたびに `onRowsChange` / `getChanges()` / サーバーへ送った中身と自分の控えと照らし合わせて確かめる(結合した行のすべてに書いたか・**結合の外の行や書いてはいけない行に書いていないか**・並べ替えや絞り込みの後に別の行へ書いていないか)。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 新しい機能と関係なさそうな不具合は、公開版 1.15.0 でも起きるかを確かめて「回帰」/「1.15.0 から」を書く。**結合を使わない表で 1.15.0 と違う動きを見つけたら、それは高い重要度の回帰として扱う。**
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検(とほかの検査)で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測ってから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、結合の使い方(どの列をどう結んだか・保存の流れ)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `CS1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)/ 結合を使わない表の回帰。**中** = 現実的な場面で明らかに誤った挙動(別の値で書く・別の行に書く・確定したのに書かない・保存に送る内容がずれる・押した所と違うセルが選ばれる。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(新しい機能で新しく起きる / 1.15.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかの表(Excel・Google スプレッドシート・AG Grid の rowSpan / spanRows・MUI X の rowSpanning / colSpan・Handsontable の mergeCells)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## CS1. 部署とチームの社員名簿(Mantine)(ポート 5761)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 社員 1,200 行(部署(左に固定・`spanRows: true`)/ チーム(`spanRows` の関数で「部署が同じとき」)/ 役職(select)/ 氏名 / 入社日(date)/ 在籍(checkbox・`spanRows: true`)/ 内線 / メモ)。擬似のサーバーから取り(`loading`)、Mantine の「保存」で送る(遅延 600ms、5 回に 1 回失敗)。列フィルター・全体フィルター・並べ替え・`trackChanges`・`find={{ replace: true }}`・`fillHandle`・`excelShortcuts`・行選択・`canEditCell`(退職者の行は直せない)・`validate`(内線は 4 桁、外れたら `'reject'`)。
- 必ず試すこと: 部署・チームの結合のいろいろな所を押す / `Shift+クリック` と `Shift+矢印` で範囲を広げて縮める / キーで結合に入って出る / `PageDown` / `Ctrl+矢印`、結合した部署を直す(すべての行・1 回の `onRowsChange`・`getChanges()`・保存の中身)、**直せない行(`canEditCell`)を含む結合**を直す・貼り付ける・`Delete`、`validate` の `'reject'`、チェックボックスの結合を `Space`、Excel から写した TSV(行ごとに違う値・同じ値)を結合の上に貼る(`onPasteSkipped` の知らせ)と `Ctrl+X` → `Ctrl+V`、並べ替え・絞り込みの後の結び直しと書き込み先、元に戻す / やり直す、検索と置換(結合を 1 つと数えるか・置換で全部の行が変わるか)、フィルハンドルで結合をまたぐ、列の入れ替え・隠す・固定、Mantine のダークと結合の見た目、本番ビルド。

## CS2. 週の予定表(Next.js + `/lite` + 英語 + スマホの幅)(ポート 3762)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 結合の部品。名前はドキュメントで調べる)。
- 人 × 週の予定(チーム(`spanRows`)/ 名前(左に固定)/ 月〜日の 7 列 + 備考)。出張・研修・休暇は始まりの曜日のセルから `colSpan` で続く日数ぶん右へ(週末をまたぐ・週の外へはみ出す・固定列の境にかかる)。行の初めのデータはサーバーコンポーネントで作って渡し、編集は Route Handler へ保存。
- 必ず試すこと: まず機能の部品を入れずに `spanRows` / `colSpan` を書いたときの開発時の警告の分かりやすさと代わりの動き → 部品を足して動くこと、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、`colSpan` の答えが行のデータで変わるとき(予定を書き換えたら幅が変わるか)・列を隠す / 入れ替える / 右に固定したとき、横の結合の右の列へ打つ・貼る・`Tab` / `Shift+Tab` で横に進む、英語の画面に日本語が残っていないか(結合に関係する文言・読み上げ)、幅 390px の画面とタッチ(`hasTouch` + `isMobile`)で結合を押す・横に流す、サーバーで描いた HTML とハイドレーション(結合のセルがサーバーとブラウザで食い違わないか。コンソールのハイドレーションの警告)、ダークモード(next-themes)、`next build` + `next start`。

## CS3. 注文明細(大きな表・組み合わせ・React 18 とキーボード)(ポート 5763)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript + **Tailwind CSS v4**(グリッドの CSS はドキュメントの Tailwind v4 の書き方で)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 注文明細 100,000 行(注文番号 / 顧客 / 注文日(どれも `spanRows`。1 注文 1〜8 行)/ 品名 / 数量 / 単価 / 金額(計算列)/ 状態(select の `multiple`)/ メモ(`autoHeight` の複数行))。切り替えで: 月ごとの行グループ(`rowGroup` + `aggFunc`)/ 顧客ごとのラベル行(`labelRow` の `sticky`)/ ページ送り(`pageSize` 50)/ 展開行(`detailRow`)/ ツリーデータ(注文を親・明細を子)/ 行のドラッグ(`enableRowDrag`)。
- 必ず試すこと(重さは本番ビルドで 2 回以上): 結合あり / なしでのスクロール(縦の大きな移動・`Ctrl+End`)・並べ替え・絞り込みの時間とメモリ(JS ヒープ)、1 画面より高い結合(1 つの注文に何百行の顧客の列)を押す・スクロールの途中で押す・`PageDown`、行グループ・ラベル行・展開行・ツリーの深さ・ページの境で結合が切れるか(見た目と `getExportData` の `cellSpans`)、ラベル行の帯の下で結合の文字が隠れないか、`autoHeight` の行と結合、行のドラッグの間と離した後、**マウスを使わずキーボードだけ**で結合を行き来して直す、読み上げ(結合のセルの `aria-rowspan` / `aria-colspan`・`aria-rowcount` / `aria-rowindex`)を axe-core(npm の `axe-core` をページに注入)で検査、`forcedColors: 'active'` で結合の枠と選択が見えるか、React 18 の StrictMode の警告、本番ビルド。

## CS4. 請求書の明細と小計(コピーと書き出し)(ポート 5764)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`。**ExcelJS**(ドキュメントのエクスポートのガイドの書き方で)。
- 請求書 30 枚 × 明細(請求番号 / 取引先(`spanRows`)/ 品目(検索できる選択エディタ `search` + `fillRow` で単価と単位も埋める)/ 数量 / 単位 / 単価 / 金額)。請求ごとの小計の行は品目の列から `colSpan` で単価まで広げて「小計」と書き、金額の列に小計(計算列)。合計行(`totalRow`)。`copyFormat="rich"`・`copyHeaders`・`trackChanges`・`changeTracking` の取り消し。
- 必ず試すこと: 範囲を選んで書式つきのコピー(クリップボードの `text/html` を読み、`rowspan` / `colspan` と値が画面どおりか)と、ふつうのコピーの TSV(行ごとの値・横の結合の隠れた列)、それをこの表の別の所や別の表へ貼り戻す(元と同じになるか・知らせ)、`Ctrl+X` → `Ctrl+V`、ExcelJS で `.xlsx` を作る(ガイドの例の `mergeCells`)→ ExcelJS で読み直して結合の範囲と値が画面と同じか(並べ替え・絞り込み・列を隠した後・`rows` の範囲・`'page'` も)、CSV / TSV、検索できる選択エディタで結合した取引先の行の品目を選んだとき(`fillRow` が結合のすべての行へ書いてよいか・書く所)、小計の行への貼り付け・`Delete`、`getChanges()` と取り消し(`revertChanges`)の後の結合、元に戻す、本番ビルド。

## CS5. 当番表(Solid 版)(ポート 5765)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 店舗の当番表 5,000 行(店舗(`spanRows`)/ 日付(`spanRows`)/ 時間帯 / 担当 / 区分(select)/ 備考(休業日の行は `colSpan` で右端まで))。擬似のサーバーから取る(`loading`)。行は `createStore` で持つ版と signal の配列で持つ版の両方。
- 必ず試すこと: 長い結合のある所で縦に大きく・少しずつスクロールしたときの描き方(Solid 版はスクロールで行の要素を使い回す: 結合の文字・高さ・選択の塗りが正しい行に付くか、窓より上から続く結合)、結合を押す・キー・書き込み・元に戻す、store の行と signal の行で同じ動きか、`<Show>` で表を出し入れ、ハンドルの `ref` の `getExportData({ includeCellSpans: true })`、同じ tarball の React 版の同じ表と見た目と動きが同じか、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## CS6. 1.15.0 からの上げ(結合なしの回帰)と `/lite` の小さな構成(ポート 5766)

- 構成: Vite + React 19 + TypeScript、npm。日本語。
- まず **公開版 1.15.0** で、1.15.0 までのやり方のアプリを作る(結合は使わない): 編集できる表(text / number / date / select の `search` と `multiple` / checkbox / time)・`fillHandle`・`find={{ replace: true }}`・`copyFormat="rich"`・`excelShortcuts`・`trackChanges`・行グループ・ラベル行・展開行・ツリーデータ・入力行・固定行と合計行・列のグループ・ページ送り・`loading`・`dataSource`(serverSide)・行のドラッグ・`autoHeight`・行選択・`getState` / `applyState`・`exportCsv` / `getExportData`。Vitest(jsdom + user-event)のテストも書く。次に **候補(tarball)へ上げて**、何も書き換えずに同じ操作をして、**見た目(スクリーンショットの画素の差)・DOM・動き・通知(順番と回数。`onStateChange` を含む)・型・テスト・コピーした文字・CSV が変わらないか**を確かめる(変わってはいけない。`getState()` の中身も)。
- その後、`/lite` の `createSpreadsheetGrid` で `{ cellSpan: cellSpanFeature, pagination: paginationFeature }` だけの小さな表を作り、`spanRows` / `colSpan` とページの境・ページを替えた後の選択と書き込み・`getExportData` の `'page'` と `cellSpans`、Vitest(jsdom)で結合のテストがドキュメント(ガイド `guides/testing.mdx` と結合のガイド)のとおりに書けるか、本番ビルド。