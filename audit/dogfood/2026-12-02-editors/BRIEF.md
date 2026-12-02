# エディタの種類(1.11.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/2381fbf4-8146-5fa0-b73b-1ea35d75346b/scratchpad/dogfood-ed`。

## 目的

まだ公開していない 1.11.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は 3 つ:

- **行ごとのエディタ**(列の `editorForRow: (row) => GridColumnEditor | undefined`。ガイド `guides/editing.mdx` の「行ごとのエディタ」、API リファレンスの「行ごとのエディタ(`editorForRow`)」)。
- **時刻・日時・カレンダーの日付**(`editor: { type: 'time' }` / `{ type: 'datetime' }` / `{ type: 'date', picker: 'calendar' }`、時刻の一覧 `picker: 'list'` と `step`、日時の時刻の入力欄 `timeInput: true`、`defaultTime`、`strict`。`/lite` の `dateTimeEditorsFeature`。ガイド `guides/date-time-editors.mdx`、API リファレンスの「時刻・日時・カレンダーの日付のエディタ」)。
- **複数選択**(select エディタの `multiple: true`。値は候補の value の配列。`search` / `loadOptions` と組み合わせられる。`/lite` の `multiSelectFeature`。ガイド `guides/multi-select.mdx`、API リファレンスの「複数選択(`multiple`)」)。

変更の一覧は `$D/docs/CHANGELOG.md` の「## 未リリース」(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)。この 3 つを、ほかの機能と組み合わせたときと、普段の「打って直して保存する」作業の流れで見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.10.0.tgz` / `ishibashi0112-spreadsheet-grid-1.10.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.10.0.tgz`(Solid 版)。**版の表記は 1.10.0 のままだが、中身は 1.11.0 の候補**(npm の公開版 1.10.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -rl multiSelectFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.10.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.10.0`)を別のディレクトリに。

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
   - スクリーンショットは `deviceScaleFactor: 1`(見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(カレンダー・時刻の一覧・日時の時刻の入力欄・読めない文字の知らせ・複数選択のチップとエディタと一覧・ツールチップ・固定列・ダーク)。
   - 「保存に送る内容が正しいか」を、操作のたびに `onRowsChange` / `getChanges()` / サーバーへ送った中身と自分の控えと照らし合わせて確かめる(時刻・日時の値の形、複数選択の配列の中身と並び、元に戻す・貼り付け・フィルハンドルの後も)。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 新しい 3 つと関係なさそうな不具合は、公開版 1.10.0 でも起きるかを確かめて「回帰」/「1.10.0 から」を書く。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測り、新しいエディタを使わない同じ表(text の列)と比べてから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、新しいエディタの使い方(値の形・保存の流れ)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `ED1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(別の値で書く・別の行に書く・確定したのに書かない・保存に送る内容がずれる。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(新しい 3 つで新しく起きる / 1.10.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかの表(Excel・Google スプレッドシート・AG Grid・MUI X・Handsontable・Airtable・Notion のデータベース)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## ED1. シフトと勤怠(Mantine)(ポート 5651)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- シフト 1,500 行(社員 × 日)。列: 勤務日(左に固定・`{ type: 'date', picker: 'calendar' }`)/ 社員(検索できる選択)/ 区分(select)/ 始業・終業(time、`step: 15`、`strict`)/ 休憩(time の `picker: 'list'`、`step: 30`)/ 実働(計算列)/ 承認日時(datetime の `timeInput`、`defaultTime: '09:00'`)/ 備考。区分によって「始業」を書けない行(休日)は `canEditCell` か `editorForRow` で。`trackChanges`・`newRow`・`excelShortcuts`・合計行。上に Mantine の「保存」(擬似サーバー。遅延 600ms、5 回に 1 回失敗)。
- 必ず試すこと: 「930」「17:30」「午後3時」「9時」などの打ち方、`↑` / `↓`、読めない文字、時刻の一覧(押す・`↓` / `↑`・`Enter`)、カレンダー(日を押す・月を送る・今日・クリア・`Escape`)、日時の時刻の入力欄、`Ctrl+;`(日付・日時)、`Ctrl+D` で始業を下へ、Excel の時刻の形(`9:30:00` / `9:30 AM`)を貼る、コピーして Excel に貼る形(TSV)、並べ替え(時刻・日時)、列フィルター(日時の列の `dateSet`)、元に戻す、保存の失敗、Mantine のダーク、本番ビルド。

## ED2. 経費と案件(Next.js + `/lite` + 英語 + スマホの幅)(ポート 3652)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 新しいエディタの機能の部品。名前はドキュメントで調べる)。
- 経費 1,000 行。列: 日付(カレンダー)/ 時刻(time)/ 区分(select)/ タグ(複数選択)/ 参加者(複数選択 + `search`)/ 金額(number)/ メモ。初期データはサーバーコンポーネントで作って渡す。保存は Route Handler(`fetch`)、保存の後に `router.refresh()`。
- 必ず試すこと: まず機能の部品を入れずに新しいエディタの列を書いたときの開発時の警告の分かりやすさ(何を足せばよいか分かるか)と、部品が無いときの代わりの動き(ドキュメントどおりか)→ 部品を足して動くこと、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の画面に日本語が残っていないか(カレンダーの見出しと曜日・時刻の一覧の読み上げの名前・読めない文字の知らせ・複数選択の案内と区切り「, 」)、SSR とハイドレーションの警告(チップ・日時の文字)、`router.refresh()` で `rows` が新しい配列になったとき、幅 390px の画面とタッチ(`hasTouch` + `isMobile`)で時刻・日時・日付・複数選択を入れる(ドキュメントどおりブラウザの入力欄になるか)、ダークモード(next-themes)、`next build` + `next start`。

## ED3. 課題の一覧(大きな表・複数選択・速さ)(ポート 5653)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(グリッドの CSS はドキュメントの Tailwind v4 の書き方で)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 課題 50,000 行 × 12 列。列: 番号 / 題名 / 状態(select)/ ラベル(複数選択 12 種)/ 担当(複数選択 + `search`、200 人)/ レビュアー(複数選択 + `loadOptions` で擬似サーバー)/ 期限(カレンダー)/ 更新日時(datetime)。列フィルター・全体フィルター・セル内検索(`find`)・並べ替え・`fillHandle`・`trackChanges`・列幅の自動調整。
- 必ず試すこと(重さは本番ビルドで 2 回以上、text の列の同じ表と比べる): 最初の描画、縦と横のスクロール(チップの列が多いとき)、メモリ(JS ヒープ)、ラベルの列フィルター(値の一覧・「どれかを含む」・除く)、全体フィルター・検索の印、フィルハンドルで配列を 1,000 行へコピーした後に 1 行だけ直して他の行が変わらないか(配列の共有)、範囲のコピー → Google スプレッドシート / Excel の形で貼り戻す、名前に「、」や「,」が入った候補、候補に無い値が入った行、CSV、`getChanges()` の配列、元に戻す / やり直す、Tailwind の preflight とチップ・一覧の見た目。

## ED4. 設定の一覧(React 18 / キーボードだけ・読み上げ・IME・ダイアログ)(ポート 5654)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 設定項目 300 行(項目名 / 種類 / 値 / 既定値 / 更新日時)。「値」の列は種類によって `editorForRow` で text / number / select / 複数選択 / date(カレンダー)/ time / datetime / checkbox を返す。ハンドルの `ref`(React 18 の forwardRef。自分のコンポーネントで包む)。`imeDirectInput`。同じグリッドをネイティブの `<dialog>`(`showModal()`)の中にも置く。
- 必ず試すこと: マウスを使わずキーボードだけで(矢印・`F2`・`Enter`・`Tab`・`Escape`・`Space`・`Home` / `End`)各種類の値を直す、種類を変えたら値の列のエディタも変わるか(種類を変えた直後の古い値はどう見えるか)、axe-core(npm の `axe-core` をページに注入)でエディタを開いた状態も検査、読み上げの名前(combobox / listbox / dialog / option の `aria-*`)、`forcedColors: 'active'` でカレンダーの選んだ日・今日・一覧のハイライト・チップが見えるか、IME オンのまま(CDP の `Input.imeSetComposition` / `Input.insertText`)時刻・日時・複数選択の検索に打つ、`<dialog>` の中でカレンダーと一覧が見えて押せるか、React 18 の StrictMode の警告、本番ビルド。

## ED5. 会議室の予約(Solid 版)(ポート 5655)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 予約 5,000 行。列: 日付(カレンダー)/ 開始・終了(time の `picker: 'list'`、`step: 15`)/ 会議室(select)/ 参加者(複数選択 + `search`)/ 設備(複数選択)/ 作成日時(datetime)/ 種別によって「値」の列が変わる `editorForRow`。行は `createStore` で持つ版と signal の配列で持つ版の両方。`trackChanges`・`newRow`。
- 必ず試すこと: 縦に少しずつ・大きくスクロールしたあとにチップ・チェックボックス(`editorForRow`)・日時の文字が正しい行に付き続けるか(Solid 版はスクロールで行の要素を使い回す)、各エディタで打って確定・元に戻す・貼り付け、store の行と signal の行で同じ動きか、`<Show>` で表を出し入れ(編集中のとき)、ハンドルの `ref`、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版(同じ tarball の React 版)の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## ED6. 1.10.0 からの上げ(回帰)と組み合わせ(ポート 5656)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`。
- まず **公開版 1.10.0** で、1.10.0 までのやり方のアプリを作る: 日付はブラウザの `date` エディタ、時刻は text の列 + `validate`(`HH:mm`)、タグは「,」でつないだ文字の列、行ごとに違う入力は custom エディタか `canEditCell`。`dataSource`(serverSide)の表・`treeData` の表・`rowGroup` の表・`labelRow` の表・固定行と合計行・`fillHandle`・`find`・`trackChanges` の表。`getChanges()` と `onRowsChange` を `toEqual` で確かめる Vitest(jsdom + user-event)のテストも書く。次に **候補(tarball)へ上げて**、何も書き換えずに同じ操作をして、見た目・動き・通知・型・テストが変わらないかを確かめる(変わってはいけない)。
- その後、列を新しいエディタへ書き換える(時刻は `type: 'time'`、タグは複数選択 = 値を文字から配列へ移す、行ごとの入力は `editorForRow`): serverSide の `updateRows` に送る値の形、`treeData` / `rowGroup`(複数選択の列は警告)/ `labelRow` / 固定行と新しいエディタ、`trackChanges` の配列の比較、`fillHandle` と配列、`find` の印とチップ、Vitest(jsdom)で新しいエディタを user-event で操作するテストがドキュメント(ガイド `guides/testing.mdx`)のとおりに書けるか、本番ビルド。
