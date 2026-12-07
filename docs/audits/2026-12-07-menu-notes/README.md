# 右クリックの標準の項目と画面で書けるメモ(1.18.0)

仕様は Claude Doc「1.18.0 の引き継ぎ仕様(右クリックの標準の項目と、画面で書けるメモ)」https://claude.ai/artifact/5CgBFzQ2hiNb96u4y8pXvR のおすすめのまま(作りながら決める 22 項目)。計画は「足りない 12 の機能の計画と方針」https://claude.ai/artifact/BDbEThVXGRoUxnDWaJK5VF の 1.18.0。ユーザーの依頼(2026-12-07)「次の 1.18.0(右クリックメニューの標準の項目と、編集できるメモ)を始めたい」(新しいスレッドで)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 1 | core: 型・標準の項目の並びと開くときの項目(`logic/contextMenuItems`)・行の挿入と削除(`logic/rowInsertDelete`)・値で絞り込む(`logic/filterByValue`)・メモの表(`logic/cellNotes`)・項目の中身(`engine/standardContextMenu`)・メモの状態(`engine/cellNotesController`)・ハンドルの `openCellNote`・挿入した行を見せる(`gridApi.revealAfterRowsChange`)・メモの画面(`controllers/noteEditorController`)・`Shift+F2`・エクスポートの `notes`・文言 | 済み(5d3296b) |
| 2 | React 版: 機能の部品 `standardContextMenuFeature` / `cellNotesFeature`・後から読むメモの画面 `view/CellNoteEditor`・メニューのキーの表示・本体のメモの印・シェルの配線・開発時の警告・`/lite`・CSS・テスト | 済み(1359558) |
| 3 | Solid 版: 同じ部品と配線・比較テスト | 済み(4ce04a4) |
| 4 | API リファレンス(日英)・CHANGELOG・Skill・ガイド `guides/context-menu` / `guides/cell-notes`(日英)とデモ・エクスポート / キー操作 / カスタマイズ / アクセシビリティのガイド・プレイグラウンド・型のテスト | 済み(1249274) |
| 5 | 別視点の見直し(作った者とは別の目で、同じセッションの中で)の修正 | 済み(ab77004) |
| 6 | ハーネス `t-menu-notes.mjs`(66 項目)・実アプリ 6 本の点検(MN1〜MN6。`audit/dogfood/2026-12-07-menu-notes/`) | 済み(3a52fd0) |
| 6b | 点検の所見の修正(高 2・中 3・低・ドキュメント)・ハーネスに修正の確かめ(73 項目へ) | 済み(a69a3d2) |
| 7 | `audit:test` 全体・1.17.0 との回帰比較・全ゲート・大きさの数字・PR | 済み |
| 8 | 初期 JS の上限を実測 + 0.5KB へ(2026-12-07 カードでユーザーの OK)・CLAUDE.md・CI | 済み |

## 決めたこと

仕様のおすすめのまま(主なもの):

| 場面 | 決まり |
| --- | --- |
| 入口 | `enableContextMenu="standard"`(`true` は 1.17 と同じ = 自分の項目だけ)。`getContextMenuItems` は項目の代わりに標準の項目の名前(`GridContextMenuItemName`)を返せ、`params.defaultItems` を広げて混ぜられる。自分の項目に `shortcut`(表示だけ) |
| 項目 | 切り取り・コピー・貼り付け / 上に行を挿入・下に行を挿入・行を削除・内容を消す / メモ / 「値」で絞り込む・昇順・降順で並び替え / 変更の取り消し(`trackChanges`)。アイコンは無し、キーの表示(Mac は ⌘) |
| 対象 | 選んだ範囲の中の右クリックは範囲に、外はそのセルだけ(選択は動かさない。Excel のように選択を移すのは 2.0 の候補)。行番号はその行 |
| 出す / 押せない | 表として使えない項目は出さない(書けない表の書き換え・`createRow` の無い表の挿入・ツリーデータの挿入と削除・行グルーピングの挿入)。対象や今の状態で使えない項目は押せない形 |
| 書き換え | 今のキー操作と同じ規則(貼り付けは `navigator.clipboard.readText` → 貼り付けの処理、内容を消すは `Delete`)・元に戻す 1 回。挿入は選んだデータの行の数(1,000 行まで)、削除は確かめない |
| 値で絞り込む | その列の条件を「この値に等しい」で置き換える |
| メモ | `cellNotes` + `onCellNotesChange(next, change)`。画面はグリッドのポップアップ(見出し「メモ」・入力欄・`Ctrl+Enter` で保存・`Esc` でやめる・外を押す / 表のスクロールで保存して閉じる)で後から読む。`readOnly` の表でも書ける。`Shift+F2` はメモを書ける表か、メモがあるときだけ。メモは元に戻すの履歴に入らない。消した行のメモは配列に残る |
| エクスポート | `getExportData({ includeNotes: true })` の `notes`。列の `cellNote` と利用者のメモを改行でつなぐ |

作りながら決めたこと:

| 場面 | 決まり |
| --- | --- |
| core の機能の表 | `GridCoreFeatures.cellNotes` は作らない。フレームワークの機能の部品が core `engine/cellNotesController` を作り、エクスポートは `GridApiArgs.cellNotes` を読む |
| 開くときの項目 | core `logic/contextMenuItems` の `resolveContextMenuItemsToOpen` を両方のシェルが使う。置き場所は `contextMenu` の機能(機能の無い `/lite` の本体に入れないため。代役は null) |
| 挿入した行 | `gridApi.revealAfterRowsChange` で見せて選ぶ |
| メモの画面 | core `controllers/noteEditorController`。`GRID_POPUP_SELECTOR` と `OPENED_FROM_MENU_SELECTOR` に足す。React 版は `view/CellNoteEditorHost`(機能のファイルから部品を export すると react-refresh の lint)、Solid 版は `readonly` と追わない初期値・行と列のキーの `Show` |
| 文言 | 並べ替えの項目は「昇順で並び替え」。絞り込みは「「{value}」で絞り込む」(段 5 で “” から 「」 へ) |
| 押せない形 | 値で絞り込むは `filterType` の無い列・custom・合成列で押せない。列の選択の挿入 / 削除は対象の行だけ。見るだけの表のメモの無いセルは「メモを見る」を押せない形。メモの削除は danger の色にしない |
| 項目の id | `ssg-copy` / `ssg-cut` / `ssg-paste` / `ssg-clear-contents` / `ssg-insert-row-above` / `ssg-insert-row-below` / `ssg-delete-rows` / `ssg-note` / `ssg-note-delete` / `ssg-filter-by-value` / `ssg-sort-ascending` / `ssg-sort-descending` |
| 貼り付けの案内 | 読めないときはセルの下(下端の近くでは上)に数秒の案内 `.ssg-grid-notice`(内部のクラス) |
| `params.defaultItems` | `revertItems` と同じ省略可。ドキュメントは `...(params.defaultItems ?? [])` と書く |
| Solid 版のメモの印 | core `CellNoteIndex` に `columnKeys`(メモのある列は文字だけのセルの速い道を通らない) |
| メモの画面のスクロール(仕様から変えた所) | 仕様は「外のスクロールで保存して閉じる」だったが、**表の中のスクロールだけ**で保存して閉じ、ページなど表の外のスクロールとリサイズではセルについていく(段 5。打っている間にページを動かしたとき・スマートフォンでキーボードが出たときに閉じないため) |
| 点検の後 | 下の「点検の後に決めたこと」 |

## 確かめたこと

- テスト: 段 4 の後で React 版と core 4,120・Solid 版 532・SSR 13。段 6b の後で 4,134、段 7 の後で 4,135・Solid 版 532・SSR 13。
- ハーネス `t-menu-notes.mjs` 66 項目(段 6): React 版・Solid 版 × Chromium 66 / 66、Firefox 161(geckodriver)と WebKitGTK 64 / 64(`getByRole` の名前と本物のクリップボードは SKIP)。段 6b で点検の修正の確かめを足して 73 項目: Chromium 73 / 73、Firefox・WebKitGTK 71 / 71(同じ 2 つは SKIP)。
- `audit:test` 全体: 段 6 は Chromium で React 版 1,825 / 1,825・Solid 版 1,825 / 1,825。段 7 は 1,832 / 1,832・1,832 / 1,832。
- 大きさ(段 7。esbuild の初期 JS): full 266.05 / lite 125.77 / standard 154.85 / solid-full 288.97 / solid-lite 134.73 / solid-standard 167.73KB(1.17.0 の実測から +9.48 / +1.86 / +2.21 / +9.80 / +1.71 / +2.22。ai / ai-agent / solid-ai は同じ)。`/lite` で足すと `contextMenuFeature` +4.2KB・`standardContextMenuFeature` +4.7KB・`cellNotesFeature` +4.6KB(+ 遅延 0.9KB)。
- 段 7 のゲート: `tsc -b` と `tsc`(テスト)・eslint 0・`build:lib`・`types:check` 21 通り・`examples:check` 4 つ・Solid 版 typecheck / test 532 / SSR 13・website の `next build`。

### 新しい props を使わない表の回帰比較(1.17.0 と)

`t-diff.mjs` の前の版と比べる形(`SSG_DIFF_HTML=1` = 描いた DOM の全体・通知の順番・作った行とセルの数まで)。1.17.0 のコミット(8e898d6)の作業ツリーのハーネスを 6177 / 6179 で立てて、今のハーネス 5177 / 5179 と比べた。ハーネスの表は `enableContextMenu`(自分の項目)を付けており、でたらめな操作に `Shift+F10` も入る。

- 1 回目は、どの列も最初の方の手で止まった。Mantine の Modal の `Esc` の修正(MN1-01)で、グリッドが `Esc` を使う間(範囲の選択・エディタ・ポップアップ)にフォーカスのある要素へ前もって `data-mantine-stop-propagation` を付けるため(1.17.0 には無い。付く場面はキーの時点の印と同じ判定)。この属性だけ比べないようにした(`t-diff.mjs`)。
- 2 回目は「フォーカスを外す」の手だけ、作った要素の数に差が出た(DOM は同じ)。右クリックのメニューを開いたままフォーカスが body へ移ると、前もって付ける印が body に付き、ポップアップの色の読み直し(core `utils/portalTokens` の `watchPortalTokens` は `<html>` / `<body>` の属性の変化を見ている)が読むための要素を足し引きしていた。この印の付け外しでは読み直さないようにした(テーマは変わらない)。
- 3 回目(直した後):

| 版 | 差の無い列 | 差の出た列と切り分け |
| --- | --- | --- |
| React 版 | 既定の 5 シナリオ × 6 = 30 / 30、追加(groups / tree / autoheight / `basic&tc=1` / `basic&nr=1`)× 3 = 14 / 15 | tree 2(手 107): 作った行とセルの数だけ(1.17.0 の側が `rows=0,cells=0`。DOM は同じ)。1 つだけ流し直すと 120 手すべて差なし(1.17.0 の記録にも同じ手の揺れ) |
| Solid 版 | 既定 30 / 30、追加 12 / 15 | tree 1〜3: 開発時の警告 `HUGE_FAN_OUT`(`treeStage`)の文の中のソースの行番号だけ(975 → 1010。購読の数も同じ。1.9.0 から記録済み) |

## 別視点の見直し(段 5)

作った者とは別の目で、同じセッションの中で見直した(サブエージェントは使っていない)。

| 所見 | 対応 |
| --- | --- |
| 項目の右のキーの表示(`Ctrl+C`)が読み上げの名前に入る(`getByRole('menuitem', { name: 'コピー' })` で取れない) | キーの表示は `aria-hidden`、読める書き方なら `aria-keyshortcuts` で渡す(core `logic/ariaKeyShortcuts`) |
| 絞り込みの文言だけ “値” の引用符 | 「」に(ほかの日本語の文言と同じ) |
| メモの画面のキーの案内が読み上げに無い | 入力欄の `aria-describedby` |
| ページのスクロールでメモの画面が閉じる | 表の中のスクロールだけで閉じ、外ではセルについていく(上の「仕様から変えた所」) |

見送り: メモの機能を入れた表の初期 JS +4.2KB(画面の部品は後から読む。コントローラも遅らせられるが小さい = 次の候補)/ 範囲の外の右クリックで選択を移さない(仕様どおり)。

## 実アプリでの点検

pack した 1.18.0 の候補(版の表記は 1.17.0)を npm で入れて、6 本のアプリを Chromium で操作した(手順は `audit/dogfood/2026-12-07-menu-notes/BRIEF.md`、アプリのソースと操作のスクリプトは同じ所。node_modules・ビルドの出力・スクリーンショット・記録は除いた)。

| ID | 題材 | 構成 |
| --- | --- | --- |
| MN1 | 部品の在庫表・メモをサーバーへ保存 | Vite + React 19 + Mantine 8(`themes/mantine.css`)。保存の失敗で戻す・列の `cellNote`・Mantine の Modal の中の表 |
| MN2 | 英語の受注一覧 | Next.js 16(Turbopack)+ `/lite` + `localeTextEn` + `themes/shadcn.css`。Mac の表記・幅 390px とタッチ・本番ビルド |
| MN3 | 大きな明細(組み合わせ・キーボード) | Vite + React 18.3 + Tailwind v4。20 万行・ページ送り・行グループ・ツリー・入力行・結合・見出しのフィルター欄・差分・`loading`・axe・ハイコントラスト |
| MN4 | serverSide の顧客台帳と AI の道具 | Vite + React 19 + `/ai` の `useGridAgentTools`。遅いサーバー・失敗・`serverSideRefetch` の 2 つ・`defaultItems` と自分の項目 |
| MN5 | 当番の申し送り | Vite 8 + Solid 2.0。store と signal の行・`<Show>`・横に長い表・React 版と並べる |
| MN6 | 1.17.0 からの上げ(新しい props なしの回帰)と Vitest | Vite + React 19。操作の記録を 1.17.0 と比べる・利用側のテスト |

結果: 高 2 / 中 3 と低・ドキュメント(同じ所見を 1 つに数えた)。**新しい props を使わない表(`enableContextMenu={true}` と自分の項目だけの表を含む)は 1.17.0 と同じに動いた**(MN2 / MN4 / MN5 / MN6 で npm の 1.17.0 と比べた)。

### 高・中(すべて直した)

| ID | 所見 | 対応 |
| --- | --- | --- |
| P1(MN2-01 / MN4-01。高) | メニューの貼り付けでクリップボードを読めず「Ctrl+V で貼り付けて」の案内が出た後、`Ctrl+V` が前のアクティブセルへ貼る(範囲の外で右クリックしたとき) | 案内を出す前に対象(範囲の外ならそのセル)を選ぶ。クリップボードの無い環境も同じ(押すと案内) |
| P2(MN6-01 / MN2-02。高) | `Shift+F2` の直後に続けて打った文字でセルの編集が始まり、値を書き換える | 開くまで(セルを見せて描く・後から読む部品の読み込み)にグリッドで押したキーはグリッドへ渡さず、打った文字は入力欄へ移したときに足す(core `noteEditorController` の `holdKeys`) |
| P3(MN4-02 / MN5-06。中) | メモの画面を開いたまま並べ替え・絞り込み・`applyState`・取り直しでその行が動くと、画面が前の位置と前の番地のまま別の行の横に残る | その位置の行や列が変わったら書いた文を保存して閉じる(core `cellNotesController`。表のスクロールと同じ) |
| P4(MN3-01 / MN4-03。中) | ツリーデータの集計のセルで「値で絞り込む」が隠れた行の値を使い、書き換えの項目は押せるが何もしない。読み取り専用の列のセルも切り取り・内容を消すが押せる | 対象に書けるセルが無ければ切り取り・内容を消すを押せない形(core `cellCommands.canWriteCell`。数えるのは上限のセル数まで)。集計のセルは値で絞り込むも押せない形 |
| MN1-01(中。1.0.1 から) | Mantine の Modal を開いてから行を読み込んで出した表で、グリッドが使う `Esc` が Modal まで閉じる | グリッドが `Esc` を使う間は、フォーカスのある要素に Mantine が見る `data-mantine-stop-propagation` を前もって付ける(core `escapeClaimController` が focusin / focusout と store の変化で付け直す)。CHANGELOG の「修正」 |

### 低(直したもの)

| 所見 | 対応 |
| --- | --- |
| キーの表示と案内の文字の色が白の上で 2.56:1(MN3-03 / MN5-04) | panel の muted(4.5:1 以上) |
| 長い名前が 220px で 1 文字ずつ折り返す(MN3-02 / MN6-07) | キーの表示のあるメニューは 260px。値で絞り込むの値は幅で数えて切る(全角は 2、20 を超えたら `…`。core `filterByValue`) |
| 同じ向きで並んでいるときに「昇順で並び替え」を押すと並べ替えが外れる(MN1-04 / MN4-06) | 同じ向きなら何もしない(列メニューと違って今の向きの印が無いため) |
| `openCellNote` で遠くのセルを開いてもアクティブセルがそのまま(MN5-05 / MN4-08) | 渡したセルへアクティブセルも移す |
| メニューを開いたまま取り直し(`loading`)が始まると、押せる形のまま押しても何もしない(MN4-04) | 書き換える項目のあるメニューは読み込みが始まったら閉じる |
| `/lite` の警告が `standard` に触れない(MN2-05) | 警告の文に「標準の項目は出ません」 |
| タッチの端末で押せないキーの表示(MN2-06) | `pointer: coarse` では隠す(`aria-keyshortcuts` と `aria-describedby` は残す) |
| `GridCellNoteChange` の `note` / `previous` が `type` で絞れない・返す配列に `readonly` を渡せない・項目と名前の型の名前が無い(MN6-04 / MN6-05。新しい型なので変えてよい) | `type` で分かれる型、`readonly` の配列、`GridContextMenuEntry` |
| Solid 版の開発時の `EFFECT_WRITES_OWN_SOURCE`(`gridApi`。行を足して見せるとき)(MN5-01) | 行モデルが変わった後の見せ直しをマイクロタスクで(Solid 版の CHANGELOG の「修正」) |

### ドキュメント(直したもの)

列の `cellNote` の行はエクスポートの `notes` にも入る(MN3-04)/ メニューが開かない行(入力行・固定行・合計行・グループ行・差分の削除の行・未ロードの行)(MN3-07 / MN4-05)/ `openCellNote` が `false` を返す場面と保存に失敗したら戻す例(MN4-09)/ テストのガイドにメニューとメモ(MN6-03)/ `cellNote` の例の列の幅(MN6-06)/ Solid 版で `reconcile` の行を元に戻すときの `IMMUTABLE_UPDATE_IN_STORE`(MN5-02)/ 表を外すと書きかけのメモは捨てる(MN5-07)。

### 記録だけ

- キーで開いたメニューが上へ反転したときにセルを覆う(1.17.0 から。MN2-03 / MN3-05 / MN5-03)・幅 390px でメニューがセルを覆う(MN5-08)。
- メニューの頭文字で項目へ飛ぶ(4 本で期待された。今は無い)。
- 長いメモのツールチップが画面からはみ出す(MN1-02)。
- 並べ替えた表に挿入した行は末尾へ飛ぶ(並べ替えの規則どおり。MN1-03)。
- 押せない項目に理由を出さない(1,000 行を超える挿入など。MN1-05 / MN3-02)。
- 案内が狭い表で切れる(MN2-07)・ホバーとフォーカスの二重の強調(MN2-08)・番地は A1 の形だけ(MN3-06)。
- 合わない `cellNotes`(無い行や列)の開発時の警告が無い(MN4-07)。
- 切り取りはメモを動かさない・メモは元に戻すの履歴に入らない(仕様どおり)。
- Solid 版で store の行を元に戻すときの開発時の `EFFECT_WRITES_OWN_SOURCE`(`history`)は npm の 1.17.0 でも同じ(`docs/solid/README.md` の表にある)。

### 点検の後に決めたこと(おすすめのまま)

| 場面 | 決まり |
| --- | --- |
| 貼り付けの案内 | 先に対象を選ぶ(案内のキーがそこへ貼るように) |
| 開くまでのキー | グリッドへ渡さず、文字はメモへ |
| 開いている間に行が動いた | 保存して閉じる |
| 書けない対象 | 切り取り・内容を消すは押せない形(書けるセルを探すのは上限まで。超える範囲は押せる形) |
| 同じ向きの並べ替え | 何もしない |
| `openCellNote` | アクティブセルも移す |
| メモの変更の型 | `type` で分かれる(新しい型なので 1.18.0 で決める) |