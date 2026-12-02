# 入力行と Excel のキー(1.10.0)

2026-12-02 開始。次に足す 7 つの機能(1.10.0〜1.13.0)の 1 つ目の版。仕様は引き継ぎの Claude Doc「次に足す 7 つの機能の引き継ぎ仕様」の案で、ユーザーの判断は「全ておすすめで良い」(2026-12-02。実装は別のスレッドで Opus 5.5)。進め方は 1.7.0〜1.9.0 と同じ(PR・別視点のレビュー 2 回・実ブラウザのハーネス・アプリを作っての確認 約 6 本・サイトのデモとプレイグラウンド)。版を上げても今の表は変えない(新しい動きはどれも書いた表だけ。例外は既定で効く `Ctrl+X` の切り取り = 今は何も起きないキー)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 1 | Excel のキー 7 つ(core・React 版・Solid 版・`/lite` の `excelShortcutsFeature`・テスト・API リファレンス) | 済み(d172f6b) |
| 2 | 入力行 `newRow`(core の段と下書き・React 版・Solid 版・`/lite` の `newRowFeature`・`focusNewRow()`・文言・API リファレンス・型のテスト) | 済み(045065b) |
| 3 | 行の追加と削除の追跡 `trackChanges={{ rows: true }}`(core の changeTracker・React 版・Solid 版・文言・API リファレンス・テスト) | 済み(f0e5eef) |
| 4 | ドキュメント(ガイド・Skill・README・CHANGELOG)・サイトのデモとプレイグラウンド・`docs/next-major.md` | 済み(1ee64f3。サイトのビルドは通した) |
| 5 | 実ブラウザのハーネス `t-entry-row.mjs`(React 版・Solid 版 × Chromium / Firefox / WebKitGTK)と `audit:test` 全体 | `t-entry-row.mjs` 69 項目は 6 通りとも通過(Firefox と WebKitGTK は CDP の IME の 1 項目が SKIP = 67 / 67)。`audit:test` 全体を回している |
| 6 | 別視点のレビュー 2 回・実アプリ 約 6 本の点検(`audit/dogfood/2026-12-02-entry-row-excel-keys/`) | 回している(手順書は `audit/dogfood/2026-12-02-entry-row-excel-keys/BRIEF.md`。E1〜E6) |
| 7 | 大きさ(上限は実測 + 0.5KB をユーザーに聞く)・全ゲート・サイトのビルド・PR | まだ |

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
| 外したとき | 下書きは捨てる(`onRowsChange` を呼ばない) |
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

## テスト

- core: `logic/excelShortcuts.test.ts`(指定の読み替え)・`logic/editorKeys.test.ts`(`Ctrl` / `⌘+Enter`)。
- React 版: `SpreadsheetGrid.excelShortcuts.integration.test.tsx`(切り取り 11・既定の表 2・6 つのキー 10・serverSide 2)・`GridShell.features.integration.test.tsx`(部品なし / 部品だけ)。
- Solid 版: `parity/excelShortcuts.parity.test.tsx`(React 版と同じ操作で DOM と通知を比べる 6 場面)。
- 入力行: core `logic/newRow.test.ts`・`engine/newRowController.test.ts`、React 版 `SpreadsheetGrid.newRow.integration.test.tsx`(14)・`GridShell.features.integration.test.tsx`(部品なし / 部品だけ)、Solid 版 `parity/newRow.parity.test.tsx`(4 場面)、型 `type-tests/src/entryRow.tsx` / `type-tests/solid/src/entryRow.tsx`。
- 行の追加と削除の追跡: core `controllers/changeTracker.test.ts`(13 場面を追加)、React 版 `SpreadsheetGrid.newRow.integration.test.tsx`(6 場面を追加)、Solid 版 `parity/newRow.parity.test.tsx`(1 場面を追加)、型 `type-tests/src/entryRow.tsx` / `type-tests/solid/src/entryRow.tsx`。
- ハーネス: `audit/harness/t-entry-row.mjs`(69 項目。ハーネスの main.tsx に `?nr=1` / `?tc=rows` / `?xk=1`)。WebKitGTK はスクロール領域の下端から約 18px を重なるスクロールバーの当たり判定にする(BR-4 と同じ。入力行に限らず最後のデータの行も同じ)ので、入力行はセルの上の方を押す。入力行はいつも最後の行なので、Mac の Safari で下端の帯が押せないなら入力行で目立つ(BR-4 の様子見の判断の中で、Mac の実機で確かめる候補)。