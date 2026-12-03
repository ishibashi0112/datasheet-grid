# エディタ(1.11.0)

2026-12-02 開始。次に足す 7 つの機能(1.10.0〜1.13.0)の 2 つ目の版。仕様は引き継ぎの Claude Doc「次に足す 7 つの機能の引き継ぎ仕様」の 1.11.0 の節で、ユーザーの判断は「全ておすすめで良い」(2026-12-02)。1.10.0 と同じスレッドで、1.10.0 の公開の後に始めた(ユーザー「その間に進んでも良い」)。

作る前に時刻・日時・カレンダーの日付の見た目をユーザーに見せた(ユーザーの依頼。プレビュー https://claude.ai/artifact/UBFE23USc3kr1BaWC1ftGg 、写し `/mnt/project-files/editors-1.11.0/preview.html`。1.10.0 の実物のグリッドに試作のエディタを載せたもの)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 1 | 行ごとのエディタ `editorForRow`(core の入口 `logic/columnEditor`・editor を読んでいた所をすべて通す・React 版・Solid 版・テスト・型のテスト・API リファレンス) | 済み(0a1d447) |
| 2 | 時刻 `time`・日時 `datetime`・カレンダーの日付 `date` の `picker: 'calendar'`(読み方・キー・カレンダーは遅れて読む部品・タッチはブラウザの入力欄・時刻の一覧 `picker: 'list'`・日時の時刻の入力欄 `timeInput`・`/lite` の `dateTimeEditorsFeature`) | 済み(37f6349) |
| 3 | 複数選択 `select` の `multiple`(値は文字列の配列・チップ・コピーと貼り付けの区切り・列フィルター・`/lite` の `multiSelectFeature`) | 済み(dd58900) |
| 4 | ドキュメント(ガイド・Skill・README・CHANGELOG)・サイトのデモとプレイグラウンド・`docs/next-major.md`(日付の既定をカレンダーにするのは 2.0 の候補) | 済み(このコミット) |
| 5 | 実ブラウザのハーネス `t-editors.mjs`(React 版・Solid 版 × Chromium / Firefox / WebKitGTK)と `audit:test` 全体 | 済み(0a8273d。`audit:test` 全体は React 版・Solid 版とも Chromium 1,359 / 1,359。Solid 版の 5 本は 1 回目にページの準備の前に読んで落ち、1 本ずつ回し直して通った = レビューを並べて回していた負荷) |
| 6 | 別視点のレビュー 2 回・実アプリ 6 本の点検(`audit/dogfood/2026-12-02-editors/`) | 済み(レビュー 2 系統の修正は b25ae36。実アプリ 6 本の点検と修正はこのコミット。下の「別視点のレビュー」「実アプリ 6 本の点検」) |
| 7 | 大きさ(上限は実測 + 0.5KB をユーザーに聞く)・全ゲート・サイトのビルド・PR | 済み(195e8d7。PR #93 を 2026-12-03 にマージ = 99c7bdb。上限は 2026-12-03 にカードでユーザーの OK): 実測は full 206.87 / lite 107.32 / standard 133.12 / solid-full 226.40 / solid-lite 114.79 / solid-standard 144.41KB(ai / solid-ai は不変)。上限は実測 + 0.5KB(切り上げ)= 207.4 / 107.9 / 133.7 / 227.0 / 115.3 / 144.9KB(2026-12-03 にカードでユーザーの OK)。ドキュメントの大きさの数字(ED2-04)を直した。tsc・eslint・vp test(3,494)・Solid 版(484・SSR 13)・build:lib・size・types(21 通り)・examples(4)・サイトのビルドは通過 |

## 決まったこと

| 場面 | 決まり |
| --- | --- |
| 行ごとのエディタの書き方 | 列の `editorForRow?: (row) => GridColumnEditor \| undefined`(2026-12-02 カードでユーザーが選んだ)。返したエディタが `editor` に勝ち、`undefined` は `editor`。引き継ぎの案 `editor: (row) => ...` は、`editor` の型を広げると `column.editor?.type` を読む利用側のコードが型エラーになる(このリポジトリのテストでも 1 か所出た)ので採らなかった |
| 行の無い所 | 列の `editor`(列フィルターの `filterType: 'auto'` の推定・条件の要約の select の名前・`/ai` の条件・`focusNewRow()` の列・開発時の警告) |
| 見た目(プレビューの 3 つ) | おすすめの 3 つ(2026-12-02 ユーザー): カレンダーは開いたら出す / 時刻は打つだけ / 日時の時刻は入力欄で打つ |
| 足すオプション(ユーザーの依頼) | 時刻 `{ type: 'time', picker: 'list' }` = 入力欄の下に時刻の一覧(間隔は `step` 分、既定 15。↑↓ の幅と同じ値)/ 日時 `{ type: 'datetime', timeInput: true }` = カレンダーの下に時刻の入力欄。どちらも書かなければ出ない |
| 複数選択(引き継ぎの「おすすめ」) | 値は候補の value の `string[]`(空は `[]`、null / undefined は `[]` と同じ)・並びは候補の順 / エディタは 1.7.0 の検索できる選択エディタの続きで、候補にチェック・Space で選ぶ・Enter で確定・Esc で取り消し・候補を押すと印が切り替わるだけ / セルはチップ(切れるときは全部の名前をツールチップ)/ コピー・CSV・エクスポート・検索・グローバルフィルターは「、」(英語は「, 」。`multiSelectSeparator`)でつないだ文字、貼り付けは区切りで分ける / 列フィルターは「どれかを含む」/ 何も変えない確定・変更の追跡・変更のハイライトは中身で比べる / この版では `allowFreeText`・`fillRow`・上限・値ごとの行のグループ化は無し(開発時に警告)/ `/lite` の `multiSelectFeature` |
| 複数選択の細かな決まり(引き継ぎの表) | 検索のある列の Space は ↑ ↓ でハイライトを動かした後だけ印の切り替え、それ以外は文字(「Enter で印、Tab で確定」の案は採らなかった)/ フォーカスが外れたら確定(選びかけがあるため)/ チップは既定の 1 色(トークン) |
| プレビューで使った細かな決まり | ↑ = 後(翌日 / 15 分後。ブラウザの数値の上下と同じ)、↓ = 前(時刻の一覧を出す列だけは一覧の向きで ↓ = 一覧の下 = 後。段 5 のハーネスを書いていて、↓ でハイライトが一覧の上へ動くのに気付いて直した。WAI-ARIA の listbox の ↓ = 次の候補とも合う)。↑↓ は `step` の倍数へそろえる。日時のセルで時刻だけ打つと日付はセルのまま(空なら今日)。読めない文字の知らせはカレンダーの中に出す |

## 設計(実装のときの判断)

- 行ごとのエディタの入口は core `logic/columnEditor`: `resolveColumnEditor(column, row)`(`editorForRow` → `editor`)、`resolveStaticColumnEditor(column)`(行の無い所 = `editor`)、`hasRowEditor(column)`、`mayHaveEditorType(column, type)`(行を読む前の早い判定。`editorForRow` のある列は true)。
- 型を広げて tsc に読んでいる所をすべて出させてから、読む所を入口へ移した(編集の開始 `editController` / `cellCommands` / `keyboardController`、既定のパーサと確定 `editorValues`、組み込みの検査 `validation`、select の label `selectLabels`、フィルハンドル `fillHandle`(元の範囲の最後の行で決める)、検索の対象 `find` / `findController`、`imeInput`、`Ctrl+;` `excelShortcutCommands`、変更の追跡の説明 `changeTracking`、`selectFillRow`、`rowDragTarget`、React 版の `GridShell` / `GridPinnedRows`、Solid 版の `SpreadsheetGrid` / `GridPinnedRows`)。その後に型を元へ戻し、別の項目 `editorForRow` にした。
- 押したセルが custom エディタかの判定(`pointerInteractionsController`)は行のモデルを持たないので、`editorForRow` のある列は custom になりうる列として扱う(組み込みのエディタは入力欄がセルを覆うので、セルの中を押すことは無い)。
- 入力行のチェックボックスの判定と `Ctrl+;` は、`editorForRow` のある列だけ下書きの行を作ってから決める(無い列は今までどおり行を作らない)。
- `hasCellValidation` は `editorForRow` のある列を検査のある列として扱う(行ごとに number の `min` / `max` が付きうるため)。
- Solid 版: 編集中のエディタは `editingEditor` の memo(編集の位置が一瞬行の無い所を指す間は同じ編集の最後のエディタのまま = エディタの種類を変えない)。チェックボックスのセルは `editorForRow` のある列だけ行ごとの memo + `Show`(行を使い回すので、行の中身が替わると描き方も替わる)。

- 時刻・日時の値の読み方は core `logic/dateTimeValues`(本体。既定のパーサ・`strict`・セルとコピーの文字。貼り付けでは数字だけの「930」「1205」を読まない)、エディタに打った文字の読み方(「930」「12/5」「1205」「午後3時」。貼り付けより広い)は `logic/dateTimeEditor`(機能だけ)。セルの文字は `logic/cellText` の `formatCellText`(datetime は T を空白に)を、セル・コピー・CSV・検索・グループ行・列の自動調整・変化の印・フィルハンドルのツールチップで共用。
- エディタの状態とキーは core `controllers/dateTimeEditorController`(React 版・Solid 版で共通)。打っていなければ確定は今の値(書かない)、読めない文字は知らせを出して編集を続け、フォーカスが外れたら取り消し。`↑` / `↓` は date は 1 日、time は `step` 分(刻みへそろえる・日をまたいで回る)、datetime はセルの入力欄が 1 日・時刻の入力欄が `step` 分。カレンダーの日は date なら確定、datetime なら日付だけ変えて続ける(時刻は今の時刻 → 打った時刻 → セルの時刻 → `defaultTime` の順)。
- カレンダーは遅れて読む部品(`view/DateEditorCalendar`。`lazyPopups` の `dateEditorCalendarModule`、`preloadGridPopups()` にも入れた)。見た目は列フィルターの日付のカレンダーと同じ `.ssg-dp-*` と文言 `calendar*`。ポップアップは select と同じ `.ssg-select-editor-popover`(グリッドのポップアップとして Escape・入力行の外の判定・`popupContainer`・トークンの写しが効く)で、カレンダーは描いた大きさを測って置く(core `placeDateTimePopup`。下に入らなければ上、どちらも入らなければ画面の中へ寄せる)。時刻の一覧は select と同じ置き方と見えている分だけ描く仕組み。
- 機能が無いとき: `picker: 'calendar'` の date は今までの date エディタ(ブラウザの日付の入力欄)、time / datetime は text エディタ(datetime の開いたときの文字は T のまま = 確定で値が変わらない)。開発時の警告は `dateTimeEditors`。
- タッチが主の端末(`pointer: coarse`)は、値から開いたときだけブラウザの入力欄(date は今までの date エディタ、time / datetime は `type="time"` / `"datetime-local"`)。
- 列フィルターの `filterType: 'auto'`: datetime は `dateSet`(日ごと)。time は推定に任せる(clientSide は値の一覧)。`Ctrl+;` は time の列に書かない。
- Solid 版: スナップショットは signal へ写し、イベントの中ではコントローラから読む(検索できる選択エディタと同じ)。確定 / 取り消し / 一括入力 / 知らせの文言はコントローラの `setHandlers` に getter で渡す(呼んだときの props を読む)。カレンダーは描いてから測るので、ポップアップは読み込んだら見えない状態で出し、`createEffect` で測る。React はポータルの中の pointerdown をシェルへ伝えて `data-ssg-pointer` を付ける(Solid は付けない。今までの select と同じ差で、比べるテストでは pointerdown を送らない)。

- 複数選択の値の扱いは core `logic/multiSelect`(本体。値の形 `toMultiSelectValues`・並び `orderMultiSelectValues`・中身の比較 `isSameMultiSelectValue` / `isSameCellValue`・文字 `formatMultiSelectText`・貼り付け `parseMultiSelectText`(区切りは `multiSelectSeparator` と「、」「,」「，」。文字全体が名前と同じならその候補)・列フィルターの照合のキー `toFilterMembershipKeys`・グローバルフィルターの列 `toGlobalFilterColumns`)。セルの文字 `formatCellText` とコピーの `formatCellClipboardText` に区切りを渡し、セル・コピー・CSV・エクスポート・検索(`findController` の `multiSelectSeparator`)・固定行・ツリーの名前で共用。区切りを渡していない所(フィルハンドルのツールチップ・行ドラッグの名前・行のグループの名前・変更の追跡の説明)は既定の「、」。
- 列フィルター: 値の一覧(set)は値ごとに集め(`collectSelectOptions` の `multiOptions` = 候補の順、(空白)は最後)、「どれかを含む」(除くも同じ考え方で、外していない値をどれか含む行を残す = 外した値だけの行を除く。段 6 のレビュー EA-6 で文書をコードに合わせた)。select の条件はその値を含む行。文字の条件は値ごとの名前と値で比べる(段 6 の EB-3)。グローバルフィルターは名前と値を値ごとに見る(境目をまたがない)。
- 何も変えない確定は `isUnchangedEditorCommit` が中身で比べる。変更の追跡(`isUnsavedCell`)と変更のハイライト(`changeHighlightController`)も `isSameCellValue`。入力行の空の判定と元の値との比較は `[]` を空とみなす。選択範囲の集計は `[]` を空のセルに数える。
- エディタの状態とキーは core `controllers/multiSelectEditorController`(React 版・Solid 版で共通)。印を変えていなければ確定は開いたときの値(書かない)。検索の無い列は箱(`tabIndex=0`)、ある列はチップの後ろの入力欄が combobox。一覧は検索できる選択エディタと同じポータル(`.ssg-select-editor-popover--multi`)で、見えている分だけ描き、下に操作の案内の 1 行(`multiSelectHint`)。`Ctrl` / `⌘+Enter` は一括入力へ `valueToCommit()` を渡す。編集していた行が表から外れたときの `flush` は印を変えていたときだけ書く。
- セルのチップは機能があって `valueFormatter` が無い列だけ(React 版 `view/GridMultiSelectChips`・Solid 版も同じ形)。検索のヒットの印はチップごとに分ける(`splitRangesByChips`)。チップの並びに `data-ssg-tooltip-overflow`(切れているときだけ全部の名前)。ツールチップのコントローラは、切れていない overflow マーカーの中では外側の対象を探すようにした(ツリーデータの木の列の名前の上でセルのメモの文言が出なかった 1.9.0 からの不具合も直る)。
- 列の自動調整は、複数選択の列をチップの幅で測る(DOM の計測でチップの要素を作る・canvas の見積もりはチップの枠と間の幅を足す)。
- 機能が無いとき: エディタは text エディタ(開いたときの文字は値を「,」でつないだもの = 確定で値が変わらない。確定した文字は既定のパーサが区切りで分ける)、セルは名前をつないだ文字。開発時の警告は `multiSelect`。`allowFreeText` / `fillRow` / `rowGroup` の警告は機能の有無に関係なく出す(`describeMultiSelectColumnProblems`。グリッド 1 つにつき id ごとに 1 回)。
- 大きさ: `/lite` の機能なしが +1.2KB(本体の値の扱い・コピー・貼り付け・フィルター・ツールチップ・自動調整の配線)、`multiSelectFeature` は React 版 +5.2KB・Solid 版 +5.7KB(エディタの部品とコントローラ)。

## 別視点のレビュー(段 6)

2 系統を並べて回した。A = コードを読んで単体テストで確かめる(EA-*)、B = React 版と Solid 版を実ブラウザで操作する(EB-*。Chromium・Firefox 161・WebKitGTK 2.52)。B は途中から A の修正の入った作業ツリーで確かめ直したので、A と同じものは B の番号を括弧に書く。React 版と Solid 版の結果はどの操作でも同じだった(どれも core の処理)。

| ID | 重さ | 所見 | 対応 |
| --- | --- | --- | --- |
| EA-1(EB-2) | 高 | フィルハンドルで time / datetime の列を引くと末尾の数字の規則で `09:60` `09:90` を書き、1 つの時刻は 1 分ずつ増えた | 直した: core `logic/fillSeries` の `valueKind`(time は 1 つなら 1 時間ずつ・2 つ以上は分の直線で 0:00〜23:59 を回る、datetime は 1 つなら 1 日ずつ・時刻がそろえば日付の規則・ほかは分の直線、読めない文字はコピー)。`logic/fillHandle` が列(左右は元の列がすべて同じ種類のとき)のエディタで渡す |
| EA-2 | 中 | 日時の時刻の入力欄に読めない時刻(`25:00`)が残っていても、前に読めた時刻のまま知らせを出さずに確定した | 直した: `dateTimeEditorController` の確定は時刻の入力欄も読む(空の入力欄は入力欄の時刻のまま) |
| EA-3(EB-6) | 中 | 名前や値に区切りの入った候補(「A、B 両方」)を含む値をコピーして貼り直すと、別の 2 つの値になった | 直した: `logic/multiSelect` の `parseMultiSelectText` は、続く文字を元の区切りでつないだものが候補に当たれば 1 つにする(長いものから。区切りを含む候補が無ければ今までと同じ) |
| EA-4(EB-1) | 中(B は高) | 日時に `Dec 5, 2026 9:30 AM` / `2026-12-05 09:30:15` などを打つと、日付だけ読んで時刻を黙って落とした(`T00:00` で保存) | 直した: `logic/dateTimeEditor` の `readTypedDateTime` は時刻の印があれば後ろの空白から分けて読み、読めなければ読めない文字(知らせ) |
| EA-5 | 低 | 日時の時刻の入力欄で 23:45 から `↑` を押すと同じ日の 00:00 | 直した: 0 時をまたいだら日付も動かす(`shiftTimeStep` の `dayShift`) |
| EA-6 | 低 | 複数選択の値の一覧の「除く」の書き方がコードと逆 | 文書をコードに合わせた(外していない値をどれか含む行を残す。「含む」と同じ考え方) |
| EA-7 | 低 | 貼り付けは「名前を先に見る」と書いていたが、コードは値が先(`clipboard: 'label'` の列は名前が先) | 文書をコードに合わせた |
| EA-8 | 低 | 1440 を割り切らない `step`(25)で 0 時をまたぐと、一覧に無い時刻(00:10)になった | 直した: 回るときは一覧の端(00:00 / 最後の刻み)へ |
| EA-9 | 低 | フィルハンドルのコピー・`Ctrl+D`・`Ctrl+Enter` の一括入力で、複数選択の配列を行どうしで共有した | 直した: 行ごとに写す(`createFillLineValues` と `excelShortcutCommands` の `freshCellValue`) |
| EA-10 | 低 | datetime の列の日付だけの値は、セルに `00:00` で出し、開いて確定すると `defaultTime` になった | 直した: セルの文字も列の `defaultTime`(`formatDateTimeText` の 2 つ目の引数) |
| EA-11 | 低(推測) | 複数選択の列を `rowGroup` にすると `[]` が「(空白)」に入らず、名前は値を「,」でつないだ文字 | 直した: `[]` は「(空白)」、ほかは要素の並びで分け、名前はセルと同じ文字(`logic/grouping`)。実アプリの点検 ED6-01 で、並びではなく値の集まりで分けるように変えた |
| EA の要望 | — | カレンダーの中を矢印で動けないこと・`editorForRow` だけで候補を決める列の値の一覧が値になること・`options` を描くたびに作り直さないこと、を書く | 文書に書いた |
| EB-3 | 中 | 複数選択の列の `filterType: 'auto'`(textSet)と `'text'` の文字の条件が、値を「,」でつないだ文字と比べていて「TypeScript を含む」が 0 件 | 直した: 値ごとの名前と値で比べ、どれかが当たれば残す(空白は何も選んでいない行。`resolveMultiSelectConditionTexts`) |
| EB-4 | 中 | 複数選択の `validate` の reject の文が、セルの下の吹き出しに出て候補の一覧に隠れた | 直した: 一覧を出している間は一覧の下(操作の説明の所)に知らせ(`.ssg-multi-select-hint--error`、`role="alert"`)。一覧が隠れているときだけ吹き出し。React 版・Solid 版 |
| EB-5 | 中 | グローバルフィルターで日時の画面の文字(`2026-12-02 09:30`)が当たらない | 直した: datetime の列(`valueFormatter` の無い列)は値と画面の文字のどちらでも当たる(`toGlobalFilterColumns`) |
| EB-7 | 中(まれ) | `editorForRow` の列で編集の間に外から行の種類が変わると、別の種類のエディタで確定して値が変わった(数の 40 が checkbox の `false`) | 直した: core `editController` が編集を始めたときのエディタの種類を控え、替わったら取り消す |
| EB-8 | 低 | 「検索とグローバルフィルターは名前と値に当たる」と書いていたが、セル内検索は名前だけ | 文書をコードに合わせた |
| EB-9 | 低 | `loadOptions` で取った名前はエディタのチップだけで、セルのチップは値の文字 | 文書に書いた(セルのチップ・コピー・検索は `options` の名前) |
| EB-10 | 低(見た目) | 狭い列で操作の説明が切れる・エディタの中で幅を超えたチップが切れる(検索のある列では入力欄の前で切れて重なって見える) | 一部: 説明に `title`、説明を空にしたときは行を出さない(書いたとおりに)。チップの切れ方は見送り(セルの高さの中に収める今の形のまま。数で出すなどは要望として残す) |
| EB-11 | — | `fillHandle` + `selectCell` で React の「`NaN` は top に使えない」の警告 | 直さない: レビューのスクリプトが `selectCell({ row, col })` と渡していた(引数は `(viewRowIndex, colIndex)` で、型で止まる) |
| EB の要望 | — | 「9時半」を読む・複数選択の並べ替えを名前の順で・カレンダーの月を `PageUp` / `PageDown` で・名前の貼り付けで大文字小文字を区別しない | 「9時半」は入れた(エディタの打った文字)。名前の順の並べ替えは実アプリの点検(ED3-09)で入れた。ほかは見送り(要望として残す) |

足したテスト: core の単体(`fillSeries` / `fillHandle` / `dateTimeEditor` / `dateTimeEditorController` / `multiSelect` / `grouping`)、React 版の結合(`excelShortcuts` の配列・`editorForRow` の種類の替わり・`multiSelect` の知らせ)、ハーネス `t-editors.mjs` に 5 項目(68 項目。React 版・Solid 版とも Chromium 68 / 68)。

## 実アプリ 6 本の点検(段 6b)

候補の版を `pnpm pack` した 3 つの tarball で、6 本のアプリを新しく作って確かめた(アプリのソースは `audit/dogfood/2026-12-02-editors/`)。ED1 = シフトと勤怠(Mantine・時刻 / 日時 / カレンダー)、ED2 = 経費と案件(Next.js + `/lite` + 英語 + スマホの幅)、ED3 = 課題の一覧(大きな表・複数選択・速さ)、ED4 = 設定の一覧(React 18・キーボードだけ・読み上げ・IME・ダイアログ・`editorForRow`)、ED5 = 会議室の予約(Solid 版・signal と store)、ED6 = 1.10.0 からの上げ(新しい機能を使わずに上げても何も変わらないか)と組み合わせ。高は無し、中は 10 件(重なりを除くと 7 件。すべて直した)。ED6 では、新しい機能を使わずに 1.10.0 から上げたとき、DOM・通知・`getChanges()`・送る値・CSV・スクリーンショット(ピクセル単位)が同じだった(JS の大きさだけが増えた)。

| ID | 重さ | 所見 | 対応 |
| --- | --- | --- | --- |
| ED4-01(ED5-02) | 中 | `editorForRow` の列で、フィルハンドル・`Ctrl+D` / `Ctrl+R`・エディタの `Ctrl+Enter` が、写す先の行のエディタの種類に関係なく元の値をそのまま書いた(数値の行の 12 がチェックボックスの行へ、日時の文字が複数選択の行へ) | 直した: core `logic/cellValueTransfer` の `transferCellValue`。写す元と写す先の種類が違えば、貼り付けと同じ文字にしてから写す先の行のパーサで読む(どちらの列にも `editorForRow` が無ければ今までどおり値のまま) |
| ED1-01(ED2-03・ED3-04) | 中 | 日時の列へ `12/5/2026 9:30`(月 / 日 / 年)を貼っても読まなかった(date の列は読んでいた) | 直した: `logic/dateTimeValues` の日付の部分に月 / 日 / 年(年は 4 桁か 2 桁) |
| ED2-01 | 中 | 検索の無い複数選択で、`Space` で印を付けた後に打った文字が前の文字の続きとして探された(`a` `Space` `b` で `ab` を探して外れる) | 直した: 矢印キーと `Space` で打った文字を忘れる |
| ED4-02 | 中(使いにくさ) | 検索のある複数選択で、打って `Enter` を押すとハイライトの候補を足さずに確定した | 直した: 打った文字があり、ハイライトの候補がまだ選ばれていなければ、`Enter` はその候補を足して打った文字を消す(閉じない)。操作の説明に文言のキー `multiSelectSearchHint` を足した |
| ED3-01(ED6-03) | 中 | 幅に収まらない複数選択のセルでは、ツールチップが名前だけで、入力エラー・メモ・未保存の文が見えなかった | 直した: `tooltipController` は、切れたチップの並びより、同じセルの中の `data-ssg-tooltip` を持つ祖先(エラー → メモ → 未保存の文)を先に見る |
| ED5-01 | 中(前の版から) | 表の右の余白を押した後は、セルを押して `Ctrl+V` を押しても貼り付けられなかった(Chromium は文書のキャレットを最後の列の見出しの ⋮ に残し、貼り付けの発火元がそのボタンになる) | 直した: core `clipboardController` は、無視するかを発火元ではなくフォーカスのある要素で決める(フォーカスが無いときだけ発火元)。同じ報告の「最後の列のフィルハンドルの右半分が表の外にはみ出していて、そこを掴むとフィルが始まらない」は見送り(前の版から。見た目の判断が要る) |
| ED6-01 | 中 | 複数選択の値の並びが候補と違う行(サーバーから来た `['b', 'a']`)があると、`rowGroup` で同じ名前のグループが 2 つでき、並べ替えでも同じ中身の行が離れた | 直した: グループは値の集まりで分け(`logic/grouping`)、並べ替えは候補の順に並べた名前をつないだ文字で比べる(下の ED3-09) |
| ED3-09(ED2-10) | 低 | 複数選択の列の並べ替えが値のコードをつないだ文字の順で、画面からは読めない並びだった | 直した: `logic/sorting` の `decorateSortKeys` は、配列の値を候補の順の名前をつないだ文字にして比べる(`[]` は空 = 末尾) |
| ED6-02 | 低 | 固定行では複数選択のセルがチップにならず文字だった | 直した: React 版・Solid 版の `GridPinnedRows` が `multiSelect` の部品でチップを描く |
| ED6-05 | 低(1.7.0 から) | `installJsdomLayoutStubs()` のもとでは、select の一覧・複数選択の一覧・カレンダーが `visibility: hidden` のままで、`getByRole('listbox')` などで取れなかった | 直した: `utils/editorVisibleBounds` の `isEditorOutOfView` は、見えている帯の高さが 0 以下(すべての要素が同じ矩形)なら外れたとみなさない。ガイド testing に一覧・カレンダー・時刻の一覧の取り方を足した |
| ED5-03 | 低(Solid 版だけ・開発時だけ) | カレンダーを開いて打つ・日時で日を押すと、Solid の `UNSTABLE_LIST_IDENTITY` が出た | 直した: 日のボタンを位置で使い回す(`keyed={false}`)・年と月を値の memo に。`t-solid-diagnostics.mjs` にエディタの操作を足した(直す前の形では落ちることを確かめた) |
| ED1-03 | 低 | 日時のカレンダーで日を押した後に打つと、時刻の後ろに足された | 直した: 日を押したら時刻の部分を選ぶ(コントローラの `timeSelection`) |
| ED1-04 | 低 | 日時の時刻の入力欄の知らせが日時の例(「日時で入力してください」) | 直した: 時刻の入力欄が読めないときは `enterTime` の文 |
| ED2-02 | 低 | 未保存のツールチップの前の値が、英語でも「、」でつながり、`multiSelectSeparator` を見なかった | 直した |
| ED3-02 | 低 | セル内検索が値どうしの区切り(「、」)にも当たった | 直した: `logic/find` の `findRangesInCell` は名前ごとに探す |
| ED3-03 | 低 | 空の複数選択のセルで `Delete` を押すと書いた(`onRowsChange` と履歴) | 直した: 空の配列も空のセル |
| ED4-04 | 低(前の版から) | ハイコントラストで、カレンダー(列フィルターの日付のカレンダーも)の選んだ日・今日・月の外の日が見分けにくかった | 直した: 強調色・枠・薄い文字の色 |
| ED4-05 | 低 | ハイコントラストで複数選択のチップの枠の上下が切れた | 直した: 枠を内側に |
| ED4-10(ED3-07・ED5-07 の一部) | 低 | 細い列で複数選択の操作の説明が切れた | 直した: 折り返す |
| ED2-06 | 低 | `/lite` で機能が無いときの警告が、列のエディタの指定にも「prop … 何もしません」だった(実際は別のエディタで開く) | 直した: 列の指定はどう開くかを書く(`logic/featureWarnings` の `FALLBACK_PROPS`) |
| ED4-07・ED4-08(ED1-02・ED2-05・ED5-04・ED6-04)・ED4-09(ED1-05)・ED2-07・ED3-05・ED3-11・ED5-05・ED5-06 | 低(文書) | `imeDirectInput` の対象・フォーカスが外れたときの確定(読める文字は確定)・エディタの種類の一覧・複数選択の検索は `multiSelectFeature` だけで使える・日時で数字だけの `930` は日付・`loadOptions` の名前は `options` から・検索の無い複数選択は IME の確定を受けない・貼り付けで読まない日付と時刻の書き方 | 文書を直した |
| ED2-04(ED6-06) | 低(文書) | ドキュメントの大きさの数字が古い | 段 7 で上限と一緒に直す |
| ED4-03 | 低(前の版から) | `editorForRow` の行の select のセルが名前ではなく値 | 見送り(1 つ選ぶ select の名前はもともと `valueFormatter` で出す作り) |
| ED1-06 | 低(前の版から) | Mantine のフォントで列幅の自動調整の日付が切れる | 見送り |
| ED1-07 | 低(前の版から) | 候補に無い値の select で `Enter` が最初の候補を書く | 見送り |
| ED4-06 | 低 | axe のカレンダーの月の外の日のコントラスト・名前の不一致 | 見送り(列フィルターのカレンダーと同じ見た目) |
| ED2-11 | 低 | shadcn のダークで知らせのコントラストが 2.9:1 | 見送り(テーマの色) |
| ED2-08・ED3-06・ED5-07 | 低(要望) | エディタの中で幅を超えたチップが見えない(+N や折り返し) | 見送り(要望) |
| ED2-09・ED3-08・ED3-10・ED3-12・ED5-05 | 低(要望) | タッチの一覧の「完了」・ツールチップの名前の区切り・大文字小文字や全角の名前の貼り付け・型で組み合わせを止める・検索の無い列の IME | 見送り(要望) |
| ED1 の要望 | — | `Ctrl+Shift+;` で今の時刻・24:00 以降・時刻の一覧の `PageUp` / `PageDown` / `Home` / `End`・月の段の `Escape` | 見送り(要望) |

足したテスト: core の単体(`fillHandle` / `dateTimeEditor` / `dateTimeEditorController` / `multiSelectEditorController` / `changeTracking` / `tooltipController` / `find` / `clearCells` / `sorting` / `grouping` / `clipboardController` / `featureWarnings` / `editorVisibleBounds`)、React 版の結合(`excelShortcuts` の種類の違う行・`multiSelect` の固定行と jsdom の role・`dateTimeEditors` の role と名前)、Solid 版の比較(`multiSelect` の固定行と並べ替え)、ハーネス `t-editors.mjs` に 7 項目(75 項目。React 版・Solid 版とも Chromium 75 / 75、Firefox 161 と WebKitGTK 2.52 は 74 / 74 = タッチの 1 項目は CDP が要るので SKIP)と `t-solid-diagnostics.mjs` にエディタの操作。

## 検証

| 段 | 確かめたこと |
| --- | --- |
| 5 | `audit/harness/t-editors.mjs`(63 項目。`?s=basic&ed=1` = `shared.ts` の `withEditorColumns`)。React 版・Solid 版とも Chromium 63 / 63、Firefox 161(geckodriver)と WebKitGTK 2.52 は 62 / 62(タッチの 1 項目は CDP が要るので SKIP)。書いていて見つけた 1 つを直した: 時刻の一覧(`picker: 'list'`)で `↓` を押すとハイライトが一覧の上(前の時刻)へ動いていた → 一覧を出す列だけ `↓` = 一覧の下 = 後(core `dateTimeEditorController` の `list`。単体テストを 1 つ足し、結合テストの 1 つを直した) |
| 4 | ガイド 2 本(`guides/date-time-editors` / `guides/multi-select`)と `guides/editing` の「行ごとのエディタ」の節、デモ 3 つ(シフト表・チームのメンバー表・設定の表。どれも `theme="class"`)、プレイグラウンドのトグル 2 つ(時刻・日時・カレンダー / 複数選択)。サイトの本番ビルドが通り、追加・変更したページ(ガイド 4 本・API リファレンス 3 ページ)のリンク先のページと見出しの id がビルドした HTML にあることを確かめた。`next start` で 3 つのデモとプレイグラウンドを開き、ページの例外が無いこと(404 は手元に無い Vercel の解析のスクリプトだけ)、カレンダー・時刻・複数選択のエディタが開くことを見た。Skill / CSS の契約 / API リファレンスのページ / JSDoc のテストは通過、eslint 0 |
| 3 | core `logic/multiSelect.test.ts`(14。値の形・並び・比べ方・文字・貼り付け(英語の区切り・区切りの入った名前)・確定・列フィルター・グローバルフィルター・値の一覧・警告)と `controllers/multiSelectEditorController.test.ts`(18。印・Space・Enter / Tab / Escape・候補を押す・× と Backspace・検索のある列の Space・IME・blur・flush・loadOptions)、`tooltipController.test.ts` に 1、React 版 `SpreadsheetGrid.multiSelect.integration.test.tsx`(12)と `GridShell.features.integration.test.tsx` に 2(機能なし / それだけの構成。dateTimeEditors も)、Solid 版 `parity/multiSelect.parity.test.tsx`(4。検索の無い列・ある列・貼り付けと英語・機能なし)、`type-tests/src/editors.tsx` / `type-tests/solid/src/editors.tsx`。大きさ(段 3 の後の実測): full 204.55 / lite 106.75 / standard 132.34 / solid-full 224.06 / solid-lite 114.15 / solid-standard 143.57KB |
| 2 | core `logic/dateTimeEditor.test.ts`(13。値・パーサ・検査の文言・フィルターの推定・セルの文字・打った文字・開いたときの文字・step / ↑↓ / 一覧)と `controllers/dateTimeEditorController.test.ts`(15。確定・知らせ・↑↓・カレンダーの日 / 月 / 年・時刻の入力欄・一覧・blur・flush)、React 版 `SpreadsheetGrid.dateTimeEditors.integration.test.tsx`(8)、Solid 版 `parity/dateTimeEditors.parity.test.tsx`(4。カレンダーの段・読めない文字・時刻の一覧・日時の時刻の入力欄・機能なし)、`type-tests/src/editors.tsx` / `type-tests/solid/src/editors.tsx`、`types:check` 21 通り。大きさ(段 2 の後の実測): full 199.41 / lite 105.54 / standard 130.28 / solid-full 217.56 / solid-lite 112.35 / solid-standard 141.01KB(上限は段 7 でユーザーに聞く)。`/lite` の `dateTimeEditorsFeature` は React 版 +5.6KB(+ 遅延 3.2KB)・Solid 版 約 +6.1KB |
| 1 | core `logic/columnEditor.test.ts`(12。入口・パーサ・確定・開いたときの文字・検査・label・IME・検索・フィルハンドル)、React 版 `SpreadsheetGrid.editorForRow.integration.test.tsx`(6)、Solid 版 `parity/editorForRow.parity.test.tsx`(3。行の種類を入れ替えたときの描き直しを含む)、`type-tests/src/editors.tsx` / `type-tests/solid/src/editors.tsx` |