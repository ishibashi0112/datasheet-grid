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
- 列を置ける所: 列ドラッグのコントローラ(core `controllers/columnHeaderDragController`)に、機能が渡す `ColumnGroupDragSupport`(`resolveColumnDragItem` / `resolveColumnGroupDragItem` / `clampColumnGroupDropSlot` / `computeColumnBlockReorderedKeys`)を渡す。置ける所の決まり: (a) 落とし先の左右の列の共通の祖先のグループは、動かす物の祖先でなければならない(グループの中へ割り込まない)、(b) 動かす物の祖先のグループに同じペインの他の列があれば、落とし先はその列と隣り合う(グループの外へ出ない)。置けない位置では一番近い置ける位置(同じ距離なら左)。グループのドラッグはゴーストの方式だけ(live でも)で、そのペインのグループの列(隠した列も)をまとめて動かす。
- 開閉で隠す列: 一番外の閉じたグループの `keep`(表示している列だけ)、無ければ表示している先頭の列。エンジンの列の解決に `collapsedColumnKeys` を渡す(列の `hidden` は変えない)。
- 文言: core `logic/localeTextFeatures` の `DEFAULT_COLUMN_GROUPS_LOCALE_TEXT`(`expandColumnGroup` / `collapseColumnGroup` / `dragColumnGroup`)。
- グループの幅: グループの右端を引くと中の列を今の幅の比で(reducer の列幅のドラッグに複数の列)。
- `/lite`: 機能の部品 `columnGroupsFeature`。機能が無ければ `columnGroups` を切って開発時に警告。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 0 | ベースライン(tsc 0 / eslint 0 / test 2,925 / 292 ファイル) | 済み |
| 1 | core: 型・段の組み立て・開閉の状態・置ける所・幅・エクスポート | 済み(API リファレンスの表と JSDoc・サイトの API ページも) |
| 2 | React 版: 描画・操作・ツールパネル・/lite | |
| 3 | Solid 版 | |
| 4 | ドキュメント・CHANGELOG・サイト | |
| 5 | テスト・型テスト・ハーネス・レビュー | |
| 6 | PR | |