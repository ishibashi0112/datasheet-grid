# 見出しのフィルター欄と 2 つの条件(1.17.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/dogfood-hf`。

## 目的

まだ公開していない 1.17.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は 2 つ:

- **見出しのフィルター欄**: prop `headerFilters`(`true` か `{ operators: true }`)で列見出しの下に 1 段足し、列ごとにフィルターの欄を置く。欄は列フィルターの状態をそのまま読み書きする(フィルター画面・チップ・`applyState`・`onFiltersChange`・serverSide の `query` とそろう)。打ち終えて 300ms 後か `Enter` で絞る・日本語の変換中は待つ・読めない式は赤い枠で前の条件のまま・離れると元の書き方・欄で表せない条件(2 つ目の条件・日付のプリセット・「含む」以外の文字の条件など)は読み取り専用の要約(押すとフィルター画面・× で外す)・select / set の列は選ぶ型のボタン。数の式(`>1000` / `10..20` / `!=0`・全角)、日付の式(`>=12/1` / `12/1..12/31`)。欄は `Tab` の順に入らない(表の 1 行目の `↑` で入る・欄の中の `Tab` / `Shift+Tab` / `↓` / `Esc` / `Alt+↓`)。prop `headerFilterHeight`、列の `headerFilter`(`false` / `{ operators }`)。`/lite` の部品 `headerFiltersFeature`(`filteringFeature` も要る。`standardFeatures` には入っていない)。
- **2 つの条件**: prop `filterConditions={2}`(列ごとには列の `filterConditions`)で、フィルター画面に「＋ 条件を追加」を出し、2 つ目の条件を「かつ」「または」でつなぐ(number / numberSet / textSet / dateSet / text / date の列)。text / date の列は条件の種類(含む / 等しい / で始まる / で終わる / 空白 / 空白でない)も選べる。記述子に `second?: { join, condition }`、text / date に `mode?`(省くと「含む」)。判定は「(1 つ目 かつ / または 2 つ目) かつ 選んだ値」。チップとツールパネルの文。AI の「ことばで絞り込み」(`/ai`)はその列を変えない。

ガイドは `$D/docs/website-docs/guides/header-filters.mdx`(英語は `.en.mdx`)とフィルターのガイド `guides/filter-sort.mdx`・serverSide のガイド `guides/ssrm.mdx`、API リファレンスは `$D/docs/API_REFERENCE.md` の「見出しのフィルター欄(`headerFilters`)」「2 つの条件(`filterConditions`)」節と props / 列の表・「serverSide モード(SSRM)」の列フィルターの wire format。変更の一覧は `$D/docs/CHANGELOG.md` の「## 未リリース」(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)。**欄と 2 つの条件をほかの機能と組み合わせたときと、普段の作業の流れ**で見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

この機能は列見出しの段・フィルターの記述子・フォーカスとキーの流れに手を入れているので、**欄を使わない表が前の版(公開版 1.16.0)とまったく同じに動くこと**も大事な点検の対象(とくに HF6)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.16.0.tgz` / `ishibashi0112-spreadsheet-grid-1.16.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.16.0.tgz`(Solid 版)。**版の表記は 1.16.0 のままだが、中身は 1.17.0 の候補**(npm の公開版 1.16.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -l headerFiltersFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.16.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.16.0`)を別のディレクトリに。tarball と同じ版の表記なので、npm のキャッシュで取り違えないよう、入った dist に `headerFiltersFeature` が**無い**ことを確かめる。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`、`$D/docs/SOLID_CHANGELOG.md`、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい。日本語の名前を含める)を使い、普通の開発者が書く書き方で書く。行の取得と保存は擬似のサーバー(ブラウザ内。遅延と失敗を入れる)。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。打ち込みは `page.keyboard.type`。**日本語の変換**は CDP(`page.context().newCDPSession(page)` の `Input.imeSetComposition` → `Input.insertText`)で「変換中 → 確定」を流す。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`(コピーと貼り付けは本物の `Ctrl+C` / `Ctrl+V` で)。
   - 欄へは**押して入る**ときと**キーで入る**とき(表の 1 行目の `↑`)の両方、欄の中では `Tab` / `Shift+Tab` / `↓` / `Esc` / `Enter` / `Alt+↓`、欄を離れる(表を押す・ほかの欄を押す・グリッドの外を押す・ページの別の入力欄へ `Tab`)を試す。打つ速さ(打ち終わりの 300ms の待ち)と、待つ間にほかの操作(並べ替え・スクロール・ほかの欄・`applyState`)を挟んだときも見る。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1`(見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(欄の枠と文字・読めない式の赤い枠・要約・条件のボタン・列見出しとの位置合わせ・固定列の境・縦横にスクロールしたとき・ダーク・狭い列)。
   - 「絞り込みの結果が正しいか」を、操作のたびに自分で同じ条件を計算した行の数・`getState().filters`・`onFiltersChange` の記述子・(serverSide では)サーバーへ届いた `query` と照らし合わせて確かめる(**欄に見えている条件と実際の絞り込みが食い違っていないか**・保存して戻した条件が同じか)。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 新しい機能と関係なさそうな不具合は、公開版 1.16.0 でも起きるかを確かめて「回帰」/「1.16.0 から」を書く。**欄も 2 つの条件も使わない表で 1.16.0 と違う動きを見つけたら、それは高い重要度の回帰として扱う。**
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検(とほかの検査)で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測ってから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、欄と 2 つの条件の使い方(どの列にどの欄・条件の保存と戻し方)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `HF1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った行で絞る・間違った条件が保存・送信される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)/ 欄を使わない表の回帰。**中** = 現実的な場面で明らかに誤った挙動(打った条件と違う条件で絞る・打った文字が消える・フォーカスが迷子になる・別の列の欄に入る。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(新しい機能で新しく起きる / 1.16.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかの表(Excel のオートフィルター・AG Grid の floating filter と複数の条件・MUI X の header filters・Handsontable の filters)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## HF1. 部品の在庫表(Mantine・保存した表示)(ポート 5771)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 部品 3,000 行(品番(textSet・左に固定)/ 品名(text)/ 区分(set)/ 単価(numberSet)/ 在庫(number)/ 入荷日(dateSet)/ 状態(select・右に固定)/ 仕入先(`filterType: 'custom'` + `filterFn`)/ メモ(欄なし `headerFilter: false`)。列のグループ(`columnGroups`)。`headerFilters={{ operators: true }}`(品名だけ `operators: false`)・`filterConditions={2}`・`trackChanges`・`find`・`excelShortcuts`・行選択・編集。Mantine の画面に「表示を保存 / 呼び出す」(`getState()` を localStorage に入れて `applyState` で戻す)。
- 必ず試すこと: 欄に打つ(文字・数の式・範囲・全角・日付の式・読めない式)と結果の行の数、条件のボタンで「で始まる」「空白」「範囲」、日本語の変換中に打つ(CDP)、フィルター画面の 2 つ目の条件(「または」・「かつ」・1 つ目を空にする)と欄の要約・チップ・ツールパネルの文、要約を押す・×、保存した表示(2 つ目と `mode` を含む)を戻すと欄も戻るか、欄を打ちかけのまま表示を呼び出す、欄から編集へ(`↓` → 打ち始め)・編集中に欄を押す、絞り込み中の編集で行が外れたとき、列の入れ替え・隠す・固定・幅の変更で欄が付いてくるか、`custom` の列の欄が `filterFn` に届くか、Mantine のダークと欄の見た目、本番ビルド。

## HF2. 英語の受注一覧(Next.js + `/lite` + スマホの幅)(ポート 3772)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 欄の部品。名前はドキュメントで調べる)。
- 受注 5,000 行(order no. / customer / region(set)/ amount(number)/ ordered at(dateSet)/ status(select)/ note)。最初の条件はサーバーコンポーネントで `initialState` に入れて渡す(2 つ目の条件を含む)。
- 必ず試すこと: まず欄の部品を入れずに `headerFilters` を書いたときの開発時の警告の分かりやすさと代わりの動き → 部品を足して動くこと(`filteringFeature` が無いときも)、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の画面に日本語が残っていないか(欄の名前・プレースホルダ・読めない式の例・条件のボタン・要約・読み上げ)、日付の式を英語の人がどう打つか(`12/1` の読み方・年の無い書き方)と例の文、幅 390px の画面とタッチ(`hasTouch` + `isMobile`)で欄に打つ・横に流す・条件のボタン(ブラウザの一覧)、サーバーで描いた HTML とハイドレーション(欄の値・要約。コンソールのハイドレーションの警告)、ダークモード(next-themes)、`next build` + `next start`。

## HF3. 大きな明細(重さ・組み合わせ・React 18 とキーボード)(ポート 5773)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript + **Tailwind CSS v4**(グリッドの CSS はドキュメントの Tailwind v4 の書き方で)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 取引明細 200,000 行(日付 / 部門 / 勘定科目 / 摘要 / 金額 / 担当 / 状態)。`headerFilters`・`filterConditions={2}`。切り替えで: ページ送り(`pagination`)/ 行グループ(`rowGroup` + `aggFunc`)/ ラベル行(`labelRow` の `sticky`)/ ツリーデータ / 固定行と合計行 / `autoHeight`。
- 必ず試すこと(重さは本番ビルドで 2 回以上): 欄に速く打ったとき・ゆっくり打ったときの絞り込みの回数と時間(打つたびに固まらないか・最後の文字で絞るか)、`Enter` を連打、絞り込み中にスクロール、ページ送り・行グループ・ラベル行・ツリーデータ(木の絞り込みの決まり)と欄の組み合わせ、固定行と合計行と欄の段の重なり(縦に流す)、**マウスを使わずキーボードだけ**で欄と表を行き来して絞り込みと編集を終える(欄が `Tab` の順に入らないことの使い心地も)、読み上げ(欄の段の `role` と名前・`aria-rowindex` / `aria-rowcount`)を axe-core(npm の `axe-core` をページに注入)で検査、`forcedColors: 'active'` で欄の枠とフォーカスが見えるか、React 18 の StrictMode の警告、本番ビルド。

## HF4. serverSide の顧客検索と「ことばで絞り込み」(ポート 5774)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid` + **`/ai` の `GridAskBar`**。
- 顧客 100,000 件を serverSide(`dataSource`)で。ブラウザ内の擬似サーバーは、届いた `query.columnFilters` を**ガイドの書き方で SQL の WHERE の文に組み立て**(画面に出す)、同じ条件で行を絞って返す(遅延 300〜800ms、10 回に 1 回失敗)。`headerFilters={{ operators: true }}`・`filterConditions={2}`・`serverSideRefetch` を `'keep'` と既定で切り替え。`GridAskBar` の `ask` は、決まった文に決まった答え(構造化出力の形)を返す擬似の関数(ドキュメントの答えの形を読んで作る)。
- 必ず試すこと: 欄で打った条件・2 つ目の条件・`mode` が `query` と WHERE に正しく出るか(「または」と選んだ値の括弧・空白 / 空白でない)、打つ間に問い合わせが何回飛ぶか(打ち終わりの待ちと問い合わせの待ちの重なり)、取り直しの間に欄へ打つ・`Esc`、失敗したときの欄と条件、`'keep'` の間の欄の見え方、`GridAskBar` で絞った後の欄の値と、2 つ目の条件のある列を AI が変えないこと(ドキュメントの文言)、AI の条件と欄の条件を交互に入れる、`getState` / `applyState` で条件を戻したときの問い合わせ、本番ビルド。

## HF5. 当番の申し送り(Solid 版)(ポート 5775)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- 申し送り 20,000 行(日付(dateSet)/ 店舗(set)/ 担当(text)/ 区分(select)/ 件数(numberSet)/ 内容(textSet))。`headerFilters={{ operators: true }}`・`filterConditions={2}`。行は `createStore` で持つ版と signal の配列で持つ版の両方。
- 必ず試すこと: 欄に打つ・キーで入る・`Tab` / `Esc` / `↓` / `Alt+↓`、横に長い表で欄にフォーカスを置いたまま横に流す(欄が消えないか・位置が戻らないか)、列の入れ替え(`columnDragMotion="live"` も)、`<Show>` で表を出し入れした後の欄、store の行と signal の行で同じ動きか(編集した後の絞り込み)、ハンドルの `ref` の `applyState` で 2 つ目の条件を入れる、同じ tarball の React 版の同じ表と見た目と動きが同じか、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## HF6. 1.16.0 からの上げ(欄なしの回帰)と Vitest のテスト(ポート 5776)

- 構成: Vite + React 19 + TypeScript、npm。日本語。
- まず **公開版 1.16.0** で、1.16.0 までのやり方のアプリを作る(欄も 2 つの条件も使わない): 列フィルター(text / number / set / numberSet / textSet / dateSet / select / custom)とフィルター画面・チップ・全体フィルター・`manualFiltering`・`onFiltersChange`・`getState` / `applyState`・`initialState`・ツールパネル・列のグループ・固定行・ページ送り・`dataSource`(serverSide)・`/ai` の `GridAskBar`・エクスポート・編集とキー操作(`↑` で表の 1 行目から上へ・`Tab` でグリッドを出入り)。Vitest(jsdom + user-event)のテストも書く。次に **候補(tarball)へ上げて**、何も書き換えずに同じ操作をして、**見た目(スクリーンショットの画素の差)・DOM・動き・通知(順番と回数。`onStateChange` / `onFiltersChange` を含む)・記述子の形・型・テスト・serverSide の `query`** が変わらないかを確かめる(変わってはいけない)。
- その後、同じアプリに `headerFilters` と `filterConditions={2}` を足し、ドキュメント(ガイド `guides/testing.mdx` と欄のガイド)のとおりに Vitest(jsdom + user-event)で欄のテストを書く(欄を探す・打つ・300ms の待ち・フェイクタイマー・`Enter`・要約を押してフィルター画面)。テストが書きにくい所はドキュメントの所見にする。本番ビルド。