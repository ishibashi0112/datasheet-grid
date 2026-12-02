# 入力行と Excel のキー(1.10.0)

2026-12-02 開始。次に足す 7 つの機能(1.10.0〜1.13.0)の 1 つ目の版。仕様は引き継ぎの Claude Doc「次に足す 7 つの機能の引き継ぎ仕様」の案で、ユーザーの判断は「全ておすすめで良い」(2026-12-02。実装は別のスレッドで Opus 5.5)。進め方は 1.7.0〜1.9.0 と同じ(PR・別視点のレビュー 2 回・実ブラウザのハーネス・アプリを作っての確認 約 6 本・サイトのデモとプレイグラウンド)。版を上げても今の表は変えない(新しい動きはどれも書いた表だけ。例外は既定で効く `Ctrl+X` の切り取り = 今は何も起きないキー)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 1 | Excel のキー 7 つ(core・React 版・Solid 版・`/lite` の `excelShortcutsFeature`・テスト・API リファレンス) | 済み(このコミット) |
| 2 | 入力行 `newRow`(core の段と下書き・React 版・Solid 版・`/lite` の `newRowFeature`・`focusNewRow()`・文言) | まだ |
| 3 | 行の追加と削除の追跡 `trackChanges={{ rows: true }}` | まだ |
| 4 | ドキュメント(ガイド・Skill・README・CHANGELOG)・サイトのデモとプレイグラウンド・`docs/next-major.md` | まだ(API リファレンスの Excel のキーは段 1 で済み) |
| 5 | 実ブラウザのハーネス `t-entry-row.mjs`(React 版・Solid 版 × Chromium / Firefox / WebKitGTK)と `audit:test` 全体 | まだ |
| 6 | 別視点のレビュー 2 回・実アプリ 約 6 本の点検(`audit/dogfood/2026-12-02-entry-row-excel-keys/`) | まだ |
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

## テスト

- core: `logic/excelShortcuts.test.ts`(指定の読み替え)・`logic/editorKeys.test.ts`(`Ctrl` / `⌘+Enter`)。
- React 版: `SpreadsheetGrid.excelShortcuts.integration.test.tsx`(切り取り 11・既定の表 2・6 つのキー 10・serverSide 2)・`GridShell.features.integration.test.tsx`(部品なし / 部品だけ)。
- Solid 版: `parity/excelShortcuts.parity.test.tsx`(React 版と同じ操作で DOM と通知を比べる 6 場面)。