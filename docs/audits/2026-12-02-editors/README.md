# エディタ(1.11.0)

2026-12-02 開始。次に足す 7 つの機能(1.10.0〜1.13.0)の 2 つ目の版。仕様は引き継ぎの Claude Doc「次に足す 7 つの機能の引き継ぎ仕様」の 1.11.0 の節で、ユーザーの判断は「全ておすすめで良い」(2026-12-02)。1.10.0 と同じスレッドで、1.10.0 の公開の後に始めた(ユーザー「その間に進んでも良い」)。

作る前に時刻・日時・カレンダーの日付の見た目をユーザーに見せた(ユーザーの依頼。プレビュー https://claude.ai/artifact/UBFE23USc3kr1BaWC1ftGg 、写し `/mnt/project-files/editors-1.11.0/preview.html`。1.10.0 の実物のグリッドに試作のエディタを載せたもの)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 1 | 行ごとのエディタ `editorForRow`(core の入口 `logic/columnEditor`・editor を読んでいた所をすべて通す・React 版・Solid 版・テスト・型のテスト・API リファレンス) | 済み(このコミット) |
| 2 | 時刻 `time`・日時 `datetime`・カレンダーの日付 `date` の `picker: 'calendar'`(読み方・キー・カレンダーは遅れて読む部品・タッチはブラウザの入力欄・時刻の一覧 `picker: 'list'`・日時の時刻の入力欄 `timeInput`・`/lite` の `dateTimeEditorsFeature`) | まだ |
| 3 | 複数選択 `select` の `multiple`(値は文字列の配列・チップ・コピーと貼り付けの区切り・列フィルター・`/lite` の `multiSelectFeature`) | まだ |
| 4 | ドキュメント(ガイド・Skill・README・CHANGELOG)・サイトのデモとプレイグラウンド・`docs/next-major.md`(日付の既定をカレンダーにするのは 2.0 の候補) | まだ |
| 5 | 実ブラウザのハーネス `t-editors.mjs`(React 版・Solid 版 × Chromium / Firefox / WebKitGTK)と `audit:test` 全体 | まだ |
| 6 | 別視点のレビュー 2 回・実アプリ 6 本の点検(`audit/dogfood/2026-12-02-editors/`) | まだ |
| 7 | 大きさ(上限は実測 + 0.5KB をユーザーに聞く)・全ゲート・サイトのビルド・PR | まだ |

## 決まったこと

| 場面 | 決まり |
| --- | --- |
| 行ごとのエディタの書き方 | 列の `editorForRow?: (row) => GridColumnEditor \| undefined`(2026-12-02 カードでユーザーが選んだ)。返したエディタが `editor` に勝ち、`undefined` は `editor`。引き継ぎの案 `editor: (row) => ...` は、`editor` の型を広げると `column.editor?.type` を読む利用側のコードが型エラーになる(このリポジトリのテストでも 1 か所出た)ので採らなかった |
| 行の無い所 | 列の `editor`(列フィルターの `filterType: 'auto'` の推定・条件の要約の select の名前・`/ai` の条件・`focusNewRow()` の列・開発時の警告) |
| 見た目(プレビューの 3 つ) | おすすめの 3 つ(2026-12-02 ユーザー): カレンダーは開いたら出す / 時刻は打つだけ / 日時の時刻は入力欄で打つ |
| 足すオプション(ユーザーの依頼) | 時刻 `{ type: 'time', picker: 'list' }` = 入力欄の下に時刻の一覧(間隔は `step` 分、既定 15。↑↓ の幅と同じ値)/ 日時 `{ type: 'datetime', timeInput: true }` = カレンダーの下に時刻の入力欄。どちらも書かなければ出ない |
| プレビューで使った細かな決まり | ↑ = 後(翌日 / 15 分後。ブラウザの数値の上下と同じ)、↓ = 前。↑↓ は `step` の倍数へそろえる。日時のセルで時刻だけ打つと日付はセルのまま(空なら今日)。読めない文字の知らせはカレンダーの中に出す |

## 設計(実装のときの判断)

- 行ごとのエディタの入口は core `logic/columnEditor`: `resolveColumnEditor(column, row)`(`editorForRow` → `editor`)、`resolveStaticColumnEditor(column)`(行の無い所 = `editor`)、`hasRowEditor(column)`、`mayHaveEditorType(column, type)`(行を読む前の早い判定。`editorForRow` のある列は true)。
- 型を広げて tsc に読んでいる所をすべて出させてから、読む所を入口へ移した(編集の開始 `editController` / `cellCommands` / `keyboardController`、既定のパーサと確定 `editorValues`、組み込みの検査 `validation`、select の label `selectLabels`、フィルハンドル `fillHandle`(元の範囲の最後の行で決める)、検索の対象 `find` / `findController`、`imeInput`、`Ctrl+;` `excelShortcutCommands`、変更の追跡の説明 `changeTracking`、`selectFillRow`、`rowDragTarget`、React 版の `GridShell` / `GridPinnedRows`、Solid 版の `SpreadsheetGrid` / `GridPinnedRows`)。その後に型を元へ戻し、別の項目 `editorForRow` にした。
- 押したセルが custom エディタかの判定(`pointerInteractionsController`)は行のモデルを持たないので、`editorForRow` のある列は custom になりうる列として扱う(組み込みのエディタは入力欄がセルを覆うので、セルの中を押すことは無い)。
- 入力行のチェックボックスの判定と `Ctrl+;` は、`editorForRow` のある列だけ下書きの行を作ってから決める(無い列は今までどおり行を作らない)。
- `hasCellValidation` は `editorForRow` のある列を検査のある列として扱う(行ごとに number の `min` / `max` が付きうるため)。
- Solid 版: 編集中のエディタは `editingEditor` の memo(編集の位置が一瞬行の無い所を指す間は同じ編集の最後のエディタのまま = エディタの種類を変えない)。チェックボックスのセルは `editorForRow` のある列だけ行ごとの memo + `Show`(行を使い回すので、行の中身が替わると描き方も替わる)。

## 検証

| 段 | 確かめたこと |
| --- | --- |
| 1 | core `logic/columnEditor.test.ts`(12。入口・パーサ・確定・開いたときの文字・検査・label・IME・検索・フィルハンドル)、React 版 `SpreadsheetGrid.editorForRow.integration.test.tsx`(6)、Solid 版 `parity/editorForRow.parity.test.tsx`(3。行の種類を入れ替えたときの描き直しを含む)、`type-tests/src/editors.tsx` / `type-tests/solid/src/editors.tsx` |