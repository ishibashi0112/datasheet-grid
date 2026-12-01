# 変更の追跡(1.8.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/5775cde4-f721-5cc1-8f9f-71429b8954a8/scratchpad/dogfood-ct`。

## 目的

まだ公開していない 1.8.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は **変更の追跡**(prop `trackChanges` / `onChangesChange`、ハンドルの `getChanges()` / `markChangesSaved()` / `revertChanges()`、右クリックメニューの `params.revertItems`、自前のバーの `slotContext.unsavedChanges`、`/lite` の `changeTrackingFeature`。CHANGELOG の「## 未リリース」、ガイド `guides/change-tracking.mdx`、API リファレンスの「変更の追跡(`trackChanges`)」節)。この機能を、ほかの機能と組み合わせたときと、普段の「直して保存する」作業の流れで見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.7.0.tgz` / `ishibashi0112-spreadsheet-grid-1.7.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.7.0.tgz`(Solid 版)。**版の表記は 1.7.0 のままだが、中身は 1.8.0 の候補**(npm の公開版 1.7.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -rl changeTrackingFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.7.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.7.0`)を別のディレクトリに。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前を含める)を使い、普通の開発者が書く書き方で書く。保存は擬似のサーバー(ブラウザ内。遅延と失敗を入れる)へ送る。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。打ち込みは `page.keyboard.type`。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1`(印の見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(セルの左上の三角・行番号の点・下部バーの件数・ツールチップ・右クリックのメニュー・ほかの印(入力エラー・メモ・アクティブセルの枠・選択の色・条件付き書式)との重なり・ダーク)。
   - 「描いている印が `getChanges()` とずれていないか」を、操作のたびに DOM(`.ssg-body-cell--unsaved` / `.ssg-row-header-cell--unsaved` と行の `data-row-key`・セルの `data-ssg-col-key`)と照らし合わせて確かめる(スクロールの後も)。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 変更の追跡と関係なさそうな不具合は、公開版 1.7.0 でも起きるかを確かめて「回帰」/「1.7.0 から」を書く(`trackChanges` を付けない同じ表で起きるかも)。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測り、`trackChanges` を付けない同じ表と比べてから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、変更の追跡の使い方(保存の流れ・取り消しの入れ方・外からの更新)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `C1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される(保存に送る内容が足りない・余計)/ 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(印が残る・付かない・件数がずれる。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(変更の追跡で新しく起きる / 1.7.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **変更の追跡を使ってみて**: 保存の流れは書きやすかったか、ドキュメントで迷った所、ほかのグリッド(AG Grid の cell change / Handsontable / MUI X の editing・dirty の管理 / 表計算アプリ)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**(何行も直す → 保存 → 失敗 → 直して再保存、保存を待つ間にも直し続ける、等)を重視する。

## C1. 商品マスタの一括編集(Mantine)(ポート 5621)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 商品 3,000 件。列: 品番(読み取り専用)/ 品名(text、必須の `validate`)/ 分類(select)/ 仕入先(検索できる選択 `search` + `fillRow` で仕入先コードと通貨を書く。仕入先コード・通貨は `editable: false`)/ 単価(number、`validationMode: 'reject'` で 0 以上)/ 在庫(number)/ 販売中(checkbox)/ 在庫金額(計算列 `getValue`)/ メモ(`cellNote` を出す列を 1 つ)。上に Mantine の「保存」ボタン(未保存の行数を出す。`onChangesChange`)・「すべて取り消す」・「元に戻す / やり直す」。保存は擬似サーバー(500〜1,500ms、20% で失敗、行ごとに失敗を返すこともある)。保存の前に `getInvalidCells()` で検査し、NG なら最初のセルへ移る。右クリックメニューに `params.revertItems` と自分の項目。未保存があるときに Mantine の `Modal` で「保存せずに離れますか」(画面内のタブの切り替えで)と `beforeunload`。
- 必ず試すこと: 何行も直して保存 → 成功で印が消える / 失敗で印が残る / 一部の行だけ失敗(`markChangesSaved([成功した行のキー])`)、保存を待つ間に同じセル・別のセルを直す(`markChangesSaved(changes)` の後に正しく残るか)、元の値へ打ち直す・元に戻す / やり直す(保存の前後で)、`fillRow` で埋めた読み取り専用の列の印、貼り付け(Excel からの TSV)・フィルハンドル・`Delete`、入力エラーとメモと未保存が重なったセルの見た目とツールチップ、右クリックの取り消し(セル・行・選択範囲)、並べ替え・列フィルター・全体フィルターの間の印と `getChanges()`、Mantine のダークの配色、本番ビルド。

## C2. 在庫の棚卸し(サーバーからの更新と競合)(ポート 5622)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`。
- 倉庫 × 品目の在庫 50,000 行。ほかの人の更新が 2 秒ごとに届く(擬似の WebSocket。`setRows` で差し替える方法と、ハンドルの `applyRows(next, { undoable: false })` の両方を試す)。保存は擬似サーバー(差分だけを送る。`original` と今のサーバーの値を比べて、ほかの人が先に変えていたら「競合」を返す)。競合のとき: サーバーの値で上書きする / 自分の値で送り直す を選べる画面。行のグループ化(`rowGroup` で倉庫)か `labelRow` のどちらか(理由を書く)、合計行(`totalRow`)、固定行。
- 必ず試すこと: 自分が直した行に外から更新が届いたとき(直していない列は外の値・直した列は自分の値のまま印が残るか、外の値が保存済みの値と同じになったら印が消えるか)、直した列を外の値で上書きしたいとき(ドキュメントに方法があるか)、競合の解決の流れ(`original` が役に立つか、`markChangesSaved` のどの形を使うか)、外からの更新の直後の元に戻す、グループの開閉・合計行・固定行と印、5 万行での編集と保存の手間(`getChanges()` の時間を本番で測る。直した行が 1 行 / 1,000 行 / 10,000 行)、外から行を足す / 消す。本番ビルド。

## C3. 社員名簿の編集(Next.js + `/lite` + 英語)(ポート 3623)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`(shadcn/ui の配色変数をドキュメントどおりに用意)、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 変更の追跡の機能の部品 + 右クリックメニューの部品。名前はドキュメントで調べる)。
- 社員 2,000 人。初期データはサーバーコンポーネントで作って渡す。保存は Server Action と Route Handler(`fetch`)のどちらか(理由を書く)。保存の後に `router.refresh()` でサーバーの値を取り直す流れ。
- 必ず試すこと: まず機能の部品を入れずに `trackChanges` を書いたときの開発時の警告の分かりやすさ → 部品を足して動くこと、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の画面に日本語が残っていないか(バー・ツールチップ・読み上げの説明・右クリックの項目)、`router.refresh()` で `rows` が新しい配列になったとき(保存済みにした後・保存の前)の印、SSR とハイドレーションの警告、ページを移って戻る(未保存の印は消えるのが正しいか、ドキュメントにあるか)、`next build` + `next start`、ダークモード(next-themes)、幅 390px の画面(バーの件数の表示)。

## C4. 点検記録(React 18 / 読み上げ・強制カラー)(ポート 5624)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 点検記録の表(1,000 行)。展開行(`detailRow`)・ラベル行(`labelRow`)・上の固定行、列のグループ(`columnGroups`)、`renderCell` の中の `setValue` を使うボタン、custom エディタの列 1 つ。ハンドルの `ref`(React 18 の forwardRef。自分のコンポーネントで包む)。同じグリッドをネイティブの `<dialog>`(`showModal()`)の中にも置く。自前の下部バー(`renderBottomBar` と `slotContext.unsavedChanges`)。
- 必ず試すこと: axe-core(npm の `axe-core` をページに注入)で未保存のセルがある状態を検査、読み上げの説明(セルの `aria-description`「未保存(変更前: …)」・行番号「未保存の変更あり」)がアクティブセルの移動で読まれる作りか、`forcedColors: 'active'` と `prefers-contrast` で印が見えるか、印の色をトークン `--ssg-unsaved-indicator` で変える、タッチ(`hasTouch` + `isMobile`)での長押しと右クリックの代わり、表示倍率(`deviceScaleFactor` 1.25 / 1.5)で三角の形、`renderCell` の `setValue` と custom エディタの変更が追われるか、展開行の中のフォームで行の値を変えたとき(グリッドの外からの変更として扱われるか・ドキュメントは)、React 18 の StrictMode の警告、本番ビルド。

## C5. シフト表(Solid 版)(ポート 5625)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 職員 300 人 × 31 日のシフト(列が多い表)。行は `createStore` で持つ版と signal の配列で持つ版の両方(Solid 版の README の store の項)。保存は擬似サーバー。`trackChanges` を画面上のスイッチで付け外し。
- 必ず試すこと: 縦と横に少しずつ・大きくスクロールしたときに印が正しい行と列に付き続けるか(Solid 版はスクロールで行の要素を使い回す)、store の行の編集・貼り付け・フィルハンドル・元に戻すの印、`trackChanges` の付け外し(付けたまま直した印が外すと消え、付け直すと 0 件から)、右クリックの取り消し、ハンドルの `ref` で保存、`<Show>` で表を出し入れ、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版(同じ tarball の React 版)の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## C6. 大きな表での速さ(ポート 5626)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(`@import "tailwindcss"` と一緒にグリッドの CSS。`style.layer.css` の形をドキュメントどおりに)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 100 万行 × 30 列の表と、5,000 行 × 200 列の表。`trackChanges` の有無を切り替えられる。条件付き書式(`conditionalFormat`)の列、`highlightChanges`(変更の強調)と一緒に。
- 必ず試すこと(本番ビルドで 2 回以上、`trackChanges` を付けない同じ表と比べる): 縦の連続スクロールのフレームの時間、遠くへの移動(`Ctrl+End`)、1 セルの編集の確定までの時間、1 万セルの貼り付け・フィルハンドルで 10 万セル・`revertChanges()` で 1 万行の時間、`getChanges()` の時間(直した行 1 / 1 万 / 10 万)、印を出したまま並べ替え・絞り込み、メモリ(直した 10 万セルを控えた後の JS ヒープ)、`highlightChanges` の光らせと未保存の印の重なり、Tailwind の preflight と印の見た目、本番ビルド。