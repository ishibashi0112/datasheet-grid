# 検索と置換・書式つきコピー(1.12.0)

2026-12-03 開始。次に足す 7 つの機能(1.10.0〜1.13.0)の 3 つ目の版。仕様は引き継ぎの Claude Doc「次に足す 7 つの機能の引き継ぎ仕様」の 1.12.0 の節で、ユーザーの判断は「全ておすすめで良い」(2026-12-02)。1.11.0 と同じスレッドで、1.11.0 の公開の後にカードで「このスレッドで始める」(2026-12-03)。

作る前に見た目をユーザーに見せる(ユーザー「見た目は、一度確認させてくださいね」)。プレビュー https://claude.ai/artifact/WX2pDyJmGpqT8Uet3oBM4S 、写し `/mnt/project-files/replace-copy-1.12.0/preview.html`(1.11.0 の実物のグリッドに試作の置換のバーと書式つきコピーを載せたもの。選ぶ所 A〜E)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 0 | 見た目のプレビュー(選ぶ所 A〜E)をユーザーに見せる | 済み(2026-12-03 にカードで「おすすめの 5 つで作る」) |
| 1 | 置換(core `logic/findReplace`・`findController`・`Ctrl+H`・React 版と Solid 版のバー・ハンドル `openFind({ replace: true })` / `replaceNext` / `replaceAll`・`/lite` の `findReplaceFeature`・文言) | 済み(core `logic/findReplace`(1 つのセルの決まり)・`controllers/findReplaceController`(置換の段の状態・置換・すべて置換・範囲)・`findController` の `scope` / `continueAfter`・`keyboardController` の `Ctrl+H`・`gridApi`。React 版 `view/GridFindReplace`・Solid 版の同じ部品、両版を比べるテスト `parity/findReplace`。API リファレンスと CHANGELOG。ガイドとデモは段 3) |
| 2 | 書式つきコピー(core `logic/clipboardHtml`・text/plain と text/html の両方を書く・`execCommand('copy')` の道・`copyHeaders`・切り取り・`/lite` の `richCopyFeature`) | 済み(core `logic/clipboardHtml`(表を組む・色を読む・両方の形で書く)・`utils/clipboard` の見出しの形と `copyTextViaExecCommand(text, html)`・`clipboardController` の `copyHeaders` / `richCopy`。React 版・Solid 版の `features/richCopy`、両版を比べるテスト `parity/richCopy`) |
| 3 | ドキュメント(ガイド・API リファレンス・Skill・README・CHANGELOG)・サイトのデモとプレイグラウンド | 済み(ガイド `guides/find` の置換の節と新しい `guides/rich-copy`、デモ `FindReplaceDemo` / `RichCopyDemo`、プレイグラウンドの 3 つのトグル。サイトのビルドは段 6) |
| 4 | 実ブラウザのハーネス(React 版・Solid 版 × Chromium / Firefox / WebKitGTK)と `audit:test` 全体 | まだ |
| 5 | 別視点のレビュー 2 回・実アプリ 6 本の点検(`audit/dogfood/2026-12-03-replace-rich-copy/`) | まだ |
| 6 | 大きさ(上限は実測 + 0.5KB をユーザーに聞く)・全ゲート・サイトのビルド・PR | まだ |

## 決まったこと(引き継ぎの仕様)

| 場面 | 決まり |
| --- | --- |
| 置換の書き方 | `find={{ replace: true }}`。`find` だけなら今の検索だけ。ハンドル `openFind({ replace: true })` / `replaceNext(text)` / `replaceAll(text)`(戻り値 `{ replaced, skipped }`) |
| 置換のキー | `Ctrl+H`(Mac も `Ctrl+H`)。`replace: true`・`shortcut` が false でない・フォーカスが表にあるときだけ取る。置換後の欄の `Enter` で今の当たりのセルを置換して次へ |
| 置換するセル | 文字の列(値が文字で、画面の文字が値と同じ)/ 選択の列(名前を置き換え、結果が候補の名前か値のときだけ書く。`allowFreeText` の列は文字を書く)。数値・日付・時刻・日時・チェックボックス・自作のエディタ・複数選択の列、`valueFormatter` で文字が値と違うセル、計算の列、変更できないセル(`readOnly` / `editable: false` / `canEditCell`)、`validate` の `'reject'` で断られる値は飛ばす。ラベル行・グループ行・合計行・固定行・入力行は検索と同じく対象外 |
| 置き換え方 | 1 つのセルの当たりはすべて置き換える(実装しながら決める点の決まり)。大文字と小文字は `caseSensitive` に従う。正規表現は使わない |
| すべて置換 | 1 回の変更(`onRowsChange` 1 回・元に戻す 1 回)。検索の上限(10,000)に関係なく全部の行を時間で分けて調べ、その間はボタンを止める。結果は「12 件を置換、3 件は変更できないため飛ばしました」の形 |
| 出さない所 | serverSide の表(開発時に警告)・読み取り専用の表は置換の欄を出さない |
| タッチ | キーの無い端末向けに、ボタンから `openFind({ replace: true })` を呼ぶ書き方をガイドに書く |
| 書式つきコピーの書き方 | `copyFormat: 'text' \| 'rich'`(既定 `'text'`)・`copyHeaders`(既定 false。列のグループの段も入る。`'text'` でも効く) |
| コピーの中身 | text/plain は今の TSV のまま。text/html は inline の style の `<table>`(罫線・数値と日付の寄せ・colorScale とチップの色・見出しの太字と地の色)。`renderCell` の列は文字(`valueFormatter` か `String(value)`)、データバーは文字だけ。行と列は今のコピーと同じ(合成列なし・`isRowExportable`)。切り取りも rich なら HTML を書く。貼り戻しは文字を読む |
| 色 | コピーした時点で計算し、背景と文字の色を両方書く。表の地と文字の色は書かない。文字の列は `mso-number-format:"\@"`(本物の Excel で確かめる) |
| 書き方の道 | `navigator.clipboard.write` + `ClipboardItem`。無いブラウザ(Firefox 121 など)のために copy イベントの `clipboardData.setData` と `execCommand('copy')` の道も |
| 多いとき | 20,000 セルを超えると文字だけ(実装しながら決める点の決まり)。セルの文字は HTML のエスケープ |
| `/lite` | `findReplaceFeature`(キー `findReplace`。`find` も要る)・`richCopyFeature`(キー `richCopy`)。`copyHeaders` の文字の部分は本体 |
| 見た目(プレビューの 5 つ) | おすすめの 5 つ(2026-12-03 カードでユーザー): A 置換の欄は今の検索バー(右上に浮く)に段を足す(▸ で開け閉め。`Ctrl+F` は閉じた形、`Ctrl+H` は開いた形)/ B「選んだ範囲だけ」は入れたときの選択の範囲を薄く塗り、件数・印・↑↓・置換をその中だけに / C 変えられないセルの当たりも同じ印(すべて置換の後に残った当たりが飛ばしたセル)/ D 書式つきはグリッドに近く(すべてのセルに罫線・見出しに地の色)/ E ダークの表からコピーしてもライトのときの色で書く |
| 確かめ | ハーネスは Chromium で `navigator.clipboard.read()`、Firefox と WebKit は contenteditable へ貼る。本物の Excel・Google スプレッドシート・Outlook・Gmail はユーザーにサイトのプレビューで |

## 実装しながら決めたこと(書式つきのコピー)

| 場面 | 決まり |
| --- | --- |
| 切り取りと見出し | `copyHeaders` でも切り取りには見出しを入れない(貼ると見出しが値になり、元は空になるため)。書式つきの表は切り取りでも書く |
| 同じ表へ貼り直す | `copyHeaders` のコピーを、コピーした時点の見え方のまま(点線が生きている間)このグリッドへ貼るときは、先頭の見出しの行を飛ばす(コピーと貼り付けで表の中の値を写すときに見出しが入らない)。ほかの表・見え方が変わった後は見出しも値 |
| 見出しの段 | コピーする列に掛かるグループが無い段は入れない(入れ子のグループは上から詰まるので、空になるのは下の段だけ)。グループに入らない列の名前は上の段から伸ばす(画面と同じ。書式つきの表は `rowspan`) |
| セルの文字 | 書式つきの表は画面と同じ文字(`logic/cellText` の `formatCellText`。チップの `label` があればそれ)。TSV は今までどおりの値 |
| 色 | チップがあればチップの色、無ければカラースケールの背景(1 つのセルに地は 1 つ)。色は `color-mix(in srgb, X, X)` を通して sRGB で読み(oklch のデザインシステムの色も `#rrggbb` に)、透ける色は白い地に重ねる |
| ダークの表 | 表のセルの地(`--ssg-cell-bg`)が暗いときは、style.css のライトの既定値(`LIGHT_COPY_TOKENS`。テストが style.css と比べる)で読む。デザインシステムのテーマのダークでも組み込みのライトの色になる |
| 文字の列 | 値が数・真偽・Date でなく、エディタが数値・日付・時刻・日時・チェックボックスでないセルに `mso-number-format:"\@"` |
| 条件付き書式の機能が無い | `/lite` で `conditionalFormatFeature` が無いときは色もチップの名前も書かない(画面と同じ素の表示) |