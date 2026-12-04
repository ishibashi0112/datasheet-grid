# 範囲の飾りと差分の表示(1.13.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/2381fbf4-8146-5fa0-b73b-1ea35d75346b/scratchpad/dogfood-rd`。

## 目的

まだ公開していない 1.13.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は 2 つ(どちらも opt-in):

- **範囲の飾り**(`rangeDecorations={[{ id, rowKeys, columnKeys, color?, label?, fill?, lineStyle? }]}`。行と列のキーで決めた範囲に色の枠と名札を描く。見せるだけ。確認中の範囲・ほかの人が編集中の場所・AI や取り込みで直した所の目印。`/lite` の `rangeDecorationsFeature`。ガイド `guides/range-decorations.mdx`、API リファレンスの `rangeDecorations`)。
- **差分の表示**(`trackChanges={{ baseline, showRemoved?, changedOnly?, showOriginal? }}`。前の版の行と今の `rows` をキーで比べ、変更のセル(黄)・追加の行(緑)・削除の行(赤 + 取り消し線)を色で出す。下部バーの件数と ▲ ▼、ハンドルの `goToNextChange()` / `goToPrevChange()`、`getChanges()` の `added` / `removed`、`revertChanges()`。`/lite` の `diffViewFeature`(`changeTrackingFeature` も要る)。ガイド `guides/diff-view.mdx`、API リファレンスの `trackChanges`)。

変更の一覧は `$D/docs/CHANGELOG.md` の「## 未リリース」(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)。この 2 つを、ほかの機能と組み合わせたときと、普段の「探して直して保存する」「表の一部をメールや Excel へ写す」作業の流れで見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.12.0.tgz` / `ishibashi0112-spreadsheet-grid-1.12.0.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.12.0.tgz`(Solid 版)。**版の表記は 1.12.0 のままだが、中身は 1.13.0 の候補**(npm の公開版 1.12.0 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -rl diffViewFeature node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.12.0`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.12.0`)を別のディレクトリに(tarball と同じ版の表記なので、npm のキャッシュで取り違えないよう、入った dist に `diffViewFeature` が**無い**ことを確かめる)。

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
   - スクリーンショットは `deviceScaleFactor: 1`(見た目を細かく見るときは 2)で撮り、Read で開いて自分の目で見た目を確かめる(枠と名札の位置・名札が上の行の文字を隠していないか・固定列の境目・塗りと破線・差分の色・削除の行・下部バーの件数と ▲ ▼・ダーク)。
   - 「保存に送る内容が正しいか」を、操作のたびに `onRowsChange` / `getChanges()`(`added` / `removed` を含む)/ サーバーへ送った中身と自分の控えと照らし合わせて確かめる(編集・打ち直し・元に戻す・`revertChanges()`・baseline の差し替えの後。削除の行がコピー・エクスポート・合計・件数に混ざっていないか)。枠の位置は、描いている枠の四角と範囲のセルの四角を `getBoundingClientRect()` で照らし合わせて確かめる(並べ替え・絞り込み・列の入れ替え・スクロールの後も)。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 新しい機能と関係なさそうな不具合は、公開版 1.12.0 でも起きるかを確かめて「回帰」/「1.12.0 から」を書く。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測ってから書く。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、範囲の飾りと差分の表示の使い方(書き方・保存と baseline の流れ)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `ED1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(別の値で書く・別の行に書く・確定したのに書かない・保存に送る内容がずれる。回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(新しい機能で新しく起きる / 1.12.0 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかの表(Excel・Google スプレッドシート・AG Grid・MUI X・Handsontable・Airtable・Notion のデータベース)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## RD1. 予算の確認と承認(Mantine)(ポート 5671)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 部門の予算 600 行。列: 科目コード(左に固定・読み取り専用)/ 部門 / 科目 / 1Q〜4Q(number・`numberFormatter`。列のグループ「上期」「下期」、開閉できる)/ 年計(計算列)/ 状態(右に固定・select + チップ)/ メモ。合計行・`trackChanges`(`true`)。範囲の飾り: 「確認中」(塗り)・「要承認」(破線)・ほかの人(2〜3 人)が今いるセル(擬似の WebSocket = `setInterval` で 1〜2 秒ごとに動く。人ごとに色と名前)・「AI が直した所」(取り込みで直した数十のセル)。保存は Mantine の「保存」で擬似サーバー(遅延 600ms、5 回に 1 回失敗)。
- 必ず試すこと: 枠と名札の位置(並べ替え・絞り込み・列の入れ替え・列を隠す・列のグループの開閉・固定列をまたぐ範囲・横と縦のスクロールの後も)、名札が上の行の文字や列見出しを隠さないか、人の枠が動くときに滑るか(`motion="off"` も)、枠の上からセルを押して編集できるか、選択範囲・アクティブセル・検索の印・未保存の印との重なり、編集中のエディタと枠、Mantine のダーク、`useMemo` しないで毎回配列を作ったときの描き直し(React DevTools が無いので、セルの `renderCell` が呼ばれた回数などで)、本番ビルド。

## RD2. 月次の在庫の見比べ(Next.js + `/lite` + 英語 + スマホの幅)(ポート 3672)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 差分の表示と範囲の飾りの機能の部品。名前はドキュメントで調べる)。
- 在庫 1,200 行(品番 / 品名 / 倉庫 / 数量 / 単価 / 更新日)。先月(baseline)と今月の 2 つの版をサーバーコンポーネントで作って渡す(今月は数十のセルを変え、十数行を消し、十数行を足す)。編集でき、保存は Route Handler、保存の後に `router.refresh()` と、ガイドの「保存した行を新しい baseline に」。
- 必ず試すこと: まず機能の部品を入れずに `trackChanges={{ baseline }}` と `rangeDecorations` を書いたときの開発時の警告の分かりやすさと代わりの動き(ドキュメントどおりか)→ 部品を足して動くこと(差分の表示に変更の追跡の部品も要ることがドキュメントから分かるか)、ビルドした JS の gzip の大きさ(部品の有無)をドキュメントの数字と比べる、英語の画面に日本語が残っていないか(バーの件数・▲ ▼ の名前・ツールチップ・読み上げの名前)、幅 390px の画面とタッチ(`hasTouch` + `isMobile`)で ▲ ▼ を押せるか・下部バーが収まるか、`changedOnly` / `showOriginal` / `showRemoved` の切り替え、`router.refresh()` で `rows` と baseline が新しい配列になった後(比べ直しの間の表示)、サーバーコンポーネントから baseline を渡すときの注意(関数を渡せない等)、ダークモード(next-themes)、`next build` + `next start`。

## RD3. 取り込みの差分の確認(大きな表・速さ)(ポート 5673)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(グリッドの CSS はドキュメントの Tailwind v4 の書き方で)、npm。日本語。全部入りの `SpreadsheetGrid`。
- 商品マスタ 100,000 行 × 12 列。取り込みのファイル(生成)で新しい版を作り、取り込む前の版を baseline にして差分を見せる(数千のセルの変更・数百の削除・数百の追加)。列フィルター・全体フィルター・並べ替え・`fillHandle`・`find`。取り込みで直したセルに範囲の飾り(数百〜千を超える数)。
- 必ず試すこと(重さは本番ビルドで 2 回以上): 10 万行で初めて比べる時間と、その間の表示(「比べています…」)・その間にスクロール / 編集 / 並べ替え / baseline を差し替えたら、1 セル直したときの数え直しの速さ、`goToNextChange()` を遠くへ続けて押す、`changedOnly`・並べ替え・絞り込みと削除の行、`revertChanges()`(全部と一部)の時間と元に戻す、10 万行のコピー / エクスポートに削除の行が混ざらないか、範囲の飾り 200 個と 1,000 個超(警告)のスクロールの速さ、メモリ(JS ヒープ)、Tailwind の preflight と枠・名札・バーの見た目。

## RD4. 契約書の条項の版の比較(React 18 / キーボードだけ・読み上げ・ダイアログ)(ポート 5674)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 条項 400 行(条番号 / 見出し / 本文(長い文字・`autoHeight`)/ 担当 / 期限)。前の版と今の版の差分を見せ、レビューの指摘を範囲の飾りで示す(名札「法務」「営業」など)。ハンドルの `ref`(React 18 の forwardRef。自分のコンポーネントで包む)で「次の変更へ」のボタン。同じグリッドをネイティブの `<dialog>`(`showModal()`)の中にも置く。`imeDirectInput`。
- 必ず試すこと: マウスを使わずキーボードだけで(`Tab` で ▲ ▼ へ → `Enter` / `Space` → 着いたセルで編集 → `Esc`)変更を回れるか、フォーカスの順と戻り先、削除の行を `↑` `↓` で飛ばすか、axe-core(npm の `axe-core` をページに注入)で差分の表示と範囲の飾りを検査、読み上げの名前(削除した行・追加した行・変更の説明・範囲の中のセルの説明に名札)、`forcedColors: 'active'` で差分の印と枠が見えるか、IME オンのまま(CDP の `Input.imeSetComposition` / `Input.insertText`)差分の表の中で打つ、`autoHeight` の行と削除の行・枠の高さ、`<dialog>` の中で ▲ ▼ と編集、React 18 の StrictMode の警告、本番ビルド。

## RD5. シフト表の共同編集(Solid 版)(ポート 5675)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。
- シフト 3,000 行(日付 / 時間帯 / 担当 / 店舗(select)/ 役割 / メモ)。公開した版(baseline)と今の下書きの差分と、ほかの人の今いるセル(範囲の飾り。擬似の WebSocket で動く)。行は `createStore` で持つ版と signal の配列で持つ版の両方。
- 必ず試すこと: 縦に少しずつ・大きくスクロールしたあとに差分の印・削除の行・枠が正しい行に付き続けるか(Solid 版はスクロールで行の要素を使い回す)、▲ ▼ とスクロール、編集・元に戻す・`revertChanges()`、store の行と signal の行で同じ動きか、`<Show>` で表を出し入れ、ハンドルの `ref`、同じ tarball の React 版の同じ表と見た目と動きが同じか、開発時の Solid の診断(コンソール)、本番ビルド。不具合らしいものは React 版の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。

## RD6. 1.12.0 からの上げ(回帰)と組み合わせ(ポート 5676)

- 構成: Vite + React 19 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`。
- まず **公開版 1.12.0** で、1.12.0 までのやり方のアプリを作る: `trackChanges`(`true` と `{ rows: true }`)・`markChangesSaved` / `applyRows(next, { asSaved: true })` の保存の流れ・`newRow`・`dataSource`(serverSide)の表・`treeData` の表・`rowGroup` の表・`labelRow` の表・固定行と合計行・`fillHandle`・`find={{ replace: true }}`・`copyFormat="rich"`・`excelShortcuts`。`getChanges()` を確かめる Vitest(jsdom + user-event)のテストも書く。次に **候補(tarball)へ上げて**、何も書き換えずに同じ操作をして、見た目・動き・通知・型・テストが変わらないかを確かめる(変わってはいけない)。
- その後、`trackChanges` に `baseline` を足し、`rangeDecorations` を足して: ツリーデータ・行グループ・ラベル行(削除の行は出さない + 警告)・固定行・合計行(削除の行を数えない)・入力行と追加の行・`{ rows: true }` との違い・serverSide の表(効かない)・検索と置換と削除の行・書式つきのコピー・`fillHandle` と `excelShortcuts` の `Ctrl+D` が削除の行をまたぐとき・`validate` の `'reject'` と `canEditCell`、`markChangesSaved()` の警告とガイドの保存の流れへの書き換え、Vitest(jsdom)で差分の表示と範囲の飾りのテストがドキュメント(ガイド `guides/testing.mdx`)のとおりに書けるか、本番ビルド。