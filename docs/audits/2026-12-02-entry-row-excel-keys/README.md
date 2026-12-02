# 入力行と Excel のキー(1.10.0)

2026-12-02 開始。次に足す 7 つの機能(1.10.0〜1.13.0)の 1 つ目の版。仕様は引き継ぎの Claude Doc「次に足す 7 つの機能の引き継ぎ仕様」の案で、ユーザーの判断は「全ておすすめで良い」(2026-12-02。実装は別のスレッドで Opus 5.5)。進め方は 1.7.0〜1.9.0 と同じ(PR・別視点のレビュー 2 回・実ブラウザのハーネス・アプリを作っての確認 約 6 本・サイトのデモとプレイグラウンド)。版を上げても今の表は変えない(新しい動きはどれも書いた表だけ。例外は既定で効く `Ctrl+X` の切り取り = 今は何も起きないキー)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 1 | Excel のキー 7 つ(core・React 版・Solid 版・`/lite` の `excelShortcutsFeature`・テスト・API リファレンス) | 済み(d172f6b) |
| 2 | 入力行 `newRow`(core の段と下書き・React 版・Solid 版・`/lite` の `newRowFeature`・`focusNewRow()`・文言・API リファレンス・型のテスト) | 済み(045065b) |
| 3 | 行の追加と削除の追跡 `trackChanges={{ rows: true }}`(core の changeTracker・React 版・Solid 版・文言・API リファレンス・テスト) | 済み(f0e5eef) |
| 4 | ドキュメント(ガイド・Skill・README・CHANGELOG)・サイトのデモとプレイグラウンド・`docs/next-major.md` | 済み(1ee64f3。サイトのビルドは通した) |
| 5 | 実ブラウザのハーネス `t-entry-row.mjs`(React 版・Solid 版 × Chromium / Firefox / WebKitGTK)と `audit:test` 全体 | 済み。`t-entry-row.mjs` は 6 通りとも通過(Firefox と WebKitGTK は CDP の IME の 1 項目が SKIP)。`audit:test` 全体は Chromium で両版 1,293 / 1,293(Solid 版は CPU が混んだときに 4 本がハンドルの null で止まり、1 本ずつ回し直して通過) |
| 6 | 別視点のレビュー 2 回(RA-1〜11 / RB-1〜10)・実アプリ 6 本の点検(E1〜E6。`audit/dogfood/2026-12-02-entry-row-excel-keys/`) | 済み。下の「別視点のレビュー」と「実アプリでの点検」の所見を直し、`vp test` 3,360 件・Solid 版 472 件 + SSR 13 件・`t-entry-row.mjs` 両版 72 / 72(Chromium)。直した後の `audit:test` 全体は段 7 の表に |
| 7 | 大きさ(上限は実測 + 0.5KB をユーザーに聞く)・全ゲート・サイトのビルド・PR | 大きさを測って上限(実測 + 0.5KB)と数字を直した(下の「大きさ」)。tsc ×2・eslint・`vp test` 3,360 本・Solid 版 472 本 + SSR 13 本・build:lib・size:check・types:check 21 通り・examples:check 4 つ・サイトの本番ビルドは通過。直した後の `audit:test` 全体は Chromium で React 版・Solid 版とも 1,296 / 1,296(axe の 1 項目は SKIP)。`t-entry-row.mjs` は React 版・Solid 版とも Chromium 72 / 72・Firefox 161 と WebKitGTK 70 / 70(CDP の IME の 1 項目は SKIP)。Firefox の Solid 版で「外を押して行にした後に末尾に留める」(E1-05)が外れることがあったのを直した(Solid 版は `onRowsChange` の中で親が rows を変えるとその場で update が走り、印を付ける前だった。印を行にする前に付け、高さが後のフレームで増えても数フレーム合わせ直す) |

## 決まったこと(Excel のキー)

| 場面 | 決まり |
| --- | --- |
| prop | `excelShortcuts?: boolean \| GridExcelShortcutsOptions`(キーごとに `cut` / `fillDown` / `fillRight` / `fillSelection` / `today` / `selectRow` / `selectColumn`)。何も渡さない = 切り取りだけ、`true` = 7 つ、`false` = 7 つとも外す、オブジェクト = 書かなかったキーは効く |
| 切り取り | 既定で効く。コピー + 点線で、値はまだ変えない。このグリッドへ同じ文字を貼ったときだけ、貼り付けと一緒に元を空にする(1 回の変更・元に戻す 1 回) |
| 切り取りが生きている条件 | 点線と同じ条件(並べ替え・絞り込み・グループの開閉・行の数・列の並びが同じ)+ 貼る文字が同じ + 元のセルの行と列のキーが同じ + 元のセルを今読み直した文字が切り取った文字と同じ(間に値が変わっていたら、ふつうの貼り付けにして消さない = データを失わない) |
| 元のセルで残すもの | 編集できないセル・合成列・ラベル行 / グループ行・ツリーデータの集計のセル・`isRowExportable` で外した行・貼り付け先と重なるセル |
| 6 つのキー | 機能の部品(core `engine/excelShortcutCommands`)。書いた表だけで効く。書いていない表ではグリッドは受けない(ブラウザの既定のまま) |
| `Ctrl+D` / `Ctrl+R` | 範囲が 2 行(列)以上なら先頭の行(左端の列)を残りへ、1 行(列)なら上(左)の行(列)から。`Ctrl+D` は値をそのまま、`Ctrl+R` は表示の文字を書く先の列のパーサで読む(列が違うため) |
| `Ctrl+Enter` | エディタの中で、範囲のすべてのセルへ同じ値。選択は残し、動かない。1 セルは `Enter` と同じで動かない。複数行の text は改行のまま。custom は対象外 |
| `Ctrl+;` | `YYYY-MM-DD`(端末の日付)。数値・チェックボックス・選択の列は書かない。編集中は何もしない(引き継ぎの「実装しながら決める点」のおすすめ) |
| `Shift+Space` / `Ctrl+Space` | 選んでいる行 / 列を行 / 列ごと選ぶ。`Ctrl+Space` は Mac も `Ctrl`(`⌘+Space` は Spotlight) |
| 書き込み | 貼り付けと同じ規則(編集できないセル・reject・変わらない値は飛ばす)。1 回のキー = 1 回の `onRowsChange` / `updateRows` |

## 設計(実装のときの判断)

- 切り取りは本体(core `controllers/clipboardController` の `handleCut`)。点線の view スライス `copiedRange` に切り取りの元(`GridCutSource` = 文字・範囲・行と列のキー)を足し、貼り付けの時点で `resolveLiveCut` が上の条件を確かめる。点線の条件は `isCopiedRangeCurrent`(core `model/gridStore`)にまとめ、React 版と Solid 版のシェルで共用。
- 空にするのは `clearCellsInSelection` / `buildClearCellEdits` に足した `skipCell`(貼り付け先の矩形と重なるセルを飛ばす)。clientSide は空にした行の上に貼り、`onRowsChange` 1 回。serverSide は空にする変更と貼る変更を 1 回の `applyServerSideCellEdits` へ。
- 6 つのキーは `GridCoreFeatures.excelShortcuts`(無い構成では `createInertExcelShortcutCommands`)。キーボードは core `keyboardController` の `onShortcutKeyDown`(`Ctrl+Z` / `Ctrl+Y` の後)、一括入力はエディタの `onCommitToSelection`(core `logic/editorKeys` の `isCommitToSelectionKey`)。検索できる選択エディタは取得中に押した `Ctrl+Enter` を、結果が届いて確定するときに一括入力へ回す。
- `/lite` で部品を入れずに 6 つのどれかを書くと開発時に 1 回警告(React 版 `useUnregisteredFeatureWarnings` / Solid 版 `devWarnings`)。

## 決まったこと(入力行)

引き継ぎの「API の案」「動き」「効く条件」と「実装しながら決める点」のおすすめのまま。

| 場面 | 決まり |
| --- | --- |
| prop | `newRow?: boolean \| GridNewRowOptions<T>`(`{ placeholder?: string \| ((column) => string \| null \| undefined) }`)。既定は出さない。ハンドル `focusNewRow()`(入力行の最初の編集できるセルへ移って見える所へ。移れたら `true`) |
| 出る条件 | clientSide・`onRowsChange`・`createRow`・`rowKeyGetter` があり、`readOnly` でない。serverSide・行のグループ化の間は出さない。足りないときは開発時に 1 回警告(React 版 `useUnregisteredFeatureWarnings` の隣 / Solid 版 `devWarnings`) |
| 印と文言 | 行番号の所に `＊`(下書きは `✎`)。読み上げの名前は文言 `newRowHeader` / `newRowDraftHeader`。案内の文字は文言 `newRowPlaceholder`(「ここに入力して行を追加」)を最初の編集できる列にだけ。`placeholder` の文字はそこへ、関数は列ごと、空文字は出さない |
| `createRow` | 入力行で初めてエディタを開く(か値を書く)ときに 1 回だけ呼び、何も書かずに閉じても次に使い回す。空の入力行を描くだけでは呼ばない |
| 下書き | 値を書いたら下書き(view スライス `newRowDraft`)。下書きの間は `onRowsChange` を呼ばず、履歴にも積まない。行を出たら(ほかの行へ移る / 下書きの行の `Enter`・最後の列の `Tab` の確定 / フォーカスがグリッドの外)末尾へ 1 行足して `onRowsChange` 1 回 = 元に戻す 1 回 |
| `Esc` | 編集していない入力行で下書きを捨てる(作った行は残す)。利用側には何も届かない |
| 貼り付け | 入力行から貼ると貼った行の数だけすぐ行になる(はみ出した貼り付けと同じ道。下書きを通さない) |
| 数えないもの | 件数・集計・合計行・エクスポート・検索・コピー・範囲の選択・全選択・フィルハンドル・行ドラッグ(落とし先は入力行より前)・行のチェックボックス・展開トグル。入力行にはアクティブセルだけが入る |
| 足した行 | ふつうの行として並べ替えと絞り込みに従う(末尾に留めない) |
| 外したとき | 下書きは捨てる(`onRowsChange` を呼ばない。残したいときは外す前に `commitNewRow()`)。`readOnly` に切り替える・`createRow` を外すなど、表は残って入力行だけが効かなくなるときは行にする(RB-3) |
| 下書きの間の検査 | `validate` はふつうのセルと同じ。`getInvalidCells()` には行になってから入る |

## 設計(入力行)

- 入力行は機能の部品 core `engine/newRowController`(`GridCoreFeatures.newRow`、無い構成では代役が行モデルを包まない)。`wrapRowModel` が最後のビュー行を 1 つ足し、口 `RowModel.newRow`(`index` / `peekRow` / `ensureRow` / `writeDraft` / `commit` ほか)を付ける。入力行の `getRow` は `undefined` なので、データの行を読む所(件数・集計・コピー・検索・エクスポート)は何もしなくても数えない。
- 編集の経路だけが core `logic/newRow` の `resolveEditRow` / `peekEditRow` で下書きの行を読み、`editController` の確定は入力行なら `newRow.writeDraft` へ書く。範囲の選択は reducer の包みの `confineSelection` で入力行の外へ寄せる。
- 入力行の行キーは `NEW_ROW_KEY`(まだ行が無いとき。行があれば `rowKeyGetter` の値 = 行になった後も同じキー)。Solid 版は入力行を使い回しの対象にしない(キーが変わらない `keyed` の行)。
- 入力行の番号が変わったとき(外から行が増えた・減った)、編集していない入力行にいたアクティブセルは新しい入力行へ付いていく。グリッドが足した行のときは付いていかない(足した行に留まる)。

## 決まったこと(行の追加と削除の追跡)

引き継ぎの「行の追加と削除の追跡」のまま。1 つだけ、引き継ぎの書き方から少し変えた所がある(下の「`true` の表」)。

| 場面 | 決まり |
| --- | --- |
| prop | `trackChanges?: boolean \| GridTrackChangesOptions`(`{ rows?: boolean }`)。`true` は 1.9 と同じ(セルだけ) |
| 追うもの | 1.8.0 と同じく、グリッドが出した変更だけ: 入力行で足した行・はみ出した貼り付けで足した行・ハンドルの `applyRows` で足した行と消した行・それらの元に戻すとやり直す。外から `rows` を差し替えて増えた行と減った行は数えない(非同期に読み込んだ行が全部「追加」にならない) |
| 足した行 | `getChanges().added`(`{ rowKey, row }`。`rows` の並び)に入り、セルの未保存には数えない(直したセルにも三角を付けない)。行番号の左に縦の線(3px。色は `--ssg-unsaved-indicator` = 新しいトークンは足さない)、行に `.ssg-body-row--added`、行番号に `.ssg-row-header-cell--added`、読み上げの説明は文言 `unsavedAddedRow`。足した行を消すと何も無かったことになる |
| 消した行 | `getChanges().removed`(`{ rowKey, row }`。`row` は消す前の保存済みの値の行)。表の中には出さない。元に戻すで戻すと外れ、そのセルの未保存の控えも戻る |
| 件数 | `addedCount` / `removedCount`。既定のバーは「未保存 2 行・3 セル・追加 1 行・削除 1 行」(セルが無ければ「未保存 追加 1 行」)。入力行の下書きは数えない |
| 保存済みにする | `markChangesSaved(changes)` は送った `added` / `removed` も。`{ rows }` だけの一覧では行の追加と削除は未保存のまま |
| 取り消す | `revertChanges()` は足した行を消し、消した行を元の場所(すぐ前にあった行の後ろ。その行も無ければ消したときの位置)へ保存済みの値で戻す。セルの取り消しと合わせて 1 回の変更 |
| `asSaved` | 届いた行に無い足した行は「まだ保存していない行」として残し(すぐ前にあった行の後ろへ足し直す)、届いた行にある消した行は「まだ消したまま」(届いた行から外し、控えの行を届いた値にする)。保存を待つ間に足した行と消した行が消えない |
| `true` の表 | **引き継ぎから変えた所**: `getChanges()` の結果と件数の `added` / `removed` / `addedCount` / `removedCount` は、型では省略可にして `{ rows: true }` のときだけ入れる(`true` の表は 1.9 と同じ形 `{ rows, rowCount, cellCount }` のまま)。`true` の表で `toEqual` を書いている利用側のテストを壊さないため |

## 設計(行の追加と削除の追跡)

- 控えは core `controllers/changeTracker` の `rowChanges`(`added: Map<key, { index }>` / `removed: Map<key, { row, index, afterKey }>`)。セルの控えと同じ「待ち」の仕組みに乗せ、`onGridRowsChange` の前後の `rows` を `logic/changeTracking` の `recordGridRowsAddRemove` で比べる(先頭と末尾の同じ行を飛ばしてから、キーの集合の差を取る)。消した行を足し直すと控えは打ち消し合う。
- 足した行の中のセルの変化は `recordGridRowsChange` の `skipKeys` で飛ばす。親が `rows` を描いたら `reconcileRowChangeRecords` で、もう無い足した行と、また出てきた消した行の控えを捨てる(外からの差し替えに合わせる)。
- 元の場所へ戻すのは `insertRowsAfterAnchors`(すぐ前の行のキーで差し込む。鎖が長くても再帰しない)。
- シェルは `isAddedRow(rowKey)` で行の印を決め、件数は `getSummary()`。Solid 版も同じ部品。

## 点検の後に決めたこと

別視点のレビューと実アプリの点検を受けて、引き継ぎの案に足した決まり。どれもおすすめの側(データを失わない・書いた表だけが変わる)にした。

| 場面 | 決まり |
| --- | --- |
| 外を押して行にする時点 | グリッドの外でポインタを離した時点(`click` より前)。保存ボタンの `onClick` で `getChanges()` を読むと、今打った行が入っている(RA-2 / RB-1 / E1-03 / E2-01 / E2-02 / E5-01)。最初の値を打ってエディタが開いたままでも行にする |
| `commitNewRow()` | ハンドルを足した。下書きを今すぐ行にして `true`(下書きが無ければ `false`、入力行が無ければ `undefined`)。`Ctrl+S` など、キーで保存する書き方のため(E1-03 / E3-06 / E6-03) |
| `newRow.onDraftChange` | 下書きが変わったときに呼ぶ(下書きの行か `null`)。保存ボタンを下書きだけでも押せるようにする書き方のため。描いた後に呼ぶ(E2-03 / E3-06) |
| 下書きの値をすべて消す | 空の入力行に戻す(下書きのままにすると、離れたときに空の行が足されていた。E2-07 / E3-04) |
| 右に編集できる列が無い `Tab` | 下書きを行にして次の入力行へ(読み取り専用の列が最後にあっても、グリッドの外へ出ない。E2-04 / E4-03 / E5-02) |
| ポップアップが開いている間 | 列メニュー(`Alt+↓`)・フィルター・ツールパネル・検索できる選択の一覧が開いている間は、フォーカスが移っても行にしない(E4-10) |
| ほかのグリッド・自分のバー | フォーカスが移ったら行にする。行にしないのはポップアップだけ(RB-4) |
| `readOnly` に切り替える | 行にする(保存の間だけ `readOnly` にする書き方で値が消えていた。RA-10 / RB-3 / E6-02)。表ごと外すときは捨てる |
| 元に戻す / やり直す | 先に下書きを行にしてから(元に戻すでその行が消え、やり直すで戻る。やり直すの履歴を消さない。RA-6 / E1-10 / E6-01) |
| 末尾に留める | 末尾にいる間に外を押して行にしたら、行が増えた後も末尾に留め、入力行を見せたまま(合計行の裏に隠れない。E1-05) |
| `Ctrl+D` / `Ctrl+R` / `Ctrl+;` | 入力行でも効き、下書きへ書く(上の行・左の列から。E1-09 / E3-02 / E4-05 / E5-08 / E6-08) |
| `setActiveCell` で入力行へ | 範囲を選んでいる間でも移れる(選択を 1 セルに置き直す。RA-7)。入力行から上の行へ移ったときはその行(E5-03) |
| 切り取りの点線 | `showCopyRange={false}` でも、`/lite` で `motionExtras` が無くても出す(どこを切り取ったかが見えないと危ない。E2-05) |
| 切り取りの元を空にする条件 | 貼った空でない文字がすべて貼り付け先に書けたとき(書けないセル・表の外にはみ出した文字が 1 つでもあれば、ふつうの貼り付け。RA-1 / RB-2)と、元の値が文字から同じ値へ戻るとき(配列・オブジェクト・Date は空にしない。RA-5) |
| serverSide の列ごとの選択 | `Ctrl+D` / `Ctrl+R` / `Ctrl+Enter` は、範囲にまだ読み込んでいない行があれば書かない(貼り付けの QG-2 と同じ。RA-11) |
| 保存を待つ間の行の変化 | 送った後に消した足した行は「消した行」、送った後に戻した消した行は「足した行」として残す(RA-3 / E1-01 / E3-01 / E4-01 / E4-02)。送った消した行のセルの控えも保存で消す(RA-4) |
| `asSaved` に今の行を重ねて渡す | 今の行と同じもの(`===`)はサーバーの値として扱わない。返った行だけを今の行に重ねて `applyRows((prev) => prev.map(...), { asSaved: true })` で渡してよい。未保存のセル・足した行はそのまま、渡した行に無い消した行も消したまま(E1-01 / E6-04。セルの側は 1.8.0 からの不具合なので CHANGELOG の「修正」) |
| 入力行の行見出し | 印(`＊` / `✎`)は `aria-hidden`、読み上げの名前は見えない文字(`.ssg-visually-hidden`)。axe の `empty-table-header` を出さない(E4-08)。印はアクセント色(E1-07 / E3-03 / E4-07 / E5-04 / E6-07) |
| 案内の文字の色 | 読み取り専用の文字の色と文字の色の間(4.5:1 以上。E4-09)。ハイコントラストでは `GrayText`(RB-6) |
| 入力行の背景 | 読み取り専用の列の薄い背景(`dimReadOnlyCells`)とホバーには負ける(RB-5) |
| 集計とフィルハンドル | 列ごとの選択で入力行を「読み込んでいない行」に数えない(E1-06)。入力行のアクティブセルにフィルハンドルの四角を出さない(E6-06) |
| `/lite` の警告 | 部品なしで `excelShortcuts` を書いたときの警告は「切り取り以外のキーは効かない」と書く(切り取りは本体。E2-08) |

## 別視点のレビュー(2 系統)

段 5 の後に 2 つの別の視点(A = 単体と結合のテストを書いて確かめる、B = 実ブラウザで両版を確かめる)で見てもらった。再現の手順と証拠は scratchpad に置き、ここには結論だけを書く。

| ID | 重さ | 所見 | 状況 |
| --- | --- | --- | --- |
| RA-1 / RB-2 | 高 | 切り取ったセルを、書けない所(読み取り専用・検査で拒む・表の外)へ貼ると、元だけが空になる | 直した(書けない文字が 1 つでもあれば、ふつうの貼り付け) |
| RA-2 / RB-1 | 高 | 入力行で最初の値を打ってエディタが開いたまま外を押すと、行にならない(React 版) | 直した(いつも次のフレームで確かめる + 外で離した時点で行にする) |
| RA-3 | 高 | 保存を待つ間に、送った足した行を消す / 送った消した行を戻すと、保存の後に何も追っていない | 直した |
| RA-4 | 中 | 消した行を保存した後に元に戻すと、「追加」と「セルの変更」の両方に数える | 直した |
| RA-5 | 中 | 文字で戻らない値(配列など)の切り取りで、形が変わり元が消える | 直した(元を空にしない) |
| RA-6 | 中 | 下書きがある間の `Ctrl+Z` で下書きが行になり、やり直しが消える | 直した(先に行にしてから元に戻す) |
| RA-7 | 中 | 範囲を選んでいる間は `setActiveCell` で入力行へ移れない | 直した |
| RA-8 | 低 | 同じ文字をほかでコピーし直しても切り取りが生きたまま(Excel はやめる) | 記録だけ(クリップボードの中身を読めないため。貼る文字と元を今読み直した文字が同じときだけ空にするので、値は失わない) |
| RA-9 | 低 | 親が行の追加を採らなかったとき、控えが残って次の 1 回だけアクティブセルが付いていかない | 直した |
| RA-10 / RB-3 | 低 / 高 | `readOnly` などで入力行が効かなくなると、下書きを黙って捨てる | 直した(行にする) |
| RA-11 | 低 | serverSide の列ごとの選択で `Ctrl+D` / `Ctrl+R` / `Ctrl+Enter` が読み込んだ行にだけ書く | 直した(書かない) |
| RB-4 | 中 | 自分のバー・ほかのグリッド・`ssg-` のクラスの要素へフォーカスが移っても行にならない | 直した(行にしないのはポップアップだけ) |
| RB-5 | 低 | 入力行の背景が読み取り専用の列の背景に勝つ | 直した |
| RB-6 | 低 | ハイコントラストで案内の文字がデータと同じ色 | 直した(`GrayText`) |
| RB-7 | 低 | 空の入力行のチェックボックスの列は押しても切り替わらない(`Space` では切り替わる) | ドキュメントに書いた |
| RB-8 | 低 | `Ctrl+;` は「選んだセルへ」と書いてあるが、アクティブセルだけに書く | ドキュメントを直した |
| RB-9 | 低 | 書いていない動き(`editorEnterMove` が `'down'` 以外の `Enter`・`Ctrl+End`・右クリックメニュー・`Escape`) | ドキュメントに書いた |
| RB-10 | 低 | `/lite` の表の大きさが仮置き | 段 7 で測って書いた |

## 実アプリでの点検(6 本)

1.7.0〜1.9.0 と同じく、手順書(`audit/dogfood/2026-12-02-entry-row-excel-keys/BRIEF.md`)を渡して、npm に出す形(pack した tarball)で 6 本のアプリを作ってもらった。E1 = 受注の入力(Mantine)/ E2 = 経費精算(Next.js + `/lite` + 英語 + スマホの幅)/ E3 = 棚卸し(大きな表と速さ)/ E4 = 勤怠の打刻表(React 18・キーボードだけ・読み上げ・IME)/ E5 = 見積の明細(Solid 版)/ E6 = 1.9.0 からの上げ(回帰)と組み合わせ。報告は `reports/E1.md`〜`E6.md`、アプリのソースは `E1/`〜`E6/`(node_modules・ビルドの出力・スクリーンショットは除く)。

| ID | 重さ | 所見 | 状況 |
| --- | --- | --- | --- |
| E1-01 / E3-01 / E6-04 | 高 / 中 | 保存を待つ間の変更が保存済み扱いになる(応答を `prev` に重ねて `asSaved` で渡したとき) | 直した(`===` の行はサーバーの値として扱わない) |
| E4-01 / E4-02 | 高 | 保存を待つ間に送った削除を戻す / 送った行を消すと、保存の後に追わない | 直した(= RA-3) |
| E1-02 / E2-01 / E5-01 / E3-05 | 中 | 編集中・下書きになった直後に外を押しても行にならない | 直した(= RA-2) |
| E1-03 / E2-02 / E3-06 / E6-03 | 中 | 外を押して行にするのが遅れ、保存ボタンの `getChanges()` に入らない・下書きがアプリから見えない | 直した(離した時点で行にする・`commitNewRow()`・`onDraftChange`) |
| E2-03 | 中 | ガイドの保存ボタンの書き方だと下書きだけでは押せない | 直した(`onDraftChange` の書き方をガイドに) |
| E1-04 / E2-04 / E4-03 / E5-02 | 中 | 下書きの最後の列(か右に編集できる列が無い所)の `Tab` でグリッドの外へ出る | 直した |
| E5-03 | 中 | 入力行から `setActiveCell` で上の行へ移ると、選択が入力行に残る | 直した |
| E6-01 / E1-10 | 高 / 低 | 下書きがあるままの `Ctrl+Z` | 直した(= RA-6) |
| E6-02 | 中 | 下書きがあるまま `readOnly` で捨てる | 直した(= RB-3) |
| E1-05 | 低 | 外を押して行にした後、入力行が合計行の裏に隠れる | 直した(末尾に留める) |
| E1-06 | 低 | 入力行がある表で列ごとに選ぶと、集計に「読み込み済みの行のみ」 | 直した。バーの番地に入力行が出るのは仕様(記録) |
| E1-07 / E3-03 / E4-07 / E5-04 / E6-07 | 低 | 行番号の印がアクセント色にならない | 直した |
| E1-08 / E4-06 | 低 | `Ctrl+;` はアクティブセルだけ | ドキュメントを直した(= RB-8) |
| E1-09 / E3-02 / E4-05 / E5-08 / E6-08 | 低〜中 | 入力行で `Ctrl+D` / `Ctrl+R` が効かない | 直した(下書きへ書く) |
| E1-11 | 低 | `revertItems` に足した行を取り消す項目が無い | 記録だけ(右クリックメニューはセルの値の取り消し。行は `revertChanges([rowKey])`) |
| E1-12 | 低 | `Shift+Space` は行のチェックボックスを付けない | ドキュメントを直した |
| E2-05 | 低 | `/lite` で `motionExtras` が無いと切り取りの点線が出ない | 直した |
| E2-06 / E6-10 | 低 | ドキュメントの大きさの数字が古い | 段 7 で直した |
| E2-07 / E3-04 | 低 | 下書きの値を消しても下書きのまま、離れると空の行 | 直した |
| E2-08 | 低 | `excelShortcuts` の警告の文が事実と違う | 直した |
| E2-09 / E3-07 / E4-14 / E5-05 / E5-06 / E5-07 / E6-05 / E6-09 / E6-11 | 低 | ドキュメントの不足(入力行でのキー・Solid の診断の名前・store の書き方・外したとき・自前の `Ctrl+D` との二重・ツリーデータ・1.9 の空の行からの移し方 ほか) | ドキュメントに書いた |
| E2-10 / E5-11 | 低 | 案内の文字が狭い列で切れる | 記録だけ(ドキュメントに書いた。`placeholder` で短くできる) |
| E2-11 | 低 | 英語の画面でも行番号が全角の `＊` | 記録だけ(記号として同じ。読み上げの名前は英語) |
| E4-04 | 低 | 入力行にアクティブセルがあると `aria-activedescendant` が無い | 直した |
| E4-08 | 低 | 入力行の行見出しで axe の `empty-table-header` | 直した |
| E4-09 | 低 | 案内の文字のコントラスト 4.43:1 | 直した |
| E4-10 | 低 | `Alt+↓` で列メニューを開くだけで下書きが行になる | 直した |
| E4-11 / E4-12 / E4-13 / E6-13 | 低 | 1.9.0 から(`Shift+Space` の後の `Shift+↓`・select の打ち間違いの `Tab`・`imeDirectInput` の読み上げ・警告の頭の揺れ) | 記録だけ(この版の変更ではない) |
| E5-09 | 低 | 入力行にアクティブセルがあるとき、範囲と件数に入力行が出る | 記録だけ(アクティブセルの番地なので仕様) |
| E5-10 | 低 | 下書きの途中の select で候補を `Enter` で選ぶと行になる | 記録だけ(下書きのエディタの `Enter` と同じ。ガイドの表のとおり) |
| E6-06 | 低 | 入力行のアクティブセルにフィルハンドルの四角 | 直した |
| E6-12 | 低 | 行ごと切り取った行を入力行へ貼ると、アクティブセルの列から貼られて列がずれる | 記録だけ(貼り付けの規則のとおり。ガイドに最初の列から貼ると書いた) |

## 大きさ(初期 JS、gzip)

| 構成 | 1.9.0 | 1.10.0 | 上限 |
| --- | --- | --- | --- |
| full | 183.29KB | 193.76KB | 194.3KB |
| lite | 99.95KB | 104.20KB | 104.8KB |
| standard | 124.74KB | 128.94KB | 129.5KB |
| solid-full | 201.24KB | 211.48KB | 212.0KB |
| solid-lite | 107.17KB | 111.24KB | 111.8KB |
| solid-standard | 135.88KB | 140.03KB | 140.6KB |

- ai / solid-ai は変わらない。上限は実測 + 0.5KB(切り上げ)。
- 全部入りの +10.5KB = 機能の部品(`/lite` で 1 つだけ足したとき: `newRowFeature` +1.9KB・`excelShortcutsFeature` +2.1KB・`changeTrackingFeature` の行の追跡 +3.7 → +6.0KB。Solid 版は +1.7 / +2.1 / +3.4 → +5.8KB)+ 機能なしの構成に入る分。
- 機能なしの lite の +4.3KB は、1.9.0 の npm の dist と比べると(minify 後)シェルの配線(入力行の行・印・読み上げ・切り取りの点線)+4.9KB・切り取り(core `controllers/clipboardController`)+3.3KB・編集の確定の入力行と一括入力の口(core `controllers/editController`)+1.9KB・キーの読み替え +0.6KB・ハンドルの `focusNewRow` / `commitNewRow` +0.6KB ほか(合わせて minify 後 +13.9KB)。

## テスト

- core: `logic/excelShortcuts.test.ts`(指定の読み替え)・`logic/editorKeys.test.ts`(`Ctrl` / `⌘+Enter`)。
- React 版: `SpreadsheetGrid.excelShortcuts.integration.test.tsx`(切り取り 11・既定の表 2・6 つのキー 10・serverSide 2)・`GridShell.features.integration.test.tsx`(部品なし / 部品だけ)。
- Solid 版: `parity/excelShortcuts.parity.test.tsx`(React 版と同じ操作で DOM と通知を比べる 6 場面)。
- 入力行: core `logic/newRow.test.ts`・`engine/newRowController.test.ts`、React 版 `SpreadsheetGrid.newRow.integration.test.tsx`(点検の後は 29)・`GridShell.features.integration.test.tsx`(部品なし / 部品だけ)、Solid 版 `parity/newRow.parity.test.tsx`(点検の後は 7 場面)、型 `type-tests/src/entryRow.tsx` / `type-tests/solid/src/entryRow.tsx`。
- 行の追加と削除の追跡: core `controllers/changeTracker.test.ts`(13 場面を追加)、React 版 `SpreadsheetGrid.newRow.integration.test.tsx`(6 場面を追加)、Solid 版 `parity/newRow.parity.test.tsx`(1 場面を追加)、型 `type-tests/src/entryRow.tsx` / `type-tests/solid/src/entryRow.tsx`。
- ハーネス: `audit/harness/t-entry-row.mjs`(69 項目。ハーネスの main.tsx に `?nr=1` / `?tc=rows` / `?xk=1`)。WebKitGTK はスクロール領域の下端から約 18px を重なるスクロールバーの当たり判定にする(BR-4 と同じ。入力行に限らず最後のデータの行も同じ)ので、入力行はセルの上の方を押す。入力行はいつも最後の行なので、Mac の Safari で下端の帯が押せないなら入力行で目立つ(BR-4 の様子見の判断の中で、Mac の実機で確かめる候補)。