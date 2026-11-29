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