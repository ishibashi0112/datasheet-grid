# 複数の範囲の選択(1.19.0)

仕様はユーザーがアップロードした引き継ぎ `1_19_0-handoff-spec.md`(別の Claude との相談でまとめたもの。プロジェクトのフォルダの `multi-range-1.19.0/handoff-spec.md` に写し)。見本の 8 つの選択はおすすめのまま(2026-12-12 にユーザーへ「番号を言われなければおすすめで進める」と伝えた): 1 足した範囲は細い 1px の枠 / 2 重なりは塗りを重ねて濃く / 3 アクティブセルの枠は今のまま / 4 選んだ所の Ctrl + クリックはもう 1 つ足す / 5 下部バーは「B3:D5, F2:F8 ほか 2」/ 6 集計は重なりを 1 回 / 7 コピーできないときはセルの下に案内 / 8 フィルハンドルは最後の範囲。計画は「足りない 12 の機能の計画と方針」https://claude.ai/artifact/BDbEThVXGRoUxnDWaJK5VF の 1.19.0。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 1a | core: 状態(`GridUiState.extraSelections`)と reducer(足す / 残す / 外す・`selection/setRanges`・100 まで・Esc)・Ctrl / ⌘ の受け取り(ポインタ)・Shift と Esc・帯とつなぎ方(`logic/multiRangeSelection`)・足した範囲の見張り(`engine/multiRangeSelection`)・機能の表 `GridCoreFeatures.multiRangeSelection` | 済み(段 1 のコミット) |
| 1b | core: コピー / 切り取り / 貼り付け・`Delete`・`Ctrl+Enter`・集計・下部バー・元に戻す・ハンドル(`getSelectionRanges` / `selectRanges` / `getSelectedRows`)・検索の「選んだ範囲だけ」・AI の道具・エクスポート・標準の右クリックメニュー・変更の取り消し・入力行・文言 | 済み(段 1 のコミット) |
| 2 | React 版: 機能の部品 `multiRangeSelectionFeature`・重ねの枠・セルの印・見出しの印・下部バー・集計・配線(ハンドル・置換・右クリック・変更の取り消し・コピーの点線・案内)・`/lite`・CSS・機能あり / なしのテスト | 済み(段 2 のコミット) |
| 3 | Solid 版: 同じ部品と配線・比較テスト | 済み(段 3 のコミット。比較テスト `src/parity/multiRange.parity.test.tsx` 2 本) |
| 4 | API リファレンス(日英)・CHANGELOG・Skill・ガイド(日英)とデモ・プレイグラウンド・型のテスト・`docs/next-major.md` | 済み(段 4 のコミット。API リファレンスに「複数の範囲(`multiRangeSelection`)」の節、ガイド `guides/multi-range-selection`(日英)とデモ、プレイグラウンドの切り替え(「業務アプリ」のプリセットで ON)、型のテスト `multiRange.tsx`(React 版・Solid 版)、`docs/next-major.md` の MR-1、README の機能の行) |
| 5 | 別視点の見直しの修正 | 済み(段 5 のコミット。2 つの見直し(core と React 版 / Solid 版とドキュメント)の中 3・低 10 をすべて直した。下の「別視点の見直し」。テスト 4,205 件・Solid 版 534 + SSR 13) |
| 6 | ハーネス `t-multi-range.mjs`・実アプリ 6 本の点検・修正 | ハーネスは済み(64 項目 = React 版・Solid 版 × Chromium 158 / Firefox 162(geckodriver)/ WebKitGTK 2.52 で 64 / 64)。実アプリの点検はまだ |
| 7 | `audit:test` 全体・1.18.0 との回帰比較・全ゲート・大きさの数字・PR | まだ |

## 決めたこと

仕様の「決めたこと」のまま。作りながら決めたこと:

| 場面 | 決まり |
| --- | --- |
| 状態 | 足した範囲は `GridUiState.extraSelections`(省略可。足した順、最後の範囲は今までどおり `selection`)。範囲を始める action に `extra: 'add' \| 'keep'`(`add` = 今の範囲を足した範囲へ移す、`keep` = 足した範囲を残す)。ほかの action は足した範囲を外す(残す action の表 `KEEPS_EXTRA_SELECTIONS` = アクティブセル・範囲の更新と終わり・Esc・編集の始まりと終わり・列の幅・行の選択のチェック・展開行・結合の付け替え) |
| 行の差し替え | rows を差し替えて、範囲の端の行のキーが変わったら足した範囲を外す(列の並び・隠し方が変わったときも)。グリッドの書き込み(`Delete` など)は行のキーを変えないので残る(`engine/multiRangeSelection` の見張り) |
| 右クリック | どれかの範囲の中で開いたら、切り取り・コピー・貼り付け・内容を消すはすべての範囲(キーと同じ規則)、行を削除は範囲の行の和(列の範囲は押した行)、行の挿入は押せない形。外で開いたときは 1.18.0 と同じくそのセルだけで、選択は動かさない(仕様の表の「外では今と同じくそのセルを選び」は 1.18.0 の動きと違うので、「今と同じ」= 選択を動かさないを採った)。`params.isTargetSelected` はどれかの範囲の中か、`params.selectionRanges` にすべての範囲(公開。`slotContext.selectionRanges` と同じ形) |
| エクスポート | `getExportData({ scope: 'selection', rangeIndex })` を公開(仕様の決めること 12。AI の `read_selection` が使い、利用側も 1 つの範囲ずつ書き出せる)。`rangeIndex` を省くとコピーと同じ規則でつなぐ(つないだときは `cellSpans` を出さない)。`exportCsv` には足さない(つなぐだけ) |
| AI の道具 | `read_selection` は最後の範囲を今の形(`columns` / `rows`)で先に読み、`ranges` に足した順のすべての範囲(`rangeIndex` つき。最後の範囲は上と同じ中身)。セルの上限は最後の範囲が先に使い、残りを足した順に分け合う。使い切った範囲は読まずに `truncated: true`。`get_view` の選択の説明にも `ranges`。`GridAgentTarget.getSelectionRanges` は省略可(1.18 までのハンドルや自前の対象を壊さない) |
| 元に戻す | 履歴の項目に `extraSelections` を持たせ、戻すときに `selection/setRanges` ですべての範囲を戻す。行のキーで付け替えるとき、範囲が動いていなければ付け替えない(付け替えると足した範囲が外れるため)。動いていたら最後の範囲だけ付け替えて足した範囲は外す |
| 検索の範囲 | `FindScope.parts`(範囲ごとの長方形)。範囲ごとに行のキーで覚える。範囲が 2 つ以上なら 1 セルの範囲も使える(「2 つ以上のセル」の決まりは範囲が 1 つのときだけ) |
| 入力行 | 足した範囲は入力行の手前で切り、入力行から始まる範囲は外す(仕様の決めること 9) |
| 機能の条件 | `multiRangeSelection` は `enableRangeSelection` も要る(範囲を選べない表では足せない)。`/lite` では機能セットに `multiRangeSelection: multiRangeSelectionFeature`。prop を外したら足した範囲も外す(`engine/multiRangeSelection` の `enabled`) |
| 読み上げ | `aria-multiselectable` は今のまま(`enableRangeSelection` の表に付く。1 つの範囲でもすでに複数のセルを選べるため、足せる表だけに付け替えない)。足した範囲のセルも `aria-selected="true"` |
| 見出しの印 | 範囲ごとに今と同じ規則(行の範囲は行番号、列の範囲は列見出し、セルの範囲はセルだけ)。セルと見出しの印は範囲の和の帯(`createSelectionRangesLookup`)で引く |
| 足した範囲の枠 | 公開のクラス `.ssg-selection-overlay--extra`(1px の枠。塗りは同じなので重なった所は濃くなる) |
| 下部バーの範囲の端 | 範囲が 2 つ以上のときの番地と数は、通し番号の範囲をページの先頭 + ページの中の表示行の数で詰める(件数の数 = グループ行を数えない行の数で詰めると、グループのある表で下の方の範囲が切れていた。段 3 で React 版も直した) |
| 検索の範囲(作りながら) | 範囲を足して `Ctrl+H` → 打つ、で最初の当たりへ移って 1 セルになっても、開いた時点のすべての範囲を覚えて「選んだ範囲だけ」に使う(1 つの範囲の RC4-03 と同じ考え) |
| 機能の部品の作り | React 版・Solid 版の `features/multiRangeSelection` は core の部品を 1 つずつ import して並べる(`multiRangeSelectionCore` をモジュール直下で広げると、Solid 版の 1 つの dist では部品が機能なしの構成にも残り +2KB だった) |
| 下部バーの列の範囲の数(作りながら) | 範囲が 2 つ以上のとき、列の範囲はページの中の表示行(ページの先頭からページの最後まで)で数える(ページ送りの表は今のページの行・グループのある表はグループ行も数える = セルの範囲を数えるのと同じ)。範囲が 1 つの列の範囲は 1.18.0 のまま(件数の数 = すべてのページの行)にした(既定の表の数を変えないため) |
| Mac の Ctrl + クリック(作りながら) | Mac では ⌘ + クリックで足し、Ctrl + クリックはブラウザの右クリックなので範囲を変えない(足した範囲を残したまま右クリックメニュー)。Windows / Linux は Ctrl + クリック(`classifyRangeClick` が `'add' \| 'menu'` を返す) |
| 見出しの Ctrl + Shift + クリック | 行番号・列見出しの Shift つきのクリックは足さない(今の範囲を広げる = 1.18.0 と同じ)。セルの Ctrl + Shift + クリックは足した範囲を残して最後の範囲を広げる |
| 結合と足した範囲 | 足した範囲もセルの範囲は結合のセルいっぱいへ広げる(最後の範囲と同じ。`cellSpanController` の `expandExtraSelections`) |
| 入力行と `Delete` | 最後の範囲が入力行のときの `Delete` は、入力行の下書きのセルを消してから足した範囲も消す |
| /lite の機能なしの大きさ | 機能なしの lite が 1.18.0 から +3.4KB(仕様の見込みは +0.6〜1.2KB)。内訳(minify 前の差)は reducer の足した範囲の扱い(仕様で本体に置く所)・ハンドルの `selectRanges` / `getSelectionRanges`(公開のハンドルなので機能なしでも最後の範囲を選ぶ・ページ送り・ラベル行の寄せ)・クリップボードの範囲ごとのコピーの通り道・`getSelectedRows` と標準の右クリックの範囲の和。部品へ移すにはハンドルとクリップボードの内部の関数を 10 個ほど渡す口が要るので、段 5 では移さず、大きさの上限のカードで判断を聞く |

## 別視点の見直し(段 5)

core と React 版を見た見直し(QA)と、Solid 版とドキュメントを見た見直し(QB)。高は無し。

| ID | 重さ | 中身 | 対応 |
| --- | --- | --- | --- |
| QA-1 | 中 | ページ送り・グループのある表で、範囲が 2 つ以上のときの下部バーの列の範囲の数がずれる | 直した(列の範囲はページの先頭から数える `rowStart`。React 版・Solid 版のテスト) |
| QA-2 | 低 | 足した範囲が結合のセルに広がらない | 直した(`expandExtraSelections`) |
| QA-3 | 低 | 並べ替えの無い列見出しの Ctrl + Shift + クリックで範囲が足される | 直した(見出しの Shift つきは広げるだけ) |
| QA-4 | 低 | `selectRanges` でページを替えたとき、アクティブセルを前のページの行モデルで寄せる・ラベル行だけの最後の範囲 | 直した(新しいページの行モデル・寄せたデータ行の範囲) |
| QA-5 | 低 | Mac の Ctrl + クリック(右クリック)で足した範囲が外れる | 直した(`classifyRangeClick` の `'menu'`) |
| QA-6 | 低 | 入力行で `Delete` を押すと足した範囲を消さない | 直した |
| QB-1 | 中 | ドキュメント: 重なった範囲もつないでコピーできると書いていた | 直した(重なった・同じ範囲はつながない) |
| QB-2 | 中 | ドキュメント: 右クリックの行の挿入が範囲ごとに効くと書いていた | 直した(押せない形) |
| QB-3 | 低 | ドキュメント: 貼り付けの条件(1 セルのコピー・`pasteFillsSelection`・切り取り)が無い | 書いた |
| QB-4 | 低 | ドキュメント: ページを替えたときに足した範囲が外れることが無い | 書いた |
| QB-5 | 低 | ガイドのデモの手順が実際の列の名前と違う | 直した |
| QB-6 | 低 | ガイド: 書けない列を `readOnly` と書いていた(列の prop は `editable: false`) | 直した |
| QB-7 | 低 | Solid 版: 最後の範囲とコピーの点線の範囲の memo が UI の状態のすべての変化で走る | 直した(`createMemo` で絞る) |