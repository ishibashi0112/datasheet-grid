# 検索できる選択エディタ(1.7.0)

2026-11-30 開始。ユーザーが次の機能の候補(「利用側が renderCell では自作できないもの」)から選んだ 3 つ(1.7.0 検索できる選択エディタ / 1.8.0 変更の追跡 / 1.9.0 ツリーデータ)の 1 つ目。仕様は引き継ぎの Claude Doc「次の機能の引き継ぎ」(プロジェクトのフォルダの `next-features/preview.html` の案)で、ユーザーは 11 の判断を「全ておすすめで良い」(2026-11-30)。実装の途中で聞いた 1 つ(fillRow で読み取り専用の列も埋めるか)は「読み取り専用の列も埋める」(2026-11-30)。

## 決まったこと

| 項目 | 決まった案 |
| --- | --- |
| 1. 入口 | select エディタの `search: true`(新しいエディタの種類は作らない)。`loadOptions` か `allowFreeText: true` があれば省略しても検索になる |
| 2. 見た目 | セルがそのまま入力欄になり、下に候補の一覧(下に余地が無ければ上) |
| 3. 開き方 | ダブルクリック / `Enter` / `F2` は全候補・今の値をハイライト・名前を全部選んだ入力欄。印字キーと IME の確定(`imeDirectInput`)はその文字で絞って開く |
| 4. 探し方 | label / `description` / `searchText` / value の部分一致。全角と半角・大文字と小文字・ひらがなとカタカナ・空白を区別しない |
| 5. 並び | 先頭が一致する候補を上、途中が一致する候補を下(それぞれの中は `options` の順)。一致した所を太字 |
| 6. ハイライト | 候補だけの列は絞った 1 件目。`allowFreeText` は付けない(`↓` で候補へ) |
| 7. 確定 | `Enter` / `Tab` でハイライトの候補。`allowFreeText` でハイライトが無ければ打った文字(列のパーサへ)。候補だけで 0 件の `Enter` は何もしない。`Escape` は取り消し。フォーカスが外れたら、候補だけは取り消し・`allowFreeText` は打った文字を確定 |
| 8. 一覧 | 見えている分だけ描く(28px、タッチが主の端末は 44px、8 行まで)。読み込み中・失敗と再試行・一致なしの知らせ |
| 9. `loadOptions` | 開いたときに 1 回、その後は打つたびに約 200ms 待って呼ぶ。前の要求は `signal` で中断、古い応答は捨てる、キャッシュはしない |
| 10. `fillRow` | 選んだ候補でほかの項目も同じ 1 回の編集で書く(`onRowsChange` 1 回 / `updateRows` 1 回 / 元に戻す 1 回)。読み取り専用の列の項目も書く(2026-11-30 のユーザー判断)。`reject` の検査に通らない項目は書かない。打った文字の確定・貼り付け・フィル・値が変わらない確定では呼ばない。検索の無い select でも効く |
| 11. 読み上げと `/lite` | combobox(`aria-autocomplete="list"`)/ listbox / option(`aria-setsize` / `aria-posinset`)。`/lite` の部品 `selectSearchFeature`(無ければ今までの select で開き、開発時に警告) |

## 設計(実装のときの判断)

- core `logic/selectSearch.ts`: 文字の寄せ(NFKC の後に小文字・カタカナをひらがな・空白を外す。元の文字の位置を覚えて太字の範囲を返す)、候補の寄せた文字は WeakMap に控える、`searchSelectOptions`(先頭一致 → 途中一致)と `markSelectSearchMatches`(`loadOptions` の結果は並びをそのまま)。
- core `controllers/searchSelectEditorController.ts`: エディタの状態(文字・ハイライト・一覧・読み込みの状態)とキー・`loadOptions` の要求(200ms のデバウンス、`AbortController`、要求の番号で古い応答を捨てる、読み込み中の `Enter` / `Tab` は待っている文字の要求をすぐ送って届いた 1 件目で確定)。React 版・Solid 版は描くだけ。`setHandlers` で確定・取り消し・`loadOptions` を毎回差し替える(React Compiler の lint で ref を useState の初期化に渡せないため)。
- core `logic/selectFillRow.ts` + `controllers/editController.ts`: `commitEdit(value, direction, option)` の `option` があれば `fillRow` を呼び、`reject` の列の項目を検査して落とし、選んだ値と一緒に 1 行へ重ねる(clientSide は `onRowsChange` 1 回、serverSide は同じ行の `ServerSideCellEditInput` を並べて `updateRows` 1 回)。検索の無い select も選んだ候補を確定へ渡す。
- `logic/imeInput.ts`: 検索の select の列も `imeDirectInput` の打ち始めにする。
- 一覧の幅の下限は 240px(名前の右に補足を出すため。今までの select は 180px のまま)。
- 読み上げ: listbox は候補が 1 件以上あるときだけ(空の listbox を axe が嫌う)。知らせの行は listbox の外で `role="status"` / `role="alert"`。
- Solid 版: 同じコントローラを `untrack` で作り、`onSettled` で付ける・購読する。属性は Solid の小文字(`tabindex` / `spellcheck="false"`)。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 0 | ベースライン(tsc 0 / eslint 0 / test 全緑) | 済み |
| 1 | core: 探し方・コントローラ・fillRow | 済み(テスト 46 本) |
| 2 | React 版: エディタ・機能の部品・警告 | 済み(結合テスト 16 本 + 機能なし / その機能だけの構成 3 本) |
| 3 | Solid 版 | 済み(比較テスト `src/parity/selectSearch.parity.test.tsx` 6 場面。React 版と同じ DOM と通知) |
| 4 | ドキュメント・CHANGELOG・サイト | 済み(API リファレンスの節・文言のキー・`/lite` の表・JSDoc の再生成・サイトの API ページの再生成、Skill(両版)、README、CHANGELOG の「未リリース」、ガイド `guides/select-search` とデモ、プレイグラウンドのトグル、編集 / キーボード / アクセシビリティ / トップに一言) |
| 4b | 大きさ | 1.6.0 → 今: full 162.76 → 166.70KB(+3.94。ほぼ全部が全部入りに入る検索の部品)、lite 93.50 → 94.19KB(+0.69。検索の無い select でも効く fillRow と IME の打ち始め)、standard 117.66 → 118.28KB、solid-full 179.14 → 183.96KB、solid-lite 100.18 → 100.72KB、solid-standard 128.21 → 128.75KB。`selectSearchFeature` は lite +4.0KB(Solid 版 +4.2KB)。レビューの修正の後は full 166.81 / solid-full 184.07KB(+0.11KB。lite / standard / solid-lite / solid-standard は不変)。上限は実測 + 0.5KB(切り上げ): full 167.4 / lite 94.7 / standard 118.8 / solid-full 184.6 / solid-lite 101.3 / solid-standard 129.3KB(版ごとのユーザーの OK が前提)。ドキュメントの数字(約 167 / 94 / 118KB、standard + serverSide 約 123KB、Solid 版 約 184 / 101 / 129KB)もそろえた。実アプリでの点検の修正の後は full 167.50 / lite 94.57 / standard 118.61 / solid-full 184.79 / solid-lite 101.11 / solid-standard 129.14KB(full +0.69 / solid-full +0.72KB。`selectSearchFeature` は lite +4.4KB・Solid 版 +4.6KB)で、上限を超えた full と solid-full だけ実測 + 0.5KB(切り上げ)= 168.0 / 185.3KB へ。ドキュメントの数字も約 168 / 95 / 119KB、standard + serverSide 約 124KB、Solid 版 約 185 / 101 / 129KB へ(Solid 版の同梱の API_REFERENCE の注の古い数字 177 / 100 / 128KB も直した) | 済み |
| 5 | 型テスト・ハーネス | 型テスト(`type-tests/src/selectSearch.tsx` / `type-tests/solid/src/selectSearch.tsx`。types:check 21 通り ok)、ハーネス `audit/harness/t-select-search.mjs`(44 項目。`?ss=1` = shared.ts の `withSelectSearchColumns`)は React 版・Solid 版とも Chromium 44 / 44、Firefox 161(geckodriver)と WebKitGTK 2.52 は 42 / 42(IME の 2 項目は CDP が要るので SKIP) | 済み |
| 6 | 別視点のレビューと修正 | 済み(下の「レビューの所見」。中以上 4 件を直し、回帰テスト 7 本(コントローラ 5・React 版の結合 2)を足した。低のうちドキュメントの 3 件も直した) |
| 7 | ゲート全部・`audit:test` 全体 | 済み(レビューの修正の後に tsc ×2 / eslint 0 / `vp test` 3,074 本 / Solid 版 435 本・test:ssr 11 / build:lib / size:check / types:check 21 通り / examples:check 4 つ / サイトの本番ビルド。`t-select-search.mjs` は直した後も React 版・Solid 版 × 3 ブラウザで通過。`audit:test` 全体は Chromium で React 版・Solid 版とも 1,102 / 1,102 = 27 本。React 版の 1 回目は `t-select-search` の「ランク 12」が 1 件落ちた(Solid 版のテストを同時に回していて、届く前に読んでいた)ので、固定の待ちを届くまでの待ちに直して通した) |
| 8 | PR | 出した(#88。版上げと npm の公開は含まない) |
| 9 | 実アプリでの点検 | 済み(下の「実アプリでの点検」。6 本のアプリで 58 件。高 4 件を含めて直すものは直し、テスト(core 13 本・React 版の結合 3 本・Solid 版の比較 2 場面)とハーネスの 10 項目を足した) |
| 10 | 点検の修正の後のゲート・マージ | 済み(下の「点検の修正の後のゲート」。フィルハンドルの select の列の既定をコピーにする案はユーザーが選んだ(2026-12-01)。PR #88 をマージ。版上げと npm の公開は含まない) |

## レビューの所見(2026-11-30)

別視点のレビュー 1 系統(core・React 版・Solid 版・ドキュメント。コードだけを渡した)。

| ID | 重さ | 所見 | 対応 |
| --- | --- | --- | --- |
| QS-1 | 高 | `loadOptions` の列で、前の文字の要求を待っている間に打ち直すと、待ちの 200ms の間に届いた前の文字の応答で一覧とハイライトが入り、取得中の `Enter` がその候補(前の文字の 1 件目)を確定する | 直した(core `applyQuery` が打ち直した時点で前の要求を中断し、要求の番号を進める) |
| QS-2 | 中 | `allowFreeText` の列で、`reject` の検査に通らない文字のままグリッドの外へフォーカスを移すと、エディタとエラーの吹き出しが開いたまま残る(両版) | 直した(フォーカスが外れたときの確定が拒まれたら取り消し = text エディタと同じ。両版のエディタが確定の結果をコントローラへ返す) |
| QS-3 | 中 | 候補だけの列で、今の値が一覧に無い(`loadOptions` の最初の結果に無いのが普通)と、打たずに `F2` → `Enter` で 1 件目へ書き換わる(`fillRow` があればほかの項目も) | 直した(開いたまま = 打つ前は、今の値が一覧に無ければハイライトしない。打たずに `Enter` / `Tab` は今の値のまま書かずに確定の移動だけ。取得中でも待たない) |
| QS-4 | 中 | React 版だけ、`options` を関数で書く(描くたびに新しい配列)と、親の描き直しで `↓` で選んだハイライトが 1 件目へ戻る(Solid 版は memo なので戻らない) | 直した(core `setOptions` は同じ中身の配列なら絞り直さず、中身が変わってもハイライトしていた候補が残ればそこを保つ) |
| QS-5 | 低 | API リファレンスの `loadOptions` は「開いたときに `query: ''` で 1 回」だが、印字キーで開くと打った文字で呼ぶ | 直した(ドキュメント) |
| QS-6 | 低 | ガイドの `loadOptions` の例が `valueFormatter` で `row.warehouseName` を出すのに `fillRow` が無く、選んだ後も古い名前のまま | 直した(例に `fillRow: (option) => ({ warehouseName: option.label })`) |
| QS-7 | 低 | `fillRow` は「打った文字の確定では呼ばない」とあるが、`allowFreeText` で打った文字が候補の名前と同じなら呼ぶ | ドキュメントを実装にそろえた(名前と同じ文字は候補を選んだのと同じ = 呼ぶ。API リファレンス・JSDoc・ガイド) |
| QS-8 | 低 | 値が 1 文字のセル(例「1」)で同じ文字から打ち始めると、F2 と同じ開き方(全部選んだ状態)になり、続けて打つと最初の文字が消える(前からある `resolveTypedStartText` の判定。select / date も同じ) | 見送り(前からある。打ち始めの文字とセルの値が同じ 1 文字のときだけ。直すには編集の始め方を持たせる作り替えが要る) |

## 実アプリでの点検(2026-12-01)

公開する形(pack した tarball)の core・React 版・Solid 版で、利用者の立場の 6 本のアプリを作って実ブラウザ(Chromium)で操作した(手順は `audit/dogfood/2026-12-01-select-search/BRIEF.md`、アプリごとの記録は同じ所の `reports/S1.md`〜`S6.md`。アプリのソースも同じ所)。

| アプリ | 構成 |
| --- | --- |
| S1 受注の入力 | Vite 7 + React 19 StrictMode + Mantine 8 + `themes/mantine.css`。得意先 2,000 件・品番 3,000 件の検索、`fillRow`、合計行・フィルハンドル、IME の模擬 |
| S2 仕入の明細(SSRM) | Vite 7 + React 19。`dataSource` + `updateRows`、`loadOptions` の擬似サーバー(遅れ・失敗)、`serverSideRefetch: 'keep'`、狭い画面 |
| S3 管理画面 | Next.js 16(Turbopack)+ Tailwind v4 + `/lite`(`standardFeatures` + `selectSearchFeature`)+ 英語。Route Handler と Server Actions の `loadOptions` |
| S4 アクセシビリティ | Vite 7 + React 18.3。キーボードだけ・axe・強制カラー・タッチの端末(`pointer: coarse`)・拡大 |
| S5 シフト表 | Vite 8 + Solid 2.0.4。store の行、行で決まる候補、`loadOptions`、開発時の Solid の知らせ |
| S6 部品表 | Vite 7 + React 19 + Tailwind v4。5 万件の候補、行のグループ化・列のグループ・検索バー・合計行、`clipboard: 'label'` |

### 所見と対応

| ID | 重さ | 所見 | 対応 |
| --- | --- | --- | --- |
| S1-01 | 高 | 打った文字と同じ候補があっても、`options` で前にある先頭一致の候補が 1 件目にハイライトされ、打ってすぐ `Enter` で別の値になる(「A-100」→「A-1000」) | 直した(core `logic/selectSearch`。どれかが打った文字と同じ候補を一番上) |
| S2-01 / S3-01 | 高 | `loadOptions` の列で、読み込み中の `Enter` / `Tab` の後に続けて打った文字が同じ入力欄に入り、待っていた確定が消えて、足した文字で当たった別の候補が確定する | 直した(core のコントローラが確定を待つ間の印字キーを控え、確定の後に動いた先のセルの打ち始めにする = `editController` の `commitEdit` の 4 つ目の引数。`Enter` / `Tab` / `↑` / `↓` は重ねない) |
| S5-01 / S1-06 | 高 | 一覧が止まったマウスの下に開くと、マウスの下の候補がハイライトされ、`F2` → `Enter` で値が変わる(一覧のスクロール・`PageDown` でも同じ。1.6.0 の検索の無い select から) | 直した(core `createPointerMoveFilter`。ポインタが本当に動いたときだけハイライトする。検索の無い select も。両版) |
| S6-01 | 高(条件付き) | `clipboard: 'label'` で label の重なる候補をコピーして貼り直すと、同じ label の最初の候補の値になる(1.1.0 から) | 直した(core `logic/selectLabels`。貼った文字が今の値の label と同じなら今の値のまま)・ドキュメント(label を一意に) |
| S1-04 / S5-03 | 中 | select の列でフィルハンドルを引くと、値の末尾の数字を連続データで進め、別の候補や候補に無いコードを書く(1.6.0 から) | ユーザーに聞いた(おすすめの案「select の列は既定でコピー」で進めた。core `logic/fillHandle`。`Ctrl` / `⌘` とボタンで連続データ) |
| S2-02 | 中 | 打ち直して読み込み中に `↓` を押すと、薄い前の一覧にハイライトが付き `Enter` でその候補を確定する | 直した(読み込み中は `↑` / `↓` とポインタでハイライトを動かさない) |
| S6-02 / S4-08 | 中 | `allowFreeText` の列で文字を全部消して `Enter` / `Tab` を押しても、今の値のハイライトが戻って前の値のまま | 直した(打った後に空にしたらハイライトを外し、空を書く) |
| S1-02 / S3-05 / S4-01 / S5-05 / S6-04 | 中〜低 | `description` が長いと名前の末尾が「…」になり、候補を見分けられない。切れた候補の全文を見る手段が無い | 直した(名前は縮めず補足から省く。切れた候補は乗せると全文を `title` で出す = core `utils/overflowTitle`)。一覧の幅を広げる設定は要望(記録だけ) |
| S1-03 | 中 | IME をオンのままコードを打つとハイフンが「ー」になり、どの候補にも当たらない | 直した(長音とハイフン・ダッシュ・マイナスの類を `-` に寄せる) |
| S4-05 / S2-06 / S5-06 | 低 | 失敗したときの「再試行」にキーボードで届かない | 直した(候補だけの列で打った後の失敗は `Enter` で取り直す。ボタンはフォーカスを持たないまま) |
| S4-02 | 低 | 失敗の文字・ハイライト中の補足のコントラストが 4.5:1 に届かない | 直した(CSS) |
| S4-03 | 低 | 強制カラーでハイライトした候補が見えない | 直した(`Highlight` / `HighlightText`。検索の無い select も) |
| S4-06 | 低 | タッチの端末でも「再試行」が 54×22px | 直した(40px) |
| S3-04 | 低 | 部品が無いときの警告が `search` を書いていない列でも「`columns[].editor.search`」と出る | 直した(`search / loadOptions / allowFreeText`) |
| S3-07 | 低 | `allowFreeText` の列で候補に無い文字を打つと「一致する候補がありません」が出て、入れられないように見える | 直した(自由入力の列で合う候補が無いときは一覧を出さない) |
| S5-02 | 低 | Solid 版の開発時に `EFFECT_RELAY_TEAR` が出る(検索の無い select も 1.4.0 から) | 直した(一覧を測り直す effect を `outsideGraphApply` で包む) |
| S1-05 / S4-10 / S6-07 | 低 | 編集中のセルがスクロールで見えなくなっても一覧が残り、列見出しやページのボタンに重なる(1.6.0 から) | 直した(core `utils/editorVisibleBounds` の `isEditorOutOfView`。外れている間は一覧を隠す。検索の無い select も) |
| S2-05 | 低 | `fillRow` の項目のうち値の変わらない項目も `changes` に入り、保存の印も付く。列でない項目の入り方がドキュメントに無い | 直した(今の行と同じ値の項目は書かない)・ドキュメント |
| S1-10 / S4-07 / S5-04 | 低 | 「セルの表示は `options` の label」の記述が実際(`valueFormatter` か値そのもの)と違う | ドキュメント |
| S1-09 / S4-09 | 低 | 一致なしの `Tab` も何もしない(ドキュメントは `Enter` だけ) | ドキュメント |
| S3-03 | 低 | `allowFreeText` でハイライトしてからフォーカスが外れたときは打った文字を書く(ガイドと違う) | ドキュメント |
| S3-06 | 低 | 検索の無い select の一覧は `description` を出さない | ドキュメント |
| S1-07 / S6-06 | 低 | 列フィルターの検索欄は label だけで探す(`searchText` を見ない) | ドキュメント(列フィルターの検索で `searchText` を見るのは要望) |
| S1-08 / S2-03 / S3-02 | 中〜低 | 貼り付け・`Delete`・フィルハンドルでは `fillRow` を呼ばないので、ガイドの `loadOptions` + `fillRow` + `valueFormatter({ row })` の形では値と名前がずれる | ドキュメント(列の `setValue` かサーバーの返す行でそろえる。貼り付けでも `fillRow` 相当を呼ぶ opt-in は要望) |
| S3-08 | 低 | Next.js での置き場所と `loadOptions` の書き方(Server Actions は順に処理され `signal` で止まらない)の案内が無い | ドキュメント |
| S6-03 | 低 | `options` を描くたびに作り直すと、開くたびに 0.15〜0.33 秒(5 万件) | ドキュメント(候補は列定義の外で作って使い回す) |
| S6-05 | 低 | 値がコードの列を行のまとめ方のキーにするとグループ行がコード | ドキュメント(`groupLabel: 'formatted'`) |
| S4-04 | 低(未確定) | 知らせの行(`role="status"`)を文字を入れた状態で差し込むので、読み上げられないことがある | 見送り(スクリーンリーダーの実機で確かめてから。記録だけ) |
| S2-04 | 低 | `fillRow` の項目が reject の検査で書かれなかったことが知らされない | 見送り(要望。記録だけ) |
| S2-07 | 低 | `serverSideRefetch="keep"` で、取り直しの前に開いていたエディタの `Enter` が何も書かずに閉じる(1.6.0 から) | 見送り(記録だけ) |
| S2-08 | 低 | 幅 390px で左固定列があるとき、F2 で表が横に 50px ずれる(1.6.0 から) | 見送り(記録だけ) |
| S5-07 | 低 | 左固定の列のフィルハンドルの右半分が中央のペインに隠れる(1.6.0 から) | 見送り(記録だけ) |
| S6-08 | 低 | 編集中にその列が入る列のグループを閉じると、打っていた文字が捨てられる(1.6.0 から) | 見送り(記録だけ) |
| S6-09 | 低 | 行のグループ化の表で `Enter` がグループ行に止まり、続けて打った文字が捨てられる(1.6.0 から) | 見送り(記録だけ) |
| 要望 | — | `option.data` の型引数 / 一覧の幅の設定 / `Delete` でも `fillRow` / label での並べ替え / 列フィルターの検索で `searchText` / `allowFreeText` の 1 件目のハイライトの設定 / `clipboard: 'label'` の重なる label の開発時の警告 / select の列の `groupLabel` の既定に label | 次の版の候補(記録だけ) |

速さ(S6、本番ビルド): 5 万件の候補で、最初に開くとき 0.3〜0.4 秒、2 回目からは 27〜60ms、1 文字ごとは 32〜66ms(検索の無い select の 5 万件は 1.6.0 と同じく毎回 1.6〜2.1 秒)。

### 点検の修正の後のゲート

tsc ×2 / eslint 0 / `vp test` 3,097 本 / Solid 版 437 本・test:ssr 11 / build:lib / size:check(上限は上の段 4b)/ types:check 21 通り / examples:check 4 つ / サイトの本番ビルド。ハーネス `t-select-search.mjs` は 54 項目(点検の修正の 10 項目を足した)で、React 版・Solid 版とも Chromium 54 / 54、Firefox 161(geckodriver)と WebKitGTK 2.52 は 52 / 52(IME は CDP が要るので SKIP)。`audit:test` 全体は Chromium で React 版・Solid 版とも 1,112 / 1,112(27 本)。S5-02(Solid 版の開発時の `EFFECT_RELAY_TEAR`)はハーネスの Solid 版の開発サーバーでは前のコードでも出なかったので、S5 のアプリ(Vite 8 の dev)で確かめた: npm の 1.6.0 では検索の無い select を開いたまま候補を変えると `selectEditorOptionsRefocus` の名前で 1 回出て、直した版を pack して入れると検索あり・なしの両方で 0 回。

## まだやっていない検証

- Windows の MS-IME の実機での変換(CDP の模擬まで)。
- スクリーンリーダー(NVDA / VoiceOver)での読み上げ(role / aria の確認まで)。