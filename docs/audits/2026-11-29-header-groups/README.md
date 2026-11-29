# 列見出しの多段化(1.6.0)

2026-11-29 開始。ユーザーの依頼「列見出しの多段化(1.6.0)について考えたい。まずはプレビューから」。プレビュー(プロジェクトのフォルダの `header-groups/preview.html`)で 4 つの案を見せ、ユーザーは「おすすめの 4 つで作る」を選んだ(2026-11-29 01:19Z)。

## 決まったこと

| 項目 | 決まった案 |
| --- | --- |
| 1. グループに入らない列・浅いグループの列の見出し | 上の段まで縦に伸ばす(Excel の縦の結合、AG Grid の既定) |
| 2. 列を引いて動かしたとき | グループの中でだけ動く(外へは置けない。MUI X の既定、AG Grid の `marryChildren`)。グループの見出しを引くとグループごと動く |
| 3. 開閉 | 入れる。グループごとに `collapsible`。閉じると「閉じても残す列」(`keep`)だけ残り、書かなければ先頭の 1 列 |
| 4. グループの名前の位置 | 左に寄せ、横に流しても見える所に留める(AG Grid の既定)。グループごとに `headerAlign: 'center' / 'right'` |

どの案でも同じ決まりごと(プレビューの「どの案でも同じ決まりごと」): `columns` はそのまま、新しい prop `columnGroups`(列の key でまとめる)/ 段の数は定義の深さで決まり開閉・非表示で変わらない / 固定の境目をまたぐグループは分かれてそれぞれに名前 / グループの見出しを押すと中の列を選ぶ(Shift で広げる)/ 伸ばした見出しの文字は一番下の段 / 行番号と合成列はグループに入らず上まで伸びる / 横の仮想化・列幅・ツールパネルの列の一覧(グループごと、チェックでまとめて)/ エクスポートは `includeColumnGroups` のときだけ / 読み上げは段ごとに `role="row"`、グループは `columnheader` + `aria-colspan` / Solid 版も同じ。

## 設計(実装のときの判断)

- 公開の型(core `model/gridTypes.core.ts`): `GridColumnGroup<F>` = `{ key; title; children: (string | GridColumnGroup)[]; collapsible?: boolean | { keep?: string[] }; headerAlign?; className?; renderHeader? }`。props `columnGroups` / `columnGroupHeaderHeight`(既定は列見出しの高さ)/ `onColumnGroupOpenChange`。状態 `GridState.closedColumnGroups`(開閉できるグループがあるときだけ)・`initialState` / `applyState`。ハンドル `setColumnGroupOpen(key, open)`。エクスポート `includeColumnGroups`(CSV はグループの段を見出しの前に、`getExportData` は `columnGroups`(段ごとの `{ key, title, start, span }`))。
- 段の組み立ては core `logic/columnGroups.ts`(React 版と Solid 版で共有): 定義の木(列 → 祖先のグループ)、段ごとの区切り(ペインごとに、続いている同じグループを 1 つ)、開閉で隠す列、列を置ける所の判定、エクスポートの段。
- 描画: 各ペインの列見出しの行の前に、グループの段の器(sticky top 0)を置き、列見出しの行は sticky top = グループの段の高さ。浅い列の見出しは上へ伸ばす(負の top)。本体の上端(シェルの headerHeight)= グループの段 + 列見出し + 上の固定行。
- 名前を留める: 中央のペインのグループの名前を CSS の `position: sticky`(left = 左の固定ペインの幅、right = 右の固定ペインの幅)。
- 列を置ける所: 列ドラッグのコントローラ(core `controllers/columnHeaderDragController`)に、機能が渡す `ColumnGroupDragSupport`(`resolveColumnDragItem` / `resolveColumnGroupDragItem` / `resolveColumnGroupDropPlacement` / `computeColumnBlockReorderedKeys`)を渡す。置ける所の決まり: (a) 落とし先の左右の列の共通の祖先のグループは、動かす物の祖先でなければならない(グループの中へ割り込まない)、(b) 動かす物の祖先のグループに同じペインの他の列があれば、落とし先はその列と隣り合う(グループの外へ出ない)。置けない位置では一番近い置ける位置(同じ距離なら左)。判定はペインの全列の並び(非表示の列・閉じて隠した列を含む)で行い、画面の slot の両隣の間に隠れた列があれば、その間で置ける位置(右の列に一番近い所)を `anchorKey` として返し、列のドラッグもグループのドラッグもその列の手前へ入れる(レビュー QH-2 / QH-3)。グループは key で比べる(定義をインラインで渡すと描くたびに木を作り直すため。QH-5)。動かす物の今の場所(画面の並びで両端の間)の slot は寄せずに何もしない(QH-4)。グループのドラッグはゴーストの方式だけ(live でも)で、そのペインのグループの列(隠した列も)をまとめて動かす。
- 開閉で隠す列: 一番外の閉じたグループの `keep`(表示している列だけ)、無ければ画面の並び(左の固定 → 中央 → 右の固定)で表示している先頭の列。エンジンの列の解決に、隠す列を決める関数 `collapseColumns` を渡す(列の解決が、表示しうる列 = 行のグループ化の間はグループ元の列を除いた列で呼ぶ。QH-6。列の `visible` は変えない。中身が同じなら前の Set を使い回し、表示の列の参照を変えない。隠した左固定列は合成列を左へ固定する理由に数えない。QH-8)。木には列定義にある列だけを入れる(書き間違いの列だけのグループで段が増えていた。QH-9)。
- 文言: core `logic/localeTextFeatures` の `DEFAULT_COLUMN_GROUPS_LOCALE_TEXT`(`expandColumnGroup` / `collapseColumnGroup` / `dragColumnGroup`)。
- グループの幅: グループの右端を引くと中の列を今の幅の比で(reducer の列幅のドラッグに複数の列)。
- `/lite`: 機能の部品 `columnGroupsFeature`。機能が無ければ `columnGroups` を切って開発時に警告。
- React 版の描画: `view/GridColumnGroupHeader`(ペインごとの段の器。段ごとに `role="row"`、空の段は作らない)。グループの見出しは `.ssg-header-cell` + `.ssg-col-group-cell`(列見出しと同じ見た目・選択の印)。名前の箱 `.ssg-col-group-label` に sticky の left / right をインラインで。開閉のボタンはマウスで押してもフォーカスを移さない(`tabindex="-1"`、グリッドのキー操作を保つ)。掴み手は列見出しの掴み手と同じく `aria-hidden` + ツールチップ。
- ツールパネルの「列」タブ: 項目に祖先のグループ(`groups`)を持たせ、セクション(固定の区分)の中で続いて並ぶ同じグループをまとめる(入れ子は入れ子に、`role="group"`)。グループのチェックは見えている中の列が対象(全部表示 = チェック / 一部 = mixed / 全部非表示 = 外れ)で、全部表示のときに押すと隠し(表示の列が無くなるときは先頭を残す)、ほかは全部を表示(core `handleColumnChooserToggleColumnsVisibility`)。列のつまみの並べ替えは `clampColumnGroupDropSlot` で列見出しのドラッグと同じ決まりに寄せる。検索はグループの名前でも当たる。文言 `columnsToggleGroup` / `columnsDragWithinGroup`(遅れて読む部品の表)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 0 | ベースライン(tsc 0 / eslint 0 / test 2,925 / 292 ファイル) | 済み |
| 1 | core: 型・段の組み立て・開閉の状態・置ける所・幅・エクスポート | 済み(API リファレンスの表と JSDoc・サイトの API ページも) |
| 2 | React 版: 描画・操作・ツールパネル・/lite | 済み(結合テスト 12 本 + 機能なし / その機能だけの構成 3 本。実ブラウザ(Chromium)で段・横スクロールで名前が留まる・開閉・選択・幅・列とグループのドラッグ(ghost / live)・ツールパネルを確認) |
| 2b | 大きさ | React 版を入れた後の初期 JS(1.5.1 → 今): full 155.10 → 160.17KB(+5.07)、lite 91.18 → 92.68KB(+1.50)、standard 114.71 → 116.71KB(+2.00)。機能を使わない構成に入る分を減らした(グループの幅の計算を reducer から機能へ = 幅の決め方の関数をドラッグの状態に持たせる、段のセルの組み立て・開閉・幅の対象の列を部品へ、警告の文を本番に残さない)。lite に残るのは状態の保存(`closedColumnGroups`)・開閉の通知・`setColumnGroupOpen`・列見出しを伸ばす処理・シェルの配線。上限はユーザー判断(2026-11-29「実測 + 0.5KB に上げる」)で Solid 版の後に実測 + 0.5KB(切り上げ): full 160.7 / lite 93.2 / standard 117.3 / solid-full 177.0 / solid-lite 99.8 / solid-standard 127.7KB(Solid 版は 170.83 → 176.40KB(+5.57)・97.83 → 99.27KB・125.22 → 127.18KB)。機能の部品 `columnGroupsFeature` だけを足すと lite +3.2KB。別視点のレビューの修正を入れ終えた後の実測は full 160.86 / lite 92.93 / standard 117.00 / solid-full 177.18 / solid-lite 99.60 / solid-standard 127.51KB(+0.69 / +0.25 / +0.29 / +0.78 / +0.33 / +0.33KB)で、同じく実測 + 0.5KB(切り上げ)へ: full 161.4 / lite 93.5 / standard 117.5 / solid-full 177.7 / solid-lite 100.1 / solid-standard 128.1KB。`columnGroupsFeature` は lite +3.4KB。ドキュメントの大きさの数字(約 161 / 93 / 117KB、Solid 版 約 177 / 100 / 128KB)もそろえた | 済み |
| 3 | Solid 版 | 済み(`features/columnGroups` と `view/GridColumnGroupHeader`、シェルの配線、ツールパネルのグループ。React 版と同じ DOM。比較テスト `src/parity/columnGroups.parity.test.tsx` 7 本、SSR の features の表にもグループ。比較テストで core の不具合を 1 つ見つけて直した: 固定の境目で分かれたグループの片方を、もう片方のあるペインへ動かすと、グループが割れていた = `resolveColumnGroupDragItem` の祖先にグループ自身を入れて、もう片方の隣へ寄せる) |
| 4 | ドキュメント・CHANGELOG・サイト | 済み(ガイド `guides/column-groups` とデモ、プレイグラウンドのトグル、export / state / column-drag / troubleshooting に一言、公開の CSS のクラスと属性、`/lite` の表と大きさの数字を 2026-11-29 の dist で測り直し、README・Skill(両版)、CHANGELOG の「未リリース」。サイトの本番ビルドと画面を確認) |
| 5 | テスト・型テスト・ハーネス・レビュー | 型テスト(`type-tests/src/columnGroups.tsx` / `type-tests/solid/src/columnGroups.tsx`。types:check 21 通り ok)、ハーネス `audit/harness/t-header-groups.mjs`(25 項目。React 版・Solid 版とも Chromium / Firefox 161 / WebKitGTK 2.52 で 25 / 25)、examples:check ok。別視点のレビュー 2 系統(core と React 版 = QH-1〜12 / Solid 版 = QS-1〜2)を下の「レビューの所見」のとおり直した。直した後: ゲート全緑(test 2,985 / 294 ファイル、Solid 版 426、test:ssr 11、types:check 21 通り、examples:check、サイトのビルド)、ハーネス `t-header-groups.mjs` は押したまま動かす選択の 2 項目を足して 27 項目、React 版・Solid 版とも Chromium / Firefox 161 / WebKitGTK で 27 / 27、`audit:test` 全体は Chromium で React 版・Solid 版とも 1,051 / 1,051 |
| 6 | PR | PR #87(2026-11-29)。版上げと npm の公開は含まない(ユーザーの「公開する」を待つ) |
| 7 | 実アプリでの点検と修正 | ユーザーの「アプリを作ってみたか」(2026-11-29)を受けて、pack した 3 つのパッケージで 6 本のアプリを作って確かめた(下の「実アプリでの点検」)。高 1(4 本で同じもの)・中 4・低と文書を直し、判断の要る 2 つ(G2-03 / G5-02)はプレビュー `preview-after-apps.html` でユーザーが「おすすめの 2 つ」を選んだ。大きさは実測 + 0.5KB(切り上げ。2026-11-29 のユーザー判断と同じ決め方)へ: full 163.3 / lite 94.0 / standard 118.2 / solid-full 179.7 / solid-lite 100.7 / solid-standard 128.8KB(実測 162.76 / 93.50 / 117.66 / 179.14 / 100.18 / 128.21KB)。`columnGroupsFeature` は lite +4.7KB(開閉の後の追従・同じ名前の列の道筋・列メニューの項目・固定を外した列の戻し先のぶん)。ドキュメントの数字(約 163 / 94 / 118KB、Solid 版 約 179 / 100 / 128KB)もそろえた。直した後: ゲート全緑(tsc 2 つ・eslint 0・test・build:lib・size:check・types:check 21 通り・examples:check・Solid 版の typecheck / test 429 / test:ssr 11・サイトのビルド)、ハーネス `t-header-groups.mjs` に追従・Shift の起点・列メニューの項目の 7 項目を足して 34 項目、React 版・Solid 版とも Chromium / Firefox 161 / WebKitGTK で 34 / 34、`audit:test` 全体は Chromium で React 版・Solid 版とも 1,058 / 1,058。アプリのソースは `audit/dogfood/2026-11-29-header-groups/` | 済み |

## レビューの所見(2026-11-29)

別視点のレビュー 2 系統(core と React 版 / Solid 版)。高は無し。

| ID | 重さ | 所見 | 対応 |
| --- | --- | --- | --- |
| QH-1 | 中 | グループの見出しを押したまま動かすと、選択がポインタの下の 1 列まで縮む | 直した(core `pointerInteractionsController` の `columnGroupSpan`。グループの中ではグループの列を選んだまま、外へ出たら出た側と反対の端を起点にグループを含めて広げる。Shift で広げたときは起点を保つ) |
| QH-2 / QH-3 | 中 | 置ける所の判定が画面の列だけで、隠れた列(非表示・閉じて隠した列)をはさむ所で、ほかのグループの途中へ入る / グループの外へ出る | 直した(`resolveColumnGroupDropPlacement` がペインの全列の並びで判定し `anchorKey` を返す) |
| QH-4 | 中 | 押して離しただけで、固定の境目で分かれたグループや隠れた列をはさむ列が動く | 直した(今の場所の slot は寄せずに何もしない) |
| QH-5 | 中 | 定義をインラインで渡すと、ドラッグの途中で木が作り直されて置ける所が無くなる | 直した(グループを key で比べる) |
| QH-6 | 中 | 行のグループ化の間、閉じたグループが表示から外れたグループ元の列を残す列に選び、グループの見出しごと消える | 直した(表示しうる列から決める) |
| QH-7 | 低 | グループの `renderHeader` の中のボタン等を押すと列の選択が始まる(両版) | 直した(列見出しの V-16 と同じ除外。`isFromRenderHeaderControl` に `labelSelector`) |
| QH-8 | 低 | 閉じて隠した左固定列も、合成列を左へ固定する理由に数える | 直した |
| QH-9 | 低 | 列定義に無い列だけのグループでも段が増える | 直した(木には列定義にある列だけ) |
| QH-10 | 低 | `keep` の無いグループの「先頭」が列定義の順で、画面の順でない | 直した |
| QH-11 | 低(推測) | 入りきらずに中央へ回した固定列(AP-23)はグループのドラッグで一緒に動かない | 見送り(幅が狭くて固定列を中央へ回している間だけ。回した列は固定のままなので中央の列と一緒には動かず、幅が戻れば固定のペインに出る) |
| QH-12 | 低 | 定義をインラインで渡すと、描くたびに同じ開発時の警告が出る | 直した(同じ文の警告は 1 回だけ) |
| QS-1 | 中 | Solid 版: セルの選択や幅の変化のたびにグループの見出しのセルを作り直し、`renderHeader` の中身(入力欄のフォーカス・ボタン)まで作り直す | 直した(木・ペインの列の並び・グループ・定義を memo で受ける。比較テストに `ctx.track` の場面を足した = 直す前の形では落ちることを確かめた) |
| QS-2 | 低 | Solid 版: 閉じたグループがある間、状態が変わるたびに列の解決が走り直す | 直した(開閉の状態を値の memo で読む) |

## 実アプリでの点検(2026-11-29)

公開する形(pack した tarball)の core・React 版・Solid 版で、利用者の立場の 6 本のアプリを作って実ブラウザ(Chromium)で操作した(手順は `audit/dogfood/2026-11-29-header-groups/BRIEF.md`、アプリごとの記録は同じ所の `reports/G1.md`〜`G6.md`)。

| アプリ | 構成 |
| --- | --- |
| G1 倉庫別の月次在庫 | Vite 7 + React 19 StrictMode + Mantine 8 + `themes/mantine.css`。3,000 品目 58 列、3 段(倉庫 → 四半期 → 月)、合計行・フィルハンドル・検索 |
| G2 予算と実績の報告 | Vite 7 + React 19 + Tailwind v4 + 英語。ラベル行、3 段、`renderHeader`、エクスポート各種、状態の保存 |
| G3 受注一覧(SSRM) | Vite 7 + React 19。擬似サーバー 10 万行、書き戻しの失敗、取り直し `keep`、ドラッグ ghost / live |
| G4 管理画面 | Next.js 16(Turbopack)+ Tailwind v4 + shadcn のテーマ + `/lite`。SSR とハイドレーション、サーバーコンポーネントから渡す定義 |
| G5 見積と工程 | Vite 7 + React 18.3。行のグループ化・展開行・固定行・合計行・右クリックメニュー、キーボードと axe、拡大縮小 |
| G6 シフト表 | Vite 8 + Solid 2.0.4。store の行、月の切り替えで列とグループを作り直す、Solid の JSX の `renderHeader` |

### 所見と対応

| ID | 重さ | 所見 | 対応 |
| --- | --- | --- | --- |
| G1-01 / G3-01 / G5-01 / G6-01 | 高 | 選択やアクティブセルがあるままグループを開閉すると、選択とアクティブセルが列の番号のまま残り、別の列に付く(Delete で選んでいない列が消える、SSRM では別の列がサーバーへ保存される、`onActiveCellChange` もずれた列で呼ばれる) | 直した(core `logic/columnGroups` の `followColumnKeysAfterColumnGroupChange`。開閉の直後に reducer の中で列のキーで付け替える = 通知は付け替えた後の 1 回。隠れた列にいたら同じグループの残る列、選択は残る列だけに詰める。編集中のセルは列のキーで付いていく既存の動き) |
| G1-02 | 中 | グループの見出しの Shift+クリックで左へ広げると起点のグループの残りの列が抜ける。セルを選んでから Shift でグループの見出しを押すとグループだけを選び直す | 直した(core `pointerInteractionsController`。最後に見出しで選んだグループを起点に丸ごと残し、セルの選択・アクティブセルからはその列を起点に列の選択で広げる) |
| G3-04 | 中 | グループの列をドラッグで固定ペインへ運んでから列メニューで「固定しない」にすると、中央の先頭へ戻ってグループが割れる | 直した(`placeUnpinnedColumnInGroup`。同じグループの中央の列の隣へ戻す。列メニューの「列の固定」から) |
| G2-03 | 中 | 同じ名前の列(Budget / Actual × 四半期など)がフィルター・並べ替えの画面と上のバーの要約で見分けられない | 直した(ユーザーの選んだ案 A: 名前が重なる列だけグループの道筋「Q1 › Actual」を出す。`resolveColumnGroupDistinctTitles`。`slotContext.columns` の `title` は変えない) |
| G5-02 | 中 | キーボードだけでは開閉できない(開閉のボタンは Tab で届かない、見出しの段へ矢印で移れない) | 直した(ユーザーの選んだ案 A: 列メニュー(`Alt+↓`)の一番上に「売上 を閉じる / 開く」の項目。外側のグループから、閉じたグループの所まで。アクセシビリティとキーボードのガイドに書いた) |
| G2-01 / G5-03 / G6-02 | 低 | グループの `renderHeader` の中身が狭いセルからはみ出し、開閉のボタンや掴み手に重なる | 直した(`.ssg-col-group-title--custom` を切る) |
| G6-03 | 低 | 1 列だけのグループ・閉じても隠れる列が無いグループにも開閉のボタンが出る | 直した(開閉できないグループとして扱う) |
| G4-03 | 低 | 部品の無いグリッドで `setColumnGroupOpen` を呼ぶと「開閉できるグループがありません」と出て原因がずれる | 直した(グループが無いときは `columnGroups` か `/lite` の部品を名指しする文) |
| G4-06 / G3-07 | 低 | 列定義に無い列の警告の言い回し(日本語が逆に読める・英語が 1 つでも複数形) | 直した |
| G1-03 | 低 | 横にスクロールした所で閉じると、閉じたグループが画面の外へ行く | 文書(閉じても横のスクロール位置は変えないことをガイドに書いた) |
| G4-01 / G4-02 / G4-04 / G5-08 / G6-06 / G3-05 / G2-09 / G2-05 | 低 | ドキュメントの不足(サーバーコンポーネントから `renderHeader` は渡せない / `/lite` の掴み手は `columnReorder` も要る / 先頭ページの特徴 / 固定ペインへ運ぶとグループが分かれる / `renderHeader` の中の状態が消える条件 / 列のリセットはグループを開かない / 深い段の列をすべて隠したときの空の行と ExcelJS の結合 / 右端のダブルクリックは何もしない) | 直した(ガイド・API リファレンス・Next.js のページ・先頭ページ) |
| G2-02 | 低 | ツールパネルでグループの外の列をグループの先頭へ持っていくと、置けない所に線が出る(離すと戻る) | 見送り(記録だけ) |
| G3-02 | 低 | `columnDragMotion="live"` で、退いた列の上のグループの見出しが付いてこない(離した後は正しい) | 見送り(記録だけ) |
| G3-03 | 低 | 固定の境目で分かれたグループの片方を、もう片方のあるペインへ運ぶと、置けるのが両端だけ | 見送り(記録だけ) |
| G5-06 | 低 | グループの見出しを押したまま隣のグループの見出しへ引くと、指した列までしか選ばない | 見送り(記録だけ) |
| G1-05 / G6-07 | 低 | 左に留まる名前が押し出されるとき、開閉の「‹」だけが覗く / 一部だけ見えるグループの長い名前の頭が固定列の下に隠れる | 見送り(sticky の制約。記録だけ) |
| G1-06 | 低 | グループの名前は切れていなくてもホバーでツールチップが出る | 見送り(記録だけ) |
| G1-04 ほか | 要望 | `headerAlign: 'center'` でも見えている所の中央に留める / 閉じたときだけ出す列(AG Grid の `columnGroupShow: 'closed'`)/ ツールパネルに閉じた印と開閉・グループごとの並べ替え(G2-04 / G5-07)/ グループの右端のダブルクリックで中の列を自動調整 | 次の版の候補(記録だけ) |
| G1-07 / G1-08 / G1-09 / G1-10 / G2-06 / G2-07 / G2-08 / G3-06・G1-11 / G4-05 / G5-04 / G5-05 / G6-04 / G6-05 | 低(1.5.1 から) | 列のグループと関係なく 1.5.1 にもあるもの(見出しを押すと一番上へスクロール / 列を隠した後の Ctrl+Z の選択 / 狭い右寄せの見出しのホバーの操作 / Mantine 8 の成功の色 / ダークの colorScale / 列選択の枠がラベル行に重なる / 印刷の案内 / 「列を隠す」の記述 / HMR の後の警告 / 行のグループ行の aria-activedescendant / animateRows の透け / Solid 版の外したハンドル / Solid 版の EFFECT_WRITES_OWN_SOURCE の案内) | この PR では扱わない(記録だけ) |