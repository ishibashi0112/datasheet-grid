# ツリーデータ(1.9.0)

2026-12-01 開始。次の機能の候補から選んだ 3 つ(1.7.0 検索できる選択エディタ / 1.8.0 変更の追跡 / 1.9.0 ツリーデータ)の 3 つ目。仕様は引き継ぎの Claude Doc「次に足す 3 つの機能の引き継ぎ仕様」の案で、ユーザーの判断は「全ておすすめで良い」(2026-11-30)。1.8.0 の公開の後に中身をおさらいし、ユーザーがカードで「この内容で実装する」を選んだ(2026-12-01)。進め方は 1.7.0 / 1.8.0 と同じ(PR・別視点のレビュー・実ブラウザのハーネス・アプリを作っての確認・サイトのデモとプレイグラウンド)。

## 決まったこと

| 場面 | 決まり |
| --- | --- |
| データの渡し方 | rows は平らな配列のまま、`treeData.getParentKey(row)` が親の行のキーを返す(`null` / `undefined` = 一番上)。入れ子の `children` は最初の版では受けない。`rowKeyGetter` が要る |
| 木の組み立て | 親のキーが rows に無い行は一番上。循環は切って一番上。どちらも開発時に 1 回警告。同じ親の下の順は rows の順 |
| 開閉の印 | `treeData.column` の列のセルを字下げし、その中に出す。その列は今までどおり編集できる |
| 開閉 | 印のクリック・キーボード(木の列のセルで `Alt+Shift+↓` で開く / `Alt+Shift+↑` で閉じる。`Enter` は編集なので使わない)・ハンドル。開閉の後、アクティブセルと選択は行のキーで付け替える(閉じて隠れた行にあったときは閉じた親へ) |
| 最初に開く深さ | `defaultOpenDepth`(既定 `'all'`) |
| 並べ替え | 同じ親の下のきょうだいの中で並べる。親は子を連れて動く |
| 絞り込み | 当たった行と、そこまでの親を出す。当たっていない親は薄い文字。列フィルターと全体フィルターの両方。件数は当たった行の数 |
| 絞り込み中の開閉 | 当たった行までの親は開いて見せる。手で閉じられる。絞り込みを外すと絞り込む前の開閉に戻る |
| 親の行の値 | 既定は親も自分の値。`aggFunc` を書いた列だけ、子を持つ行のセルに下にある末端の行の集計を出す。そのセルは編集・貼り付け・フィルの対象外。絞り込み中は当たった行だけを集計 |
| 合計行 | 末端の行だけを集計(親の集計と二重に数えない) |
| 選択・編集・コピー・貼り付け・フィル | 見えている行の並びに対して今までどおり。閉じた中の行は範囲に入らない |
| 検索(find) | 閉じた中の行にも当たり、移動するときに親を開く |
| エクスポート | 親から順に平らな行で、閉じた中の行も出す(行グルーピングと同じ)。`getExportData` の行に深さを添える。CSV の木の列の字下げは既定でしない(選べる指定) |
| 読み上げ | 本体は `treegrid`。行に `aria-level` / `aria-expanded` / `aria-setsize` / `aria-posinset`。印の名前は「(行の名前)を開く / 閉じる」 |
| 状態 | 閉じた行のキーを `GridState.closedTreeRows` に入れ、`initialState` / `applyState` で戻せる |
| モーション | 開閉は `animateRows` の動き(行グルーピングと同じ) |
| 行選択の全選択 | 行グルーピングの決まりとそろえる |
| 一緒に使えないもの | `rowGroup` / `labelRow` / SSRM / 行ドラッグ(重なったら開発時に警告) |
| 一緒に使えるもの | 固定列・列のグループ・展開行・固定行・合計行・autoHeight・条件付き書式・変更の追跡・検索できる選択エディタ |
| 最初の版に入れないもの | SSRM での子の後読み・親の付け替え(ドラッグ / キー)・親のチェックで子をまとめて選ぶ・入れ子の `children` |

## ほかの表の決まり(2026-12-01 に各社のドキュメントで確かめた)

| | AG Grid(Tree Data。有料版) | MUI X(Data Grid Pro の treeData) | Handsontable(nestedRows) |
| --- | --- | --- | --- |
| データ | `getDataPath`(道筋の配列)か `treeDataParentIdField` + `getRowId`(平らな行と親の ID)、入れ子の `treeDataChildrenField` | `getTreeDataPath`(道筋) | 入れ子の `__children` |
| 絞り込み | 親が当たると子も出す(`excludeChildrenWhenTreeDataFiltering` で出さない)。子が当たると親を出す | 本人か子孫が当たれば出す(`disableChildrenFiltering` で一番上の行だけ) | 無い |
| 並べ替え | きょうだいの中 | 全部の階層(`disableChildrenSorting` で一番上だけ) | 無い |
| 集計 | 絞り込んだ行だけ(`suppressAggFilteredOnly` で全部) | 集計の機能(Premium) | 無い |
| 最初の開閉 | `groupDefaultExpanded` | `defaultGroupingExpansionDepth` | 全部開く |
| キー | `Enter` / ダブルクリックで開閉 | `Space` ほか | 無い |
| 子をまとめて選ぶ | `groupSelects` | 選択の伝播(既定で入) | 無い |

決まりと違うのは絞り込みだけ: AG Grid の既定は「親が当たると子も出す」。このリポジトリは決まりどおり「当たった行とそこまでの親だけ」にし、AG Grid の形は後で選べる指定の候補として残す(`excludeChildrenWhenTreeDataFiltering` の逆)。

## 設計(実装のときの判断)

- 行はどれも本物の行(グループ行のような偽の行は作らない)。行モデルの `getRow` / `getSourceIndex` / `getRowKey` は今までどおりで、木の情報は新しい `getTreeRow?(viewIndex)`(深さ・子の有無・開閉・きょうだいの中の位置と数・当たったか・親の集計)だけ。選択・編集・コピー・貼り付け・フィルは見えている行の並びのまま動く。
- 行の並びの段(core `engine/rowPipeline.ts`): ツリーのときは全体のソートを外し(`resolveOrder` は絞り込んだ行を rows の順で返す)、`resolveClientSideRowModel` のツリーの段で
  1. 木の形(行のキー・親・深さ・子の数。rows と `getParentKey` と `rowKeyGetter` だけで決まる。1 セルの編集では、変わった行のキーと親のキーだけを調べ、同じなら前の形をそのまま使う)、
  2. 見せる行(当たった行 + そこまでの親)、
  3. 親の集計(当たった末端の行を親へ足す。行グルーピングと同じ集計の部品)、
  4. きょうだいの並び(並べ替えの条件で見せる行を全体にソートしてから、親ごとの子の列へ順に配る = 子の列はソートした順。集計のある列は親の行では集計値で比べる)、
  5. 開閉を当てて表示の順へ広げる(開閉ではここだけをやり直す)、
  の 5 段を別々の memo にする。
- 開閉の状態(core の UI 状態 `treeOpen`): `{ base: 'default' | 'open' | 'closed', overrides: 行のキー → 開いているか }`。`'default'` は `defaultOpenDepth` で決める。すべて開く / 閉じるは `base` を変えて `overrides` を空に。絞り込みの間は別の控え(絞り込みの条件の文字列ごと)に入れ、条件が変わったら捨てる = 絞り込みを外すと前の開閉に戻る。`getState().closedTreeRows` はその時の木で閉じている親のキー。`applyState` の `closedTreeRows` は「ほかは開く」+ その行を閉じる。
- 開閉の後のアクティブセルと選択: エンジンの reducer の包みで、開閉の前と後の表示の順を求めて行のキーで付け替える(1.6.0 の列のグループと同じ置き方)。
- 親の集計のセルは読み取り専用: シェルが `canEditCell` を包む(ビューの行の番号 → 元の行 → 子があるか)。
- 検索: ツリーのときは閉じた中の行も含む「全部開いた順」の行モデルで探し、印はビューの番号へ写す。移動するときは親を開く。
- 「子を持つ行」は形の子の数(`childCount > 0`)で決める。絞り込みで子が全部外れた親も、集計のセル(当たった行が無ければ空)と読み取り専用は変えない。開閉の印は見えている子があるときだけ出す(`hasChildren`)。
- `onTreeRowOpenChange` は 1 行ずつの操作(印・キー・`setTreeRowOpen`・`revealRow`・検索の移動)だけで呼び、`expandAllTreeRows` / `collapseAllTreeRows` / `applyState` では呼ばない。`revealRow` は上の親から順に知らせる。`revealRow` はツリーデータでない表でもスクロールする。
- 親の集計のセル: コピーとエクスポートは集計値、検索は当てない、選択範囲の集計はその値を足さない(セルの数には入れる)、条件付き書式は付けない。フィルハンドルの元にしたときの扱いは最初の版では決めない(書き込み先としては読み取り専用なので書かない)。
- 重なったとき: ツリーデータが `rowGroup` / `labelRow` / `enableRowDrag` に勝つ(開発時に警告)。serverSide と `rowKeyGetter` の無いときはツリーデータが効かない(平らな表、開発時に警告)。
- 行選択の全選択は絞り込みで当たった行の全部(閉じた中の行も入れ、当たっていない親は入れない)。
- AG Grid の既定(当たった親の子も出す)は、後で選べる指定の候補。
- `renderCell`: ツリーデータの行のどのセルにも `ctx.tree` を入れ、子を持つ行の集計のセルでは `ctx.value` を集計値にする。木の列は `renderCell` があってもグリッドが字下げと印を描く(印は `aria-label` と `data-ssg-tooltip`、子の無い行は同じ幅の空き `.ssg-tree-spacer` = 内部のクラス)。
- 木の列のセルのエディタは字下げと印の右から始める(`CellEditorLayer` の `leadingInset`)。列幅の自動調整は、木の列に見えている行の一番深い字下げ × `--ssg-tree-indent` + 印の 20px を足す(core `createTreeAutosizeLeadingWidth`)。
- 絞り込みの条件の文字列は、全体フィルターの遅れた文字(`useDeferredValue`)を使い、時間分割で絞り込んでいる間(`pending`)は前の文字列のまま(打つたびに木が一瞬全部開くのを防ぐ)。
- シェルの `canEditCell` と列幅の自動調整の部品は core `rowPipeline` の `resolveTreeCanEditCell` / `resolveTreeAutosizeLeadingWidth` で memo にする(機能の部品や木の段から取った値をシェルの `useMemo` の中で関数へ渡すと、React Compiler の lint が「memo を保てない」になったため)。
- 木の列は `aggFunc` を書いても親の集計を出さない(子を持つ行も自分の名前。合計行の個数のために木の列へ `count` を書く形で、親の名前が個数に置き換わっていた)。段の入力に木の列の key(`TreeStageInputs.column`)を足し、親の集計・きょうだいの並べ替え・読み取り専用から木の列を外す。合計行は今までどおり集計する。
- Solid 版: 段のどれも変わらなければ `resolveTreeStage` は前と同じオブジェクトを返す(Solid 版は選択などが変わるたびに行モデルを解き直すので、段を読む計算を走らせ直さない)。行のセルは `trackingOn`(未保存の印)と木の列の key が変わったら作り直す(For の `keyed` の `cellKey` = セルの形は作ったときにだけ読まれ、後からツリーデータを付けると木の列のセルが文字だけの形のままだった)。開閉の通知は溜めて `update` で呼ぶ形なので、開閉の状態を読む。ツリーデータでない表では段の memo を読まない(読むと状態の通知の effect がほかの通知の後ろに回り、`onColumnGroupOpenChange` との順番が React 版と変わった)。

## ハーネスで見つけたもの

- **TD-H1(中・直した)**: 下が少し隠れた行の開閉の印を押しても開閉しなかった(1 回目。2 回目は効く)。印の `pointerdown` がセルへ伝わってアクティブセルを動かし、アクティブセルを見せるスクロール(16px)で離す前に印がずれ、`click` が印に届かなかった。印は展開行の印(dogfood DF-16)と同じく開閉だけにした: セルの `pointerdown` は印から始まったものを無視し、印はフォーカスをグリッドへ置いて開いたままの custom エディタを終える(`onPress` = `endEditLeftOpen`)。React 版・Solid 版とも。行グルーピングの印(`.ssg-group-toggle`)もセルの `pointerdown` を止めていないので同じことが起こりうるが、実ブラウザでは再現できる位置を作れず確かめていない(1.9.0 では変えない。グループ行のセルを押すとアクティブセルになるのは 0.62.0 からの仕様)。

## 別視点のレビュー

2 系統(TDA = core と React 版、TDB = Solid 版とドキュメント)。どちらもコードを見ていない別のセッションが、レビュー用の一時テストで再現してから報告した(テストはリポジトリに残していない)。高は無し。

- **TDA-1(中・直した)**: 同じ操作(1 回の act / 1 つのイベント)の中で閉じた直後の `revealRow` と検索の移動が、閉じた親を開かなかった(`collapseAllTreeRows()` の直後の `revealRow(key)`・`setTreeRowOpen(a, false)` の直後・`applyState({ closedTreeRows })` の直後)。描いた段の `display.open` で閉じているかを決めていたため。ハンドルは store の今の開閉から開閉を答える関数(木の段の `getOpenResolver`。memo を通さない = 描画の控えを置き換えない)で決める。
- **TDA-2(中・直した)**: 子を持つ行の集計のセルに、自分の値(見えない)で入力の検査の印・条件付き書式(データバー / カラースケール)を付け、`cellClassName` / `cellNote` の `value` も自分の値、`getInvalidCells()` にも入れていた。条件付き書式の自動の最小 / 最大にも親の自分の値を数えていた。決めたこと(集計のセルに条件付き書式は付けない)どおり、集計のセルは検査の印と条件付き書式を付けず、文脈の `value` は集計値、`getInvalidCells()` と条件付き書式の集計から外す(React 版・Solid 版)。
- **TDA-3(中・文書で)**: `rows` を同じ配列のまま `getParentKey` だけを替えても木を作り直さない。インラインの関数(描くたびに新しい参照)で毎回 O(n) の調べ直しをしないための決まりとして残し、API リファレンスとガイドに「`getParentKey` だけを替えたときは `rows` も新しい配列で」と書いた。
- **TDA-4 / TDB-2(低・直した)**: 開閉が変わらない行でも `onTreeRowOpenChange` を呼んでいた(開いている行の `setTreeRowOpen(key, true)`・`Alt+Shift+↓`、`revealRow` と検索の移動で閉じた親の下に隠れていたが開いていた親)。今の開閉と同じになる行を外す。
- **TDA-5(低・直した)**: 行のオブジェクトの親をその場で書き換えて `[...rows]` で渡すと、木が付け替わらなかった(前と同じオブジェクトの行を調べていなかった)。`rows` の配列が変わったらすべての行のキーと親のキーを前の形と比べる。
- **TDA の未確定から直したもの**: 列幅の自動調整が、子を持つ行の集計のセルを自分の値で測っていた(合計が切れる)。集計の文字(種類 + 値。セルと同じクラスの計測ノード)で測る(core `AutosizeAggregateTextOf`、木の段の `resolveAutosizeAggregateText`)。集計のオブジェクトは原型の無いオブジェクトにした(列のキーが `constructor` などでも `key in aggregates` が原型の名前に当たらない)。
- **TDB-1(低・直した)**: ガイドの「`renderCell` で木の情報を使う」の例が React の書き方だけで、Solid では `fontWeight` が型エラー。React / Solid のタブに分けた。
- 見送り(TDA の未確定): 全体フィルターを時間分割で当てている途中の 1 フレームの見え方、`setRows` と `revealRow` を同じ操作で呼んだときの順番、`aggFunc` の打ち間違い(集計しないだけで警告は無し)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 0 | ベースライン(tsc 0 / eslint 0 / test 全緑) | 済み(`vp test` 3,155 件・302 ファイル) |
| 1 | core(木の組み立て・開閉・並べ替え・絞り込み・集計・状態・ハンドル・検索・エクスポート・キー) | 済み(`logic/treeData` 26 件・`engine/treeData.integration` 13 件) |
| 2 | React 版 | 済み(`features/treeData`・`view/GridTreeCell`・シェルの配線・`SpreadsheetGrid.treeData.integration` 16 件・差し込み式 2 件。`vp test` 3,213 件・305 ファイル) |
| 3 | Solid 版 | 済み(`features/treeData`・`view/GridTreeCell`・シェルと本体の配線・比較テスト `parity/treeData` 8 場面と `devWarnings` 1 場面・SSR とハイドレーション 2 件) |
| 4 | ガイド・デモ・プレイグラウンド・README・Skill・CHANGELOG・型テスト・API リファレンス | 済み(ガイド `guides/tree-data`・デモ `tree-data-demo`・プレイグラウンドの `treeData`・型テスト React / Solid。大きさの数字は段 6) |
| 5 | ハーネス(3 つのブラウザ × 2 つの版) | 済み(`t-tree-data.mjs` 43 項目 = React 版・Solid 版 × Chromium 158 / Firefox 161 / WebKitGTK 2.52 で 43 / 43。100 万行の全部開く / 閉じる / `revealRow` は 0.1〜0.3 秒(開発ビルド)。見つけた不具合 1 件 = TD-H1 を直した) |
| 6 | 大きさ | 済み(上限は実測 + 0.5KB。full 180.9 / lite 99.3 / standard 123.9 / solid-full 198.7 / solid-lite 106.3 / solid-standard 134.9KB。木の段を core `engine/treeStage` へまとめて /lite で約 1KB 減らした) |
| 7 | 別視点のレビューと修正 | 済み(TDA-1〜5・TDB-1〜2。上の「別視点のレビュー」) |
| 8 | アプリを作っての確認と修正 | |
| 9 | ゲート全部・`audit:test` 全体・PR | |