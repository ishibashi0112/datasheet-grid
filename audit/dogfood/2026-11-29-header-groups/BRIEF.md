# 列のグループ(多段の列見出し、1.6.0 の候補)の実アプリ点検 — 共通の手順

以下 `$D` = `/tmp/claude-0/-home-user/8807a80f-e6dc-5a9c-9211-54f0babf1f66/scratchpad/dogfood-cg`。

## 目的

まだ公開していない 1.6.0 の候補(pack した tarball)を、**実際の利用者として**使って現実的なアプリを作り、実ブラウザで操作して、不具合・ドキュメントとの食い違い・使いにくさ・型の問題を見つける。新しい機能は **列のグループ(多段の列見出し)`columnGroups`**(CHANGELOG の「## 未リリース」と、ガイド `guides/column-groups.mdx`)。この機能を、ほかの機能と組み合わせたときの動きを重点的に見る。**修正はしない**(見つけて、確かめて、報告するだけ)。

## 入れ方

- tarball: `$D/pack/ishibashi0112-spreadsheet-grid-core-1.5.1.tgz` / `ishibashi0112-spreadsheet-grid-1.5.1.tgz`(React 版)/ `ishibashi0112-spreadsheet-grid-solid-1.5.1.tgz`(Solid 版)。**版の表記は 1.5.1 のままだが、中身は 1.6.0 の候補**(npm の公開版 1.5.1 とは別物)。
- npm を使う。`package.json` の dependencies に `"@ishibashi0112/spreadsheet-grid": "file:<React 版の tarball の絶対パス>"`(Solid は Solid 版)と `"@ishibashi0112/spreadsheet-grid-core": "file:<core の tarball の絶対パス>"` を書き、さらに
  `"overrides": { "@ishibashi0112/spreadsheet-grid-core": "$@ishibashi0112/spreadsheet-grid-core" }` を書いてから `npm install`(React 版 / Solid 版が依存する core も tarball にそろえるため)。
- 入った後に `grep -l columnGroups node_modules/@ishibashi0112/spreadsheet-grid*/dist/*.d.ts` で新しい版が入ったことを確かめる。
- 比べるとき(回帰かどうかの切り分け)の公開版: `npm install @ishibashi0112/spreadsheet-grid@1.5.1`(Solid は `@ishibashi0112/spreadsheet-grid-solid@1.5.1`)を別のディレクトリに。

## ルール

1. 作業場所は `$D/<アプリID>/` だけ。ほかの場所に書かない。あなたはサブエージェント。さらにエージェントを起動しない。
2. **リポジトリ `/home/user/datasheet-grid` は読まない・使わない**(packages / audit / docs / examples / website すべて)。使ってよいのは利用者が見られるものだけ:
   - `node_modules/@ishibashi0112/spreadsheet-grid*/` の `README.md` / `API_REFERENCE.md` / `skills/`、core の `README.md`(写しが `$D/docs/` にもある)
   - ドキュメントサイトの写し `$D/docs/website-docs/`(MDX。サイトはコンテナから開けない)、`$D/docs/CHANGELOG.md`(Solid 版だけの変更は `$D/docs/SOLID_CHANGELOG.md`)、GitHub のサンプル `$D/docs/examples/`
   - `dist/` の中身は、不具合を体験した後に原因を切り分けるときだけ読んでよい(利用者もできるので)
3. 現実のアプリらしく作る: 題材に合うデータ(生成でよい)を使い、普通の開発者が書く書き方で書く。まずドキュメントを読んでそのとおりに書き、詰まった所・迷った所・ドキュメントに無かった所も記録する(ドキュメントの所見になる)。
4. 実ブラウザで確かめる: Playwright の Chromium(`require('playwright')` はどこからでも使え、`chromium.launch()` は引数不要。`playwright install` はしない)。スクリプトはアプリのディレクトリに置く。
   - 実際の入力で操作する(`page.mouse` / `page.keyboard` / `page.touchscreen`)。ドラッグは `mouse.down` → 何回かに分けた `mouse.move` → `mouse.up`。Shift+クリックは `page.keyboard.down('Shift')` で押さえてからクリック。クリップボードは `context.grantPermissions(['clipboard-read','clipboard-write'])`。
   - `page.on('console')` と `page.on('pageerror')` を必ず集め、出た警告・エラーを記録する。
   - React は `StrictMode` を有効にする。
   - dev と本番ビルド(`vite build` + `vite preview`、Next.js は `next build` + `next start`)の両方で、少なくとも主要な操作を一度は確かめる。
   - スクリーンショットは `deviceScaleFactor: 1` で撮り、Read で開いて自分の目で見た目を確かめる(段のずれ・線の段差・はみ出し・重なり・名前の位置・色)。多段の見出しは見た目の所見が出やすいので、場面ごとに撮って見る。
5. ポートは指定のものだけ。終わったら自分が起動したサーバーとブラウザを PID で止める(`pkill -f` は使わない。ほかのエージェントも同じマシンで動いている)。長く動くサーバーは Bash の `run_in_background` で起動する。
6. 不具合と書く前に: ドキュメントでその使い方が正しいか確かめ、**最小の構成で再現し直す**(できれば 1 ファイルの最小アプリ)。自分のアプリの誤りなら所見にしない(ドキュメントが誤解を招いたならドキュメントの所見)。再現が安定しないもの・一度だけのものは「未確定」。
7. 列のグループと関係なさそうな不具合は、公開版 1.5.1 でも起きるかを確かめて「回帰」/「1.5.1 から」を書く(列のグループを渡さない構成でも起きるかも)。
8. ライブラリの dist を書き換えない。回避策が見つかれば書く。
9. マシンは 4 CPU を 6 本の点検で分け合っている。時間の数値は参考値。重さの所見は本番ビルドで 2 回以上測り、列のグループなしの同じ表と比べてから書く。
10. 既知で報告しなくてよいもの: 幅が足りずに中央へ回した固定列(固定列の幅が表の幅を超えたとき)がグループのドラッグで一緒に動かないこと(見送り済み)。

## 報告(最後のメッセージの本文として返す。ファイルには書かない)

日本語で、次の順に:

1. **作ったもの**: 構成(ツール・版・UI ライブラリ)、使った機能、画面の概要、列のグループの形(段の数・開閉・固定との関係)。
2. **確かめた操作**: 実際に試した操作の一覧(**問題が無かった範囲も**書く。後で「どこまで見たか」を報告するため)。
3. **所見**: ID は `<アプリID>-NN`(例 `G1-01`)。各所見に:
   - 重要度: **高** = データが壊れる・失われる / 間違った値が保存・出力される / 例外で落ちる / よくある構成で機能が使えない(回避策なし)。**中** = 現実的な場面で明らかに誤った挙動(回避策あり)/ ドキュメントどおりに書くと動かない。**低** = 見た目・まれな条件・ドキュメントの不足・小さな使いにくさ。
   - 種類: 不具合 / ドキュメント / 使いにくさ / 型
   - 回帰か(列のグループで新しく起きる / 1.5.1 から / 確かめていない)
   - 題名、再現手順(最小)、期待 / 実際、証拠(コンソールの文言・計測値・スクショのパス・最小再現のファイルのパス)、dev / 本番のどちらで、確度(確実 / 未確定)
4. **列のグループを使ってみて**: 書きやすかったか、ドキュメントで迷った所、ほかのグリッド(AG Grid / MUI X 等)を知っている人が期待しそうで無かった動き(短く)。
5. **要望**(あれば短く)。

---

# アプリごとの内容

各アプリは「必ず試すこと」を中心に、題材の利用者が実際にやりそうな操作を自分で考えて足すこと。機能を単独で試すより、**組み合わせ**と**普段の作業の流れ**を重視する。

## G1. 倉庫別の月次在庫(ポート 5601)

- 構成: Vite + React 19 + TypeScript + **Mantine v8**(グリッドのテーマ `themes/mantine.css`)、npm。日本語(既定)。全部入りの `SpreadsheetGrid`。
- 商品 3,000 行。左に固定(品番・品名)、中央に 4 つの倉庫(東京 / 大阪 / 福岡 / 札幌)× 四半期 × 月(3 段のグループ)+ 倉庫ごとの「年計」、右に固定(全倉庫の合計 = `valueGetter`)。列は 60 本ほど(列の仮想化が効く)。月の列は number エディタ。倉庫のグループは `collapsible: { keep: [年計] }`、四半期は `collapsible: true`。`headerAlign: 'center'` のグループと左のままのグループを混ぜる。`columnGroupHeaderHeight` を変える。`totalRow`、`fillHandle`、`conditionalFormat`(在庫の少ない月に colorScale か dataBar)。
- 必ず試すこと: 横スクロールしながらのグループの名前の留まり方(固定列の下に隠れないか、端で切れないか)、開閉(ボタン・ハンドル `setColumnGroupOpen`・`onColumnGroupOpenChange`)とアクティブセル / 選択 / スクロール位置、閉じた状態での範囲選択・コピー・Excel からの貼り付け(TSV)・フィルハンドル(隠れた列に値が入らないか)、グループの見出しを押して中の列を選ぶ → コピー / Delete、Shift+クリックで広げる、押したまま横へ引いて広げる、グループの右端を引いて幅を変える(中の列が比のまま)、列の幅の自動調整(ダブルクリック)、キー操作(Ctrl+矢印 / Home / End / Tab で閉じた列・グループの境目をまたぐ)、開閉の状態を localStorage に保存して再読み込みで戻す(`getState` / `initialState.closedColumnGroups` / `applyState`)、Mantine のカラースキームの切り替え、本番ビルド。

## G2. 予算と実績の報告(ポート 5602)

- 構成: Vite + React 19 + TypeScript + **Tailwind CSS v4**(`@import "tailwindcss"` と一緒にグリッドの CSS。`style.layer.css` の形をドキュメントどおりに)、npm。**英語**(`@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn`)。
- 部門 × 科目の行(部門の見出しを `labelRow`、sticky)。列: 科目(左固定)/ 上期・下期 → 四半期 → 予算・実績・差異(3 段)/ 通期の予算・実績・差異。差異は `valueGetter`、`conditionalFormat` の colorScale、`totalRow`、数値の書式(en-US)。グループの一部は `renderHeader`(例: 四半期の名前の横に「確定」のバッジや小さなボタン)。
- 必ず試すこと: エクスポート(CSV / TSV / `getExportData`、`includeColumnGroups` あり / なし、ラベル行・合計行と一緒に。CSV を読み直して段の行の位置・結合の扱い・空欄を確かめ、Excel に開いたときを想定して判断する)、範囲のコピーの中身、英語の画面に日本語が残っていないか(グループの開閉ボタン・掴み手のツールチップ・ツールパネルの「列」タブのグループ・aria-label・title)、`renderHeader` の中のボタンを押したとき(列の選択が始まらないか、開閉と干渉しないか)、ツールパネルの「列」タブ(グループごとの表示 / 非表示・入れ子・検索・並べ替え)、ダークモード(Tailwind の `dark` クラス + `theme="class"`)、印刷のプレビュー(`page.emulateMedia({ media: 'print' })`)、本番ビルド。

## G3. 受注一覧(SSRM)(ポート 5603)

- 構成: Vite + React 19 + TypeScript、npm。日本語。グリッドは SSRM(`dataSource` の `getRows` と `updateRows`)。サーバーはブラウザ内の擬似サーバー(100,000 件、300〜800ms の遅延、書き戻しは 10% の確率で失敗。サンプル `$D/docs/examples/server-side` を参考にしてよい)。
- グループ: 「顧客」(会社名 / 担当者 / 電話)、「配送」(住所 / 配送日 / 状態)、「金額」(数量 / 単価 / 金額)と、グループに入らない列(受注番号・メモ)。`onColumnsChange` を受けて列を state で持つ(列の並べ替え・固定・幅・表示)。列メニュー・ツールパネル・列のドラッグ(`columnDragMotion` の ghost と live の両方)。
- 必ず試すこと: 列のドラッグ(グループの中でだけ動くか、外へ出そうとしたときの落とし先、グループの見出しの掴み手でグループごと動く、グループに入らない列をグループの間・中へ動かそうとしたとき、Esc で取り消し)、列メニューから「列の固定」してグループが固定の境目で分かれるとき(名前の出方・固定を外して戻るか・分かれたグループのドラッグ)、ツールパネルで列を隠してグループが空になるとき / グループの全部を隠すとき、`columns` を差し替える(列を足す・消す・key を変える)とき `columnGroups` が無い列を指すときの開発時の警告、列フィルター・ソートがサーバーへ渡るか(グループと関係なく)、取り直し(`serverSideRefetch` の 'skeleton' / 'keep')の間の段の見出し、書き戻しの失敗とロールバック、`getState` → `applyState` で列の並び・閉じたグループを戻す、本番ビルド。

## G4. 管理画面(Next.js + /lite)(ポート 3604)

- 構成: **Next.js 16 App Router(Turbopack)** + React 19 + TypeScript + Tailwind v4 + グリッドのテーマ `themes/shadcn.css`(shadcn/ui の配色変数をドキュメントどおりに用意)、npm。日本語。グリッドは **`@ishibashi0112/spreadsheet-grid/lite`** の `createSpreadsheetGrid`(`standardFeatures` + 列のグループの機能の部品。名前はドキュメントで調べる)。
- 社員 5,000 人の一覧。グループ: 「基本情報」(氏名 / 部署 / 役職)、「連絡先」(メール / 内線)、「勤怠」→「今月」「先月」(出勤 / 残業 / 有休)の 2 段。グループの `renderHeader` でアイコン付きの見出し、グループの `className` で色。Route Handler から行を取る(clientSide でよい)。
- 必ず試すこと: 機能の部品を入れずに `columnGroups` を渡したときの開発時の警告の分かりやすさ → 部品を足して動くこと、ビルドした JS の gzip の大きさ(機能の部品の有無)をドキュメントの数字と比べる、Server Component と Client Component の境目(`'use client'`、`columnGroups` の定義をどこに置くか、`renderHeader` を含む定義はサーバーから渡せない等がドキュメントにあるか)、SSR とハイドレーション(多段の見出しの HTML、ハイドレーションの警告、最初の描画で段の高さがずれて跳ばないか)、`next build` + `next start`、ページの切り替え(マウント / アンマウント)の繰り返し、ダークモード(next-themes)、狭い画面(幅 390px)での段の見出し。

## G5. 見積と工程(React 18 / アクセシビリティ)(ポート 5605)

- 構成: Vite + **React 18.3.1 + @types/react 18** + TypeScript、npm。日本語。
- 工程表: 行は作業(担当者で `rowGroup` + `aggFunc`)、展開行(`detailRow`)、行のドラッグは使えないなら使わない(ドキュメントで確かめる)。上の固定行 `pinnedTopRows`(基準値の行)と下の固定行。列: 作業名(左固定)/「計画」(開始 / 終了 / 工数)/「実績」(開始 / 終了 / 工数)/「差」(工数の差)/ 週ごとの列を月のグループでまとめる(4〜5 週 × 3 か月、閉じられる)。`animateRows`、`motion`。ハンドルの `ref`(React 18 の forwardRef)。
- 必ず試すこと: キーボードだけの操作(Tab でグリッドに入って出る、グループの開閉のボタンにキーボードで届くか / 届かないなら代わりの方法がドキュメントにあるか、列見出しの行への移動)、axe-core(npm の `axe-core` をページに注入)でグリッドの見出しの段・ツールパネル・ポップオーバーを検査、`aria-rowcount` / `aria-rowindex` / `aria-colindex` / `aria-colspan` が列の仮想化・開閉・固定ペインの間で正しいか、ボタンの名前、`prefers-reduced-motion` と `forcedColors: 'active'`、表示倍率(`deviceScaleFactor` 1.25 / 1.5)と `transform: scale(0.8)` の箱の中で段の線と固定ペインの段差・クリック位置・グループの幅のドラッグ、タブレット(`hasTouch`、タッチで横スクロール・グループの見出しのタップ・開閉)、行のグループ化を列メニューから切り替えたときの段(グループ元の列が消える / 戻る)、React 18 の StrictMode の警告。

## G6. シフト表(Solid 版)(ポート 5606)

- 構成: Vite 8 + **Solid 2.0** + `@solidjs/vite-plugin` 3 + TypeScript、npm。日本語。全部入りの `SpreadsheetGrid`(Solid 版の README とサンプル `$D/docs/examples/solid` のとおり)。行は `createStore` で持つ(Solid 版の README の store の項)。
- 職員 150 人 × 31 日。左に固定(氏名・部署)、日の列を週のグループでまとめる(週ごとに閉じられる、`keep` は無し = 先頭の日が残る)、右に固定(出勤日数・夜勤回数 = `valueGetter`)と「集計」のグループ。グループの `renderHeader` は Solid の JSX(週番号と期間、今週に印)。日の列は select エディタ(早 / 遅 / 夜 / 休)+ `conditionalFormat` の chips、`hoverHighlight: 'cross'`。列は signal で持ち `onColumnsChange` を受ける。
- 必ず試すこと: 月の切り替え(31 日 → 30 日 → 28 日で `columns` と `columnGroups` を一緒に差し替えたときの段・選択・幅・スクロール位置・閉じたグループの状態)、`<Show>` で表を出し入れ、週のグループのドラッグ(週ごと動かす)と日の列のドラッグ(週の中だけ)、グループの開閉と store の行の更新(セルの編集・貼り付け・フィルハンドルで横に「早,遅,夜」)、`renderHeader` の中身が操作のたびに作り直されないか(中に入力欄やカウンタを置いて、選択・スクロール・幅の変化の後も値やフォーカスが残るか)、本番ビルド、開発時の Solid の診断(コンソール)。不具合らしいものは React 版(同じ tarball の React 版)の同じ構成でも確かめて「Solid だけ / React 版も同じ」を書く。
