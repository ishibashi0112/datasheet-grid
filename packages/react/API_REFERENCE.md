# SpreadsheetGrid 公開 API リファレンス

> SpreadsheetGrid(`@ishibashi0112/spreadsheet-grid`)の公開 API リファレンスです。npm パッケージに同梱され、
> 型定義(d.ts)の JSDoc にある各フィールドの説明は、本ファイルの表から生成しています(内容は同じです)。

## SpreadsheetGrid props (`SpreadsheetGridProps<T>`)

`T` は行の型(オブジェクト)。グリッドを包む汎用の部品は `function MyGrid<T extends object>(props: SpreadsheetGridProps<T>)` のように `<T extends object>` で書く(グリッドの部品の型引数は `T extends object` で、`SpreadsheetGridProps<T>` には制約が無いため、`<T>` のままでは TS2322 になる。2.0 で `SpreadsheetGridProps<T>` にも同じ制約を付ける候補)。

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `rows` | `readonly T[]` | — | clientSide モードの行データ。readonly 配列も受け付ける(グリッドは入力配列を破壊的に変更しない。編集結果は `onRowsChange` が新配列で返す)。`dataSource` を指定した場合は無視され serverSide モードになる(両者は排他)。 |
| `columns` | `readonly GridColumn<T>[]` | (required) | 列定義の配列。readonly 配列も受け付ける。 |
| `onRowsChange` | `(nextRows: T[]) => void` | — | 行が変化したとき呼ばれる(rows を controlled にする)。 |
| `dataSource` | `ServerSideDataSource<T>` | — | serverSide(SSRM)モードのデータ供給口。指定すると可視窓近傍のブロックだけを `getRows` で都度取得し、`rows` 系の clientSide パイプラインをバイパスする。`updateRows`(任意)を持たせるとセル編集の書き戻し(楽観更新つき)が有効になる(「セル編集の書き戻し」節)。 |
| `serverSideRefreshToken` | `number` | — | serverSide のソフトリフレッシュ用トークン。値を増やすと、クエリ(フィルター/ソート/グローバル)を変えずにキャッシュを破棄して現在の可視レンジをサーバから取り直す。スクロール位置は保持し、件数は到着ブロックの `totalRowCount` で追従する(clientSide では無視)。命令的に呼びたい場合は同挙動のハンドル `refreshServerSide()` を使う。 |
| `serverSideRefetch` | `'skeleton' \| 'keep'` | `'skeleton'` | serverSide で条件(ソート / 列フィルター / グローバルフィルター)が変わったときと、取り直し(`refreshServerSide()` / `serverSideRefreshToken`)のときの見せ方(1.5.0 から)。`'skeleton'` は読み込み中の行(1.4 までと同じ)。`'keep'` は新しい行が届くまで前の行を薄くして見せ続け(ルートに `.ssg-root--refetching`)、列見出しの下に動く線(`.ssg-refetch-bar`)を出し、表(`role="grid"`)に `aria-busy="true"` を付ける。見えている範囲の新しい行がそろったら(そのブロックの取得に失敗したら)一度に差し替える(一部だけ新しい行が混ざらない)。前の行を見せている間は編集・貼り付け・削除・フィルハンドルをしない(行の位置が新しい結果と合わないため)。初めての取得と、前の行が無いときは読み込み中の行。保存中の書き込みがあるときは、決着してから取り直す(1.4 までと同じ)。色はトークン `--ssg-refetch-row-opacity` / `--ssg-refetch-bar` / `--ssg-refetch-bar-track`。`motion` が `'off'` なら線は動かない。clientSide では無視。詳細は「取り直しの間の見せ方」節。 |
| `onServerSideLoadError` | `(error, params) => void` | — | serverSide の `getRows` が reject したときの通知(abort は正常キャンセルのため通知しない)。`params` は失敗した要求の view 空間レンジ `{ startIndex, endIndex }`。グリッド内蔵のエラーバー(再試行 UI)とは独立に呼ばれる(利用側トースト / ログ用)。インライン関数可(latest-ref 経由で読む)。 |
| `onServerSideWriteError` | `(error, params) => void` | — | serverSide の `dataSource.updateRows` が reject したときの通知。グリッド側は楽観更新をロールバック済みで、`params.updates` に失敗して元に戻した行更新(`rowKey` / `changes` / `previousRow`)が入る(利用側トースト / リトライ導線用。`changes` は元に戻したセルだけで、後から同じセルを変えた編集で上書き済みの変更は入らない。`row` は今の表示の行に元に戻した変更を当てた行で、同じ行の新しい編集の値を含む)。グリッド内蔵の保存失敗バーとは独立に呼ばれる。インライン関数可(latest-ref 経由で読む)。詳細は「セル編集の書き戻し」節。 |
| `onColumnsChange` | `(nextColumns: GridColumn<T>[]) => void` | — | 列が変化したとき呼ばれる。列メニューの固定切替はこれが指定されている場合のみ反映。列の並べ替え(ヘッダーのドラッグ / 列パネル)と `applyState` で渡る `nextColumns` は、配列順が固定列ごと(左固定 → 中央 → 右固定)に並べ直される(画面上の列順は変わらない。例: 右固定列の後ろに宣言した列があると、右固定列が配列の末尾へ移る)。列メニューの固定切替は配列順を変えず `pinned` だけを更新する。指定が無いと、列メニューの固定 / リセットと、ツールパネルの「列」タブの表示 / 非表示・並べ替え・リセットは押せない(今の状態は見える)。押せない理由のツールチップは利用者向けの文(「この表では列の固定を変えられません」など。1.0.2 から。1.0.1 までは「onColumnsChange 未指定のため…」)。 |
| `rowKeyGetter` | `(row: T, index: number) => GridRowKey` | index ベース | 安定した行キーを返す。React では関数そのものも描くたびに同じものを渡す(コンポーネントの外で定義するか `useCallback`)。関数が変わると行の並びと、それを使う集計を全行で作り直す(大きな表では親が描き直すたびに遅くなる)。 |
| `isRowExportable` | `(row: T, ctx: { viewRowIndex: number; rowKey: GridRowKey }) => boolean` | 全行 true | コピー(`Ctrl/Cmd+C` の TSV)/ `exportCsv` / `getExportData` の対象行フィルタ。`false` の行は出力から**行ごと**除く(行単位のみ。全体選択かの判定と貼り付けには影響しない)。`ctx.viewRowIndex` はフィルター / ソート適用後のビュー行 index(scope `'raw'` のみ rows 配列のソース index)、`ctx.rowKey` は `rowKeyGetter` の値。用途: プレースホルダ行など表示上の詰め物を出力から除く。 |
| `createRow` | `() => T` | — | 貼り付けが表の末尾より下へはみ出したとき、足りない行を作る新規行ファクトリ(はみ出した行数だけ呼ぶ)。グリッドが行を足すのはこのときと入力行(`newRow`。入力行で編集を始めたときに 1 回呼ぶ)と右クリックの標準の項目「上に / 下に行を挿入」(足す行の数だけ呼ぶ。無ければその項目を出さない。1.18.0 から)だけで、無ければはみ出した分は捨てる。ボタンなどで行を足すときは、利用側が `rows` に行を足す(グリッドは `createRow` を呼ばない。serverSide では使わない)。 |
| `newRow` | `boolean \| GridNewRowOptions<T>` | `false` | **入力行**(1.10.0 から)。表の最後に空の入力行(行番号は「＊」)を出し、そこに打つと行が増える。入力行で編集を始めたときに `createRow` を 1 回呼んで行を作り、値を書くと下書き(行番号は「✎」)になって、`Enter`・最後の列の `Tab`・アクティブセルが入力行を出る・フォーカスがグリッドの外へ出る のどれかで `rows` の末尾へ足す(`onRowsChange` 1 回・元に戻す 1 回)。編集していない入力行の `Escape` は下書きを捨てる。clientSide(`rows` + `onRowsChange`)で `createRow` と `rowKeyGetter` があり `readOnly` でないときだけ出る(足りないとき・serverSide・行のグループ化(`rowGroup`)では出さず、開発時に警告)。入力行は件数・集計・コピー・検索・エクスポート・範囲の選択に入らない。`{ placeholder }` で空の入力行の文字を変える(文字は最初の編集できる列だけ、関数は列ごと、`''` で出さない。既定は `localeText.newRowPlaceholder`)。`{ onDraftChange }` で下書きの変化を受け取る(下書きの行か `null`)。詳細は「入力行(`newRow`)」節。 |
| `createOverflowColumn` | `(columnIndex: number) => GridColumn<T>` | — | 貼り付けが右端の列よりはみ出したとき、足りない列を作る列ファクトリ(`onColumnsChange` と一緒に使う)。 |
| `onPasteSkipped` | `(params: GridPasteSkippedParams<T>) => void` | — | 貼り付けで書かなかったセルの通知(1.1.0 から)。1 回の貼り付けで 1 回、書かなかったセルがあるときだけ呼ぶ(書いたセルは書く)。`params.cells` の各セルは `row` / `rowKey` / `rowIndex`(ビュー行)/ `columnKey` / `colIndex` / `text`(貼り付けた文字)/ `reason`(`'readOnly'` = 編集できないセル(列の `editable` / `canEditCell`)、`'invalid'` = `validationMode: 'reject'` の列で検査に通らない値)/ `value`(`'invalid'` のときパーサが読んだ値)/ `message`(`'invalid'` のときの検査のメッセージ)。`validationMode: 'mark'`(既定)の列は書いて印を付けるので入らない。表の外(`createRow` / `createOverflowColumn` が無くて足せない行 / 列)・ラベル行・グループ行と、編集できないセルへ貼った空の文字(1.3.0 から)は数えない。詳細は「貼り付けで読めない値」節。 |
| `pasteFillsSelection` | `boolean` | `true` | セルの範囲を選んで貼り付けたとき、コピーした文字が範囲を割り切れれば(1 セルのコピー、範囲の行数と列数がコピーの倍数)範囲いっぱいに繰り返して書く(Excel / Google スプレッドシートと同じ。1.2.0 から)。数えるのはデータ行(ラベル行・グループ行は飛ばす)と合成列でない列。列 / 行の選択と、割り切れないとき・アクティブセルが範囲の外のときは 1 回だけ貼る。書き込みの規則(編集できないセル・`'reject'` の列は飛ばす)と元に戻す 1 回は貼り付けと同じ。serverSide で範囲にまだ読み込んでいない行があるときは 1 回だけ貼る(読み込んだ行にだけ書くと、全選択して貼っても大半の行が書かれないため)。`false` で 1.1 までと同じく範囲の左上から 1 回だけ貼る。 |
| `multiRangeSelection` | `boolean` | `false` | **複数の範囲**(1.19.0 から)。`Ctrl`(Mac は `⌘`)を押しながらセル・行番号・列見出しをクリック・ドラッグすると、今の範囲を残したまま範囲を足す(Mac の `Ctrl+クリック` は今までどおり右クリック)。`Delete`・1 つのセルの貼り付け・`Ctrl+Enter`・選択範囲の集計・下部バーの数・検索の「選んだ範囲だけ」はすべての範囲、フィルハンドルと `Ctrl+D` は最後の範囲に効く。コピーは範囲の行か列がそろうときだけ(ほかはセルの近くに案内)。普通のクリック・矢印キー・`Ctrl+A`・並べ替え・絞り込みなどで最後の範囲だけに戻る。範囲は 100 まで。ハンドルの `getSelectionRanges()` / `selectRanges()`。`/lite` では機能セットに `multiRangeSelectionFeature` が要る。 |
| `excelShortcuts` | `boolean \| GridExcelShortcutsOptions` | `undefined`(切り取りだけ) | Excel と同じキーの操作(1.10.0 から)。何も渡さないときは `Ctrl` / `⌘+X` の切り取りだけが効く(今までは何も起きなかったキー)。`true` で 7 つ(切り取り・`Ctrl+D` 下へコピー・`Ctrl+R` 右へコピー・エディタの `Ctrl+Enter` 一括入力・`Ctrl+;` 今日の日付・`Shift+Space` 行を選ぶ・`Ctrl+Space` 列を選ぶ)すべて、`false` で切り取りも止める。オブジェクトは書かなかったキーが効き、`false` を書いたキーだけ外す(`{ fillDown: false }`)。中身は「Excel のキー(`excelShortcuts`)」節。 |
| `copyFormat` | `'text' \| 'rich'` | `'text'` | コピー(`Ctrl/Cmd+C`)と切り取り(`Ctrl/Cmd+X`)でクリップボードへ書く形(1.12.0 から)。`'text'` は今までどおりの TSV だけ。`'rich'` は TSV と一緒に罫線・寄せ・色の付いた表(text/html)も書き、Excel・Google スプレッドシート・Word・メールに貼ると表の形になる(このグリッドへの貼り付けは TSV を読む)。20,000 セルを超える範囲は TSV だけ。中身は「書式つきのコピー(`copyFormat` / `copyHeaders`)」節。 |
| `copyHeaders` | `boolean` | `false` | コピーの先頭に列の名前の行(列のグループ(`columnGroups`)の段も)を入れる(1.12.0 から。`copyFormat` が `'text'` でも効く)。切り取りと 1 セルだけのコピーには入れない。このグリッドでコピーした見出しつきの文字をそのままこのグリッドへ貼ったときは見出しの行を飛ばす。 |
| `rowHeight` | `number` | density 依存(standard: `36`) | uniform 行の行高(px)。未指定時は density プリセット(compact: `28` / comfortable: `44`)から解決。明示指定が常に優先。 |
| `autoHeight` | `boolean` | `false` | auto-height 行(可変行高)を有効化する**大本のスイッチ**。これに加えて**少なくとも1列に `column.autoHeight: true`** が必要(その列が折り返して行高を駆動)。両方 true かつ**行数 ≤ 50,000**のとき有効(超過時は uniform `rowHeight` へフォールバック)。詳細は「auto-height 行」節。 |
| `verticalAlign` | `'top' \| 'center'` | — | auto-height で伸びた行(基準の `rowHeight` より高い行)での、セルの中身の縦の揃え。書かなければ `autoHeight` の列は上(折り返した文章の 1 行目)、ほかの列は真ん中。`'top'` で全部の列を上に、`'center'` で全部の列を真ん中にそろえる(列ごとの指定は `GridColumn.verticalAlign` が優先)。1 行の行と、auto-height を使わないグリッドではどれも真ん中。詳細は「auto-height 行」節。 |
| `estimateRowHeight` | `number` | `rowHeight` | 未測定行の推定行高(px)。 |
| `headerHeight` | `number` | density 依存(standard: `40`) | ヘッダー行の高さ(px)。未指定時は density プリセット(compact: `32` / comfortable: `48`)から解決。明示指定が常に優先。 |
| `density` | `'compact' \| 'standard' \| 'comfortable'` | `'standard'` | 密度プリセット。rowHeight / headerHeight の既定値と寸法トークン(セル横 padding / バー padding / アイコンボタン寸法 / セル文字の相対拡縮)を一括切替。`'standard'` は従来と同値。個別調整はトークン(`--ssg-cell-pad-x` 等)の上書きで可能。popover / menu 等のポータルは対象外。 |
| `theme` | `'light' \| 'dark' \| 'auto' \| 'class'` | `'light'` | カラーテーマ。`'dark'` でダークプリセット(`.ssg-theme-dark` のトークン一括上書き。Mantine dark 系パレット)をグリッド本体・全ポータル(popover / menu / panel)・ドラッグゴースト・ツールチップへ適用。`'auto'` は `prefers-color-scheme` へ追従。`'class'` は祖先の `class="dark"` か `data-theme="dark"` を CSS で見てダークにする(Tailwind / next-themes / shadcn/ui / HeroUI のようなクラスによるダーク向け。サーバーの描画から正しい色になる。ポップアップ類は表の外(既定は `document.body` の直下。`popupContainer`)に出るので、`dark` のクラス / 属性は `<html>` か `<body>` に付ける)。Mantine のようにほかの方法でダークを決めるものは、利用側の解決値を `'light' \| 'dark'` で渡す。個別の色調整はトークン(`--ssg-*`)の上書きで可能。 |
| `motion` | `'auto' \| 'on' \| 'off'` | `'auto'` | モーション(アニメーション / トランジション)の有効化。`'auto'` は OS / ブラウザの「視差効果を減らす」(`prefers-reduced-motion: reduce`)が有効なら `'off'`、それ以外は `'on'` として扱う。`'off'` では root と全ポータル(popover / menu / panel)・ドラッグゴースト・ツールチップへ `.ssg-motion-off` が付き、継続時間トークン(`--ssg-motion-fast` / `--ssg-motion-base` / `--ssg-motion-slow`)が 0 になって動きが止まる(表示結果は同じ)。`'on'` は OS 設定に関わらず動かす。速さの調整はトークンの上書き。詳細は「モーション」節。 |
| `popupContainer` | `'auto' \| 'body' \| HTMLElement \| ((gridElement: HTMLElement) => HTMLElement \| null \| undefined)` | `'auto'` | ポップアップ(列メニュー / 列フィルター / 右クリックメニュー / メモの画面 / select の候補 / ツールパネル / フィルハンドルのメニュー / ツールチップ / ドラッグのゴースト)を描く場所(1.1.0 から)。`'auto'` はグリッドを囲むダイアログ(`<dialog>` / `popover` / `aria-modal="true"` / `role="dialog"` / `role="alertdialog"`)の中、無ければ、Shadow root の中のグリッドはその Shadow root の直下でグリッドを包む要素の中(1.3.0 から)、それ以外は `document.body`。`'body'` はいつも `document.body`(1.0 までと同じ)。要素ならその中、関数はグリッドの要素を受け取って描く場所を返す(`null` / `undefined` なら `document.body`。ポップアップを開いている間の描画ごとに呼ぶ。閉じている間は呼ばない)。詳細は「ダイアログの中のグリッド」節。 |
| `animateRows` | `boolean` | `true` | 行の並び替えアニメ。ソート / フィルター / グループ開閉 / `rows` の差し替えで、描画中の行が新しい位置へ滑り(`--ssg-motion-base`)、スクロールなしで現れた行は上から順にフェードインする。スクロール中の仮想化による出入りは対象外。auto-height 行と serverSide(SSRM)では自動で無効。`motion` の実効値が `'off'` なら動かない。詳細は「モーション」節。 |
| `showCopyRange` | `boolean` | `true` | `Ctrl/Cmd+C` のあと、コピー元の範囲に Excel と同じ「動く点線」を残す(`.ssg-copy-range-overlay`。`motion` が `'off'` なら静的な点線)。`Esc` と編集開始で消え、ソート / フィルター / グループ開閉 / 行数 / 列の変化で描画しなくなる(貼り付けでは残る)。`false` で点線を出さない(コピー自体は従来どおり)。切り取り(`Ctrl/Cmd+X`)の点線は `false` でも出す(切り取ったことが見えるように。1.10.0 から)。 |
| `hoverHighlight` | `'row' \| 'cross'` | `'row'` | ホバーの強調範囲。`'row'` はポインタの行だけ(従来)。`'cross'` はその行に加えて、ポインタの列(列ヘッダー + 同じ列の他セルに薄い帯 `.ssg-col-hover-overlay`)と行番号も染めるクロスヘア表示。色はトークン `--ssg-col-hover-bg`(帯)/ `--ssg-select-bg`(ヘッダー・行番号)。横に長い表で「この値はどの列か」を視線移動なしで答えるため。 |
| `highlightChanges` | `boolean` | `false` | `rows` が変わったとき、値が変わったセルを一瞬アクセント色で光らせ(`.ssg-body-cell--changed`、`--ssg-motion-slow`)、数値の既定セルは旧値から新値へカウントアップする(`--ssg-motion-base`。表示は `valueFormatter` で整形)。セル編集 / 貼り付け / クリア / undo・redo / 外部からの `rows` 差し替えのすべてが対象。clientSide 専用(SSRM では無効)。描画中のセルだけが対象で、変わったセルが 200 を超えるとフラッシュのみ、2,000 を超える・行の挿入 / 削除 / 並べ替えを伴う・参照の変わった行が 5,000 を超える(データの読み直し)ときは何もしない。1 秒に何度も `rows` を差し替える画面では主スレッドの負荷が大きい(250ms ごとに多くのセルが変わる表で付けないときの約 2 倍)ので、付けないことを勧める。 |
| `showSaveStatus` | `boolean` | `true` | serverSide の書き戻し(`dataSource.updateRows`)で、確定したセルに保存状態の印を出す。保存中は斜線 + 小さなスピナー(`[data-ssg-save="pending"]`)、成功は ✓ バッジを 1.3 秒(`"ok"`)、失敗は揺れ + 赤いフラッシュ + ✕ バッジ(`"failed"`)とセル下のチップ(文言は `localeText` の `saveFailedCell`。既定「保存に失敗しました。値を戻しました」。4 秒 / スクロールで消える)。既存の保存失敗バー(`onServerSideWriteError`)とは独立に出る。描画中のセルだけが対象(保存中の印は、スクロールで外れて戻ったセルにも付き直す)。clientSide では何も出ない。 |
| `rowDragMotion` | `'ghost' \| 'live'` | `'ghost'` | 行ドラッグ並べ替え(`enableRowDrag`)の表示方式。`'ghost'` は従来(ゴースト + ガイド線、ドロップ後に新しい位置へスライド)。`'live'` は掴んだ行がポインタに追従し、通る先の行がその場で上下へ退避する(ドロップ先が「隙間」として見える。枠外で離しても直前の位置へ確定、`Esc` で元へ戻る。ウィンドウからフォーカスが外れたときも元へ戻る)。`motion` が `'off'` のときは `'ghost'` と同じ。 |
| `columnDragMotion` | `'ghost' \| 'live'` | `'ghost'` | 列ヘッダーのドラッグ並べ替え(`onColumnsChange` 指定時)の表示方式。`'ghost'` は従来(ゴースト + 縦線、ドロップ後に新しい位置へスライド)。`'live'` は同じペイン内では掴んだ列(ヘッダー + 描画中のセル)がポインタに追従し、通る先の列がその場で左右へ退避する(ドロップ先が「隙間」として見える。枠外で離しても直前の位置へ確定、`Esc` で元へ戻る。ウィンドウからフォーカスが外れたときも元へ戻る)。固定列のペインをまたいで移す(固定の変更)ときは、掴んだ列の複製(浮かぶ列)がポインタに付いてきて元のペインは列が抜けた分だけ詰まり、移動先は縦線で示す(浮かぶ列の見出しに、固定ペインへはピン / 中央へは移動の矢印のアイコン。浮かぶ列は表の枠の内側に収まり、離すと新しい位置へ滑り込む)。`motion` が `'off'` のときは `'ghost'` と同じ。 |
| `find` | `boolean \| FindOptions` | `false` | **セル内検索**。`true` でグリッド右上の検索バー(`.ssg-find-bar`)と `Ctrl/Cmd+F`(グリッドにフォーカスがあるときだけ横取り)が有効になる。表示文字列(`valueFormatter` 適用後)への部分一致で、ヒットをすべて `<mark class="ssg-find-mark">` で強調し、`Enter` / `↓` で次、`Shift+Enter` / `↑` で前へ(アクティブセルとスクロールが追従)、`Esc` で閉じる。行は消さない(絞り込みのフィルターとは別)。`FindOptions` = `{ shortcut?: boolean(既定 true。false でブラウザ標準の検索に譲る), caseSensitive?: boolean(既定 false), replace?: boolean(既定 false。true で置換の段と `Ctrl+H`。1.12.0 から。「検索と置換」節) }`。走査は時間分割(1 チャンク 10ms)で入力を止めない。SSRM はロード済み範囲だけが対象。ヒットは 10,000 件で打ち切り(件数に `+`)。詳細は「セル内検索」節。 |
| `onFindChange` | `(params: FindChangeParams) => void` | — | セル内検索の状態(`{ query, matchCount, currentIndex, open, truncated }`)が変わったときの通知。`currentIndex` は 0 始まり(ヒットなしは `null`)。ヒットは 10,000 件で打ち切り、打ち切ったときは `truncated` が `true`(`matchCount` は 10000。組み込みのバーは「10000+」と出す。1.2.0 から)。ツールバーに「3 / 12」を出す等に使う。 |
| `rowHeaderWidth` | `number` | `56` | 行番号列の幅(px)。行番号列は左固定列が無くても左に固定され、横にスクロールしても流れない(Excel の行見出しと同じ。0.63.0 から)。 |
| `height` | `number \| string` | `—` | グリッドの明示高さ。**値の種類で何の高さかが変わる**。① `%` を含む文字列(`'100%'` / `'50%'` / `'calc(100% - 40px)'`): トップバー・フィルターチップバー・ボトムバーを含む**グリッド全体**の高さ。`'100%'` でグリッドが親要素に収まり、バーを除いた残りがスクロール領域になる(ルートに `ssg-root--fill-height` が付く)。親要素が確定高さを持つ前提で、親が高さ `auto` だと全行分まで伸びて仮想化が効かない。② `number`(px)/ `%` を含まない文字列(`'400px'` / `'50vh'` / `'calc(100vh - 120px)'`): **スクロール領域だけ**の高さ(グリッド全体はバーの分だけ高くなる)。③ 未指定: スクロール領域は内容の高さで `maxHeight` によりクリップ。ルートへの `style={{ height }}` だけではスクロール領域は決まらないため、高さはこの prop で指定する。 |
| `maxHeight` | `number \| string` | `—`（既定 480px） | **スクロール領域**の高さ上限(バーは含まない。`height` の種類に関わらず同じ)。`height`・`maxHeight` が**共に未指定のときのみ**既定の 480px が効く（従来挙動）。数値の `height` と併用するとスクロール領域 = `min(height, maxHeight)`、`%` の `height` と併用すると `min(maxHeight, 親の高さ − バー)`(親が大きければグリッド全体はバー + `maxHeight` に縮む)。 |
| `readOnly` | `boolean` | `false` | グリッド全体の編集を無効化。編集中に `true` へ切り替わった場合、その編集は確定時に書き込まれず終了する(`canEditCell` も確定時に再評価)。`renderCell` の `ctx.setValue` は対象外で、`readOnly` 中も書き込める(`ctx.readOnly` を見て利用側で無効化する)。行ドラッグによる並べ替え(`enableRowDrag`)も対象外(セル値の編集ではないため)で、止める場合は `enableRowDrag={!readOnly}` を渡す。 |
| `dimReadOnlyCells` | `boolean` | `false` | readonly セルの組み込み淡色表示(背景 + 文字色)を有効化。`false` でもセマンティッククラス `.ssg-body-cell--readonly` は常時付与され、利用側 CSS のフックに使える。 |
| `canEditCell` | `(rowIndex, colIndex, row, column, ctx) => boolean` | — | セル単位の編集可否ゲート。`rowIndex` は**ビュー行 index**(フィルター / ソート後の表示位置)で、表示(読み取り専用の見た目)・編集開始・確定・貼り付け・Delete クリア・IME 入力のどの経路でも同じ値が渡る。`ctx`(`CanEditCellContext`)は `{ sourceRowIndex, rowKey }` = 元 `rows` の index と行キー(`cellClassName` の ctx と同基準。serverSide では `sourceRowIndex` は view index と同値)。ソート / フィルターで動かない判定は `row` か `ctx.rowKey` で行う。貼り付けで末尾に追加される行は、追加後の位置と元 `rows` の index で呼ばれる。※ v0.48 以前は clientSide の貼り付けと Delete クリアだけ元 `rows` の index が渡っていた。 |
| `enableUndoRedo` | `boolean` | `true` | グリッド編集(セル編集 / ペースト / `renderCell` の `setValue`)の取り消し/やり直し。`Ctrl/Cmd+Z` = undo、`Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` = redo(ハンドルの `undo()` / `redo()` でも可)。clientSide(`rows` + `onRowsChange`)専用で、serverSide(`dataSource`)/ `readOnly` / `onRowsChange` 未指定時は無効。履歴は「変更前 rows 配列」の参照スナップショット(未変更行は構造共有されるため低コスト)。**`onRowsChange` で受け取った配列は参照そのまま `rows` へ戻すのが前提**(map 等で作り直すと毎回「外部変更」と見なされ履歴が消える)。rows が grid 起点以外(親の直接 setState 等)で差し替わると履歴は自動破棄。エディタ内の文字入力の取り消しは input のネイティブ undo に委譲(グリッドの undo は**確定済みの編集**が対象)。 |
| `undoHistoryLimit` | `number` | `100` | 保持する undo ステップ数の上限。超過分は古い順に破棄。 |
| `enableClearOnDelete` | `boolean` | `true` | `Delete` / `Backspace` キーによる選択セル(なければアクティブセル)の値クリア。`false` でキーは何もしない(素通し)。ペースト・エディタでの上書き・undo/redo には影響しない(クリアのキーボード操作だけの opt-out)。 |
| `editorEnterMove` | `EditorEnterMove` | `'down'` | 組み込みエディタ(text / number / select / date)の `Enter` 確定後にアクティブセルをどこへ移すか(`'down'` \| `'up'` \| `'right'` \| `'left'` \| `'none'`。Excel の「Enter キーを押したら、セルを移動する(方向)」相当)。`'none'` は移動せずその場に留まる。`labelRow` 有効時、上下の移動はラベル行に止まらず同じ向きの次のデータ行へ読み飛ばす(↑ / ↓ キーと同じ。先がラベル行だけなら確定した行に留まる)。`Tab` / `Shift+Tab`(右 / 左)と `Escape` には影響しない。custom エディタはキーバインドが consumer 責務のため対象外(`ctx.commit(value, direction)` の direction で指定)。 |
| `imeDirectInput` | `boolean` | `false` | **IME オンのままの直接入力**(Excel / SPREAD と同じ)。`true` で、編集していないあいだグリッドのフォーカスをアクティブセル上の透明な入力欄(入力受け)に置き、IME の変換をそこで始める。text エディタ(`editor` 未指定 / `type: 'text'`)の編集可能セルでは変換中の文字をセルの上に表示し、変換を確定すると確定した文字列を初期値に編集を始める(もう一度 `Enter` でセルを確定して移動)。number エディタの列では確定した全角の数字・符号・小数点・3 桁区切りを半角に直して編集を始め(「１２．５」→ `12.5`)、数値として読めない変換は捨てる(「ー」「。」だけの変換は `-` / `.` の打ち始めとして編集を始める)。custom エディタの列は、エディタの定義に `imeDirectInput: true` を付けたときだけ確定した文字を `ctx.initialText` に入れて編集を始める(1.2.0 から)。検索できる select エディタ(`search` など)の列は確定した文字で絞った一覧から開く(1.7.0 から)。time / datetime / カレンダーの date(`picker: 'calendar'`)の列は確定した文字を打ち始めとして開き(「午後3時」→ `15:00`)、複数選択の列は検索のある列なら確定した文字で絞った一覧から、検索の無い列ならその文字で探した候補へハイライトして開く(どれも 1.11.0 から)。それ以外の列(1 つ選ぶ検索の無い select / ブラウザの日付の入力欄の date / checkbox / 付けていない custom)と読み取り専用セルでは変換を捨てる(従来どおり何も入らない)。キー操作 / コピー・貼り付け / `Tab` は従来どおり。既定 OFF の理由: 有効中はグリッドにフォーカスがあるあいだ `document.activeElement` が入力欄になり、入力欄では反応しないアプリのショートカット(例: Mantine の `useHotkeys` の既定)が効かなくなるため。詳細は「IME オンのままの直接入力」節。 |
| `onUndoRedoStateChange` | `(state: UndoRedoState) => void` | — | undo / redo 可能状態が**変化したとき**に呼ばれる(ツールバーの undo/redo ボタンの disabled 表示などリアクティブな UI 用)。初回マウントでは発火せず、同値では再発火しない。毎レンダーのインライン関数でも問題ない。引数の型 `UndoRedoState`(`{ canUndo, canRedo }`)はパッケージから import できる。 |
| `trackChanges` | `boolean \| GridTrackChangesOptions` | `false` | **変更の追跡**(1.8.0 から)。グリッドの上で変えたセル(編集 / 貼り付け / `Delete` のクリア / フィルハンドル / チェックボックス / `renderCell` の `setValue` / 元に戻す・やり直す / ハンドルの `applyRows`)を保存済みの値と比べ、違うセルの左上に三角、その行の行番号の左上に点、既定の下部バーに「未保存 2 行・3 セル」を出す。打ち直して保存済みの値へ戻したセルは印が消える。保存に送る内容はハンドルの `getChanges()`、保存したら `markChangesSaved()`、やめるなら `revertChanges()`。clientSide(`rows` + `onRowsChange`)で `rowKeyGetter` があるときだけ効く(行のキーで追うため。無いときと serverSide では何もせず、開発時に警告)。`true` で追うのはセルの値の変更だけで、行の追加・削除は追わない。`{ rows: true }` で、グリッドで足した行と消した行も追う(1.10.0 から。`{}` は `true` と同じ)。`{ baseline }` で、渡した行の配列と今の `rows` を比べた差分を色で見せる(差分の表示。1.13.0 から。`showRemoved` / `changedOnly` / `showOriginal` も。「差分の表示」節)。計算列(`getValue` だけで `setValue` の無い列)は数えない。詳細は「変更の追跡(`trackChanges`)」節。 |
| `onChangesChange` | `(summary: GridChangesSummary) => void` | — | 未保存の行とセルの数(`{ rowCount, cellCount }`。`trackChanges={{ rows: true }}` のときは足した行と消した行の数 `addedCount` / `removedCount` も)が変わったときに呼ばれる(保存ボタンの有効 / 無効など。1.8.0 から)。最初に描いたときは呼ばない(0 のまま)。1 件以上を知らせた後にグリッドを外すと 0 件を知らせる(作り直したグリッドは 0 件から始まるので、親が持つ件数を戻す)。`trackChanges` が効いているときだけ。 |
| `rangeDecorations` | `readonly GridRangeDecoration[]` | — | **範囲の飾り**(1.13.0 から)。行のキーと列のキーで決めた範囲に枠と名札を描く(見せるだけ。選択・編集・コピー・エクスポートには関わらない)。`GridRangeDecoration` = `{ id, rowKeys, columnKeys, color?, label?, labelColor?, fill?, lineStyle?: 'solid' \| 'dashed' }`。並べ替えや絞り込みの後も今の表示の位置に描き、同じ `id` の範囲が変わると枠が滑る。詳細は「範囲の飾り(`rangeDecorations`)」節。 |
| `enableRangeSelection` | `boolean` | `true` | 複数セル範囲選択。 |
| `enableRowSelection` | `boolean` | `false` | チェックボックス行選択の有効化(マスタースイッチ)。`true` で行ヘッダ(行NO)ガターが行選択のヒット領域になり、Excel 風のガター起点セル範囲選択は off(ボディ側セルのドラッグ範囲選択は不変)。判定は O(1)・全選択は除外集合でキーを列挙しない(1M 行でも一定コスト)。 |
| `rowSelectionMode` | `'single' \| 'multiple'` | `'multiple'` | 単一/複数の選択モード。single は常に 1 行。multiple はクリックでトグル、shift+クリック/ガタードラッグで範囲選択。 |
| `enableSelectAllRows` | `boolean` | `enableRowSelection && multiple` | ヘッダ左上コーナーの全選択チェック(tri-state: none/some/all)の有効化。clientSide のフィルターで行が隠れている間は、見えている行だけを選ぶ / 外す(印も見えている行だけで決める)。ツリーデータ(`treeData`)では、絞り込みで当たった行の全部(閉じた中の行も入れ、当たっていない親は入れない。1.9.0 から)。 |
| `rowSelection` | `RowSelectionModel` | — | **controlled** の行選択記述子。`{ type:'include', rowKeys }`=これらを選択 / `{ type:'exclude', rowKeys }`=全選択のうち除外。全選択をキー列挙せず表現できる。指定時は controlled(内部 state を使わない)。 |
| `selectedRowKeys` | `GridRowKey[]` | — | controlled 簡易版(`{ type:'include', rowKeys }` の糖衣)。`rowSelection` と併用時は `rowSelection` を優先。全選択(exclude)は表現不可。 |
| `onRowSelectionChange` | `(model: RowSelectionModel) => void` | — | 行選択変化の通知(controlled/uncontrolled いずれでも発火)。通知の中でハンドルの `getSelectedRowKeys()` / `getSelectedRowData()` / `getSelectedRowCount()` などを呼ぶと、新しい選択を返す。 |
| `enableGlobalFilter` | `boolean` | `true` | グローバルフィルター**機能**の有効化。`false` で機能が無効になり、既定トップバーのフィルター入力欄も出ない(summary は `showTopBarSummary` に従う。トップバー自体を消すには `showTopBar=false`)。 |
| `globalFilterMatch` | `'value' \| 'display' \| 'both'` | `'value'` | グローバルフィルターが照らし合わせる文字(1.1.0 から)。`'value'` はセルの値の文字(1.0 までと同じ)、`'display'` は画面の文字(列の `valueFormatter` の結果。無い列は値の文字)、`'both'` はどちらか(値と表示名が別の列で、コードでも表示名でも探せる)。状態チップの `label`・`renderCell` の中身は見ない。clientSide だけ(serverSide ではグローバルフィルターの文字をサーバーへ渡すだけ。`manualFiltering` でも絞り込まない)。詳細は「値と表示名が別の列」節。 |
| `enableColumnFilter` | `boolean` | `true` | 列ごとのフィルター。 |
| `renderFilterDateInput` | `(ctx: FilterDateInputContext) => ReactNode` | 内製の日付フィールド | dateSet フィルター条件の日付入力を利用側コンポーネント(Mantine `DatePickerInput` 等)へ差し替えるスロット。既定は内製フィールド(自由入力 + ドリルアップカレンダー)。詳細は GridColumn の「dateSet の日付入力(既定 UI)」「日付入力の差し替え(renderFilterDateInput)」節と[ソートとフィルター](https://spreadsheet-grid.vercel.app/docs/guides/filter-sort)。 |
| `getFilterOptions` | `(params: GetFilterOptionsParams<T>) => Promise<{ options: readonly GridSelectFilterOption[]; truncated?: boolean }>` | — | set / select / 複合(numberSet / textSet / dateSet)列の候補を**非同期に供給**する(DB の DISTINCT など)。popover を開くたびに `{ columnKey, column, columnFilters(自列を除く他列の有効フィルター), globalText, signal }` で呼ばれ、閉じる / 列切替で `signal` が abort される(ライブラリはキャッシュしない)。読み込み中 / 失敗(再試行)/ 打ち切り(`truncated`)の表示は popover が持つ。優先順位は `column.filterOptions`(静的)> `getFilterOptions` > rows 自動収集。非同期候補の列は反転(exclude)可。clientSide / serverSide 両対応。詳細は「ソートとフィルター」ガイド。 |
| `headerFilters` | `boolean \| GridHeaderFiltersOptions` | — | **見出しのフィルター欄**(1.17.0 から)。列見出しの下に 1 段足し、列ごとにフィルターの欄を置く。欄は列フィルターの状態をそのまま読み書きする(フィルター画面・チップ・`applyState` とそろう)。文字は「含む」、数は `>1000` / `10..20` などの式、日付は `>=2026-12-01` などの式で、打ち終えて 300ms 後か `Enter` で絞る。select / set の列はフィルター画面を開くボタン。`{ operators: true }` で欄の左に条件のボタン(含む・等しい・以上 など)を出す。列ごとには列の `headerFilter`。`enableColumnFilter` が `false` のときは出さない。詳細は「見出しのフィルター欄(`headerFilters`)」節。 |
| `headerFilterHeight` | `number` | `headerHeight` | 見出しのフィルター欄(`headerFilters`)の段の高さ(px。1.17.0 から)。書かなければ列見出しの行と同じ高さ。 |
| `filterConditions` | `1 \| 2` | `1` | 1 つの列に置ける条件の数(1.17.0 から)。`2` でフィルター画面に「＋ 条件を追加」を出し、2 つ目の条件を「かつ(AND)」「または(OR)」でつなげる。text / date の列は条件の種類(含む / 等しい / で始まる / で終わる / 空白 / 空白でない)も選べる。列の `filterConditions` が先。select / set / custom の列では効かない。詳細は「2 つの条件(`filterConditions`)」節。 |
| `enableSorting` | `boolean` | `true` | ソート機能の有効化。ソートは列メニュー(⋮)の「昇順 / 降順で並び替え」と「並び替えを管理…」パネルから行う(ヘッダー本体のクリックは列範囲選択。`Shift` を押しながら見出しを押すと、選ぶのではなくその列を並べ替えに足す = 押すたびに昇順 → 降順 → 外す)。`false` でメニューのソート項目が消え、`applyState` 等で載った `sort` も適用されない。ソート順は値で決まり、数値として解釈できる値 → 文字列(日本語照合・数字は数値順)→ 空白セル(null / undefined / 空文字)の順。**空白セルは昇順でも降順でも末尾**(Excel と同じ)。 |
| `manualFiltering` | `boolean` | `false` | 列 / グローバルフィルターの**絞り込みをグリッドで行わない**(手動フィルターモード)。フィルター UI(popover / チップバー / フィルター管理 / フィルター中の印)と状態(`GridState.filters` / `onStateChange`)は従来どおり動き、`rows` は渡した件数・順のまま表示される(絞り込みはサーバ側 WHERE 等の外部責務)。`rows` が 0 件でフィルターが載っているときは `noMatchingRowsText` を表示。serverSide(`dataSource`)では無視。詳細は「ソートとフィルター」ガイド。 |
| `manualSorting` | `boolean` | `false` | ソートの**並べ替えをグリッドで行わない**(手動ソートモード)。ソート UI と状態(`GridState.sort` / `onStateChange`)は従来どおり動き、`rows` は渡した順のまま。再マウントなしで切り替え可(`false` へ戻すと即座にクライアントソートが適用)。手動ソート中はラベル行の `sortMode` 連動 / 行ドラッグの無効化は起きない(並べ替えていない扱い)。serverSide では無視。 |
| `enableColumnResize` | `boolean` | `true` | 列幅の手動リサイズ可否のグリッド既定。各列 `resizable` 未指定時に継承(`column.resizable ?? enableColumnResize`)。 |
| `autoSizeColumns` | `'onMount' \| 'onDataChange' \| false` | `false` | データ投入時に全列幅を内容へ自動フィット。`'onMount'`=初回にデータが載った一度きり / `'onDataChange'`=`rows`(参照)が変わるたび(= データ差し替えのたび。手動リサイズは上書き) / `false`=無効。計測は列メニュー「すべての列の幅を自動調整」と同一エンジン(`suppressAutoSize` / `autoHeight` 列は除外)。フィルター / ソート / 列並べ替えでは再フィットしません。グリッドが描かれていない間(`display: none` の中。隠したタブなど)は測らずに待ち、描かれたときに測ります(1.0.1 から。1.0.0 は幅 0 のまま測って列を縮めていました)。serverSide(`dataSource`)では無効。詳細は「flex と autoSize」節。 |
| `showCellOverflowTooltip` | `boolean` | `false` | セル内容が省略(…)される列で、ホバー時に全文ツールチップを表示。対象は既定テキストセルのみ(`renderCell` 列 / `autoHeight` 折り返し列は対象外)。表示はホバー時に `scrollWidth > clientWidth` を判定し、実際にクリップされているセルのみ。既存のカスタムツールチップ(`data-ssg-tooltip`)を共有。詳細は「ツールチップ」節。 |
| `showValidationMarks` | `boolean` | `true` | invalid マーク(背景 + 右上マーカー + メッセージのツールチップ + セルの `aria-invalid` / `aria-description`)の表示可否。`false` で非表示 + 可視セルの検査(`validate` と number の `min` / `max` / `integer`)の評価スキップ。`getInvalidCells()` と `validationMode: 'reject'` の書き込み拒否には影響しない(独立経路)。「送信時にだけマークを出す」UX は利用側 state で本 prop を切り替えて実現(「バリデーション」節のレシピ参照)。 |
| `enableColumnMenu` | `boolean` | `true` | 列メニュー(⋮ + ヘッダー右クリック)。 |
| `enableRowHover` | `boolean` | `true` | 行ホバー時に行全体を薄くハイライト。 |
| `hoveredRowIndex` | `number \| null` | — | 行ホバーの controlled 値(ビュー行 index / `null` = ホバーなし)。指定時は内部 state を使わずこの値でハイライトし、pointer 由来の変化は `onHoveredRowChange` で通知のみ(optionally controlled)。`enableRowHover: false` のときは無視(ハイライトも通知もしない)。一時的な UI 状態のため `GridState` / ハンドルには載らない。 |
| `onHoveredRowChange` | `(viewRowIndex: number \| null, ctx: { source: 'pointer' }) => void` | — | 行ホバーが変わったときの通知(uncontrolled でも呼ばれる)。`viewRowIndex` はフィルター / ソート適用後のビュー行 index。同値では発火しない(pointerenter は同一行内のセル跨ぎでも来るため)。用途: 複数グリッド間のホバー同期など。 |
| `onCellClick` | `(params: GridCellEventParams<T>) => void` | — | データセル(データ行 × 利用側の列)のクリックで呼ばれる。左ボタンのみで、押した位置と離した位置が同じセルのときだけ呼ばれる(範囲選択のドラッグはクリック扱いにしない)。読み取り専用セルでも呼ばれ、セル内の要素(checkbox 等)のクリックもそのセルのクリックとして通知する。`params` は `GridCellRef<T>`(`{ row, rowKey, rowIndex, sourceRowIndex, column, columnKey, colIndex, value }`)+ `event`(DOM 標準の `MouseEvent`)。列ヘッダー / 行番号 / グループ行 / ラベル行 / 展開行 / SSRM の未ロード行 / 合成列(展開トグル・行ドラッグハンドル)では呼ばれない。インライン関数可。詳細は「セル操作の通知」節。 |
| `onCellDoubleClick` | `(params: GridCellDoubleClickParams<T>) => void` | — | データセルのダブルクリック(タッチのダブルタップ含む)で、既定の動作(編集可能セルなら編集開始)の前に呼ばれる。読み取り専用セルでも呼ばれる。`params.preventDefault()` で既定の動作を止められる(`params.event.preventDefault()` では止まらない)。対象のセルは `onCellClick` と同じ。インライン関数可。 |
| `onActiveCellChange` | `(cell: GridCellRef<T> \| null) => void` | — | アクティブセルが変わったときに呼ばれる(クリック / キー操作 / `setActiveCell` など由来を問わない)。アクティブセルが無くなった / データセル以外(グループ行 / ラベル行 / 未ロード行 / 合成列)へ移ったときは `null`。行キー・列キー・位置(`rowIndex` / `colIndex`)がすべて同じなら呼ばれない(同じセルへの再設定)。座標が同じでも、ソートなどでその位置の行が変われば呼ばれる(`activeCellFollows: 'row'` では、並びが変わってアクティブセルが行に付いて動いただけのときは呼ばれない)。初回マウントでは呼ばれない。通知はペイント後(クリックでは `onCellClick` より先)。インライン関数可。 |
| `activeCellFollows` | `'position' \| 'row'` | `'position'`(差分の表示の `changedOnly` では `'row'`) | 並び(ソート中の値の変化・行の追加 / 削除・行ドラッグなど)が変わったときのアクティブセル(1.2.0 から)。`'position'` は表示位置(何行目か)に残り、同じ位置に来た別の行を指す(Excel と同じ。1.1 までと同じ)。`'row'` は押した行に付いていく(株価ボードのようにソートしたまま値が変わる表向け)。`'row'` では、アクティブセルの行だけの範囲(同じ行の何列か / その行の行選択)は一緒に動き、何行かにまたがる範囲は、範囲の中の行が入れ替わったら外してアクティブセルの 1 セルにする(選んだつもりの無い行をコピー・削除・貼り付けしないため。アクティブセルの行が動かなくても同じ。範囲の外だけが変わったときはそのまま)。全部の行にまたがる範囲(`Ctrl+A` など)と列選択はそのまま。表はスクロールしない(画面の外へ動いたら矢印キーでそのセルまで動く)。追う行が消えた・絞り込みで隠れたときは位置に残る。選択のドラッグ中は動かさず、離したときに付いていく。行の追加 / 削除で付いていくには `rowKeyGetter` が要る(無いと行のキーは `rows` の位置なので、上の行を消すと同じキーが別の行を指す)。`onActiveCellChange` は位置だけ動いたときは呼ばれない。clientSide だけ(serverSide は取り直すまで並びが変わらないので `'position'` のまま)。編集中のセルはどちらでも行に付いていく(アクティブセルと選択も一緒に)。`'row'` では、並べ替えの列を編集して確定してその行が動いたとき、`Enter` は確定する前の並びで下にあった行へ、`Tab` は編集した行の隣のセルへ動く(`'position'` は確定した後の並びのその位置の下 / 隣)。 |
| `enableColumnHeaderHover` | `boolean` | `true` | 列ヘッダーのホバー時にヘッダーセルを薄くハイライト。 |
| `noMatchingRowsText` | `string` | `localeText` の `noMatchingRows`(`'一致する行がありません'`) | フィルター結果 0 行時のオーバーレイ文言。serverSide(`dataSource`)では列 / グローバルフィルターが掛かった状態で 0 件のときにこちら、掛かっていなければ `noRowsText` を出す。 |
| `noRowsText` | `string` | `localeText` の `noRows`(`'表示する行がありません'`) | rows が 0 件のときの文言。 |
| `loading` | `boolean` | `false` | **読み込み中の表示**(1.15.0 から)。利用側が行を読み込んでいる間 `true` にする。行が無ければ本体に骨組みの行を出し(空の表の文は出さない)、行があれば見えている所を薄くして列見出しの下に動く線を出す(`serverSideRefetch="keep"` と同じ見た目)。行がある間は編集・貼り付け・`Delete`・フィルハンドル・置換をしない。表に `aria-busy`、既定の下部バーの件数の所は「読み込み中」。詳細は「読み込み中の表示(`loading`)」節。 |
| `ariaLabel` | `string` | — | 表(`role="grid"` の要素。ツリーデータでは `role="treegrid"`)のアクセシブル名。スクリーンリーダーが表を読み上げるときの名前で、1 画面に複数のグリッドを置くときは付けておくと区別できる(「アクセシビリティ」節)。 |
| `showTopBar` | `boolean` | `true` | 上部バー(ツールバー)の表示有無。`false` で `renderTopBar` / `enableGlobalFilter` に関わらず一切描画しない(表示のマスタースイッチ。矛盾指定時は `renderTopBar` より優先)。 |
| `showTopBarSummary` | `boolean` | `true` | 既定トップバーの summary chips(件数/フィルター/ソート)の表示有無。`renderTopBar` 未指定時のみ有効。これと `showTopBarFilter` がともに非表示なら既定トップバーは描画されない(空バーを出さない)。 |
| `showTopBarCounts` | `boolean` | `true` | 既定トップバーの Rows / Columns 件数 chips の表示有無。`showTopBarSummary=true`(かつ `renderTopBar` 未指定)のときのみ有効。Filter / Sort chips は対象外。 |
| `showTopBarFilter` | `boolean` | `true` | 既定トップバーのグローバルフィルター入力欄の表示有無。`renderTopBar` 未指定時のみ有効。`enableGlobalFilter=false` のときは本値に関わらず非表示。 |
| `globalFilterPlaceholder` | `string` | `localeText` の `globalFilterPlaceholder`(`'グローバルフィルター'`) | 既定トップバーのグローバルフィルター入力の placeholder。`renderTopBar` 未指定時のみ有効。 |
| `globalFilterIcon` | `ReactNode` | 組み込み検索アイコン | 既定トップバーのグローバルフィルター入力の左アイコン。`renderTopBar` 未指定時のみ有効。`undefined`=組み込みの検索(虫眼鏡)アイコン / `null`(など falsy)=アイコン無し / 任意 `ReactNode`=差し替え。クリアボタンは入力枠の内側右に `×` で表示され、入力が空のときは出ない。 |
| `localeText` | `Partial<GridLocaleText>` | 日本語 | グリッドが自分で出す文言(バー・メニュー・列フィルター・ツールパネル・検索・読み上げの名前・検証のメッセージなど)。変えたいキーだけを渡す(`{ noRows: 'データがありません' }`)。`{name}` の所は値に置き換わる。英語は入口 `/locales/en` の `localeTextEn`(`localeText={localeTextEn}`)。キーの一覧は「文言(`localeText`)と英語」節。 |
| `showBottomBar` | `boolean` | `true` | 下部バー(ステータスバー)の表示有無。`false` で `renderBottomBar` に関わらず一切描画しない(表示のマスタースイッチ。矛盾指定時は `renderBottomBar` より優先)。 |
| `showBottomBarCounts` | `boolean` | `true` | 既定ボトムバーの Rows / Columns 件数 chips(左側)の表示有無。`renderBottomBar` 未指定時のみ有効。右側の Active / Selection / 選択統計 / Cols は対象外。 |
| `showSelectionAggregates` | `boolean` | `true` | 2 セル以上を選んだとき、選択範囲の集計(平均 / データの個数 / 合計)を既定ボトムバーの右側(Active / Selection の隣の空き)に出す。数えるのは表示中のデータ行 × データ列のセルで(フィルターで隠れた行・グループ行・ラベル行・合成列は対象外)、合計 / 平均は数値と数値の文字列だけ(グループ集計と同じ判定)、データの個数は空でないセル。大きな選択は時間分割で計算し、その間は「集計中…」。SSRM では読み込み済みの行だけで計算し「読み込み済みの行のみ」と添える。`false` では計算もせず `slotContext.selectionAggregates` は `null`(「選択範囲の集計」節)。バーに入りきらない項目は、途中で切らずに丸ごと出さない(平均 → データの個数 → 合計の順に隠す。1.0.1 から)。 |
| `showFilterChipBar` | `boolean` | `false` | フィルターチップバー(適用中の列フィルターをトップバー直下にチップで常時表示)の表示有無(opt-in)。有効フィルター 0 件時はバーごと非表示(空バーは出さない)。`showTopBar` とは独立。チップ本体クリックで対象列へジャンプしてフィルター popover を開き、× で個別クリア、「すべてクリア」は列フィルターのみ対象(グローバルフィルターは対象外)。 |
| `renderTopBar` | `(ctx: SpreadsheetGridSlotContext<T>) => ReactNode` | 内蔵トップバー | 上部バーの差し替え。未指定時は内蔵トップバー(summary chips + フィルター入力。内訳は `showTopBarSummary` / `showTopBarFilter` で制御。フィルター入力は `enableGlobalFilter=true` が前提)。`showTopBar=false` 時は本指定に関わらず描画されない。 |
| `renderBottomBar` | `(ctx: SpreadsheetGridSlotContext<T>) => ReactNode` | 内蔵ボトムバー | 下部バーの差し替え。未指定時は内蔵ステータスバー。`showBottomBar=false` 時は本指定に関わらず描画されない。 |
| `className` | `string` | — | ルート要素の class。 |
| `style` | `CSSProperties` | — | ルート要素(`.ssg-root`)のインライン style。`classNames.root` の style とマージされ、こちらが後勝ち。 |
| `classNames` | `GridClassNames` | — | パーツ別の追加スロット。各値は `GridSlotProps`(`string \| { className?, style? }`)で、StyleX の `stylex.props(...)` の戻り値をそのまま渡せる。全 25 スロット配線済み(一覧と規則は「パーツ別スロット」節)。レンダー毎に新しいオブジェクトを渡してもよい(内容の署名で memo)。基底 class は未レイヤー・特異度 (0,1,0)のため同特異度のクラスは読み込み順で決まる(確実な上書きは連結セレクタか `style.layer.css`)。Tailwind CSS v4 のユーティリティはレイヤー(`@layer utilities`)の中にあるので、読み込み順に関係なく `style.css`(未レイヤー)に負けて効かない。`style.layer.css` + レイヤー順の宣言(`@layer theme, base, ssg-base, components, utilities;`)にするか、`!` を付ける。 |
| `getRowClassName` | `(row: T, rowIndex: number, ctx: RowStyleContext<T>) => GridSlotProps \| undefined` | — | 行ごとの追加 class(または `{ className, style }`)。行コンテナ + 行ヘッダー「#」セル + 各データセルに付与され、Tailwind / StyleX での行ハイライトに使える。`style` はインラインで付与され、座標 / 寸法はグリッドが後勝ち(返した style は内容比較で memo される)。第 3 引数 `ctx` は `{ row, rowIndex, sourceRowIndex, rowKey, isSelected, pinned? }`(「補助型」節参照)。固定行(`pinnedTopRows` / `pinnedBottomRows`)にも呼ばれ、そのときは `ctx.pinned` が `'top'` / `'bottom'`(`rowIndex` / `sourceRowIndex` は固定行の中の位置)。既存の 2 引数関数もそのまま動く(後方互換)。グループ行は対象外。class と style は行と各セルの両方に付くので、`opacity` / `filter` のように重なる指定は style で返さず、class を返して `.ssg-body-row.<class>` で行だけに当てる(style の `opacity: 0.5` は 0.25 になる)。 |
| `onStateChange` | `(state: GridState) => void` | — | 永続スライス(手動リサイズ幅 / フィルター / ソート。ページ送りのページと 1 ページの行の数も = 1.15.0 から)が**実際に変化したとき**に最新 `GridState` を渡して呼ばれる。保存タイミングの signal(例: localStorage 自動保存)。発火規約は「状態の保存 / 復元」節を参照。 |
| `includeGroupingInState` | `boolean` | `false` | 行のグループ化(各列の `rowGroup`)と折りたたんだグループ(`collapsedGroups`)を状態に入れる(1.2.0 から)。`getState()` / `onStateChange` の値に入り(グループの開閉でも `onStateChange` が呼ばれる)、`applyState` / `initialState` / `restoreColumnsFromState` で戻る。既定は 1.1 までと同じく入れない。詳細は「状態の保存 / 復元」節。 |
| `initialState` | `Omit<GridStatePatch, 'columns'>` | — | 状態(列幅 / フィルター / ソート。ページ送りの `page` / `pageSize` も = 1.15.0 から)の初期値。**最初の 1 回(マウント時)だけ**使い、後から変えても今の状態は変わらない(変えるときは `applyState`)。最初の描画・サーバーの描画(SSR)・serverSide の最初の `getRows` から効き(clientSide で 5 万行を超える表のグローバルフィルター `filters.globalText` だけは、時間を分けて評価するので最初の描画の少し後に効く)、`getState()` もその値を返す。マウント時は `onStateChange` / `onFiltersChange` / `onSortChange` を呼ばない。`getState()` の値をそのまま渡せる(列メタの `columns` は使わない。列の並び / 表示 / 固定は `columns` prop で決める。保存した値から戻すときは `restoreColumnsFromState(columns, saved)` で作った配列を渡す。並び / 表示 / 固定が `columns` prop と見た目で違うときだけ開発時に警告)。今の `columns` に無い列の幅 / フィルター / ソートは捨てる(開発時に警告)。URL のクエリや保存した状態から戻すときに使う。 |
| `onFiltersChange` | `(filters: GridFilterState) => void` | — | フィルター状態(`globalText` + `columnFilters`)が**実際に変化したとき**だけ、そのスライスの複製を渡して呼ばれる。`onStateChange` は列幅 / 列メタでも呼ばれるため、記述子から WHERE を組み立てるなどフィルターだけを追いたい用途向け。規約は `onStateChange` と同じ(初回非発火 / 同値非発火 / `applyState` でも発火)。 |
| `onSortChange` | `(sort: GridSortState) => void` | — | ソート状態が**実際に変化したとき**だけ、その複製を渡して呼ばれる(ORDER BY の組み立てなど)。規約は `onFiltersChange` と同じ。 |
| `onScroll` | `(params: GridScrollEventParams) => void` | — | スクロール位置の変化通知(rAF で 1 フレーム 1 回に間引き・縦横どちらの変化でも発火)。`params` は `{ top, left, source, atBottom }`(px。`atBottom` は縦のスクロールが末尾にあるか = ハンドルの `isAtBottom()` と同じ判定。1.2.0 から)。`source: 'api'` は `setScrollPosition` / `scrollTo*` 系由来(と、スクロールの位置を縮めて写す大きな表で、行の増減のときに見ている行を保つための合わせ直し)、`'user'` はそれ以外(ホイール / ドラッグ / キーボードのほか、絞り込みや行の高さの測り直しで表が縮み、ブラウザが位置を詰めた分も `'user'` で届く)。2 グリッドの双方向スクロール同期は `source === 'user'` のときだけ相手へ反映することでループを止められる。インライン関数可(latest-ref 経由)。 |
| `enableContextMenu` | `boolean \| 'standard'` | `false` | コンテキストメニュー機能の有効化(マスタースイッチ)。他機能の `enable*` と同じく**既定 OFF**。`false` のあいだは `getContextMenuItems` を渡しても発火せず、右クリックはブラウザ標準メニューのまま。`true` は `getContextMenuItems` が返した項目のメニュー。`'standard'` は `getContextMenuItems` が無くても標準の項目(切り取り・コピー・貼り付け・行の挿入と削除・内容を消す・メモ・値で絞り込む・並び替え・変更の取り消し)のメニューを出す(1.18.0 から。`getContextMenuItems` があればその項目。`/lite` では `standardContextMenuFeature` も要る)。詳細は「コンテキストメニュー」節。 |
| `getContextMenuItems` | `(params: GridContextMenuParams<T>) => readonly GridContextMenuEntry[]`(`GridContextMenuEntry` = `GridContextMenuItem \| GridContextMenuItemName`) | — | セル/行のコンテキストメニューの項目。右クリックと、アクティブセルでの `Shift+F10` / メニューキー(1.1.0)のときだけ呼ばれ(1 回の操作で 1 回)、返した項目でメニューを描画する。項目の代わりに標準の項目の名前(`'copy'` / `'separator'` など = `GridContextMenuItemName`)を入れられ、`params.defaultItems`(この表とこの対象で使える標準の項目の名前)を広げて自分の項目と混ぜられる(1.18.0 から)。opt-in は `enableContextMenu={true}`(か `'standard'`)かつ本コールバックの指定。**`[]` を返したとき(名前だけで押せる項目が 1 つも無いときも)はブラウザ標準の右クリックメニューへフォールスルー**(空パネルは出さない)。SSRM 未ロード行では開かない。ヘッダー右クリックは列メニュー(`enableColumnMenu`)が担当し、本メニューはボディ(セル / 行NO ガター)専用。詳細は「コンテキストメニュー」節を参照。 |
| `onContextMenuOpen` | `(params: GridContextMenuParams<T>) => void` | — | コンテキストメニューが実際に開いた直後の通知(項目が 1 件以上あり表示された場合のみ)。
| `cellNotes` | `readonly GridCellNote[]` | — | 画面で書けるセルのメモ(1.18.0 から)。行のキー × 列のキーの `{ rowKey, columnKey, text, readOnly? }` を利用側が持つ(controlled)。メモのあるセルは右上の印とツールチップ(列の `cellNote` の後ろに改行でつなぐ)。右クリックの標準の項目「メモを追加 / 編集 / 削除」・`Shift+F2`・ハンドルの `openCellNote` でメモの画面を開く。データの行と利用側の列のセルだけで、`rowKeyGetter` が要る。行を消してもメモは配列に残る(要らなければ利用側で消す)。`/lite` では `cellNotesFeature` も要る。詳細は GridColumn の「画面で書けるメモ(`cellNotes`)」節。 |
| `onCellNotesChange` | `(next: GridCellNote[], change: GridCellNoteChange) => void` | — | メモの画面で足した・直した・消したときに、新しい配列と 1 つの変更(`{ type: 'add' \| 'edit' \| 'delete', rowKey, columnKey, note, previous }`。`type` で分かれる型で、`'add'` は `previous` が `null`、`'delete'` は `note` が `null`、`'edit'` はどちらもメモ)を渡す(1.18.0 から)。`next` を `cellNotes` に戻す。無い表ではメモは見るだけ。`readOnly` の表でもメモは書ける(セルの値ではないため)。メモの変更は元に戻すの履歴に入らない。 |
| `scrollHint` | `boolean \| ScrollHintOptions<T>` | —(無効) | **スクロール位置インジケーター**。スクロール中にスクロールバー脇へ行番号バブル(「行 N / 総行数」+ 任意の列値)と行目盛りルーラーを表示し、スクロールバー帯のホバーで「行 N へ」のジャンプ先プレビューを出す。`true` は全既定(`{ bubble: true, ruler: true, scrollbar: true, trigger: 'scroll', minRows: 0 }`)と同義。`minRows` で「表示行数がしきい値以上のときだけ有効」のデータ量ゲートも掛けられる。表示は総行数とスクロール位置のみで駆動されるため **clientSide / SSRM の全構成で動作**。オーバーレイは `pointer-events: none` で既存操作へ一切干渉しない。詳細は「スクロール位置インジケーター」節と[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/scroll-hint)を参照。 |
| `detailRow` | `DetailRowOptions<T>` | —(無効) | **展開行(Master/Detail)**。マスター行の直下に、行順(view index)を変えずに全幅の帯を差し込み、その中(カード)へ `render` の返す任意の React 要素(自前のサブグリッド / フォーム / 集計パネル等)を描画する。指定時のみ有効で、未指定なら既存の描画・状態・イベント経路は一切変わらない。`{ render, height?, isExpandable?, showToggleColumn?, className? }`。clientSide / serverSide の両方で使える(serverSide の制約は節内)。詳細は「展開行(Master/Detail)」節と[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/detail-row)を参照。 |
| `onExpandedDetailRowKeysChange` | `(keys: GridRowKey[]) => void` | — | 展開中の展開行のマスター行キー集合が**変化したとき**に呼ばれる(開閉の永続化・外部同期用)。初回マウントでは発火しない。インライン関数可(latest-ref 経由)。 |
| `labelRow` | `LabelRowOptions<T, L>` | —(無効) | **ラベル行(見出し / 区切り行)**。`rows` の中で `isLabelRow(row)` が true の行を「行数に数えない見出し」として、3 ペインを跨ぐ全幅の帯で描画する(中身は `render` で任意の React 要素に差し替え可。横スクロールしても左端に留まる)。編集 / 選択 / コピー / エクスポートの既定対象外で、行番号も消費しない。ソート / フィルターは既定でラベル行から次のラベル行までの区間(セクション)に閉じる(`sortMode`)。`sticky: true` で現在セクションのラベルを列ヘッダー直下に固定。`{ isLabelRow, getLabel, render?, height?, className?, sticky?, sortMode?, keepEmptySections?, exportText? }`。行グルーピング(`rowGroup`)とは別機能で併用不可。詳細は「ラベル行(見出し / 区切り行)」節と[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/label-rows)。 |
| `totalRow` | `boolean \| TotalRowOptions<T>` | —(無効) | **合計行**。表の下端に合計行を固定表示する(縦スクロールしても動かず、横スクロールと左右の固定列には付いていく)。列ごとの集計は `GridColumn.aggFunc`(行グルーピングと共通)で決め、フィルター後のデータ行で計算し直す(ラベル行は数えず、グルーピング中は折りたたんだ行も数える)。合計以外の組み込み集計は値の前に種類(平均 / 最小 / 最大 / 個数)を出す。表示専用(選択 / 編集 / 貼り付け / コピーの対象外)。`true` で既定値、オブジェクトで `{ label?, values?, renderCell?, height?, className? }`。serverSide は計算せず `values` の値だけを出す。エクスポートは `includeTotalRow: true` のときだけ末尾に含める。詳細は「合計行」節。 |
| `pinnedTopRows` | `T[]` | —(無効) | **固定行(上)**。列見出しのすぐ下に固定して表示する行(縦スクロールしても動かず、横スクロールと左右の固定列には付いていく)。目標値・前年の実績・平均のような比べる行を、本体の行とは別の配列で渡す(`rows` には入れない)。セルは列の `valueFormatter` / `renderCell`(`ctx.pinned` が `'top'`)/ `cellClassName` / 条件付き書式で描く。表示専用(選択 / 編集 / 貼り付け / コピー / キー操作 / セル内検索(`find`)の対象外。並べ替え / フィルターも効かない)。行の高さは `rowHeight`。エクスポートは `includePinnedRows: true` のときだけ。詳細は「固定行」節。 |
| `pinnedBottomRows` | `T[]` | —(無効) | **固定行(下)**。表の下端(合計行(`totalRow`)があればそのすぐ上。`pinnedBottomRowsPlacement: 'belowTotal'` なら合計行の下)に固定して表示する行。ほかは `pinnedTopRows` と同じ(`ctx.pinned` は `'bottom'`)。 |
| `pinnedBottomRowsPlacement` | `'aboveTotal' \| 'belowTotal'` | `'aboveTotal'` | 合計行(`totalRow`)があるときの下の固定行の位置(1.2.0 から)。`'aboveTotal'` は合計行のすぐ上、`'belowTotal'` は合計行の下(小計 → 消費税 → 税込のように、合計から続けて計算した行を並べるとき)。どちらも表の下端に留まり、行が少ないときは最後の行の直後に来る。エクスポート(`includePinnedRows`)の行の順と読み上げの順(`aria-rowindex`)も同じ並び。合計行が無いときは何もしない。 |
| `columnGroups` | `readonly GridColumnGroup[]` | —(無効) | **列のグループ(多段の列見出し)**。列見出しの上に、いくつかの列をまとめた見出しの段を足す(1.6.0 から)。グループは列の `key`(`children`)で書き、`columns` はそのまま。段の数は一番深いグループで決まり、グループに入らない列・浅いグループの列・グリッドが足す列(行番号など)の見出しは上の段まで伸びる。左右の固定列の境目をまたぐグループは、ペインごとに分けて名前をそれぞれに出す。列はグループの中でだけ動かせ、グループの見出しの掴み手でグループごと動く(`onColumnsChange` 指定時)。グループの見出しを押すと中の列をまとめて選び(`Shift` で広げる)、右端を引くと中の列の幅を比のまま変える。`collapsible` のグループは開閉のボタンを出す。横にスクロールしてもグループの名前は見えている所に留まる。エクスポートは `includeColumnGroups: true` のときだけ。詳細は「列のグループ」節。 |
| `columnGroupHeaderHeight` | `number` | `headerHeight` | 列のグループ(`columnGroups`)の段 1 つの高さ(px。1.6.0 から)。書かなければ列見出しの行と同じ高さ。 |
| `onColumnGroupOpenChange` | `(params: ColumnGroupOpenChangeParams) => void` | — | 列のグループ(`collapsible`)を開閉したときの通知(1.6.0 から)。開閉のボタン・`setColumnGroupOpen`・`applyState` のどれでも、開閉が変わったグループごとに 1 回呼ぶ(最初の描画では呼ばない)。`params = { groupKey, open, closedGroups }`(`closedGroups` は閉じている開閉できるグループのキーの一覧)。 |
| `treeData` | `GridTreeDataOptions<T>` | —(無効) | **ツリーデータ(親子のある行)**。平らな `rows` を、`getParentKey(row)` が返す親の行のキーで木にし、`column` の列のセルを深さぶん字下げして開閉の印を出す(1.9.0 から)。`rowKeyGetter` が要り、clientSide だけ。`{ getParentKey, column, defaultOpenDepth? }`(`defaultOpenDepth` は最初に開く深さ。既定 `'all'`)。並べ替えはきょうだいの中で、絞り込みは当たった行とその下の行・そこまでの親を出す。`aggFunc` を書いた列は、子を持つ行のセルに下にある末端の行の集計を出す(読み取り専用)。`rowGroup` / `labelRow` / `enableRowDrag` とは一緒に使えない(ツリーデータが勝ち、開発時に警告)。詳細は「ツリーデータ」節。 |
| `onTreeRowOpenChange` | `(params: TreeRowOpenChangeParams) => void` | — | ツリーデータ(`treeData`)の行を開閉したときの通知(1.9.0 から)。`params = { rowKey, open }`。開閉の印・キー(`Alt+Shift+↓` / `Alt+Shift+↑`)・`setTreeRowOpen`・`revealRow`・検索の移動で開いた行ごとに 1 回呼ぶ。`expandAllTreeRows` / `collapseAllTreeRows` / `applyState` では呼ばない(今の開閉は `getState().closedTreeRows`)。 |
| `pagination` | `boolean \| GridPaginationOptions` | —(無効) | **ページ送り**(1.15.0 から)。見た目の行を `pageSize` ごとに区切って 1 ページずつ見せ、既定の下部バーの右にページ送り(行の範囲・ページの番号・「表示件数」)を出す。`true` は既定(1 ページ 50 行・表示件数 `[20, 50, 100]`)。`GridPaginationOptions` = `{ pageSize?, pageSizeOptions?, autoPageSize? }`。ハンドルの行の番号は全ページの通し番号。詳細は「ページ送り(`pagination`)」節。 |
| `onPageChange` | `(info: GridPageInfo) => void` | — | ページか 1 ページの行の数が変わったときに呼ばれる(1.15.0 から)。`GridPageInfo` = `{ page, pageCount, pageSize, rowCount, firstRow }`(`page` は 0 始まり)。最初の描画では呼ばない。ページ送りのボタン・「表示件数」・ハンドル・絞り込みや並べ替えで 1 ページ目へ戻ったとき・行が減ってページを寄せたときに呼ぶ。 |
| `fillHandle` | `boolean \| FillHandleOptions<T>` | —(無効) | **フィルハンドル**。選択範囲(無ければアクティブセル)の右下に小さな四角を出し、引いた先のセルを**連続データ**(1, 2, 3 … / 日付 / 曜日・月の名前 / `P-001` のような末尾の数)か**セルのコピー**で埋める(Excel のオートフィル)。ドラッグ中は埋める範囲を点線で、いちばん遠いセルへ入る値をポインタの近くに出し、`Ctrl`(Mac は `⌘`)で埋め方を入れ替え、`Escape` でやめる。離したあとは右下のボタンで「連続データ / セルのコピー」を選び直せる(元に戻す 1 回で埋める前へ)。ハンドルのダブルクリックで隣の列に値が続くところまで下へ埋める。書き込みは貼り付けと同じ規則(編集できないセル・`validate` の reject は飛ばす / undo の対象)。`readOnly` や書き込み先が無い(`onRowsChange` も `dataSource.updateRows` も無い)ときは出さない。`true` で既定、オブジェクトで `{ getFillValue? }`。詳細は「フィルハンドル」節。 |
| `enableRowDrag` | `boolean` | `false` | **行ドラッグ並び替え**。先頭にドラッグハンドル列(幅 28px・タイトル無しの合成列。左固定列があれば左固定側)を挿入し、ハンドル(⋮⋮)を掴んで行を上下へ動かせる。確定時は `onRowsChange` へ移動後の**新配列**を渡し(履歴ラッパ経由 = undo/redo 対象)、続けて `onRowMove` を呼ぶ。clientSide(`rows` + `onRowsChange`)専用で、`dataSource`(serverSide)/ 行グルーピング中 / `onRowsChange` 未指定ではハンドル列を出さない。ソート / フィルター適用中はハンドルを淡色 + 理由ツールチップにして操作を無効化する(列は残る)。詳細は「行ドラッグ並び替え」節と[ガイド](https://spreadsheet-grid.vercel.app/docs/guides/row-drag)。 |
| `isRowDraggable` | `(row: T, ctx: RowDragContext) => boolean` | 全行可 | 行ごとのドラッグ可否。`false` の行にはハンドルを描画しない。`ctx = { rowKey, sourceRowIndex }`。 |
| `onRowMove` | `(params: RowMoveParams<T>) => void` | — | 行移動の確定後(`onRowsChange` の直後)に呼ばれる。`params = { rowKey, fromIndex, toIndex, rows }`(index は元 `rows` 配列基準、`rows` は `onRowsChange` と同じ新配列参照)。ハンドルの `moveRow()` による移動でも呼ばれる。 |
| `canDropRow` | `(params: RowDropParams<T>) => boolean` | どこでも可 | 行ドラッグで、そこへ落とせるか(1.2.0 から)。`false` の位置ではガイド線を出さず、離しても動かさない(`rowDragMotion: 'live'` は落とせる最後の位置に留まる)。`params = { row, rowKey, fromIndex, toIndex, rowAbove, rowBelow, rows }`(`fromIndex` / `toIndex` は `onRowMove` と同じ、`rowAbove` / `rowBelow` は落とした後に掴んだ行のすぐ上 / すぐ下に来る行(先頭 / 末尾なら `undefined`)、`rows` は動かす前の配列)。落とす位置が変わるたびに呼ぶので軽い関数にする。ハンドルの `moveRow()` には効かない。 |

### バーの表示制御(top / bottom)

トップ / ボトムバーは次の優先順で解決される。

- **`showTopBar` / `showBottomBar`(マスタースイッチ)**: `false` ならそのバーは一切描画されない(`render*` / `enable*` より優先)。
- **`renderTopBar` / `renderBottomBar`(カスタム)**: 指定時はそのまま描画。トップバーの内訳 props(`showTopBarSummary` / `showTopBarFilter`)はカスタム側が中身を決めるため関与しない。
- **既定バー**: `render*` 未指定時のフォールバック。

既定トップバーは **summary chips(左)** と **グローバルフィルター入力(右)** の 2 パートからなり、独立に出し分けできる。

| やりたいこと | 設定 |
| --- | --- |
| バーごと消す | `showTopBar={false}` |
| summary だけ(フィルター入力なし) | `showTopBarFilter={false}` |
| フィルター入力だけ(summary なし) | `showTopBarSummary={false}` |
| トップの行 / 列の件数だけ消す | `showTopBarCounts={false}` |
| ボトムの行 / 列の件数だけ消す | `showBottomBarCounts={false}` |
| 選択範囲の集計(平均 / データの個数 / 合計)を消す | `showSelectionAggregates={false}` |
| 適用中の列フィルターをチップで常時表示 | `showFilterChipBar`(既定 OFF) |
| ページ送りを自前の下部バーに描く | `renderBottomBar` の `ctx.pagination`(「ページ送り(`pagination`)」節) |
| フィルター機能ごと無効 + summary は残す | `enableGlobalFilter={false}` |
| 完全に自前のバー | `renderTopBar={(ctx) => …}` |

`showTopBarSummary` と `showTopBarFilter`(実効は `showTopBarFilter && enableGlobalFilter`)がともに `false` の場合、既定トップバーは描画されない(空バーを出さない)。

ボトムバーは行 / 列の件数を `showBottomBarCounts`、選択範囲の集計を `showSelectionAggregates` で出し分けできる(右側のセル / 範囲 / 選択の大きさ / 列数は対象外)。それ以外の内訳を変えたい場合は `renderBottomBar` を使う。
ページ送り(`pagination`)があるときは、既定ボトムバーの右にページ送りを出す(1.15.0 から)。`showBottomBar={false}` の表は表の下の帯に出し、`renderBottomBar` の表は出さずに `ctx.pagination` を渡す(自前で描く)。

### 文言(`localeText`)と英語

グリッドが自分で出す文言(上部 / 下部のバー、列メニュー、列フィルター、ツールパネル、セル内検索、フィルハンドル、行グループの行、読み上げの名前とツールチップ、組み込みの検査のメッセージ、serverSide の失敗のバー、エクスポートの小計など)は、すべて `localeText` で変えられます。既定は日本語です。英語にするときは入口 `@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn` を渡します(英語の文言は別の入口なので、日本語のまま使う利用者の JS には入りません)。

```tsx
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';

// 英語にする
<SpreadsheetGrid localeText={localeTextEn} … />

// 英語のうち一部だけ変える
<SpreadsheetGrid localeText={{ ...localeTextEn, rowCount: 'Showing {shown} of {total}' }} … />

// 日本語のまま一部だけ変える(渡さなかったキーは既定のまま)
<SpreadsheetGrid localeText={{ noRows: 'データがありません' }} … />
```

- 値は文字列か関数です(型 `GridLocaleTextTemplate`)。文字列は `{name}` の所が値に置き換わり、関数は値を受け取って文字列を返します(数で言い方が変わる言語のため。例 ``filterColumns: ({ count }) => (count === 1 ? '1 column' : `${count} columns`)``)。関数を入れた表は、コンポーネントの外で作るか `useMemo` で包んでください(関数は参照で比べるので、描くたびに新しい関数を作ると、そのたびに文言を使う部分がすべて描き直されます)。
- 曜日(`calendarWeekdays`)と月(`calendarMonths`)は配列(日曜から 7 つ / 1 月から 12)です。
- Next.js(App Router)では、`localeTextEn` は関数を含むので、サーバーコンポーネントから props で渡せません(開くと 500、静的なページはビルドが止まる。型の検査は通る)。グリッドを描く `'use client'` のファイルの中で import して渡してください。サーバーからは言語(`'en'` などの文字)だけを渡します。
- 文言を渡す prop(`noRowsText` / `noMatchingRowsText` / `globalFilterPlaceholder` / `totalRow.label` / `GridAskBar` の `placeholder` / `label`)を渡したときは、そちらが優先です。
- 英語でも、日付の書き方(`yyyy/mm/dd`)・数の書き方・件数の数字(区切りを入れない `行 1000000 / 1000000`)は変わりません。列の `valueFormatter` など利用側が渡す文字も変わりません。
- `localeText={{ … }}` をその場で書いても、中身(文字列・配列・関数の参照)が同じ間は作り直しません。
- `localeText` を途中で変えると(言語の切り替えなど)、グリッドの文言はすぐに変わります。ただし、出ている間に変えた serverSide の保存の失敗の吹き出し(数秒で消える)は前の文言のままです。
- 展開行(`detailRow`)のカードの中などに別のグリッドを置くときは、そのグリッドにも `localeText` を渡します(外のグリッドの文言は引き継ぎません)。
- 開発時の console の警告は、言語によらず日本語の行と英語の行の 2 行です(本番では出ません)。
- AI バー(`GridAskBar` / `useGridAsk`)の文言は、`GridAskBar` の `localeText` で別に渡します(「ことばで絞り込み」の「AI バーの文言(`localeText`)」)。

キーの一覧(既定と英語):

**上部 / 下部のバー**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `rowCount` | `行 {shown} / {total}` | `Rows {shown} of {total}` | 行の件数。`{shown}` = 表示中の行数、`{total}` = 全部の行数(ラベル行は数えない)。 |
| `loadingRows` | `読み込み中` | `Loading…` | 読み込み中(`loading`)の既定の下部バーの件数の所の文字(1.15.0 から)。 |
| `columnCount` | `列 {shown} / {total}` | `Columns {shown} of {total}` | 列の件数。`{shown}` = 表示中の列数、`{total}` = 全部の列数。 |
| `filterSummary` | `絞り込み: {value}` | `Filter: {value}` | 絞り込みの要約。`{value}` は `none` / `filterGlobal` / `filterColumns`(両方なら ` + ` でつなぐ)。 |
| `filterGlobal` | `「{text}」` | `"{text}"` | 検索欄の文字(`{text}`。長いと 16 文字で切る)。 |
| `filterColumns` | `{count} 列` | (数で変わる) | 列の絞り込みの数(`{count}`)。 |
| `sortSummary` | `並び替え: {value}` | `Sort: {value}` | 並び替えの要約。`{value}` は `none` か、`sortEntry` を `listSeparator` でつないだもの。 |
| `sortEntry` | `{column}({direction})` | `{column} ({direction})` | 並び替えの 1 列。`{column}` = 列の見出し、`{direction}` = `sortAscending` / `sortDescending`。 |
| `sortAscending` | `昇順` | `ascending` | 昇順(バーの要約)。 |
| `sortDescending` | `降順` | `descending` | 降順(バーの要約)。 |
| `activeCell` | `セル {cell}` | `Cell {cell}` | アクティブセルの番地(`{cell}`。無ければ `none`)。 |
| `selection` | `範囲 {range}` | `Range {range}` | 選択範囲(`{range}`。`B3:D5` / 行 `3:5` / 列 `B:D`。無ければ `none`)。 |
| `selectionSize` | `{cells} セル / {rows} 行` | (数で変わる) | 選択範囲の大きさ。`{cells}` = セル数、`{rows}` = 行数。 |
| `selectedColumns` | `{count} 列` | (数で変わる) | 選択範囲の列数(`{count}`)。 |
| `detailColumnName` | `詳細` | `Details` | 展開のボタンの列の名前(アクティブセルがこの列にあるときの番地「詳細 7」)。 |
| `rowDragColumnName` | `移動` | `Move` | 行を動かすハンドルの列の名前(番地「移動 7」)。 |
| `aggregateAverage` | `平均` | `Average` | 選択範囲の集計の平均。 |
| `aggregateCount` | `データの個数` | `Count` | 選択範囲の集計のデータの個数。 |
| `aggregateSum` | `合計` | `Sum` | 選択範囲の集計の合計。 |
| `aggregateComputing` | `集計中… {percent}%` | `Calculating… {percent}%` | 大きな選択範囲を集計している間(`{percent}` = 進み具合)。 |
| `aggregatePartial` | `読み込み済みの行のみ` | `Loaded rows only` | serverSide で読み込んでいない行を飛ばして集計したときの添え書き。 |
| `none` | `なし` | `—` | 「なし」(絞り込み / 並び替え / アクティブセル / 選択範囲が無いとき)。 |
| `listSeparator` | `、` | `, ` | 並べた項目の区切り(並び替えの列)。 |
| `globalFilterPlaceholder` | `グローバルフィルター` | `Filter all columns` | 上部バーの検索欄の placeholder(prop `globalFilterPlaceholder` を渡せばそちら)。 |
| `globalFilterLabel` | `表全体を検索` | `Search the whole table` | 上部バーの検索欄の読み上げの名前(placeholder を空にしたとき)。 |
| `clearGlobalFilter` | `フィルターをクリア` | `Clear filter` | 上部バーの検索欄の × の読み上げの名前。 |
| `toggleFilterPanel` | `フィルター管理パネルを開閉` | `Show or hide the filter panel` | 上部バーの絞り込みの要約(押せるとき)のツールチップと、読み上げの名前の後半(前半は見えている要約。1.0.2 から。1.0.1 まではこの文だけが名前)。 |
| `paginationLabel` | `ページ` | `Pagination` | ページ送り(`pagination`)の読み上げの名前(`<nav aria-label>`。1.15.0 から)。 |
| `pageRange` | `{from}–{to} / {total} 行` | `{from}–{to} of {total}` | ページ送りの今のページの行の範囲(ページを替えたときの読み上げにも使う)。`{from}` / `{to}` は 1 から数えた行、`{total}` は全ページの行の数。 |
| `pageRangeEmpty` | `0 行` | `0 rows` | 同上で行が 0 のとき。 |
| `previousPage` | `前のページ` | `Previous page` | ページ送りの ‹ のボタンの名前とツールチップ。 |
| `nextPage` | `次のページ` | `Next page` | ページ送りの › のボタンの名前とツールチップ。 |
| `goToPage` | `ページ {page}` | `Page {page}` | ページの番号のボタンの名前(`{page}` は 1 始まり)。 |
| `pageOfPages` | `{page} / {pageCount}` | `{page} of {pageCount}` | 狭い表で縮めたページ送りの「3 / 25」。 |
| `pageSizeLabel` | `表示件数` | `Rows per page` | ページ送りの「表示件数」の選ぶ欄の名前。 |

**共通**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `clear` | `クリア` | `Clear` | 「クリア」のボタン / ツールチップ。 |
| `clearAll` | `すべてクリア` | `Clear all` | 「すべてクリア」のボタン。 |
| `close` | `閉じる` | `Close` | 「閉じる」のボタン / 読み上げの名前。 |
| `apply` | `適用` | `Apply` | 列フィルターの「適用」。 |
| `retry` | `再試行` | `Retry` | 読み込みに失敗したときの「再試行」。 |
| `blank` | `(空白)` | `(Blank)` | 空の値の表示(グループ、列フィルターの候補、条件の要約)。 |
| `noOptions` | `候補がありません` | `No options` | 選択肢が無いとき(select エディタ、列フィルター)。 |

**表の本体と見出し**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `noRows` | `表示する行がありません` | `No rows to show` | 行が 0 件のとき(prop `noRowsText` を渡せばそちら)。 |
| `noMatchingRows` | `一致する行がありません` | `No matching rows` | 絞り込みで行が 0 件のとき(prop `noMatchingRowsText` を渡せばそちら)。 |
| `selectAllRows` | `すべての行を選択` | `Select all rows` | 見出しのチェックボックスの読み上げの名前。 |
| `selectRow` | `行 {row} を選択` | `Select row {row}` | 行のチェックボックスの読み上げの名前(`{row}` = 行番号)。 |
| `sortedAscending` | `昇順で並び替え中` | `Sorted ascending` | 見出しの並び替えの印のツールチップ。 |
| `sortedDescending` | `降順で並び替え中` | `Sorted descending` | 見出しの並び替えの印のツールチップ。 |
| `sortPriority` | ` (優先度 {priority})` | ` (priority {priority})` | 複数の列で並べたときの優先度(上の 2 つの後ろに付く)。 |
| `columnFiltered` | `フィルター適用中` | `Filtered` | 見出しの絞り込みの印のツールチップ。 |
| `dragColumn` | `ドラッグで列を移動` | `Drag to move the column` | 見出しのつまみのツールチップ。 |
| `columnMenu` | `列メニュー` | `Column menu` | 見出しの ⋮ のツールチップ。 |
| `columnMenuFor` | `{column} の列メニュー` | `Column menu for {column}` | 見出しの ⋮ の読み上げの名前。 |
| `showDetails` | `行 {row} の詳細を開く` | `Show details for row {row}` | 展開のボタン(閉じているとき)の読み上げの名前(`{row}` = 行見出しと同じ行番号)。 |
| `hideDetails` | `行 {row} の詳細を閉じる` | `Hide details for row {row}` | 展開のボタン(開いているとき)の読み上げの名前(`{row}` = 行見出しと同じ行番号)。 |
| `expandGroup` | `{group} を展開` | `Expand {group}` | グループ行の ▸ の読み上げの名前。 |
| `collapseGroup` | `{group} を折りたたみ` | `Collapse {group}` | グループ行の ▾ の読み上げの名前。 |
| `groupRowCount` | `({count}件)` | (数で変わる) | グループ行の件数(`{count}` は桁区切りした文字)。 |
| `editCell` | `{column} を編集` | `Edit {column}` | セルのエディタの読み上げの名前。 |
| `cellInput` | `セルへの入力` | `Cell input` | `imeDirectInput` の入力受けの読み上げの名前。 |
| `sizingColumns` | `列幅を計算中…` | `Sizing columns…` | 列の幅を自動調整している間。 |
| `applyingFilter` | `適用中 {percent}%` | `Filtering {percent}%` | 大きな表で検索欄の文字を当てている間。 |
| `dragRow` | `ドラッグで行を移動` | `Drag to move the row` | 行を動かすハンドルのツールチップ。 |
| `dragRowDisabled` | `ソート / フィルター適用中は行を並び替えできません` | `Rows can't be moved while the table is sorted or filtered` | 行を動かせないときのハンドルのツールチップ。 |
| `dragRowDisabledRemoved` | `削除した行を表示している間は行を並び替えできません` | `Rows can't be moved while removed rows are shown` | 差分の表示で削除の行を出している間(`showRemoved`)のハンドルのツールチップ(1.13.0 から)。 |
| `dragRowLabel` | `行 {row}` | `Row {row}` | 行を動かしているときの影の文字(先頭の列が空のとき)。 |
| `scrollHintRow` | `行 {row}` | `Row {row}` | スクロールの吹き出しの行番号(`{row}` は桁区切りした文字)。 |
| `scrollHintJump` | `行 {row} へ` | `Go to row {row}` | スクロールバーの溝を指したときの行番号。 |
| `scrollHintJumpSeparator` | `・` | `·` | スクロールバーの溝を指したときの行番号と補足(`scrollHint` の `hintColumn` / `renderHint`)の間の区切り。 |
| `scrollHintTenThousands` | `{value}万` | `{full}` | スクロールのものさしの 1 万の倍数の目盛り(`{value}` = 万の数、`{full}` = 桁区切りした元の数)。 |

**列メニュー**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `menuFilter` | `フィルター…` | `Filter…` | 列メニューの「フィルター…」。 |
| `menuSortAscending` | `昇順で並び替え` | `Sort ascending` | 列メニューの昇順。 |
| `menuSortDescending` | `降順で並び替え` | `Sort descending` | 列メニューの降順。 |
| `menuManageSort` | `並び替えを管理…` | `Manage sorting…` | 列メニューの並び替えの管理。 |
| `menuManageFilters` | `フィルターを管理…` | `Manage filters…` | 列メニューのフィルターの管理。 |
| `menuGroupBy` | `この列でグループ化` | `Group by this column` | 列メニューのグループ化。 |
| `menuUngroup` | `グループ化を外す` | `Ungroup` | 列メニューのグループ化を外す。 |
| `menuPin` | `列の固定` | `Pin column` | 列メニューの固定。 |
| `menuPinNone` | `固定しない` | `No pin` | 固定の小メニューの「固定しない」。 |
| `menuPinLeft` | `左に固定` | `Pin left` | 固定の小メニューの左。 |
| `menuPinRight` | `右に固定` | `Pin right` | 固定の小メニューの右。 |
| `menuPinUnavailable` | `この表では列の固定を変えられません` | `Pinning can't be changed in this grid.` | `onColumnsChange` が無いときの固定のツールチップ。 |
| `menuAutosize` | `この列の幅を自動調整` | `Autosize this column` | 列メニューの幅の自動調整。 |
| `menuAutosizeAll` | `すべての列の幅を自動調整` | `Autosize all columns` | 列メニューのすべての列の幅の自動調整。 |
| `menuColumns` | `列の表示` | `Choose columns` | 列メニューの「列の表示」(ツールパネルの列を開く)。 |
| `menuResetColumns` | `列のリセット` | `Reset columns` | 列メニューの列のリセット。 |
| `resetColumnsHint` | `すべての列の幅・固定・表示・並び順・グループ化を初期状態に戻します` | `Restores the width, pinning, visibility, order and grouping of all columns.` | 列のリセットのツールチップ(列メニューとツールパネル)。 |
| `menuResetUnavailable` | `この表では列をリセットできません` | `Columns can't be reset in this grid.` | `onColumnsChange` が無いときの列のリセットのツールチップ。 |

**ツールパネル**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `toolPanelFilters` | `フィルター` | `Filters` | ツールパネルのタブ。 |
| `toolPanelSort` | `並び替え` | `Sort` | ツールパネルのタブ。 |
| `toolPanelColumns` | `列` | `Columns` | ツールパネルのタブ。 |
| `toolPanelLabel` | `ツールパネル` | `Tool panel` | ツールパネル(ダイアログ)の読み上げの名前(1.1.0 から)。 |
| `columnsPinnedLeft` | `左固定` | `Pinned left` | 列のタブの見出し。 |
| `columnsUnpinned` | `固定なし` | `Not pinned` | 列のタブの見出し。 |
| `columnsPinnedRight` | `右固定` | `Pinned right` | 列のタブの見出し。 |
| `columnsHideAll` | `すべての列を非表示(先頭の列は残ります)` | `Hide all columns (the first one stays)` | 列のタブのすべてのチェック(すべて表示のとき)。 |
| `columnsShowAll` | `すべての列を表示` | `Show all columns` | 列のタブのすべてのチェック。 |
| `columnsDragToReorder` | `ドラッグして並べ替え` | `Drag to reorder` | 列のタブのつまみのツールチップ。 |
| `columnsDragWithinSection` | `ドラッグして並べ替え(同じセクション内のみ)` | `Drag to reorder (within the same section)` | 列のタブのつまみのツールチップ(固定の区分があるとき)。 |
| `columnsReorderUnavailable` | `この表では列を並べ替えられません` | `Columns can't be reordered in this grid.` | `onColumnsChange` が無いときのつまみのツールチップ。 |
| `columnsReorderWhileSearching` | `検索中は並べ替えできません` | `Columns can't be reordered while searching.` | 列のタブで検索している間のつまみのツールチップ。 |
| `columnsGroupedHint` | `グループ化している列です(値は自動グループ列に出ます)` | `This column is grouped. Its values appear in the group column.` | グループ化している列のツールチップ。 |
| `columnsToggleGroup` | `{group} の列をまとめて表示 / 非表示` | `Show or hide the columns in {group}` | 列のタブの列のグループ(`columnGroups`)の見出しのツールチップ(1.6.0 から)。`{group}` はグループの `title`。 |
| `columnsDragWithinGroup` | `ドラッグして並べ替え(同じグループ内のみ)` | `Drag to reorder (within the same group)` | 列のタブのグループに入っている列のつまみのツールチップ(1.6.0 から)。 |
| `groupedColumnTitle` | `{column}(グループ化中)` | `{column} (grouped)` | グループ化している列の名前(列のタブ、フィルターを足す列の一覧)。 |
| `columnsSearchPlaceholder` | `検索...` | `Search…` | 列のタブの検索欄。 |
| `columnsNoMatches` | `該当する列がありません` | `No matching columns` | 列のタブの検索で 0 件のとき。 |
| `columnsReset` | `すべての列を初期状態に戻す` | `Reset all columns` | 列のタブのリセットのボタン。 |
| `columnsUnavailable` | `この表では列の表示/非表示とリセットは使えません` | `Showing, hiding and resetting columns isn't available in this grid.` | `onColumnsChange` が無いときの列のタブのツールチップ。 |
| `globalFilterTitle` | `グローバルフィルター` | `Global filter` | フィルターのタブの検索欄の文字の行。 |
| `globalFilterRows` | `"{text}" を含む行` | `Rows containing "{text}"` | フィルターのタブの検索欄の文字の要約。 |
| `clearGlobalFilterTitle` | `グローバルフィルターをクリア` | `Clear the global filter` | フィルターのタブの検索欄の文字の ×。 |
| `noColumnFilters` | `適用中の列フィルターはありません` | `No column filters` | フィルターのタブで列の絞り込みが無いとき。 |
| `addFilterLabel` | `フィルターを追加する列を選択` | `Choose a column to filter` | フィルターのタブの「追加」の読み上げの名前。 |
| `addFilter` | `+ フィルターを追加…` | `+ Add filter…` | フィルターのタブの「追加」。 |
| `addFilterNone` | `+ 追加できる列がありません` | `+ No columns to add` | フィルターのタブで足せる列が無いとき。 |
| `sortPanelEmpty` | `並び替えは設定されていません` | `No sorting` | 並び替えのタブで並び替えが無いとき。 |
| `sortPanelDrag` | `ドラッグして優先順位を変更` | `Drag to change the priority` | 並び替えのタブのつまみのツールチップ。 |
| `sortPanelDisabled` | `並び替えが無効です` | `Sorting is turned off` | 並び替えが無効のときのツールチップ。 |
| `sortPanelNeedsTwo` | `レベルが 2 件以上のとき並べ替えできます` | `Add a second level to reorder` | 並び替えのレベルが 1 つのときのつまみのツールチップ。 |
| `sortPanelAscending` | `昇順` | `Ascending` | 並び替えのタブの昇順のボタンのツールチップと読み上げの名前。 |
| `sortPanelAscendingShort` | `昇順` | `Asc` | 並び替えのタブの昇順のボタンに見せる文字(前に ↑ が付く。列の選択の幅を取りすぎないよう短く)。 |
| `sortPanelDescending` | `降順` | `Descending` | 並び替えのタブの降順のボタンのツールチップと読み上げの名前。 |
| `sortPanelDescendingShort` | `降順` | `Desc` | 並び替えのタブの降順のボタンに見せる文字(前に ↓ が付く)。 |
| `sortPanelRemove` | `このレベルを削除` | `Remove this level` | 並び替えのレベルの ×。 |
| `sortPanelAllUsed` | `すべての列が並び替えに使われています` | `All columns are already used` | 足せる列が無いときのツールチップ。 |
| `sortPanelAddHint` | `並び替えの基準を追加します` | `Add a sort level` | 「基準を追加」のツールチップ。 |
| `sortPanelAdd` | `＋ 基準を追加` | `+ Add level` | 「基準を追加」のボタン。 |
| `sortPanelClearHint` | `すべての並び替えを解除します` | `Remove all sorting` | 「すべてクリア」のツールチップ。 |
| `sortPanelReadOnly` | `並び替えが無効のため編集できません` | `Sorting is turned off, so it can't be changed` | 並び替えが無効のときの列の選択のツールチップ。 |

**フィルターのチップと要約**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `filterHiddenColumn` | `(非表示列)` | ` (hidden)` | 隠した列のフィルターの印(見出しのすぐ後ろにつなぐので、英語は先頭に空白)。 |
| `filterGroupedColumn` | `(グループ化中)` | ` (grouped)` | グループ化している列のフィルターの印(英語は先頭に空白)。 |
| `filterJumpUnavailable` | `非表示列のためジャンプ編集できません(× でクリアは可能)` | `This column is hidden, so its filter can't be opened here. You can still clear it with ×.` | 隠した列のフィルターのツールチップ。 |
| `filterEditUnderGroup` | `グループの列の見出しの下で編集` | `Opens under the group column header` | グループ化している列のフィルターのツールチップ。 |
| `filterJump` | `この列へジャンプして編集` | `Go to this column to edit` | フィルターのチップのツールチップ。 |
| `filterEditFor` | `{column} のフィルターを編集` | `Edit the filter on {column}` | フィルターのチップの読み上げの名前の後半(前半は見えている列名と条件。1.0.2 から。1.0.1 まではこの文だけが名前)と、フィルターの管理の ✎ の読み上げの名前。 |
| `filterClear` | `この列のフィルターをクリア` | `Clear this column's filter` | フィルターのチップの × のツールチップ。 |
| `filterClearFor` | `{column} のフィルターをクリア` | `Clear the filter on {column}` | フィルターのチップの × の読み上げの名前。 |
| `filterNone` | `フィルターなし` | `No filter` | 条件の無いフィルターの要約。 |
| `filterCustom` | `カスタム条件` | `Custom filter` | `custom` のフィルターの要約(値が文字でないとき)。 |
| `filterExcluded` | `{count} 件を除外` | (数で変わる) | 値の選択の要約(除外。3 件以上か 0 件。`filterExcludedValues` を変えずにこのキーだけを変えた表では 1〜2 件も)。 |
| `filterExcludedValues` | `{values} を除外` | `Excluding {values}` | 値の選択の要約(除外。1〜2 件は値を並べる)。 |
| `filterSelected` | `{count} 件を選択` | `{count} selected` | 値の選択の要約(3 件以上)。 |
| `filterMatches` | `"{value}" に一致` | `Is "{value}"` | `select` のフィルターの要約。 |
| `filterBoth` | `{condition} かつ {set}` | `{condition} and {set}` | 条件と値の選択の両方があるときの要約。 |
| `filterCurrentNone` | `（なし）` | `(none)` | 列フィルターの「現在値」が無いとき。 |
| `filterCurrentExcluded` | `{count}件を除外中` | (数で変わる) | 列フィルターの「現在値」(値の選択・除外)。 |
| `filterCurrentSelected` | `{count}件を選択中` | `{count} selected` | 列フィルターの「現在値」(値の選択)。 |
| `headerFilterLabel` | `{column} のフィルター` | `{column} filter` | 見出しのフィルター欄の読み上げの名前(1.17.0 から)。 |
| `headerFilterOperator` | `{column} の条件の種類` | `{column} condition type` | 見出しのフィルター欄の条件のボタン(`operators: true`)の読み上げの名前(1.17.0 から)。 |
| `headerFilterClear` | `{column} の条件を消す` | `Clear the {column} condition` | 見出しのフィルター欄の ×(1.17.0 から)。 |
| `headerFilterInvalidNumber` | `数の条件として読めません(例: >1000、10..50、!=0)` | `Not a number condition (e.g. >1000, 10..50, !=0)` | 見出しのフィルター欄で読めない数の式(1.17.0 から)。 |
| `headerFilterInvalidDate` | `日付の条件として読めません(例: >=12/1、12/1..12/31)` | `Not a date condition (e.g. >=12/1, 12/1..12/31)` | 見出しのフィルター欄で読めない日付の式(1.17.0 から)。 |
| `headerFilterPlaceholderText` | `含む…` | `Contains…` | 見出しのフィルター欄(文字)の入力欄(1.17.0 から)。 |
| `headerFilterPlaceholderNumber` | `例: >1000` | `e.g. >1000` | 見出しのフィルター欄(数)の入力欄(1.17.0 から)。 |
| `headerFilterPlaceholderDate` | `例: >=12/1` | `e.g. >=12/1` | 見出しのフィルター欄(日付)の入力欄(1.17.0 から)。 |
| `headerFilterPlaceholderNumberRange` | `例: 10..50` | `e.g. 10..50` | 見出しのフィルター欄で「範囲」を選んだときの入力欄(数)(1.17.0 から)。 |
| `headerFilterPlaceholderDateRange` | `例: 12/1..12/31` | `e.g. 12/1..12/31` | 見出しのフィルター欄で「範囲」を選んだときの入力欄(日付)(1.17.0 から)。 |
| `headerFilterPlaceholderValue` | `値` | `Value` | 見出しのフィルター欄で条件を選んだときの入力欄(1.17.0 から)。 |
| `headerFilterAll` | `すべて` | `All` | 見出しのフィルター欄(選ぶ型の列)で値を選んでいないとき(1.17.0 から)。 |
| `headerFilterSelected` | `{count} 件` | `{count} selected` | 見出しのフィルター欄(選ぶ型の列)で選んだ値の数(1.17.0 から)。 |

**条件(要約と列フィルター)**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `conditionGreaterThanOrEqual` | `{value} 以上` | `≥ {value}` | 条件の要約。 |
| `conditionGreaterThan` | `{value} より大きい` | `> {value}` | 条件の要約。 |
| `conditionLessThanOrEqual` | `{value} 以下` | `≤ {value}` | 条件の要約。 |
| `conditionLessThan` | `{value} 未満` | `< {value}` | 条件の要約。 |
| `conditionEquals` | `{value} に等しい` | `= {value}` | 条件の要約(文字の列では `{value}` に引用符が付く)。 |
| `conditionNotEquals` | `{value} に等しくない` | `≠ {value}` | 条件の要約。 |
| `conditionRange` | `{min} 〜 {max}` | `{min} – {max}` | 範囲の条件の要約。 |
| `conditionOnOrAfter` | `{value} 以降` | `On or after {value}` | 日付の条件の要約。 |
| `conditionOnOrBefore` | `{value} 以前` | `On or before {value}` | 日付の条件の要約。 |
| `conditionContains` | `"{value}" を含む` | `Contains "{value}"` | 文字の条件の要約。 |
| `conditionStartsWith` | `"{value}" で始まる` | `Starts with "{value}"` | 文字の条件の要約。 |
| `conditionEndsWith` | `"{value}" で終わる` | `Ends with "{value}"` | 文字の条件の要約。 |
| `conditionBlank` | `(空白)` | `(Blank)` | 空白の条件の要約。 |
| `conditionNotBlank` | `(空白でない)` | `(Not blank)` | 空白でない条件の要約。 |
| `conditionAnd` | `{first} かつ {second}` | `{first} and {second}` | 2 つの条件(`filterConditions: 2`)を「かつ」でつないだ要約(1.17.0 から)。 |
| `conditionOr` | `{first} または {second}` | `{first} or {second}` | 2 つの条件を「または」でつないだ要約(1.17.0 から)。 |
| `conditionGrouped` | `({condition})` | `({condition})` | 「または」でつないだ 2 つの条件と選んだ値の両方があるときの、2 つの条件の括り(1.17.0 から)。 |
| `datePresetToday` | `今日` | `Today` | 日付の組み込みのプリセット。 |
| `datePresetThisMonth` | `今月` | `This month` | 日付の組み込みのプリセット。 |
| `datePresetLast30Days` | `過去 30 日` | `Last 30 days` | 日付の組み込みのプリセット。 |
| `operatorEquals` | `に等しい` | `Equals` | 列フィルターの演算子。 |
| `operatorNotEquals` | `に等しくない` | `Does not equal` | 列フィルターの演算子。 |
| `operatorGreaterThanOrEqual` | `以上` | `Greater than or equal to` | 列フィルターの演算子。 |
| `operatorGreaterThan` | `より大きい` | `Greater than` | 列フィルターの演算子。 |
| `operatorLessThanOrEqual` | `以下` | `Less than or equal to` | 列フィルターの演算子。 |
| `operatorLessThan` | `未満` | `Less than` | 列フィルターの演算子。 |
| `operatorBetween` | `範囲` | `Between` | 列フィルターの演算子。 |
| `operatorContains` | `を含む` | `Contains` | 列フィルターの演算子。 |
| `operatorStartsWith` | `で始まる` | `Starts with` | 列フィルターの演算子。 |
| `operatorEndsWith` | `で終わる` | `Ends with` | 列フィルターの演算子。 |
| `operatorOnOrAfter` | `以降` | `On or after` | 列フィルターの演算子。 |
| `operatorOnOrBefore` | `以前` | `On or before` | 列フィルターの演算子。 |
| `operatorBlank` | `空白` | `Blank` | 列フィルターの演算子。 |
| `operatorNotBlank` | `空白でない` | `Not blank` | 列フィルターの演算子。 |

**列フィルター**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `filterTitle` | `列フィルター: {column}` | `Filter: {column}` | 列フィルターの見出し。 |
| `filterCollecting` | `候補を収集中… {percent}%` | `Collecting values… {percent}%` | 大きな列の候補を集めている間。 |
| `filterOptionsLoading` | `候補を取得中…` | `Loading values…` | `getFilterOptions` を待っている間。 |
| `filterOptionsLoadingShort` | `取得中…` | `Loading…` | 同上(条件と値の両方がある列の短い表示)。 |
| `filterOptionsFailed` | `候補の取得に失敗しました` | `Couldn't load the values` | `getFilterOptions` が失敗したとき。 |
| `filterOptionsFailedShort` | `取得失敗` | `Failed` | 同上(短い表示)。 |
| `filterOptionsTruncated` | `（先頭のみ・打ち切り）` | `(first values only)` | 候補が多くて途中までのとき。 |
| `filterSearchPlaceholder` | `検索（Enter で確定）` | `Search (Enter to apply)` | 値の一覧の検索欄。 |
| `filterSelectAll` | `（すべて選択）` | `(Select all)` | 値の一覧の「すべて選択」。 |
| `filterSelectAllResults` | `（検索結果をすべて選択）` | `(Select all results)` | 値の一覧で検索しているときの「すべて選択」。 |
| `filterNoOptionsSource` | `候補が未指定です（serverSide では列に filterOptions などの候補供給が必要）` | `No values. With serverSide, give the column filterOptions or another source of values.` | serverSide で候補が無いとき。 |
| `filterNoMatches` | `一致する候補がありません` | `No matching values` | 値の一覧の検索で 0 件のとき。 |
| `filterSelectedCount` | `選択中: {selected} / {total} 件` | `Selected {selected} of {total}` | 値の一覧の選んだ数。 |
| `filterShownCount` | `（表示中 {count} 件）` | ` ({count} shown)` | 値の一覧で検索しているときの表示中の数。 |
| `filterMatchCount` | `一致 {count} 件` | (数で変わる) | 値の見出しの件数(検索しているとき)。 |
| `filterTotalCount` | `全 {count} 件` | `{count} total` | 値の見出しの件数。 |
| `filterOptionCount` | `候補数: {count}` | `Values: {count}` | `select` のフィルターの候補の数。 |
| `filterAll` | `（すべて）` | `(All)` | `select` のフィルターの「すべて」。 |
| `filterConditionSection` | `条件` | `Condition` | 条件と値の両方がある列の見出し。 |
| `filterValuesSection` | `値` | `Values` | 条件と値の両方がある列の見出し。 |
| `filterOperator` | `条件の演算子` | `Operator` | 演算子の選択の読み上げの名前。 |
| `filterValue` | `条件の値` | `Value` | 条件の値の入力欄の読み上げの名前。 |
| `filterValuePlaceholder` | `値` | `Value` | 条件の値の入力欄の placeholder。 |
| `filterMin` | `下限` | `Min` | 範囲の下限。 |
| `filterMax` | `上限` | `Max` | 範囲の上限。 |
| `filterRangeSeparator` | `〜` | `–` | 範囲の下限と上限の間の印。 |
| `filterNoValue` | `この演算子は値入力を使いません` | `This operator doesn't take a value` | 空白の演算子を選んだとき。 |
| `filterDate` | `条件の日付` | `Date` | 日付の入力欄の読み上げの名前。 |
| `filterStartDate` | `開始日` | `Start date` | 日付の範囲の始まり。 |
| `filterEndDate` | `終了日` | `End date` | 日付の範囲の終わり。 |
| `filterTextPlaceholder` | `部分一致で絞り込み` | `Contains…` | 文字のフィルターの入力欄。 |
| `filterTextHint` | `部分一致検索です` | `Matches text anywhere in the value` | 文字のフィルターの説明。 |
| `filterCurrentValue` | `現在値: {value}` | `Current: {value}` | 列フィルターの今の値。 |
| `filterAddCondition` | `＋ 条件を追加` | `+ Add condition` | 列フィルターで 2 つ目の条件を足すボタン(`filterConditions: 2`)(1.17.0 から)。 |
| `filterRemoveCondition` | `条件を消す` | `Remove condition` | 列フィルターの 2 つ目の条件の ×(1.17.0 から)。 |
| `filterJoin` | `条件のつなぎ方` | `Join conditions with` | 列フィルターの「かつ」「または」の切り替えの読み上げの名前(1.17.0 から)。 |
| `filterJoinAnd` | `かつ(AND)` | `AND` | 列フィルターの 2 つの条件を「かつ」でつなぐボタン(1.17.0 から)。 |
| `filterJoinOr` | `または(OR)` | `OR` | 列フィルターの 2 つの条件を「または」でつなぐボタン(1.17.0 から)。 |
| `filterSecondCondition` | `2 つ目の条件` | `Second condition` | 列フィルターの 2 つ目の条件の読み上げの名前(1.17.0 から)。 |
| `treeExpand` | `展開する` | `Expand` | 日付の値の一覧の ▸。 |
| `treeCollapse` | `折りたたむ` | `Collapse` | 日付の値の一覧の ▾。 |
| `dateTreeYear` | `{year} 年` | `{year}` | 日付の値の一覧の年。 |
| `dateTreeMonth` | `{month} 月` | (数で変わる) | 日付の値の一覧の月(`{month}` = 1〜12)。 |
| `dateTreeDay` | `{day} 日` | `{day}` | 日付の値の一覧の日。 |

**日付のカレンダー**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `calendarWeekdays` | `日` `月` `火` `水` `木` `金` `土` | `Su` `Mo` `Tu` `We` `Th` `Fr` `Sa` | 曜日(日曜から 7 つ)。 |
| `calendarMonths` | `1月` `2月` `3月` `4月` `5月` `6月` `7月` `8月` `9月` `10月` `11月` `12月` | `Jan` `Feb` `Mar` `Apr` `May` `Jun` `Jul` `Aug` `Sep` `Oct` `Nov` `Dec` | 月を選ぶ画面の月(1 月から 12 個)。 |
| `calendarTitle` | `{year}年 {month}月` | (数で変わる) | 日を選ぶ画面の見出し(`{month}` = 1〜12)。 |
| `calendarYear` | `{year}年` | `{year}` | 月を選ぶ画面の見出し。 |
| `calendarOpen` | `カレンダーを開く` | `Open calendar` | カレンダーのボタン。 |
| `calendarClose` | `カレンダーを閉じる` | `Close calendar` | カレンダーのボタン(開いているとき)。 |
| `calendarPrevious` | `前へ` | `Previous` | カレンダーの前へ。 |
| `calendarNext` | `次へ` | `Next` | カレンダーの次へ。 |
| `calendarChangeView` | `表示単位を切り替える` | `Change view` | カレンダーの見出しのボタン。 |
| `calendarBack` | `← 戻る` | `← Back` | カレンダーの戻る。 |
| `calendarToday` | `今日` | `Today` | カレンダーの今日。 |

**セル内検索とフィル**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `findLabel` | `セル内検索` | `Find in cells` | 検索のバーの読み上げの名前。 |
| `findPlaceholder` | `検索` | `Find` | 検索の入力欄の placeholder。 |
| `findInput` | `検索文字列` | `Search text` | 検索の入力欄の読み上げの名前。 |
| `findSearching` | `検索中…` | `Searching…` | 検索している間。 |
| `findNoResults` | `0 件` | `No results` | 検索で 0 件のとき。 |
| `findPrevious` | `前のヒットへ` | `Previous match` | 検索の ↑ の読み上げの名前。 |
| `findPreviousHint` | `前へ(Shift+Enter)` | `Previous (Shift+Enter)` | 検索の ↑ のツールチップ。 |
| `findNext` | `次のヒットへ` | `Next match` | 検索の ↓ の読み上げの名前。 |
| `findNextHint` | `次へ(Enter)` | `Next (Enter)` | 検索の ↓ のツールチップ。 |
| `findClose` | `検索を閉じる` | `Close find` | 検索の × の読み上げの名前。 |
| `findCloseHint` | `閉じる(Esc)` | `Close (Esc)` | 検索の × のツールチップ。 |
| `findReplaceShow` | `置換の欄を開く` | `Show replace` | 置換の段を開く ▸ の読み上げの名前。 |
| `findReplaceHide` | `置換の欄を閉じる` | `Hide replace` | 置換の段を閉じる ▸ の読み上げの名前。 |
| `findReplaceToggleHint` | `置換(Ctrl+H)` | `Replace (Ctrl+H)` | 置換の段を開く ▸ のツールチップ。 |
| `findReplacePlaceholder` | `置換後` | `Replace` | 置換後の入力欄の placeholder。 |
| `findReplaceInput` | `置換後の文字` | `Replacement text` | 置換後の入力欄の読み上げの名前。 |
| `findReplace` | `置換` | `Replace` | 置換のボタン。 |
| `findReplaceHint` | `今の当たりを置換して次へ(Enter)` | `Replace this match and go to the next (Enter)` | 置換のボタンのツールチップ。 |
| `findReplaceAll` | `すべて置換` | `Replace all` | すべて置換のボタン。 |
| `findInSelection` | `選んだ範囲だけ` | `In selection` | 「選んだ範囲だけ」のチェックボックス。 |
| `findReplacing` | `置換中…` | `Replacing…` | すべて置換の途中。 |
| `findReplaced` | `{replaced} 件を置換しました` | `Replaced {replaced}` | 置換の結果(飛ばしたセルが無いとき。`{replaced}` = 置換した数)。 |
| `findReplacedSkipped` | `{replaced} 件を置換、{skipped} 件は置換できないため飛ばしました` | `Replaced {replaced}, skipped {skipped} that cannot be replaced` | 置換の結果(飛ばしたセルがあるとき)。 |
| `findReplaceNothing` | `置換するものがありません` | `Nothing to replace` | すべて置換で当たりが無かったとき。 |
| `findReplaceCellSkipped` | `このセルは変更できないため飛ばしました` | `Skipped: this cell cannot be changed` | 今の当たりのセルを飛ばしたとき(変更できないセル)。 |
| `findReplaceCellUnsupported` | `この列は置換できないため飛ばしました` | `Skipped: this column cannot be replaced` | 今の当たりのセルを飛ばしたとき(置換できない種類の列。数値・日付・表示を書き換えた列など)。 |
| `findReplaceCellNotOption` | `候補に無い名前になるため飛ばしました` | `Skipped: the result is not one of the options` | 今の当たりのセルを飛ばしたとき(選択の列で、候補に無い名前になる)。 |
| `findReplaceCellInvalid` | `入力の検査で断られたため飛ばしました({message})` | `Skipped: {message}` | 今の当たりのセルを飛ばしたとき(入力の検査で断られた。`{message}` = 検査のメッセージ)。 |
| `findReplaceCellUnchanged` | `置き換えても値が変わらないため飛ばしました` | `Skipped: the value would not change` | 今の当たりのセルを飛ばしたとき(置き換えても値が変わらない)。 |
| `findInSelectionNeedsRange` | `先に表で 2 つ以上のセルを選んでください` | `Select two or more cells first` | 「選んだ範囲だけ」を入れるのに範囲が無いとき。 |
| `findReplaceInterrupted` | `表が変わり続けたため置換をやめました(何も置換していません)` | `Stopped: the table kept changing (nothing was replaced)` | すべて置換の間に表が変わり続けて、置換をやめたとき。 |
| `fillOptions` | `オートフィル オプション` | `Auto Fill Options` | フィルのボタンのツールチップとメニューの名前。 |
| `fillOptionsCurrent` | `オートフィル オプション({kind})` | `Auto Fill Options ({kind})` | フィルのボタンの読み上げの名前(`{kind}` = `fillSeries` / `fillCopy`)。 |
| `fillSeries` | `連続データ` | `Fill Series` | フィルのメニュー。 |
| `fillCopy` | `セルのコピー` | `Copy Cells` | フィルのメニュー。 |

**検証・保存・集計**

| キー | 既定(日本語) | 英語(`localeTextEn`) | 説明 |
| --- | --- | --- | --- |
| `invalidValue` | `入力値が不正です` | `Invalid value` | `validate` が false / 空の文字を返したときのメッセージ。 |
| `enterNumber` | `数値で入力してください` | `Enter a number` | number エディタの検査(数値でない)。 |
| `enterInteger` | `整数で入力してください` | `Enter a whole number` | number エディタの検査(`integer`)。 |
| `enterMin` | `{min} 以上で入力してください` | `Enter {min} or more` | number エディタの検査(`min` だけ)。 |
| `enterMax` | `{max} 以下で入力してください` | `Enter {max} or less` | number エディタの検査(`max` だけ)。 |
| `enterRange` | `{min}〜{max} で入力してください` | `Enter a number from {min} to {max}` | number エディタの検査(`min` と `max`)。 |
| `enterDate` | `日付で入力してください(例: 2026/3/15)` | `Enter a date (e.g. 2026-03-15)` | date エディタで文字から打ち始めた入力が日付として読めないとき(`picker: 'calendar'` のエディタも)。date の `strict` の印。 |
| `enterTime` | `時刻で入力してください(例: 9:30)` | `Enter a time (e.g. 9:30)` | time エディタに打った文字が時刻として読めないとき。time の `strict` の印(1.11.0 から)。 |
| `enterDateTime` | `日時で入力してください(例: 2026/3/15 9:30)` | `Enter a date and time (e.g. 2026-03-15 09:30)` | 同上(datetime エディタ)。 |
| `saveFailedCell` | `保存に失敗しました。値を戻しました` | `Couldn't save. The value was restored.` | serverSide の保存に失敗したセルの下に出るチップ(`showSaveStatus`)。 |
| `loadFailed` | `行の取得に失敗しました({count} ブロック)` | (数で変わる) | serverSide の読み込みに失敗したときのバー。 |
| `dismissLoadError` | `エラー通知を閉じる` | `Dismiss the error` | 同上の × の読み上げの名前。 |
| `saveFailed` | `変更の保存に失敗しました({count} 行)。値を元に戻しました` | (数で変わる) | serverSide の保存に失敗したときのバー。 |
| `dismissSaveError` | `保存エラー通知を閉じる` | `Dismiss the save error` | 同上の × の読み上げの名前。 |
| `totalRowLabel` | `合計` | `Total` | 合計行の左端の文字(`totalRow.label` を渡せばそちら)。 |
| `totalAverage` | `平均` | `Avg` | 合計行 / グループ行の集計の種類。 |
| `totalMin` | `最小` | `Min` | 合計行 / グループ行の集計の種類。 |
| `totalMax` | `最大` | `Max` | 合計行 / グループ行の集計の種類。 |
| `totalCount` | `個数` | `Count` | 合計行 / グループ行の集計の種類。 |
| `pinnedTopRow` | `上に固定 {row}` | `Pinned to top {row}` | 上の固定行(`pinnedTopRows`)の行見出し(ピンの印)の読み上げの名前。`{row}` は 1 から数えた位置。 |
| `pinnedBottomRow` | `下に固定 {row}` | `Pinned to bottom {row}` | 下の固定行(`pinnedBottomRows`)の行見出しの読み上げの名前。 |
| `selectSearchLoading` | `候補を取得中…` | `Loading options…` | 検索できる選択エディタ(`loadOptions`)の候補を取っている間(1.7.0 から)。 |
| `selectSearchFailed` | `候補の取得に失敗しました` | `Couldn't load the options` | 同上の取得に失敗したとき(隣に「再試行」= `retry`)。 |
| `selectSearchNoMatch` | `一致する候補がありません` | `No matching options` | 検索できる選択エディタで、打った文字に一致する候補が無いとき(開いたときに候補が無ければ `noOptions`)。 |
| `multiSelectSeparator` | `、` | `, ` | 複数選択の列(select の `multiple`)の値をつなぐ区切り(1.11.0 から)。セルのツールチップ・コピー・CSV・エクスポート・検索とグローバルフィルターの文字で使い、貼り付けた文字もこれ(と「、」「,」「，」)で分ける。 |
| `multiSelectHint` | `Space で選ぶ、Enter で確定、Esc で取り消し` | `Space to select, Enter to save, Esc to cancel` | 複数選択のエディタの一覧の下の操作の説明(空の文字なら出さない)。 |
| `multiSelectSearchHint` | `打って Enter で足す、Enter で確定、Esc で取り消し` | `Type and press Enter to add, Enter to save, Esc to cancel` | 同上の検索のある列(`search` / `loadOptions`)の操作の説明(空の文字なら出さない)。 |
| `multiSelectLoading` | `候補を取得中…` | `Loading options…` | 複数選択のエディタ(`loadOptions`)の候補を取っている間。 |
| `multiSelectFailed` | `候補の取得に失敗しました` | `Couldn't load the options` | 同上の取得に失敗したとき(隣に「再試行」= `retry`)。 |
| `multiSelectNoMatch` | `一致する候補がありません` | `No matching options` | 複数選択のエディタで、打った文字に一致する候補が無いとき(開いたときに候補が無ければ `noOptions`)。 |
| `dateEditorCalendar` | `{column} のカレンダー` | `Calendar for {column}` | 日付 / 日時のエディタのカレンダーの読み上げの名前(1.11.0 から)。`{column}` は列の `title`。 |
| `timeEditorList` | `{column} の時刻` | `Times for {column}` | 時刻のエディタの時刻の一覧(`picker: 'list'`)の読み上げの名前。 |
| `dateTimeEditorTime` | `時刻` | `Time` | 日時のエディタのカレンダーの下の時刻の入力欄(`timeInput`)の名前。 |
| `contextMenuCell` | `セルのメニュー` | `Cell menu` | 右クリックメニュー(`enableContextMenu`)をセルで開いたときの読み上げの名前(1.2.0 から)。 |
| `contextMenuRow` | `行のメニュー` | `Row menu` | 同上(行番号で開いたとき)。 |
| `contextMenuCut` | `切り取り` | `Cut` | 右クリックの標準の項目(`enableContextMenu="standard"` / `params.defaultItems`)の名前(1.18.0 から)。 |
| `contextMenuCopy` | `コピー` | `Copy` | 同上。 |
| `contextMenuPaste` | `貼り付け` | `Paste` | 同上。 |
| `contextMenuPasteFailed` | `クリップボードを読めませんでした。{key} で貼り付けてください` | `Couldn't read the clipboard. Press {key} to paste.` | 同上の「貼り付け」でクリップボードを読めなかった(クリップボードが無い環境・ブラウザに断られた)ときに、対象(範囲の外で開いたならそのセル)を選んでから、その近くに数秒出す案内(`{key}` は `Ctrl+V` / `⌘V`)。 |
| `contextMenuInsertRowAbove` | `上に行を挿入` | `Insert row above` | 同上(対象が 1 行のとき)。 |
| `contextMenuInsertRowsAbove` | `上に {count} 行を挿入` | `Insert {count} rows above` | 同上(対象が 2 行以上のとき。`{count}` は足す行の数)。 |
| `contextMenuInsertRowBelow` | `下に行を挿入` | `Insert row below` | 同上。 |
| `contextMenuInsertRowsBelow` | `下に {count} 行を挿入` | `Insert {count} rows below` | 同上。 |
| `contextMenuDeleteRow` | `行を削除` | `Delete row` | 同上。 |
| `contextMenuDeleteRows` | `{count} 行を削除` | `Delete {count} rows` | 同上(対象が 2 行以上のとき)。 |
| `contextMenuClearContents` | `内容を消す` | `Clear contents` | 同上。 |
| `contextMenuAddNote` | `メモを追加` | `Add note` | 同上(画面で書けるメモ `cellNotes`)。 |
| `contextMenuEditNote` | `メモを編集` | `Edit note` | 同上。 |
| `contextMenuDeleteNote` | `メモを削除` | `Delete note` | 同上。 |
| `contextMenuViewNote` | `メモを見る` | `View note` | 同上(メモを書けない表・`readOnly` のメモ)。 |
| `contextMenuFilterByValue` | `「{value}」で絞り込む` | `Filter by "{value}"` | 同上。`{value}` はセルの文字(長いときは途中で切る)。 |
| `contextMenuFilterByBlank` | `空白で絞り込む` | `Filter by blank` | 同上(セルが空のとき)。 |
| `contextMenuSortAscending` | `昇順で並び替え` | `Sort ascending` | 同上。 |
| `contextMenuSortDescending` | `降順で並び替え` | `Sort descending` | 同上。 |
| `noteEditorTitle` | `メモ` | `Note` | メモの画面(`cellNotes`)の見出し(1.18.0 から)。 |
| `noteEditorLabel` | `メモ({cell})` | `Note ({cell})` | メモの画面の読み上げの名前。`{cell}` はセルの番地(「B12」など)。 |
| `noteEditorInput` | `メモの文` | `Note text` | メモの画面の入力欄の名前。 |
| `noteEditorHint` | `{key} で保存 · Esc でやめる` | `{key} to save · Esc to cancel` | メモの画面の下の操作の説明(`{key}` は `Ctrl+Enter` / `⌘+Enter`)。 |
| `noteEditorReadOnlyHint` | `Esc で閉じる` | `Esc to close` | 同上(見るだけのメモ)。 |
| `noteEditorSave` | `保存` | `Save` | メモの画面のボタン。 |
| `noteEditorDelete` | `削除` | `Delete` | 同上(メモがあるとき)。 |
| `noteEditorClose` | `閉じる` | `Close` | 同上(見るだけのメモ)。 |
| `selectionMore` | `ほか {count}` | `+{count} more` | 複数の範囲(`multiRangeSelection`)で範囲が 4 つ以上のときの下部バーの番地の後ろ(「範囲 B3:D5, F2:F8, A10 ほか 2」。1.19.0 から)。 |
| `copyMultipleRangesUnavailable` | `複数の範囲ではコピーできません` | `Can't copy these ranges together` | 範囲の行も列もそろわないときの `Ctrl+C` の案内(アクティブセルの下に出す)。 |
| `cutMultipleRangesUnavailable` | `複数の範囲では切り取りできません` | `Can't cut multiple ranges` | 範囲が 2 つ以上のときの `Ctrl+X` の案内。 |
| `pasteMultipleRangesUnavailable` | `複数の範囲には 1 つのセルだけ貼り付けられます` | `Only a single cell can be pasted into multiple ranges` | 範囲が 2 つ以上のときに 2 つ以上のセルを貼ろうとしたときの案内。 |
| `expandColumnGroup` | `{group} を開く` | `Expand {group}` | 閉じた列のグループ(`columnGroups` の `collapsible`)の見出しの開くボタンの読み上げの名前とツールチップ(1.6.0 から)。`{group}` はグループの `title`。 |
| `collapseColumnGroup` | `{group} を閉じる` | `Collapse {group}` | 同上(開いたグループの閉じるボタン)。 |
| `expandTreeRow` | `{row} を開く` | `Expand {row}` | ツリーデータ(`treeData`)の閉じた行の開閉の印の読み上げの名前とツールチップ(1.9.0 から)。`{row}` は木の列の値(`valueFormatter` を通した文字の前後の空白を除いたもの。空なら `treeRowNumber` の「行 3」)。 |
| `collapseTreeRow` | `{row} を閉じる` | `Collapse {row}` | 同上(開いた行の閉じる印)。 |
| `treeRowNumber` | `行 {row}` | `Row {row}` | 同上で、木の列の値が空か空白だけの行の `{row}`(`{row}` は行番号。1.9.0 から)。 |
| `dragColumnGroup` | `ドラッグで {group} を移動` | `Drag to move {group}` | 列のグループの見出しの掴み手(グループの列をまとめて動かす)の読み上げの名前とツールチップ(1.6.0 から)。 |
| `exportSubtotal` | `{label} 小計` | `{label} subtotal` | エクスポートの小計の行(`includeGroupRows`)。 |
| `unsavedChanges` | `未保存 {rows} 行・{cells} セル` | (数で変わる) | 変更の追跡(`trackChanges`)の既定の下部バーの件数(1.8.0 から)。`{rows}` は未保存のセルがある行の数、`{cells}` はセルの数。 |
| `unsavedCell` | `未保存(変更前: {value})` | `Unsaved (was {value})` | 未保存のセルのツールチップと読み上げの説明。`{value}` は保存済みの値(`valueFormatter` を通した文字)。 |
| `unsavedEmptyValue` | `(空)` | `(empty)` | 同上の `{value}` が空のとき。 |
| `unsavedChecked` | `オン` | `checked` | 同上の `{value}`(チェックボックスの列でオンだったとき)。 |
| `unsavedUnchecked` | `オフ` | `unchecked` | 同上(オフだったとき)。 |
| `unsavedRow` | `未保存の変更あり` | `Has unsaved changes` | 未保存のセルがある行の行番号の読み上げの説明。 |
| `unsavedInClosedTreeRow` | `閉じた中に未保存の変更あり` | `Has unsaved changes inside` | ツリーデータの閉じた親の中に未保存の行があるときの、その親の行番号の読み上げの説明(1.9.0 から)。 |
| `unsavedAddedRows` | `追加 {rows} 行` | (数で変わる) | `trackChanges={{ rows: true }}` の下部バーの件数の、グリッドで足した行の数(1.10.0 から)。 |
| `unsavedRemovedRows` | `削除 {rows} 行` | (数で変わる) | 同上の、グリッドで消した行の数(1.10.0 から)。 |
| `unsavedRowChanges` | `未保存 {changes}` | `Unsaved: {changes}` | 同上で、未保存のセルが無く行の追加か削除だけがあるときの件数。`{changes}` は `unsavedAddedRows` / `unsavedRemovedRows` をつないだ文字(1.10.0 から)。 |
| `unsavedSeparator` | `・` | `, ` | 同上の件数をつなぐ文字(「未保存 2 行・3 セル・追加 1 行」。1.10.0 から)。 |
| `unsavedAddedRow` | `追加した行(未保存)` | `Added row (unsaved)` | グリッドで足した行の行番号の読み上げの説明(1.10.0 から)。 |
| `diffChanges` | `変更 {cells} セル({rows} 行)` | (数で変わる) | 差分の表示(`trackChanges` の `baseline`)の下部バーの、変更のセルの数(1.13.0 から)。`{cells}` はセルの数、`{rows}` は変更のセルがある行の数。追加と削除の数は `unsavedAddedRows` / `unsavedRemovedRows`、つなぐ文字は `unsavedSeparator`。 |
| `diffComparing` | `比べています…` | `Comparing…` | 同上で、大きな表を初めて比べている途中の下部バーの文字(1.13.0 から)。 |
| `diffPrevChange` | `前の変更へ` | `Previous change` | 同上の下部バーの ▲ のボタンの名前(1.13.0 から)。 |
| `diffNextChange` | `次の変更へ` | `Next change` | 同上の ▼ のボタンの名前(1.13.0 から)。 |
| `diffChangedCell` | `変更(前: {value})` | `Changed (was {value})` | 差分の表示の変更のセルのツールチップと読み上げの説明。`{value}` は baseline の値(`valueFormatter` を通した文字。空は `unsavedEmptyValue`)(1.13.0 から)。 |
| `diffChangedRow` | `変更あり` | `Has changes` | 差分の表示の変更のセルがある行の行番号の読み上げの説明(1.13.0 から)。 |
| `diffAddedRow` | `追加した行` | `Added row` | 差分の表示の追加の行(baseline に無い行)の行番号の読み上げの説明(1.13.0 から)。 |
| `diffRemovedRow` | `削除した行` | `Removed row` | 差分の表示の `showRemoved` の削除の行の行番号の読み上げの名前(1.13.0 から)。 |
| `diffNavCell` | `{row} の {column}: {change}({position} / {total})` | `{column} of {row}: {change} ({position} of {total})` | 差分の表示の ▲ ▼(`goToNextChange` / `goToPrevChange`)で変更のセルへ動いたときの読み上げ(`aria-live`)。`{row}` は行の最初のデータの列の文字、`{column}` は列の `title`、`{change}` は `diffChangedCell` の文字、`{position}` / `{total}` は何番目か / 回る所の数(1.13.0 から)。 |
| `diffNavRow` | `{change}: {row}({position} / {total})` | `{change}: {row} ({position} of {total})` | 同上で追加の行・削除の行へ動いたときの読み上げ。`{change}` は `diffAddedRow` / `diffRemovedRow`(1.13.0 から)。 |
| `diffNoChanges` | `変更はありません` | `No changes` | 差分の表示の `changedOnly` で変更が 1 つも無いときの空の表の文字(`noMatchingRows` の代わり。比べている途中は `diffComparing`)(1.13.0 から)。 |
| `revertCellChanges` | `このセルの変更を取り消す` | `Revert this cell` | 右クリックメニューの `params.revertItems` の項目(セル)。 |
| `revertRowChanges` | `この行の変更を取り消す` | `Revert this row` | 同上(行)。 |
| `revertSelectionChanges` | `選択範囲の変更を取り消す` | `Revert the selection` | 同上(選択範囲)。 |
| `newRowPlaceholder` | `ここに入力して行を追加` | `Type here to add a row` | 入力行(`newRow`)の空の入力行の、最初の編集できる列に出す文字(1.10.0 から)。表ごとに変えるときは `newRow={{ placeholder }}`。 |
| `newRowHeader` | `新しい行` | `New row` | 入力行の行番号(「＊」)の読み上げの名前(1.10.0 から)。 |
| `newRowDraftHeader` | `新しい行(下書き)` | `New row (draft)` | 値を書いた入力行(下書き)の行番号(「✎」)の読み上げの名前(1.10.0 から)。 |

### 選択範囲の集計(`showSelectionAggregates`)

2 セル以上を選ぶと、既定ボトムバーの右側に Excel のステータスバーと同じ **平均 / データの個数 / 合計** が出る(既定 ON)。

- 数えるのは選択範囲のうち表示中のデータ行 × データ列のセル。フィルターで隠れた行・グループ行・ラベル行・合成列(行ドラッグ / 展開トグル / 自動グループ列)は対象外。
- 合計 / 平均は数値と数値の文字列だけ(グループ集計の `aggFunc` と同じ判定。空白だけの文字列・boolean・`Date` は数えない)。データの個数は空でない(`null` / `undefined` / 空文字でない)セルの数。数値が 1 つも無いときはデータの個数だけ、空のセルだけのときは何も出さない。
- JAN・郵便番号・社員番号のように数字の文字列でも数ではない列は、列の `selectionAggregate: false` で合計 / 平均(と `slotContext` の最小 / 最大)から外す(データの個数には数える。1.2.0 から)。select エディタの列も同じで、値(コード)が数字の文字列(`'10'` / `'8'`)だと、セルには表示名(「課税 10%」)が出ていても合計 / 平均に数える(値で数えるため)。数えたくない列には `selectionAggregate: false` を付ける。
- 値は `getValue` があればその値(表示用の `valueFormatter` は通さない)。表示は小数 4 桁まで・桁区切りあり。
- 走査するセルが 50,000 を超える選択(全選択など)は主スレッドを塞がないよう時間分割で計算し、その間は「集計中… N%」。編集で値が変わると計算し直す(そのあいだは前の結果を出したまま。行が頻繁に入れ替わっても、計算が終わるたびに新しい値になる)。
- 既定ボトムバーでは右グループ(Active / Selection …)の隣の空きに置き、バーの高さや他の項目の位置は変えない(入りきらないときは端から切れ、ポインタを重ねると全文)。
- 出す先(ボトムバー、または自前の `renderTopBar`)が無いときは計算しない。
- SSRM では読み込み済みの行だけで計算し、「読み込み済みの行のみ」と添える。
- 自前のバー(`renderTopBar` / `renderBottomBar`)では `slotContext.selectionAggregates`(`GridSelectionAggregates`。最小 / 最大も入る)で同じ値を使える。

```tsx
renderBottomBar={(ctx) => {
  const agg = ctx.selectionAggregates;
  return (
    <div className="my-statusbar">
      {agg?.status === 'computing' && <span>集計中…</span>}
      {agg?.status === 'ready' && agg.sum !== undefined && (
        <span>合計 {agg.sum} / 最小 {agg.min} / 最大 {agg.max}</span>
      )}
    </div>
  );
}}
```

### 複数の範囲(`multiRangeSelection`)

`multiRangeSelection` を指定すると、`Ctrl`(Mac は `⌘`)を押しながらセル・行番号・列見出し・列のグループの見出しを押す(引く)と、今の範囲を残したまま範囲を足せる(Excel と同じ。1.19.0 から)。`enableRangeSelection` の表だけで効き、範囲は 100 まで(超えたら古い方から外す)。Mac の `Ctrl+クリック` は今までどおり右クリックで、タッチでは足せない。

```tsx
const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);

<SpreadsheetGrid ref={gridRef} rows={rows} onRowsChange={setRows} columns={columns} multiRangeSelection />;

// すべての範囲(足した順。最後が getSelection())
const ranges = gridRef.current?.getSelectionRanges() ?? [];
// まとめて選ぶ(1 行目から 5 行目の 1〜2 列目と 5 列目)
gridRef.current?.selectRanges([
  { type: 'cell', range: { start: { row: 0, col: 0 }, end: { row: 4, col: 1 } } },
  { type: 'cell', range: { start: { row: 0, col: 4 }, end: { row: 4, col: 4 } } },
]);
```

- **見た目**: 最後に足した範囲は今までどおりの枠、前に足した範囲は 1px の枠(`.ssg-selection-overlay--extra`)。塗りは範囲ごとに重ねるので、重なった所は濃くなる。アクティブセルとフィルハンドルは最後の範囲にある。範囲に入るセルには `aria-selected="true"`。
- **広げ方と戻り方**: `Shift`+クリック・`Shift`+矢印・`Shift+Space` / `Ctrl+Space`(`excelShortcuts`)は最後の範囲だけを広げる。選んだ範囲の上で `Ctrl` を押しながら押しても、もう 1 つ範囲を足す(外さない)。足した範囲は、普通のクリック・矢印キー・`Tab`(動いた先の 1 セルになる)・`Ctrl+A`(表全体)・ページ替え(アクティブセルの 1 セル)で外れ、並べ替え・絞り込み・列の移動や隠し方・`rows` の差し替え(範囲の端の行が変わったとき)では最後の範囲だけが残る。`Esc` ですべての範囲を外す。元に戻す / やり直すは値と一緒に範囲も戻す。
- **すべての範囲に効くもの**: `Delete`・1 つのセルをコピーした貼り付け(どの範囲もいっぱいに埋める。`pasteFillsSelection={false}` の表と切り取ったセルの貼り付けは案内だけ)・`Ctrl+Enter`(`excelShortcuts`)・右クリックの「内容を消す」(元に戻す 1 回)、選択範囲の集計と下部バーの数(重なったセルは 1 回)、検索と置換の「選んだ範囲だけ」、右クリックの標準の項目(範囲の中で開いたとき。行の削除は範囲にかかる行で、行の挿入は押せない形)、`getSelectedRows()`、AI の道具の `read_selection` / `get_view`(`ranges`)。
- **最後の範囲だけに効くもの**: フィルハンドル・`Ctrl+D` / `Ctrl+R`・`Shift` での広げ方・ハンドルの `getSelection()` と `onStateChange` の `selection`。
- **コピー**: 範囲の行がすべてそろう(または列がすべてそろう)ときだけ、表の並びの順に 1 つの表へつないでコピーする(行の範囲はすべての列の、列の範囲はすべての行のセルの範囲として数える。重なる範囲・同じ範囲が 2 つはつながない)。つなげないとき・切り取り(`Ctrl+X`)・2 つ以上のセルの貼り付けは、アクティブセルの下に案内(文言 `copyMultipleRangesUnavailable` / `cutMultipleRangesUnavailable` / `pasteMultipleRangesUnavailable`)を出して何もしない。
- **下部バー**: 「範囲 B3:D5, F2:F8, A10 ほか 2」(4 つ以上は `selectionMore`)と、すべての範囲の和のセル・行・列の数。自前のバーは `slotContext.selectionRanges`。
- **エクスポート**: `getExportData({ scope: 'selection' })` はコピーと同じ規則でつなぎ(つなげなければ最後の範囲)、`rangeIndex` で 1 つの範囲だけを出す。
- **入力行・ページ送り**: 前に足した範囲は入力行(`newRow`)の手前で切る。ページ送りの表では今のページの中だけで、ページを替えると足した範囲は外れる。
- 状態の保存(`getState()` / `onStateChange`)には前に足した範囲を入れない(今までどおり `selection` だけ)。
- `/lite` では機能セットに `multiRangeSelectionFeature` が要る(無いと範囲は 1 つのままで、開発時に 1 回警告)。既定で `Ctrl` で足せるようにするのは 2.0 の候補。

### フィルハンドル(`fillHandle`)

`fillHandle` を指定すると、選択範囲(無ければアクティブセル)の右下に小さな四角(フィルハンドル)が出ます。引くと Excel のオートフィルと同じく、元の値の続き(連続データ)か元の値の繰り返し(セルのコピー)で埋めます。

```tsx
<SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} fillHandle />
// 埋める値を差し替える(例: 「数量」列は 10 の倍数に丸める)
<SpreadsheetGrid
  rows={rows}
  onRowsChange={setRows}
  columns={columns}
  fillHandle={{
    getFillValue: ({ column, defaultValue }) =>
      column.key === 'qty' && typeof defaultValue === 'number' ? Math.round(defaultValue / 10) * 10 : defaultValue,
  }}
/>
```

`FillHandleOptions<T>`(`fillHandle` にオブジェクトで渡したとき):

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `getFillValue` | `(params: GridFillValueParams<T>) => unknown` | — | 埋めるセルごとに書く値を決める。返した値をそのまま書く(既定のままにするなら `params.defaultValue` を返す)。編集できないセルでは呼ばれない。ドラッグ中のツールチップ(いちばん遠いセルの値)でも呼ぶため、副作用の無い関数にする。返した値も `validate` を通り、reject なら書かない。 |

`GridFillValueParams<T>`(`getFillValue` の引数):

| フィールド | 型 | 説明 |
| --- | --- | --- |
| `column` | `GridColumn<T>` | 埋めるセルの列。 |
| `row` | `T` | 埋めるセルの行(書き込み前)。 |
| `rowIndex` | `number` | 埋めるセルのビュー行 index。 |
| `sourceValues` | `readonly unknown[]` | 元の値。埋める向きの順で、最後の要素が埋めるセルに一番近い(上 / 左へ埋めるときは下 / 右から並ぶ)。 |
| `index` | `number` | 元の範囲の直後を 0 とする位置(ラベル行 / グループ行は数えない)。 |
| `direction` | `GridFillDirection` | 埋める向き(`'down' \| 'up' \| 'right' \| 'left'`)。 |
| `kind` | `GridFillKind` | この列(上下へ埋めるとき)/ 行(左右へ埋めるとき)の埋め方(`'series' \| 'copy'`)。 |
| `defaultValue` | `unknown` | 既定で書く値。 |

- **操作**: ハンドルを押して上下か左右へ引きます(元の範囲から遠く離れた向きを採る)。点線が埋める範囲、ポインタの近くの値がいちばん遠いセルへ入る値です。表の端へ寄せると自動でスクロールします。`Ctrl`(Mac は `⌘`)を押しているあいだは埋め方が入れ替わり、`Escape` でやめます(ドラッグ中のキーはグリッドへ流しません)。離すと元の範囲 + 埋めた範囲が選ばれます(アクティブセルはそのまま)。
- **埋め方の既定**: 列ごと(上下へ埋めるとき)/ 行ごと(左右へ埋めるとき)に決めます。続き方の分かる値は連続データ、数値 1 つ・数字だけの文字列 1 つ・続き方の無い値はコピーです。select エディタの列を上下へ埋めるときもコピーです(1.7.0 から。`C-0005` を進めると別の候補や候補に無いコードになるため)。`Ctrl` / `⌘` はこれを入れ替えます(数値 1 つなら 1 ずつ増やす)。上 / 左へ引くと逆向きに続きます(`1, 2, 3` の上は `0, -1 …`。元の値が 1 つなら 1 ずつ戻り、日付は前の日)。
- **連続データの規則**:
  - 数値: 2 つ以上なら最小二乗の直線で続けます(等差ならその差。`1, 3` → `5, 7`)。浮動小数の誤差は丸めます。数値の文字列(`'1.5'`)も同じ規則で文字列を返し、小数の桁は元の値のいちばん多い桁にそろえます(`'1.50', '1.75'` → `'2.00', '2.25'`)。
  - 日付: `Date` と `'YYYY-MM-DD'` / `'YYYY/MM/DD'` の文字列(形式を保つ)。日が同じで月の差が一定なら月単位(`2026-01-15, 2026-02-15` → `2026-03-15`。その月に無い日は月末に丸める)、それ以外は日単位です(1 つだけなら 1 日ずつ)。
  - 曜日 / 月の名前: 日本語(`月` / `月曜` / `月曜日`、`1月`)と英語の短縮・正式(`Mon` / `Monday`、`Jan` / `January`)。英語は大文字小文字を最後の値に合わせます。
  - 末尾が数字の文字列(`P-001`、`No.9`): 前置きが同じとき末尾の数を進めます。0 埋めは最後の値が 0 で始まるときだけ桁数を保ちます。
  - 時刻 / 日時(time / datetime のエディタの列。1.11.0 から): 時刻は 1 つなら 1 時間ずつ、2 つ以上は分の直線(`09:00, 09:15` → `09:30`。0:00〜23:59 で折り返す)。日時は 1 つなら 1 日ずつ、時刻がそろっていれば日付と同じ規則(月単位も)、ほかは分の直線。読めない文字はコピー。左右へ埋めるときは、元の列がすべて同じ種類のときだけ。
  - 空のセルを含む元の値・型の混在・真偽値は常にコピーです(空のセルから引くと埋める範囲を空にする。Excel と同じ)。
- **埋めたあとのボタン**: 埋めた範囲の右下に出ます。押すとメニュー(連続データ / セルのコピー)を開き、選び直すと埋める前の値から作り直します(履歴は 1 つのまま = 元に戻す 1 回で埋める前へ)。列 / 行ごとに埋め方が混ざるときに選ぶと、すべての列 / 行をその埋め方にします(続き方の無い値はコピーのまま)。連続データにできる値が無いときは「連続データ」を選べません。右下に余地が無い(表の下端・合計行・見えている範囲の下端にかかる)ときは角の上に出します。選択を変える・セルの値が外から変わる・列が変わる・ソート / フィルター / グループの開閉が変わる・編集を始めると消えます。
- **ダブルクリック**: ハンドル(見えている四角)のダブルクリックで、左隣(値が無ければ右隣)の列に値が続く行まで下へ埋めます。埋める列にすでに値があるセル・ラベル行 / グループ行・未読み込み行の手前で止まり、既存の値は上書きしません。
- **書き込みの規則**: 貼り付けと同じです。`readOnly` / 列の `editable: false` / `canEditCell` で編集できないセルは飛ばし、`validate` で reject されたセルも書きません(`mark` は書いてエラー表示)。値は型を保って書きます(貼り付けのような文字列からの変換はしない)。clientSide は `onRowsChange` に 1 回で渡し、undo / redo の対象です。
- **飛ばすもの**: ラベル行 / グループ行(位置にも数えない)/ 合成列(行ドラッグ / 展開トグル / 自動グループ列)/ 合計行。フィルター / ソート中は表示されている順に埋め、隠れた行には書きません。表の末尾より先へ行は増やしません。
- **出さないとき**: `readOnly`、書き込み先が無い(clientSide で `onRowsChange` が無い / serverSide で `dataSource.updateRows` が無い)、編集中、範囲を選んでいる最中、行 / 列の選択中、選択範囲が合成列だけ / ラベル行・グループ行だけ(埋める元の値が無い)のとき。
- **serverSide(`dataSource`)**: `dataSource.updateRows` があるときだけ使えます(楽観更新・失敗時のロールバックは編集と同じ)。読み込まれていない行には書かず、元の範囲に読み込まれていない行がある列 / 行は埋めません。undo / redo はありません(serverSide 共通)。ボタンでの選び直しは、行の並びが埋めたときと同じあいだだけできます。選び直しはそのときの行の上に書くため、`validate` の reject などで選び直しでは書かないセルには、最初に埋めた値が残ります。
- **キーボード / 支援技術**: ハンドルはポインタ操作の部品で、読み上げの対象外です(`aria-hidden`)。キーボードではコピー / 貼り付けで同じことができます。埋めたあとのボタンは `aria-haspopup="menu"`、メニューは `role="menu"` + `role="menuitemradio"`(↑ / ↓ で移動、`Escape` / `Tab` で閉じる)。
- **見た目**: ハンドル `.ssg-fill-handle`、点線 `.ssg-fill-preview`、ドラッグ中のルート `.ssg-root--filling`、ボタン `.ssg-fill-options`、メニュー `.ssg-menu-panel.ssg-fill-menu`、値のツールチップ `.ssg-tooltip.ssg-fill-tooltip`。トークン `--ssg-fill-line`(点線の色。既定は文字色)/ `--ssg-fill-handle-ring`(ハンドルの縁取り。既定はセルの地色)。ハンドルの色は `--ssg-accent`。

### 変更の追跡(`trackChanges`)

グリッドの上で変えたセルに「未保存」の印を付け、保存に送る内容を取り出せます(1.8.0 から)。保存したら `markChangesSaved()` で印を消します。

```tsx
const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
const [unsaved, setUnsaved] = useState(0);

<SpreadsheetGrid
  ref={gridRef}
  rows={rows}
  onRowsChange={setRows}
  rowKeyGetter={(row) => row.id}
  columns={columns}
  trackChanges
  onChangesChange={({ rowCount }) => setUnsaved(rowCount)}
/>

const save = async () => {
  const grid = gridRef.current;
  if (!grid || grid.getInvalidCells().length > 0) return; // 先に入力の検査
  const changes = grid.getChanges();
  await api.save(changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: rowKey, columnKeys, row })));
  // 送った内容だけを保存済みにする(保存を待つ間に打ち直したセルは未保存のまま残る)。
  grid.markChangesSaved(changes);
};
```

- **何を追うか**: グリッドが出した変更(セルの編集・貼り付け・`Delete` のクリア・フィルハンドル・チェックボックス・`renderCell` の `setValue`・元に戻す / やり直す・ハンドルの `applyRows`)。セルが最初に変わる前の値を保存済みの値として控え、今の値と違うセルを未保存にする(値は `Object.is` で比べる。1.13.0 から `Date` は時刻で比べる。打ち直して保存済みの値へ戻すと印が消える)。行の追加・削除・並べ替えは追わない(足しただけの行は未保存に数えない。足した後にセルを直すと、直したセルは未保存になり、保存済みの値は足したときの値)。計算列(`getValue` だけで `setValue` の無い列)は数えない。
- **外からの `rows` の差し替え**: 外から `rows` を差し替えても(サーバーから届いた新しい値など)保存済みの値は変えない。未保存の行のうち変えていない列は外の値がそのまま見え、変えた列は保存済みの値と比べ続ける(差し替えた値がそのまま出る。外の値が保存済みの値と同じになれば印が消える)。`applyRows(next, { undoable: false })` も外からの変更として扱う。外から行を消すと、その行の控えも捨てる。
- **届いた値を保存済みにする**: 保存の応答の行・ほかの人の更新・取り直した行は `applyRows(next, { asSaved: true })` で渡す。渡した値が保存済みの値になり、直している途中のセルは今の値を残して未保存のまま(取り消すと渡した値へ戻る)。今の値が渡した値と同じセルは印が消える。元に戻すの履歴には積まず、今の履歴も消さない。サーバーが値を直して返す(空白を詰める・採番する)ときは、先に `markChangesSaved(changes)` を呼んでから返った行を渡す(送った値を保存済みにしたセルは返った値になる)。返ったのが一部の行なら、今の行に重ねて渡す(`applyRows((prev) => prev.map((row) => returned.get(key(row)) ?? row), { asSaved: true })`)。渡した行のうち今の行と同じもの(`===`。返っていない行)はサーバーの値として扱わないので、待つ間に直したセル・足した行・消した行は未保存のまま残る(1.10.0 から。1.9 までは重ねて渡すと待つ間の変更も保存済みになっていた)。
- **グリッドごと**: 控えはグリッドごとで、グリッドを外すと無くなる(作り直したグリッドは 0 件から。外すと `onChangesChange` に 0 件を知らせる)。
- **親が受け取らなかった変更**: `onRowsChange` で渡した `rows` を親が描かなかったとき(検証で採らないなど)は、その変更を数えない(印も件数も `getChanges()` も)。受け取った `rows` の写し(`[...next]` や値を直したもの)を描いたときは数える。`onRowsChange` の中で呼んだ `getChanges()` はその変更を含む。
- **列を外したとき**: `columns` の配列から消した列の未保存の値は数え続ける(行番号の点・件数・`getChanges()` の `columnKeys` に入る)。列を戻すとセルの印も戻る(`visible: false` で隠した列も同じく数える)。
- **印**: 未保存のセルの左上に 8px の三角(子要素 `.ssg-unsaved-mark`。色はトークン `--ssg-unsaved-indicator`、既定はアクセント色)、未保存のセルがある行の行番号の左上に点(`.ssg-row-header-cell--unsaved`)、既定の下部バーに「未保存 2 行・3 セル」(`.ssg-bar-chip--unsaved`。0 のときは出さない)。セルには `.ssg-body-cell--unsaved` と、ツールチップと読み上げの説明「未保存(変更前: 120)」(変更前の値は `valueFormatter` を通した文字。入力エラーやメモがあれば「エラー → メモ → 未保存」の順)。行には `.ssg-body-row--unsaved`、行番号には読み上げの説明「未保存の変更あり」。文言は `localeText` の `unsavedChanges` / `unsavedCell` / `unsavedEmptyValue` / `unsavedChecked` / `unsavedUnchecked` / `unsavedRow`。
- **取り消す**: ハンドルの `revertChanges(rowKeys?)`(省略ですべて)か、右クリックメニューの `params.revertItems`(「このセルの変更を取り消す」「この行の変更を取り消す」「選択範囲の変更を取り消す」。対象に未保存のセルがあるときだけ入り、無ければ `[]`)。メニューは利用側が組み立てるので、使うときは返す配列に入れる(`getContextMenuItems={(params) => [...(params.revertItems ?? []), ...自分の項目]}`)。取り消しは 1 回の変更として元に戻すの履歴に積むので、`Ctrl/Cmd+Z` で取り消す前に戻せる。文言は `revertCellChanges` / `revertRowChanges` / `revertSelectionChanges`。
- **保存済みにする**: `markChangesSaved()` はすべて、`markChangesSaved(rowKeys)` はその行、`markChangesSaved(changes)`(保存に送った `getChanges()` の結果)は送った値だけを保存済みにする。値は変えないので履歴には積まない。保存済みにした後に元に戻すと、戻した値が保存済みの値と違えば、また未保存になる。送ってから保存が終わるまでの間に打ち直した / 元に戻したセルも、今の値が送った値と違えば未保存のまま(送った値を保存済みの値にする)。
- **自前のバー**: `slotContext.unsavedChanges`(`{ rowCount, cellCount }`。`trackChanges={{ rows: true }}` のときは `addedCount` / `removedCount` も。`trackChanges` が効いていなければ `null`)。
- **効く条件**: clientSide(`rows` + `onRowsChange`)で `rowKeyGetter` があるとき。serverSide(`dataSource`)と `rowKeyGetter` が無いときは何もせず、開発時に警告する。効いていないときにハンドルのメソッドを呼ぶと何もしない(`getChanges()` は空。開発時にグリッドごと・メソッドごとに 1 回警告)。
- **`/lite`**: 機能の部品は `changeTrackingFeature`(`createSpreadsheetGrid({ features: { changeTracking: changeTrackingFeature } })`)。無い構成では `trackChanges` / `onChangesChange` は効かず、開発時に 1 回警告する。

#### 行の追加と削除の追跡(`trackChanges={{ rows: true }}`)

`trackChanges={{ rows: true }}` で、グリッドで足した行と消した行も追えます(1.10.0 から)。`true` の表の動きは変わりません。

```tsx
<SpreadsheetGrid
  ref={gridRef}
  rows={rows}
  onRowsChange={setRows}
  rowKeyGetter={(row) => row.id}
  createRow={() => ({ id: crypto.randomUUID(), name: '', qty: null })}
  newRow
  columns={columns}
  trackChanges={{ rows: true }}
/>

const save = async () => {
  const grid = gridRef.current;
  if (!grid) return;
  const changes = grid.getChanges(); // { rows, rowCount, cellCount, added, removed, addedCount, removedCount }
  await api.save({
    insert: changes.added?.map(({ row }) => row) ?? [],
    update: changes.rows.map(({ rowKey, row, columnKeys }) => ({ id: rowKey, columnKeys, row })),
    delete: changes.removed?.map(({ rowKey }) => rowKey) ?? [],
  });
  grid.markChangesSaved(changes);
};
```

- **何を追うか**: 1.8.0 と同じく、グリッドが出した変更で足した行と消した行(入力行 `newRow` で足した行・末尾より下へはみ出した貼り付けで足した行・ハンドルの `applyRows` で足した行と消した行・それらの元に戻すとやり直す)。外から `rows` を差し替えて増えた行と減った行は数えない(非同期に読み込んだ行が全部「追加」にならない)。
- **足した行**: `getChanges().added`(`GridAddedRow<T>` = `{ rowKey, row }`。`rows` の並び)に 1 回だけ入り、セルの未保存には数えない(足した後に直したセルも三角を付けず、`row` に今の値が入る)。行番号の左に縦の線(`.ssg-row-header-cell--added`。色は `--ssg-unsaved-indicator`)、行に `.ssg-body-row--added`、行番号の読み上げの説明は「追加した行(未保存)」(文言 `unsavedAddedRow`)。足した行を消すと何も無かったことになる。
- **消した行**: `getChanges().removed`(`GridRemovedRow<T>` = `{ rowKey, row }`。消した順)に、消す前の保存済みの値の行で入る(未保存のセルは保存済みの値に戻した行)。表の中には出さない(件数と `getChanges()` だけ)。元に戻すで戻すと `removed` から外れ、そのセルの未保存の印も戻る。
- **件数**: `onChangesChange` と `slotContext.unsavedChanges` に `addedCount` / `removedCount` が入り、既定の下部バーは「未保存 2 行・3 セル・追加 1 行・削除 1 行」(セルが無ければ「未保存 追加 1 行」。文言 `unsavedAddedRows` / `unsavedRemovedRows` / `unsavedRowChanges` / `unsavedSeparator`)。入力行の下書きは数えない(行になってから数える)。
- **保存済みにする**: `markChangesSaved()` はすべて、`markChangesSaved(rowKeys)` はその行(足した行は保存済みに、消した行は控えを捨てる)、`markChangesSaved(changes)` は送った `added` / `removed` も保存済みにする(送った後に直した足した行の列は、送った値を保存済みの値にしたセルの未保存として残る)。`added` / `removed` を書かない一覧(`{ rows }`)では行の追加と削除は未保存のまま。
- **取り消す**: `revertChanges()` は足した行を消し、消した行を元の場所(すぐ前にあった行の後ろ)へ保存済みの値で戻す(セルの取り消しと合わせて 1 回の変更。`Ctrl/Cmd+Z` で戻せる)。`revertChanges(rowKeys)` は渡した行だけ。
- **届いた値を保存済みにする**(`applyRows(next, { asSaved: true })`): 届いた行にある足した行は保存済みになり、無い足した行はまだ保存していない行として残す(すぐ前にあった行の後ろへ)。届いた行に無い消した行は保存済みになり、ある消した行はまだ消したまま(届いた行から外す)。返った行を今の行に重ねて渡したとき(今の行と同じものを含むとき)は、届いた行に無い消した行も消したまま。保存を待つ間に足した行と消した行が消えない。送った後に足した行を消した・消した行を元に戻したときは、`markChangesSaved(changes)` がその行を「削除」/「追加」に置き換える(サーバーとそろえる)。
- **`true` との違い**: `getChanges()` の結果と件数に `added` / `removed` / `addedCount` / `removedCount` が入るのは `{ rows: true }` のときだけ(`true` では 1.9 と同じ形 `{ rows, rowCount, cellCount }`)。

#### 差分の表示(`trackChanges` の `baseline`)

`trackChanges={{ baseline }}` で、渡した行の配列(前の版・取り込む前のデータ・サーバーの値など)と今の `rows` を比べた差分を色で見せます(1.13.0 から)。

```tsx
<SpreadsheetGrid
  ref={gridRef}
  rows={rows}
  onRowsChange={setRows}
  rowKeyGetter={(row) => row.id}
  columns={columns}
  trackChanges={{ baseline: savedRows, showRemoved: true }}
/>

// 次 / 前の変更へ(下部バーの ▲ ▼ と同じ)
gridRef.current?.goToNextChange();
```

- **比べ方**: 行は `rowKeyGetter` のキーで対応させる。今の `rows` にだけある行が「追加」、`baseline` にだけある行が「削除」、両方にある行は列ごとに値を比べて違うセルが「変更」(値の比べ方・計算列を数えないこと・複数選択の比べ方は変更の追跡と同じ)。グリッドで直したか外から差し替えたかに関係なく、`rows` か `baseline` が変わるたびに比べ直す(1 つのセルを直したときは直した行だけを比べ直す)。大きな表は時間分割で比べ、比べ終えるまでは前の結果を見せる(初めての比較の途中は下部バーが「比べています…」)。
- **見た目**: 変更のセルは黄(`--ssg-diff-changed`)、追加の行は緑(`--ssg-diff-added`)、削除の行は赤(`--ssg-diff-removed`)で薄く塗る。印も同じ色(変更のセルの左上の三角・その行の行番号の点・追加の行の行番号の左の縦の線)。ルートに `.ssg-root--diff`。セルと行のクラスは変更の追跡と同じ(`.ssg-body-cell--unsaved` / `.ssg-body-row--unsaved` / `.ssg-body-row--added`)。変更のセルのツールチップと読み上げの説明は「変更(前: 120)」(文言 `diffChangedCell`)、行番号の説明は「変更あり」「追加した行」(`diffChangedRow` / `diffAddedRow`)。
- **下部バー**: 既定の下部バーに「追加 1 行・削除 2 行・変更 3 セル(2 行)」(色の点つき。0 件も出す。`.ssg-bar-chip--diff`)と、変更を回る ▲ ▼ のボタン(`.ssg-bar-diff-nav-btn`。文言 `diffPrevChange` / `diffNextChange`。変更が無ければ押せない)。自前のバーでは `slotContext.unsavedChanges`(`addedCount` / `removedCount` も入る)とハンドルの `goToNextChange()` / `goToPrevChange()` で同じものを作れる。
- **変更を回る**: `goToNextChange()` / `goToPrevChange()` は表示の順に、変更のセル(行の中は列の順)・追加の行・削除の行(`showRemoved` のとき)を回る。今のアクティブセルより後 / 前の最初の所へ動き、端まで行ったら最初 / 最後へ戻る。変更のセルと追加の行ではアクティブセルを置き(追加の行は今の列。データの列でなければ最初のデータの列)、削除の行は行を見える所へ動かして上下に線(`.ssg-body-row--change-target`。アクティブセルを動かすと消える。線のある間の `↑` / `↓` は削除の行のすぐ上 / 下の行へ)。回った先は見えない領域(`aria-live="polite"`)で読み上げる(文言 `diffNavCell` / `diffNavRow`)。表に出ている行だけを回る(たたんだグループ・閉じたツリーデータの親の中へは行かない)。動けたら `true`、行ける変更が無ければ `false`。
- **`showRemoved: true`**: 削除の行を表の中に取り消し線で出す(baseline の並びで、すぐ前にあった今もある行の次。行番号の代わりに「−」 = `.ssg-row-header-cell--removed`、行に `.ssg-body-row--removed`、読み上げの名前は「削除した行」= `diffRemovedRow`)。表示だけで、選択・編集・コピー・貼り付け・フィル・アクティブセルの移動はラベル行と同じく読み飛ばし、件数・集計・合計行・エクスポート・検索(`Ctrl+F`)に入れない。行番号は取らないが、ビューの行の位置(`getViewRowIndex()`・`selectCell` の `row`・`aria-rowindex`)は取る。値は `valueFormatter` の文字で描く(`renderCell`・条件付き書式・メモ・検査の印・関数の `cellClassName` は使わない)。並べ替えと絞り込み(列フィルター・全体の検索)の間は baseline の値で並べて絞る。行のグループ化(`rowGroup`)・ラベル行(`labelRow`)・ツリーデータ(`treeData`)と一緒のときは表に出さない(件数と `getChanges()` には入る。開発時に警告)。
- **`changedOnly: true`**: 変更のある行(変更のセルがある行・追加の行。`showRemoved` なら削除の行も)だけを出す。件数は絞った数。変更が消えた行(打ち直して baseline の値へ戻した行)はすぐに外れる。行のグループ化とラベル行では当たりのあるグループ / 節だけ、ツリーデータでは絞り込みと同じく変更のある行とその上の親・下の行を出す。`activeCellFollows` の既定は `'row'`(編集で行が外れても並びが変わってもアクティブセルが同じ行に付いていく)。変更が無いときの空の表の文字は `diffNoChanges`(「変更はありません」)。大きな表を初めて比べている途中は全部の行を出す。
- **`showOriginal: true`**: 変更のセルに baseline の値を取り消し線で並べる(今の値の前。`.ssg-diff-original`)。
- **編集**: 差分の表示の間もセルは直せる(`onRowsChange` があるとき。`readOnly` で止める)。`onRowsChange` が無くても差分は見せる(見比べるだけの表)。`getChanges()` は baseline と比べた変更(`original` は baseline の値の行、`added` / `removed` はいつも入る。`onRowsChange` の中で呼べばその変更を含む)。`revertChanges()` は baseline の値へ戻す(足した行を消し、消した行を元の場所へ戻す。1 回の変更として履歴に積む)。右クリックメニューの `params.revertItems` は変更のセルだけを戻す(追加 / 削除の行の取り消しは `revertChanges([rowKey])` を呼ぶ項目を自分で足す。削除の行の上ではメニューは開かない)。`markChangesSaved()` は何もせず、`applyRows` の `asSaved` は効かない(ふつうの `applyRows` として行を反映する。どちらも開発時に 1 回警告)。保存したら `baseline` を**送った時点の行**に替える(`await` の後の今の行を渡すと、待つ間に直して送っていない値まで保存済みになる)。
- **効く条件**: 変更の追跡と同じく clientSide で `rowKeyGetter` があるとき。`baseline` を外すと 1.8.0 の変更の追跡(グリッドの変更だけを控える)に戻る(比べた結果は消える)。
- **入れないもの**: 3 つ以上の版の比較・列の増減の表示・差分のエクスポート。
- **`/lite`**: 機能の部品は `diffViewFeature`(キー `diffView`。`changeTrackingFeature` も要る)。無い構成では `baseline` は効かず(開発時に 1 回警告)、`trackChanges` は 1.8.0 の動きになる。

### 範囲の飾り(`rangeDecorations`)

行のキーと列のキーで決めた範囲に枠と名札を描きます(1.13.0 から)。AI が触ったセル・ほかの人が見ている所・チェックの結果などを見せるのに使います。見せるだけで、選択・編集・コピー・エクスポートには関わりません。

```tsx
<SpreadsheetGrid
  rows={rows}
  onRowsChange={setRows}
  rowKeyGetter={(row) => row.id}
  columns={columns}
  rangeDecorations={[
    { id: 'ai', rowKeys: [3, 4, 5], columnKeys: ['qty', 'price'], label: 'AI が更新', color: '#7c3aed' },
    { id: 'review', rowKeys: [8], columnKeys: ['name'], lineStyle: 'dashed', fill: true },
  ]}
/>
```

- **書き方**: `GridRangeDecoration` = `{ id, rowKeys, columnKeys, color?, label?, labelColor?, fill?, lineStyle? }`。範囲は `rowKeys`(`rowKeyGetter` の値。`rowKeyGetter` が無いと行の位置 = `rows` の何番目かと比べ、開発時に 1 回警告する)と `columnKeys` の掛け合わせ。`color` は CSS の色(省けば `--ssg-range-decoration`。既定はアクセント色)、`label` は名札の文字(省けば枠だけ)、`labelColor` は名札の文字の色(省けば `color` の上で読める白か濃い色を選ぶ。`#rrggbb` / `#rgb` / `rgb()` 以外の書き方は白。`color` も省けば `--ssg-range-decoration-contrast`)、`fill: true` で薄く塗る、`lineStyle: 'dashed'` で点線。ばらばらのセルに印を付けるときは列ごとに 1 つの飾りにまとめると数が減る。
- **位置**: 行と列は今の表示の位置に直して描く(並べ替え・絞り込み・列の入れ替えの後も付いていく)。隣り合う行と列は 1 つの枠にまとめ、並べ替えで離れたら分ける。左右の固定列をまたぐ範囲はペインごとに分けて描き、境目には線を引かない(選択範囲と同じ)。展開行の帯は避けて分ける。
- **描かない所**: 絞り込みで消えた行・閉じたグループやツリーデータの閉じた親の中の行・隠した列・読み込んでいない行(serverSide)。ラベル行・グループ行・合計行・固定行・入力行・差分の削除の行は対象外。
- **名札**: 見えている最初の枠にだけ、いつも出す。上の線にまたがせ、上の行の文字を隠さない側へ寄せる(範囲の左端の列が右寄せ = 数値なら左、両端が左寄せの文字なら右。枠の角から 10px 内側)。表の一番上の行と、列見出しのすぐ下で切れている範囲では枠の内側。範囲の上がスクロールで隠れているときは、見えている一番上の行の内側へ下ろす(展開行の帯がある表では下ろさない)。文字は 220px で切る。`density="compact"` では小さくする。範囲の最初のセルの左上 / 右上の印や、2 つの飾りの名札どうしは重なることがある。
- **重なり**: 選択範囲とアクティブセルの枠の下。ポインタを受けない(下のセルをそのまま押せる)。
- **動き**: 同じ `id` の飾りの範囲が変わると枠が滑って動く(`motion` の決まりに従う。`'off'` と「視差効果を減らす」では滑らせない)。縦に滑るのは行も滑る表(`animateRows` が効いている表)だけで、`animateRows` を切った表・`autoHeight`・serverSide では行と同じくすぐ動く。列の幅を引いている間は滑らせない。`id` は飾りごとに違う値にする(同じ `id` が 2 つ以上あると開発時に 1 回警告する)。
- **読み上げ**: アクティブセルが範囲の中にあるとき、セルの説明に名札の文字を足す(エラー → メモ → 未保存 → 名札の順)。枠そのものは読み上げない(`aria-hidden`)。
- **数**: 200 くらいまでは速く描ける。1,000 を超えたら開発時に 1 回警告する。飾りが変わっても行やセルは描き直さない(飾りの層だけ)。描くたびに作り直す配列は中身で比べる(中身が同じなら何もしない)。
- **見た目**: 枠 `.ssg-range-decoration`(`[data-ssg-range-decoration]` に `id`。塗りは `.ssg-range-decoration--fill`、点線は `.ssg-range-decoration--dashed`)、名札 `.ssg-range-decoration-label`。
- **`/lite`**: 機能の部品は `rangeDecorationsFeature`。無い構成では `rangeDecorations` は効かず、開発時に 1 回警告する。

### 読み込み中の表示(`loading`)

利用側が行を読み込んでいる間 `loading` を `true` にすると、グリッドが読み込み中の見た目を出す(1.15.0 から)。行を取ってくるのは今までどおりグリッドの外(取れたら `rows` を差し替える)。

```tsx
const [rows, setRows] = useState<Row[]>([]);
const [loading, setLoading] = useState(true);
useEffect(() => {
  fetchRows().then((data) => {
    setRows(data);
    setLoading(false);
  });
}, []);

<SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} loading={loading} />;
```

- **行が無いとき**(最初の読み込み): 本体の高さぶんの骨組みの行(serverSide の読み込み中の行と同じ見た目)を出し、空の表の文(`noRows`)は出さない。骨組みの行は行として数えず(`aria-hidden`)、押しても何も起きない。既定の上部バーと下部バーの件数の所・ページ送りの行の範囲は「読み込み中」(文言 `loadingRows`)。
- **行があるとき**(読み込み直し): 今の行を残したまま本体の見えている所を薄くし、列見出しの下に動く線を出す(`serverSideRefetch="keep"` の取り直しと同じ見た目。トークン `--ssg-refetch-row-opacity` / `--ssg-refetch-bar` / `--ssg-refetch-bar-track`、`motion` が `'off'` なら線は動かない)。その間は編集・貼り付け・`Delete`・フィルハンドル・置換をしない(読み取り専用の印は変えない。読み込みが始まったときに開いていたエディタは閉じず、確定すると書く。新しい編集は始めない)。選択・コピー・スクロール・並べ替え・絞り込みはできる。
- **読み上げ**: 表に `aria-busy="true"`。ルートに `.ssg-root--loading`(どちらのときも)。
- serverSide(`dataSource`)は読み込み中の行をグリッドが出すので要らない。
- 本体の機能(`/lite` でも使える)。

### ページ送り(`pagination`)

見た目の行を `pageSize` ごとに区切り、1 ページずつ見せる(1.15.0 から)。既定の下部バーの右に、行の範囲「1–50 / 1234 行」・‹ 1 2 3 … 25 ›・「表示件数」の選ぶ欄が出る。

```tsx
<SpreadsheetGrid
  rows={rows}
  onRowsChange={setRows}
  columns={columns}
  pagination={{ pageSize: 50, pageSizeOptions: [20, 50, 100] }}
  onPageChange={(info) => console.log(`${info.page + 1} / ${info.pageCount}`)}
/>
```

- **オプション**(`GridPaginationOptions`。`true` は既定のまま): `pageSize`(1 ページの行の数。既定 `50`。後から変えると「表示件数」もこの値へ戻し、今のページの先頭の行が入るページを見せる)、`pageSizeOptions`(「表示件数」で選べる数。既定 `[20, 50, 100]`。`false` で「表示件数」を出さない。今の 1 ページの行の数が選択肢に無ければ足して小さい順に並べる)、`autoPageSize`(本体の見える高さに収まる行の数を 1 ページにし、表の高さが変わると数え直して、高さが変わり始めたときの先頭の行(アクティブセルがあればその行)が入るページを見せる。本体の高さは描いた後に測るので、サーバーで描く HTML と最初の描画は `pageSize` で区切る。「表示件数」は出さない。`autoHeight` の表では使えず `pageSize` で区切る = 開発時に警告)。
- **区切り方**: 絞り込み・並べ替え・行グループやツリーの開閉の後の見た目の行を区切る。グループ行・ラベル行・差分の表示の削除の行も 1 行と数える(展開行の帯は数えない)。1 ページの中は今までどおり仮想スクロール。合計行・固定行はどのページにも出し、合計行の集計は全ページの行。入力行(`newRow`)は最後のページにだけ出す(行にしてページがあふれたら、新しい最後のページの入力行へ移る)。
- **ページが変わるとき**: 絞り込み・並べ替えを変えると 1 ページ目へ戻る(アクティブセルはページの中の同じ位置に残る。グリッドの外の条件で `rows` を絞り込むときはページを替えないので `setPage(0)` を呼ぶ)。行が減って今のページが無くなったら最後のページへ寄せる。ページを替えると、編集中の値は確定し、本体のスクロールは先頭へ戻り、アクティブセルがあれば新しいページの先頭の行の同じ列に置く(選択はその 1 セル)。`onPageChange` と `onStateChange` を呼ぶ(最初の描画では呼ばない。`onPageChange` はページか 1 ページの行の数が変わったときだけで、行の数が変わっただけでは呼ばない)。
- **キーと選択**: キー操作・範囲の選択・`Ctrl/Cmd+A`・コピー・貼り付け・`Delete`・フィルハンドル・行のドラッグは今のページの中だけ(`Ctrl/Cmd+End` はそのページの末尾)。貼り付けはページの終わりで止まり、はみ出した行は貼らない(表の外と同じ扱いで `onPasteSkipped` には入らない。最後のページでは `createRow` で行を足す)。切り取り(`Ctrl/Cmd+X`)もページの中だけで、ほかのページへ移って貼るとふつうの貼り付けになる。ページを替えるキーは無い。
- **ページをまたぐもの**: セル内検索(`find`)と置換はすべてのページを探し、当たったセルのページへ替える。元に戻すは直したセルのページへ戻り、やり直すは元に戻したときの位置へ戻る(ページ送りの無い表と同じ)。見出しのチェックボックスの行選択はすべてのページの行。`goToNextChange()` / `goToPrevChange()` もすべてのページを回る。
- **行の番号**: ハンドル(`scrollToRow` / `selectCell` / `getRowKey` など)・通知・`renderCell` などの `ctx.rowIndex`・`canEditCell`・行番号・`aria-rowindex` は全ページの通し番号(1 ページ 50 行なら 2 ページ目の先頭は `50`)。ほかのページの行を指すとそのページへ替えてから動く(「命令的 API」の「ページ送り」)。
- **エクスポート**: scope `'view'` は全ページ、`'page'` は今のページの行だけ。
- **状態**: `getState()` に `page` / `pageSize` が入り、`applyState` / `initialState` で戻せる。行が 0 の間(読み込み前)に渡したページは寄せずに残し(その間の `getState()` の `page` も渡したページ)、行が届いてそのページへ移っても `onPageChange` / `onStateChange` は呼ばない。
- **下部バー**: 件数のチップ(`rowCount`)は全ページのデータの行の数のまま(ページ送りの行の範囲はグループ行・ラベル行も数えるので、違う数になることがある)。`showBottomBar={false}` の表は表の下の帯にページ送りを出し、`renderBottomBar` の表は出さずに `ctx.pagination`(`GridPaginationContext` = `GridPageInfo` と `pageSizeOptions` / `setPage` / `setPageSize`)を渡す。ページ送りの幅はページを替えても変わらない。下部バーに収まらないときはバーの次の段へ折り返し、バーの幅が 760px 以下ではページの番号のボタンを「3 / 25」に替え、500px 以下では行の範囲を、300px 以下では「表示件数」を隠す。
- **serverSide(`dataSource`)**: サーバーの件数を区切り、今のページのブロックだけを頼む。
- **読み上げ**: `<nav>`(名前は `paginationLabel`)、今のページの番号のボタンに `aria-current="page"`、ページを替えると行の範囲を `aria-live` で読み上げる(`renderBottomBar` で描くページ送りは読み上げないので、自分で `aria-live` を置く)。‹ / › で端のページへ移ってボタンが押せなくなったら、今のページの番号のボタンへフォーカスを移す。
- **見た目**: `.ssg-pager`(既定の下部バーの右は `.ssg-pager--bar`、表の下の帯 `.ssg-pager-band` の中は `.ssg-pager--band`)、ボタン `.ssg-pager-button`。
- **`/lite`**: 機能の部品は `paginationFeature`(`standardFeatures` には入れない)。無い構成では `pagination` は効かず、開発時に 1 回警告する。
### セル操作の通知(`onCellClick` / `onCellDoubleClick` / `onActiveCellChange`)

データセルのクリック / ダブルクリック / アクティブセルの変化を受け取る通知口。3 つとも省略可で、指定しなければ従来どおり(グリッドの既定の動作は変わらない)。

- **渡るもの**: `GridCellRef<T> = { row, rowKey, rowIndex, sourceRowIndex, column, columnKey, colIndex, value }`。行は index ではなく**行データ `row` と `rowKey` を主に使う**(`rowIndex` はフィルター / ソート後の表示位置 = `handle.selectCell` と同じ空間、`sourceRowIndex` は元 `rows` の index、`colIndex` は画面の列の並び = `handle.selectCell` と同じ空間で、行ドラッグのハンドル列・展開トグル列・自動グループ列も数える。列は `columnKey` で見分け、位置が要るときは `handle.getColIndex(columnKey)`)。`value` はセルの生値(`getValue` 指定列はその戻り値。`valueFormatter` 適用前)。クリック / ダブルクリックには `event`(DOM 標準の `MouseEvent`。React の合成イベントではない)が付く。修飾キー(`ctrlKey` / `shiftKey` / `metaKey` / `altKey`)はここから読む。`row` / `value` は通知した時点の写しで、同じセルのまま編集しても `onActiveCellChange` は呼ばれない(下の「同じセル」)。編集後の値を出し続けるパネルは、`rowKey` を覚えておき今の `rows` から引き直す。
- **対象**: データ行 × 利用側の列のセルだけ。列ヘッダー / 行番号「#」/ グループ行 / ラベル行 / 展開行の帯 / SSRM の未ロード行(スケルトン)/ 合成列(展開トグル列・行ドラッグハンドル列・自動グループ列)ではクリック / ダブルクリックを通知せず、アクティブセルがこれらへ移ったときの `onActiveCellChange` は `null`。
- **クリックの判定**: ブラウザの `click` イベントに従う。左ボタンのみで、押したセルと離したセルが違う(範囲選択のドラッグ)ときは呼ばれない。セル内に置いた自前の要素のクリックもそのセルのクリックとして届くため、セルの通知に含めたくない要素は自分で `event.stopPropagation()` する。
- **順番**: マウスで別のセルをクリックすると `onActiveCellChange`(pointerdown でアクティブセルが移った分)→ `onCellClick` の順。ダブルクリックはブラウザの仕様どおり `onCellClick` × 2 → `onCellDoubleClick` の順。
- **ダブルクリックの既定の動作**: 編集可能セルなら編集開始、checkbox 列・読み取り専用セルは何もしない。`params.preventDefault()` でこれを止められる(`F2` / `Enter` / 印字キーでの編集開始には影響しない)。

```tsx
// 読み取り専用の一覧: 行をクリックしたら上の入力フォームへ写す。
<SpreadsheetGrid<Row>
  rows={rows}
  columns={columns}
  readOnly
  rowKeyGetter={(row) => row.id}
  onCellClick={({ row }) => form.setValues(row)}
/>

// 選択モーダル: ダブルクリックした行で確定して閉じる。
<SpreadsheetGrid<Row> rows={rows} columns={columns} readOnly onCellDoubleClick={({ row }) => onConfirm(row)} />

// 「件名」セルだけダブルクリックでモーダルを開き、他のセルは従来どおり編集を始める。
<SpreadsheetGrid<Row>
  rows={rows}
  columns={columns}
  onRowsChange={setRows}
  onCellDoubleClick={(params) => {
    if (params.columnKey === 'subject') {
      params.preventDefault();
      openSubjectPicker(params.rowKey);
    }
  }}
/>

// キー操作での移動も含めて、アクティブセルの行を詳細パネルへ出す(編集後の値も出すので rowKey で引き直す)。
const [currentKey, setCurrentKey] = useState<GridRowKey | null>(null);
const current = rows.find((row) => row.id === currentKey) ?? null;
<SpreadsheetGrid<Row> rows={rows} columns={columns} rowKeyGetter={(row) => row.id} onActiveCellChange={(cell) => setCurrentKey(cell?.rowKey ?? null)} />
```

### コンテキストメニュー(`enableContextMenu` / `getContextMenuItems`)

セル / 行の右クリックで開くメニュー。**既定は OFF**(`enableContextMenu={false}`)で、他機能の `enable*` と同じくマスタースイッチで有効化する。`enableContextMenu="standard"` は切り取り・コピー・貼り付け・行の挿入と削除などの**標準の項目**のメニューを出す(1.18.0 から。下の「標準の項目」)。`enableContextMenu={true}` は `getContextMenuItems` が返した項目だけを描画する(1.17 までと同じ。標準の項目は名前で混ぜられる)。グリッドが用意するのは「窓」(パネル外装 + 右クリック座標配置 + 開閉 / Escape / 外側クリック / スクロール close)と標準の項目で、自分の項目の中身(ラベル / アイコン / `onSelect`)は利用側が渡す。列メニューと同じ `.ssg-menu-panel` / `.ssg-menu-item` 外装を再利用する。

**opt-in と標準メニューへのフォールスルー**

- `enableContextMenu` 未設定 / `false`(既定)→ ブラウザ標準の右クリックメニュー(`getContextMenuItems` を渡していても発火しない)。
- `enableContextMenu="standard"` で `getContextMenuItems` が無い → 標準の項目のメニュー(`params.defaultItems` の並び。1.18.0 から)。
- `enableContextMenu={true}`(か `'standard'`)で `getContextMenuItems` が項目を返した → その項目が並んだメニューを右クリック座標に表示。返した配列に標準の項目の名前があれば項目へ広げ、続いた区切りと端の区切りを詰める(名前が無ければ 1.17 までと同じくそのまま)。
- `enableContextMenu={true}` で `getContextMenuItems` 未指定 / `[]` を返した(対象で項目なし)/ 名前を広げた後に見出しと区切りのほかの項目が 1 つも無い → ブラウザ標準メニュー(**空パネルは浮かせない**)。

**対象と挙動**

- **ヘッダー右クリックは対象外**(列メニュー `enableColumnMenu` が担当)。本メニューはボディの **データセル**と **行NO ガター**専用。
- **SSRM 未ロード行**(まだ取得できていない行)の上では開かない(標準メニューになる)。データの行でない行(入力行 `newRow`・固定行 `pinnedTopRows` / `pinnedBottomRows`・合計行・行グルーピングのグループ行・差分の表示の削除の行)の上でも開かない(1.18.0 で書き足し。動きは前から同じ)。
- キーボード: アクティブセルで `Shift+F10` / メニューキー(Windows のアプリケーションキー)を押すと、そのセルのメニューを開く(1.1.0 から。1.0.2 までは開かず、ブラウザ標準のメニューだった)。メニューはセルの左下に出て、先頭の使える項目へフォーカスが移る。`params.target` はアクティブセル(`type: 'cell'`)、`clientX` / `clientY` はセルの左下の座標(セルが画面の外にあるときはグリッドの左上)。項目が無い・アクティブセルが無い・未ロード行のときはブラウザ標準のメニューのまま。行番号のメニュー(`type: 'rowHeader'`)はキーボードでは開かない。上部バーの検索欄など、グリッドの中の入力欄では標準のメニュー。
- uncontrolled のみ。右クリックしても**セル選択は変化しない**(対象セル/行の情報は `params` で受け取る)。
- close 契機: 項目選択 / 外側クリック / Escape / Tab / スクロール。
- キーボード: 開いている間、`↓` / `↑` で項目の間を移る(使えない項目は飛ばし、端で反対側へ回る。右クリックで開いた直後はパネルにフォーカスがあり(1.1.0 から)、`↓` で先頭、`↑` で末尾)。`Home` / `End` で先頭 / 末尾、`Enter` / `Space` で実行。開いている間は後ろのグリッドをキーでスクロールしない。`custom` 項目の中の入力欄にフォーカスがあるときは、矢印キーなどはその入力欄のまま。

**`GridContextMenuParams<T>`**(コールバック引数)

| フィールド | 型 | 説明 |
| --- | --- | --- |
| `target` | `GridContextMenuTarget<T>` | 右クリック対象。`{ type:'cell', rowIndex, colIndex, rowKey, row, column, value }` か `{ type:'rowHeader', rowIndex, rowKey, row }`(行NO ガター)。`rowIndex` はビュー行 index、`colIndex` は画面の列の並び(視覚順 左→中央→右 = `handle.selectCell` と同一空間。行ドラッグのハンドル列・展開トグル列・自動グループ列も数える。列は `column` / `column.key` で見分ける)。 |
| `clientX` / `clientY` | `number` | 右クリックのビューポート座標(メニュー配置に使用済み。分岐の判断材料にも)。 |
| `selection` | `GridSelection` | 現在のセル範囲選択。チェックボックス行選択は `handle.getRowSelection()` で別途取得。 |
| `selectionRanges` | `NonNullable<GridSelection>[]` | すべての範囲(1.19.0 から。足した順で、最後が `selection`。`multiRangeSelection` で範囲を足していなければ `[selection]`、選択が無ければ `[]`。グリッドはいつも入れる)。 |
| `activeCell` | `CellCoord \| null` | 現在のアクティブセル。 |
| `isTargetSelected` | `boolean` | 対象(cell はそのセル / rowHeader はその行)が `selection` に含まれるか(`multiRangeSelection` で範囲を足していれば、どれかの範囲に含まれるか。1.19.0 から)。「選択範囲への操作」か「単一対象への操作」かを分岐する簡便値。 |
| `revertItems` | `GridContextMenuItem[]` | 変更の追跡(`trackChanges`)の「このセルの変更を取り消す」「この行の変更を取り消す」「選択範囲の変更を取り消す」の項目(1.8.0 から)。対象に未保存のセルがあるときだけ入り、無いとき・`trackChanges` が効いていないとき・`readOnly` の間は `[]`(グリッドはいつも入れる)。行の項目は行に対象のほかにも未保存のセルがあるとき、選択範囲の項目は範囲に対象のほかにも未保存のセルがあるときだけ。項目の `id` は `ssg-revert-cell` / `ssg-revert-row` / `ssg-revert-selection`。使うときは `getContextMenuItems` が返す配列に入れる。 |
| `defaultItems` | `GridContextMenuItemName[]` | この表とこの対象で使える標準の項目の名前(1.18.0 から。おすすめの並びで、区切り `'separator'` つき)。表として使えない項目(読み取り専用の表の切り取り・貼り付け、`createRow` の無い表の行の挿入など)は入らず、対象によって使えない項目は押せない形で出る。`getContextMenuItems` が返す配列に広げて使う(`[...(params.defaultItems ?? []), 'separator', 自分の項目]`。型は `revertItems` と同じく省略可なので `?? []` を付ける)。グリッドはいつも入れる(`/lite` で `standardContextMenuFeature` が無い構成では `[]`)。 |

**`GridContextMenuItem`**(判別共用体)

- **action(既定)**: `{ kind?: 'action'; id?; label: ReactNode; icon?: ReactNode; disabled?; danger?; shortcut?: string; onSelect: () => void }` — クリックで `onSelect` 実行後に自動で閉じる。`icon` 省略時も左 14px 枠が空スペーサになりラベル左端が揃う。`danger` は削除など危険操作の赤系強調(Mantine の `color="red"` 相当)。`shortcut` は項目の右に薄く出すキーの文字(`'Ctrl+C'` など。表示だけで、そのキーで項目を押すことはしない。読み上げの名前には入れず、`'Ctrl+C'` / `'⌘C'` / `'Shift+F2'` / `'Delete'` のような書き方なら `aria-keyshortcuts` で渡す。1.18.0 から)。
- **label(見出し)**: `{ kind: 'label'; id?; label: ReactNode }` — 非インタラクティブなセクション見出し(Mantine の `Menu.Label` 相当)。項目群のグルーピング表示に使う。
- **separator**: `{ kind: 'separator'; id? }` — 区切り線(Mantine の `Menu.Divider` 相当)。
- **custom(レンダラ / エスケープハッチ)**: `{ kind: 'custom'; id?; render: (ctx: { close: () => void }) => ReactNode }` — パネル内に任意 JSX を差し込む。`close()` で任意タイミングに閉じられる。

`id` は React key 用(省略時は配列 index)。項目は非ジェネリック: 行データは `getContextMenuItems` 内で `params` を通じてクロージャに閉じ込める。

**例**

```tsx
<SpreadsheetGrid
  // …
  enableContextMenu // 既定 false。機能を使うにはこのマスタースイッチが必要
  getContextMenuItems={(params) => {
    const items: GridContextMenuItem[] = [];
    items.push({ kind: 'label', label: '操作' }); // セクション見出し
    if (params.target.type === 'cell') {
      const value = params.target.value; // narrowing はローカルへ退避してから onSelect で使う
      items.push({
        label: '値をコピー',
        icon: '📋',
        onSelect: () => navigator.clipboard?.writeText(String(value ?? '')),
      });
    }
    items.push({ kind: 'separator' });
    items.push({
      label: 'この行を削除',
      danger: true, // 赤系強調
      onSelect: () => deleteRow(params.target.rowKey),
    });
    items.push({ kind: 'separator' });
    items.push({
      label: '選択範囲を CSV 出力',
      disabled: !params.isTargetSelected,
      onSelect: () => gridRef.current?.downloadCsv('selection.csv', { scope: 'selection' }),
    });
    items.push({
      kind: 'custom',
      render: ({ close }) => (
        <div style={{ padding: '6px 8px' }}>
          行 {params.target.rowIndex}
          <button type="button" onClick={close}>閉じる</button>
        </div>
      ),
    });
    return items; // [] を返すと標準メニューへフォールスルー
  }}
  onContextMenuOpen={(params) => console.log('opened at', params.target)}
/>
```

**レシピ: 右クリックからフィルター管理パネルを開く**

適用中フィルターの一覧 / 編集 / クリアを行うフィルター管理パネル(列メニュー「フィルターを管理…」と同じもの)は、ハンドルの `openFilterManager()` で任意の場所から開ける。コンテキストメニューに載せる場合:

```tsx
const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);

<SpreadsheetGrid
  ref={gridRef}
  enableContextMenu
  getContextMenuItems={() => [
    {
      label: 'フィルターを管理…',
      onSelect: () => gridRef.current?.openFilterManager(),
    },
  ]}
/>;
```

#### 標準の項目(`enableContextMenu="standard"`)

`enableContextMenu="standard"` で、表計算ソフトと同じ右クリックの項目を出す(1.18.0 から)。どの項目も今あるキーの操作と同じ規則で動き(コピーは `Ctrl+C`、内容を消すは `Delete` と同じ。読み取り専用のセル・`canEditCell` も同じく守る)、書き換えは 1 回の変更として元に戻す(`Ctrl+Z`)の履歴に積む。

```tsx
<SpreadsheetGrid<Row>
  rows={rows}
  columns={columns}
  rowKeyGetter={(row) => row.id}
  onRowsChange={setRows}
  createRow={() => ({ id: crypto.randomUUID(), name: '', qty: null })} // 「上に / 下に行を挿入」が使う
  enableContextMenu="standard"
/>
```

| 名前(`GridContextMenuItemName`) | 項目 | キーの表示 | 動き | 出さない / 押せないとき |
| --- | --- | --- | --- | --- |
| `cut` | 切り取り | `Ctrl+X` | `Ctrl+X` と同じ(点線で囲み、貼ったら元を空にする) | 書けない表(`readOnly`、または `onRowsChange` も serverSide の `dataSource.updateRows` も無い)には出さない |
| `copy` | コピー | `Ctrl+C` | `Ctrl+C` と同じ(`copyFormat` / `copyHeaders` も同じ) | いつも出す |
| `paste` | 貼り付け | `Ctrl+V` | クリップボードの文字(`navigator.clipboard.readText()`)を `Ctrl+V` と同じ規則で貼る | 書けない表には出さない。クリップボードを読めない(無い環境・ブラウザに断られた)ときは、対象を選んでからセルの近くに「Ctrl+V で貼り付けてください」の案内を数秒出す(続けて押す `Ctrl+V` がその対象へ貼る) |
| `insertRowAbove` / `insertRowBelow` | 上に / 下に行を挿入(2 行以上なら「上に 3 行を挿入」) | — | 対象の行の数だけ `createRow()` の行を、対象の一番上の行の上 / 一番下の行の下に足し、足した最初の行のセルへ移る(1 回に 1,000 行まで) | clientSide で `onRowsChange` と `createRow` があり、`readOnly`・ツリーデータ(`treeData`)・行グルーピング(`rowGroup`)でない表だけ。1,000 行を超える対象では押せない |
| `deleteRows` | 行を削除(2 行以上なら「3 行を削除」。赤) | — | 対象の行を消す(確かめずに消す。`Ctrl+Z` で戻せる) | clientSide で `onRowsChange` があり、`readOnly`・ツリーデータでない表だけ |
| `clearContents` | 内容を消す | `Delete` | `Delete` と同じ | 書けない表には出さない |
| `note` | メモを追加 / メモを編集とメモを削除 / メモを見る | `Shift+F2` | メモの画面を開く・メモを消す(「画面で書けるメモ(`cellNotes`)」節) | `cellNotes` / `onCellNotesChange` の無い表と行番号では出さない。メモの無いセルで、書けない表(`onCellNotesChange` が無い)では「メモを見る」を押せない形 |
| `filterByValue` | 「値」で絞り込む(空なら「空白で絞り込む」) | — | その列の列フィルターを「この値に等しい」で置き換える(ほかの列の条件は残る) | 列フィルター(`enableColumnFilter`)の無い表と行番号では出さない。`filterType` の無い列・`custom` の列・合成列では押せない |
| `sortAscending` / `sortDescending` | 昇順で並び替え / 降順で並び替え | — | 列メニューの並び替えと同じ(同じ向きをもう一度で外す) | 並べ替え(`enableSorting`)の無い表と行番号では出さない。合成列では押せない |
| `revertChanges` | このセル / この行 / 選択範囲の変更を取り消す | — | `params.revertItems` の項目(変更の追跡) | `trackChanges` が効いていない表・`readOnly` の間・未保存のセルの無い対象では出さない |
| `separator` | 区切り | — | — | 続いた区切りと端の区切りは詰める |

- **対象**: 右クリックしたセルが選んだ範囲の中なら、切り取り・コピー・貼り付け・内容を消す・行の挿入と削除は範囲に効き、外ならそのセル(結合したセルなら結合の全体)だけに効く。どちらも選択は変えない(Excel のように右クリックしたセルへ選択を移すのは 2.0 の候補)。列を選んでいるときの行の挿入と削除は、右クリックした行だけ。メモ・絞り込み・並び替えはいつも右クリックしたセル(の列)。行番号で開いたメニューはその行(選んだ行の中なら選んだ行)が対象で、メモ・絞り込み・並び替えは出さない。
- **数える行**: 行の挿入と削除で数えるのはデータの行だけ(ラベル行・グループ行・入力行・差分の表示の削除の行は数えず、消さない)。並べ替え・絞り込みの間も `rows` の中では対象の行の隣に足し、表では並べ替えの位置に出る(絞り込みで見えなくなる行なら選択は動かない)。ページ送りの間は今のページの行が対象。
- **読み込み中**: `loading` の間と serverSide の取り直しの間は、書き換える項目(切り取り・貼り付け・行の挿入と削除・内容を消す)を押せない形にする。
- **自分の項目と混ぜる**: `getContextMenuItems` で `params.defaultItems` を広げるか、名前を 1 つずつ並べる(表で使えない名前は何も出さない)。

```tsx
<SpreadsheetGrid<Row>
  // …
  enableContextMenu="standard"
  getContextMenuItems={(params) => [
    ...(params.defaultItems ?? []),
    'separator',
    { label: '変更の履歴を見る', onSelect: () => openHistory(params.target.rowKey) },
  ]}
/>

// 要る項目だけ
getContextMenuItems={() => ['copy', 'paste', 'separator', 'filterByValue', 'sortAscending', 'sortDescending']}
```

- **id と文言**: 項目の `id` は `ssg-cut` / `ssg-copy` / `ssg-paste` / `ssg-insert-row-above` / `ssg-insert-row-below` / `ssg-delete-rows` / `ssg-clear-contents` / `ssg-note` / `ssg-note-delete` / `ssg-filter-by-value` / `ssg-sort-ascending` / `ssg-sort-descending`。文言は `localeText` の `contextMenuCut` ほか(「文言(`localeText`)と英語」節)。キーの表示は Mac では `⌘X` / `⌘C` / `⌘V` / `⇧F2`。アイコンは付けない。
- **`/lite`**: `standardContextMenuFeature`(`contextMenuFeature` も要る)。無い構成では `params.defaultItems` は `[]` で、名前は何も出さない(開発時に足すべき部品を警告する)。

### スクロール位置インジケーター(`scrollHint`)

大量行(特に 100 万行級)ではスクロールバー 1px の移動が数百〜数千行に相当し、移動中に「今どの行にいるか」を見失う。`scrollHint` は次の 3 つのオーバーレイでこれに答える(**既定は完全無効**。opt-in)。

- **行番号バブル(`bubble`)**: スクロール中、スクロールバー脇(サム位置)に「行 N / 総行数」を表示。`hintColumn` / `renderHint` で任意の列値を添えられる。
- **行目盛りルーラー(`ruler`)**: ボディ右端に行数スケール(切りのよい刻み。刻みが 1 万の倍数のときは「10万」等の圧縮表記へ全目盛り統一)。スクロール中とスクロールバー帯ホバー中のみフェード表示。
- **ジャンプ先プレビュー(`ruler` に含む)**: スクロールバー帯(右端)にポインタを置くと、スクロールバーのクリック / ドラッグと同じサム中心写像で「行 N へ」の点線 + ラベルを表示。
- **カスタムスクロールバー(`scrollbar`)**: ヘッダー下から始まる専用ガターに**常時表示**のトラック + **最小 30px サム**を自前描画(ドラッグ / クリックジャンプ / ホイール対応)。macOS のオーバーレイスクロールバーは自動で消え、大量行ではサムが極小になり「掴む場所」を見失うための置き換え。有効時はネイティブ縦スクロールバーを非表示化する(Chromium / WebKit。Firefox はネイティブ縦バーが残るがガター操作は有効)。

`ScrollHintOptions<T>`:

| 項目 | 型 | 既定 | 説明 |
| --- | --- | --- | --- |
| `bubble` | `boolean` | `true` | 行番号バブルの表示。 |
| `ruler` | `boolean` | `true` | ルーラー + ジャンプ先プレビューの表示。 |
| `scrollbar` | `boolean` | `true` | カスタム縦スクロールバー(専用ガター・常時表示)。`false` でネイティブバーのまま(バブル等は疑似サム位置に表示)。 |
| `trigger` | `'scroll' \| 'hover' \| 'always'` | `'scroll'` | バブル / ルーラーの表示トリガー(スクロールバー自体は常時表示)。`'scroll'` = スクロール中のみ(停止約 1 秒でフェードアウト)/ `'hover'` = グリッドホバー中 + スクロール中 / `'always'` = 常時。 |
| `minRows` | `number` | `0` | **データ量ゲート**。表示行数(フィルター / グルーピング適用後のビュー行数。SSRM はサーバー総行数)がこの値未満のあいだ、scrollHint 全体(カスタムスクロールバー含む)を自動 OFF にしてネイティブスクロールバー表示のままにする。`0` = 常時有効(従来挙動)。 |
| `hintColumn` | `string` | — | 行番号に添えて表示する列 key(= 行オブジェクトのフィールド名)。 |
| `renderHint` | `({ rowIndex, rowData }) => ReactNode` | — | 表示内容の完全カスタム(`hintColumn` より優先)。`null` / `undefined` を返すと行番号のみの既定表示。 |

```tsx
// 簡易: 行番号 + 品番
<SpreadsheetGrid scrollHint={{ hintColumn: 'partNo' }} />

// 完全カスタム: 品番 — 品名
<SpreadsheetGrid
  scrollHint={{
    trigger: 'scroll',
    renderHint: ({ rowData }) =>
      rowData ? `${rowData.partNo} — ${rowData.partName}` : null,
  }}
/>
```

**データ量ゲート(`minRows`)**: 小規模データではバブル / ルーラー / カスタムスクロールバーがノイズになるため、`minRows` を指定すると「表示行数がしきい値以上のときだけ出る」挙動にできる(例: `scrollHint={{ minRows: 100 }}`)。判定はバブルの「/ 総行数」と同じ行数(フィルター / グルーピング適用後のビュー行数。SSRM はサーバー総行数)で、フィルターで絞り込んでしきい値を割ればその間は自動 OFF になる。既定は `0`(常時有効)。注意: `scrollbar` 有効時はしきい値またぎでガター余白が付け外しされるため、行数が変動する画面では僅かなレイアウトシフトが起きる(気になる場合は `scrollbar: false` と併用する)。

**SSRM / グルーピングでの挙動**: バブル / プレビューの対象行が SSRM の未ロード行(またはグルーピングのグループ行)の場合、`rowData` は `undefined` になり、`hintColumn` 指定時は自動的に**行番号のみ**へフォールバックする(`renderHint` には `undefined` がそのまま渡るので利用側で分岐する)。総行数とスクロール位置だけで駆動されるため、インジケーター自体は SSRM を含む全構成で動作する。

**実装ノート**: 行番号は仮想化の縦ジオメトリ(1M 行の pixel scaling / auto-height の prefix-sum)と同一の写像で解決するため常に正確。バブル / ルーラー / プレビューのオーバーレイは `pointer-events: none` で、スクロール・セル操作へ一切干渉しない。カスタムスクロールバーのガターのみポインタ操作を受けるが、コンテンツのスクロール自体はネイティブのまま(ガターは `scrollTop` を書くだけの鏡映し)。全行が viewport に収まりスクロール不能のときは何も表示しない。配色はテーマトークン(`--ssg-pill-*` / `--ssg-scrollhint-*`)で light / dark 両対応。

### IME オンのままの直接入力(`imeDirectInput`)

既定では、セルを選んだ状態で IME をオンにしたまま文字を打つと、変換が始まらず打った文字が失われます(編集していないあいだのフォーカスが入力欄ではない要素にあるため。`F2` / `Enter` / ダブルクリックで編集を始めた後の IME は問題ありません)。`imeDirectInput` を `true` にすると、Excel / SPREAD と同じく IME オンのまま打ち始められます。

```tsx
<SpreadsheetGrid rows={rows} columns={columns} onRowsChange={setRows} imeDirectInput />
```

- **動き**: 編集していないあいだ、グリッドのフォーカスはアクティブセルの上の透明な入力欄(入力受け)にあります。日本語を打ち始めると変換中の文字がセルの上にエディタと同じ見た目で表示され、変換を確定(`Enter` / 候補の確定)すると確定した文字列を初期値に編集が始まります。そのまま続けて入力でき、もう一度 `Enter` でセルを確定して移動します(移動先は `editorEnterMove`)。変換を取り消した(`Escape` で空にした)ときは編集を始めません。
- **対象**: text エディタ(`editor` 未指定 / `type: 'text'`)と number エディタ、`imeDirectInput: true` を付けた custom エディタ、検索できる select エディタ(`search` / `loadOptions` / `allowFreeText`。確定した文字で絞った一覧から開く。1.7.0 から)、time / datetime / カレンダーの date(`picker: 'calendar'`。確定した文字を打ち始めとして開く)と複数選択(検索のある列は確定した文字で絞った一覧から、無い列はその文字で探した候補へハイライトして開く。どれも 1.11.0 から)の編集可能なデータセル。それ以外の select(1 つ選ぶ検索の無い列)/ ブラウザの日付の入力欄の date / checkbox / 付けていない custom の列、読み取り専用セル、グループ行 / ラベル行、SSRM の未ロード行では変換を捨てます(従来どおり何も入りません)。
- **number 列**: 変換を確定すると、全角の数字・符号・小数点・3 桁区切りを半角に直した値で編集が始まります(「１２．５」→ `12.5`、「ー５」→ `-5`、「１，２３４」→ `1234`。句読点の設定が「、。」の IME で入る「１２。５」も `12.5`)。符号や小数点だけの変換(「ー」「。」)は `-` / `.` の打ち始めとして編集を始めます(続けて数字を打てる)。かなや漢字など数値として読めない変換は捨てます。IME そのものはオフにしません(ブラウザからは IME をオンへ戻せないため。Chrome / Edge は CSS の `ime-mode` にも対応していません)。
- **custom エディタ**(1.2.0 から): エディタの定義に `imeDirectInput: true` を付けると、変換を確定した文字を `ctx.initialText` に入れて開きます(英字のキーで打ち始めたときにそのキーが `initialText` に入るのと同じ)。エディタは `initialText` を入力欄の初期値にしてください。変換中の文字は text エディタと同じ見た目でセルの上に出ます。付けない custom の列は 1.1 までと同じく変換を捨てます(エディタが `initialText` を使わない作りのとき、確定した文字が消えたように見えないため)。

  ```tsx
  editor: {
    type: 'custom',
    imeDirectInput: true,
    render: (ctx) => <CityInput defaultValue={ctx.initialText} onCommit={(v) => ctx.commit(v, 'down')} onCancel={ctx.cancel} />,
  }
  ```

- **変わらないもの**: 矢印 / `Tab` / `Enter` / `F2` / `Delete` / `Ctrl+C` / 貼り付け / undo などのキー操作、IME を使わない文字キーでの編集開始(その 1 文字が初期値)、端の列の `Tab` でグリッド外へ出る動き。変換中のキー(候補の選択など)はグリッドでは扱いません。
- **変換中にクリックしたとき**: 変換中に別のセルやグリッド外をクリックすると、変換中の文字は入力されません(確定してから移動してください)。クリックした先のフォーカスは奪いません。
- **フォーカス**: 有効中は `document.activeElement` が入力受け(`input[data-ssg-ime-input]`)になります。グリッドにフォーカスがあるかを `gridElement.contains(document.activeElement)` で判定している場合は従来どおり動きますが、「入力欄にフォーカスがあるときは無効」になるショートカット(Mantine の `useHotkeys` の既定など)はグリッド上で効かなくなります。これが既定 OFF の理由です。
- **タッチが主のデバイス**(スマホ / タブレット): 入力受けに `inputmode="none"` を付け、セルのタップで仮想キーボードが開かないようにしています(従来どおり)。
- **確認状況**: Chromium(Chrome / Edge / WebView2 と同じエンジン)で、DevTools Protocol の変換イベント(`Input.imeSetComposition` / `Input.insertText`)を使って確認しています。OS の IME そのもの(Windows の MS-IME など)での最終確認は実機で行ってください。

### モーション(`motion`)

グリッドの動き(アクティブセル枠の追従、ポップオーバーの出現、ソート時の行移動、読み込み中のシマー等)は `motion` prop で一括制御する(**既定 `'auto'`**)。

| 値 | 挙動 |
| --- | --- |
| `'auto'` | OS / ブラウザの「視差効果を減らす」(`prefers-reduced-motion: reduce`)が有効なら `'off'`、それ以外は `'on'`。設定の変化にも追従する。 |
| `'on'` | OS 設定に関わらず動かす。 |
| `'off'` | すべて止める(表示結果は同じで、瞬時に切り替わる)。 |

- 実装は CSS トークン: `--ssg-motion-fast`(140ms)/ `--ssg-motion-base`(260ms)/ `--ssg-motion-slow`(600ms)/ `--ssg-motion-ease`(イージング)。各効果はこのトークンだけを参照する。`'off'` では root と全ポータル root・ドラッグゴースト・ツールチップに `.ssg-motion-off` が付き、継続時間が 0 になる。
- 速さは利用側のトークン上書きで変えられる(`.ssg-root { --ssg-motion-base: 180ms; }`)。`.ssg-motion-off` の値は `:where`(特異度 0)で定義しているため、停止中でも特定の効果だけ戻すことができる。
- SSR では `'auto'` はいったん `'on'` で描画し、ハイドレーション後にクライアント側で再解決する(`theme='auto'` と同じ)。
- 従来 `prefers-reduced-motion` を直接見ていた効果(ツールパネルのフラッシュ / フィルター候補のスピナー / スクロール位置インジケーターのフェード)も `motion` の実効値で判定するようになった(`'auto'` では従来と同じ)。

#### 効果の一覧

| 効果 | 既定 | トークン | 備考 |
| --- | --- | --- | --- |
| アクティブセル枠 / 選択範囲の追従 | 有効 | `--ssg-motion-fast` | キーボード移動 / クリックで枠が新しい位置へ滑る。スクロール中とポインタでの範囲ドラッグ中は瞬時に追従(漂って見えるのを避ける)。 |
| ポップオーバー / メニューの出現 | 有効 | `--ssg-motion-fast` | 列メニュー / コンテキストメニュー / フィルター / ツールパネル / select 候補 / 日付パネルが 4px 上からフェードイン。出現のみ(閉じるのは即時)。 |
| ソート / フィルター / グループ開閉の行移動 | 有効(`animateRows`) | `--ssg-motion-base` | 描画中の行が新しい位置へ滑る(FLIP 相当。行要素の transform の transition)。auto-height / SSRM では自動 OFF。 |
| スクロールなしで現れた行のフェードイン | 有効(`animateRows`) | `--ssg-motion-base` | ソートで窓に入ってきた行、展開したグループの子行、差し替えた `rows` の行が上から順に(約 23ms 刻み)3px 下からフェードイン。スクロールで出入りする行は対象外。前に行が現れてから 1 秒たたずに現れた行(値が頻繁に変わる並べ替え中の表など)はフェードインせずにすぐ出す(1.0.2 から。ちらつかないように)。 |
| コピー範囲の動く点線 | 有効(`showCopyRange`) | — | `Ctrl/Cmd+C` 後、コピー元の範囲に点線が流れる(0.6s 周期)。`motion` が `'off'` では止まった点線。 |
| ホバーのクロスヘア | opt-in(`hoverHighlight: 'cross'`) | — | ポインタの行に加えて列ヘッダー・行番号・同じ列の他セルを薄く染める(動きはなく、静的な強調)。 |
| 変更セルのフラッシュ + 数値トゥイーン | opt-in(`highlightChanges`) | `--ssg-motion-slow` / `--ssg-motion-base` | 値が変わったセルがアクセント色から 600ms でフェードし、数値は 260ms でカウントアップ。 |
| セル単位の保存状態 | 有効(`showSaveStatus`、SSRM の書き戻し時) | `--ssg-motion-base` / `--ssg-motion-slow` | 保存中の斜線 + スピナー → ✓ バッジ、失敗は揺れ + 赤いフラッシュ + ✕ とチップ。`motion` が `'off'` では静的な印だけ。 |
| 行ドラッグの live 退避 | opt-in(`rowDragMotion: 'live'`) | 160ms 固定 | 掴んだ行がポインタに追従し、通る先の行がその場で退避。ドロップ後は従来どおりスライドで収まる。 |
| 列ドラッグの live 退避 | opt-in(`columnDragMotion: 'live'`) | 160ms 固定 | 掴んだ列がポインタに追従し、通る先の列がその場で左右へ退避。固定ペインをまたぐときは列の複製(浮かぶ列)が付いてきて元のペインは詰まり、移動先は縦線 + 見出しのアイコン(ピン / 移動の矢印)で示す。ドロップ後は従来どおりスライドで収まる(またいだときは浮かぶ列が新しい位置へ滑り込む)。 |
| 読み込み中のシマーと到着行のフェードイン | 有効 | `--ssg-motion-base` | SSRM の取得中はスケルトンに光の帯が流れ、ブロックが到着して差し替わった行のセルが上から順に(約 23ms 刻み)3px 下からフェードイン。スクロールで出入りする行は対象外。clientSide では発生しない。 |
| 細かな遷移 | 有効 | `--ssg-motion-fast` | ヘッダー操作アイコンのフェード、チェックボックス、タブのインジケータ、ツールチップ、スクロール位置インジケーター。 |

### セル内検索(`find`)

`find` を付けると、グリッドにフォーカスがある状態の `Ctrl/Cmd+F`(または `handle.openFind()`)でグリッド右上に検索バーが出る(**既定は無効**)。「絞り込み(フィルター)」とは別に、**行を消さずに場所を探す**操作で、ブラウザの `Ctrl+F` では探せない仮想化された行も対象になる。

```tsx
<SpreadsheetGrid find ... />
// find={{ shortcut: false, caseSensitive: true }}
```

- **対象**: ビュー行(フィルター / ソート適用後)× 可視列の**表示文字列**(`valueFormatter` 適用後 = 画面に見えている文字)。`renderCell` の列も表示文字列(`valueFormatter` または `String(value)`)で検索されるが、`<mark>` の強調は既定セルだけ(カレントへの移動は同じ)。状態チップ(`conditionalFormat.chips`)の `label` で文字を変えたセルは、画面に出ている `label` を探す(1.0.2 から。チップの関数には `isActive` などのセルの状態を false で渡す)。`renderCell` の無い列のうち、チェックボックスのエディタの列と、データバーの `showValue: false` の列(画面に文字が出ない列)は対象外。折りたたんだグループの中の行、グループ化で隠れたグループ元の列(グループ行のラベルにだけ出る値)、ラベル行(`labelRow`)の文字も探さない(行を表示しているときだけ探す。グループ元の列の値はグローバルフィルターなら絞り込める)。
- **走査**: 時間分割(1 チャンク 10ms)で入力・描画を止めない。走査中は件数が「検索中…」になる。クエリ / 大文字小文字 / `rows`(編集・差し替え)/ ソート / フィルター / 列が変わると再走査し、同じヒットが残っていればカレントを保つ(移動はしない)。
- **順送り**: `Enter` / `↓` で次、`Shift+Enter` / `↑` で前(循環)。カレントのヒットへはクリック相当の単一選択 + 可視化スクロール(`selectCell(row, col, { scrollIntoView: true })` と同じ)。クエリを打ち直すと先頭のヒットへ移動する。
- **閉じる**: `Esc` / × でクエリとヒットが消え、フォーカスはグリッド本体へ戻る。`find` を `false` にすると開いていても閉じる。
- **ヒット数の上限**: 10,000 件で打ち切り(件数表示に `+`)。SSRM は**ロード済み範囲だけ**が対象(未ロード行は読み飛ばす)。
- **スタイル**: ヒットは `.ssg-find-mark`、カレントは `.ssg-find-mark--current`(トークン `--ssg-find-mark-bg` / `--ssg-find-mark-current-bg`)。バーは `classNames.findBar`。
- **ショートカット**: `Ctrl/Cmd+F` の横取りはグリッド本体にフォーカスがあるときだけ(フィルター入力 / エディタ内では効かない)。`shortcut: false` でブラウザ標準の検索に譲り、`handle.openFind()` だけで開く運用もできる。スマートフォンなど `Ctrl/Cmd+F` を押せない環境では検索バーを開く手段が無いので、ツールバーなどに `handle.openFind()` を呼ぶボタンを置く。

### 検索と置換(`find.replace`)

`find={{ replace: true }}` で、検索バーに置換の段が付く(1.12.0 から。**既定は無効**)。検索バーの左端の ▸ で開閉し、`Ctrl+H`(グリッドにフォーカスがあるとき。検索の入力欄の中でも)で置換の段を開いた形で開く。`Ctrl/Cmd+F` は閉じていた検索バーを置換の段を閉じた形で開く。

```tsx
<SpreadsheetGrid find={{ replace: true }} rows={rows} onRowsChange={setRows} ... />
// 置換の段を開いて「大阪」を探す
gridRef.current?.openFind({ query: '大阪', replace: true });
```

- **置換**: 今の当たりのセルを置換後の文字で置き換え、そのセルより後ろの当たりへ移る(置換後の欄の `Enter` も同じ)。1 つのセルの当たりはすべて置き換える。**すべて置換**は今の当たりをすべて置き換える(検索の 10,000 件の上限に関係なく、すべての行を時間で分けて調べる。その間はボタンを止めて「置換中…」)。どちらも書き込みは 1 回の `onRowsChange` で、元に戻す(`Ctrl/Cmd+Z`)も 1 回(`trackChanges` の印も付く)。すべて置換は調べ終えてから書くので、途中で検索バーを閉じた・「選んだ範囲だけ」が外れた・表が変わり続けた(外から rows を差し替えるたびに調べ直し、3 回で終わらなければ知らせの行に出す)ときは何も書かずにやめる(`replaceAll` は `{ replaced: 0, skipped: 0 }` で解決)。外から短い間隔で行を更新し続ける表は、すべて置換の間は更新を止める。大文字と小文字は検索の `caseSensitive` のまま。正規表現は使わない。
- **置き換えるセル**: 文字の列(値が文字で、画面の文字が値と同じ列)と選択(`select`)の列。選択の列は画面の名前(`label`)を置き換え、結果が候補の名前か値になるときだけその値を書く(`allowFreeText` の列は置き換えた文字を書く)。書く値は貼り付けと同じ規則(列の `parseClipboardValue`・`validationMode: 'reject'` の検査)。
- **飛ばすセル**: 変更できないセル(`readOnly` の列 / `editable: false` / `canEditCell` が false)・数値・日付・時刻・日時・チェックボックス・自作のエディタ・複数選択の列・`valueFormatter` で表示を変えた文字の列(選択の列は除く)・計算の列(`getValue` だけ)・`validationMode: 'reject'` で断られる値・候補に無い名前になる選択の列・置き換えても値が変わらないセル(選択の列で同じ候補になるなど)。飛ばした当たりにも同じ印が付いたまま残り(すべて置換の後に残った当たり = 飛ばしたセル)、知らせの行に「4 件を置換、1 件は置換できないため飛ばしました」のように数が出る。1 件ずつの置換で飛ばしたときは理由ごとの文(変更できないセル・置換できない列・候補に無い名前・入力の検査のメッセージ・値が変わらない)。ラベル行・グループ行・合計行・固定行・入力行とツリーデータの集計のセルは検索と同じく対象外。
- **選んだ範囲だけ**: チェックを入れた時点の選択(2 つ以上のセル。行の選択は全部の列、列の選択は全部の行)の中だけを探して置き換える(件数・印・↑↓ も範囲の中だけ = Excel と同じ)。範囲を選んでから探す文字を打った後(最初の当たりへ移って選択が 1 セルになった後)にチェックを入れても、打つ前に選んでいた範囲を使う。範囲は入れたときの行で覚える(置き換えた行が絞り込みから外れても、範囲の外の行は入らない。範囲の行がすべて外れたら範囲は残ったまま当たりは 0 件)。範囲は薄い色(`.ssg-find-scope-overlay`)で見える。並べ替え・絞り込み・グループの開閉・列の入れ替えで見え方が変わると外れる(すべて置換の途中で外れたらそこでやめる)。絞り込みで隠れた行と折りたたんだグループの中の行は置き換えない(検索と同じ。ツリーデータは閉じた親の中の行も置き換える)。
- **使えない表**: 読み取り専用の表(`readOnly`・`onRowsChange` が無い)では置換の段を出さない(検索だけ)。`serverSide`(`dataSource`)の表では使えない(開発時に警告して検索だけ)。
- **命令的 API**: `openFind({ query, replace: true })` / `replaceNext(text)`(今の当たりを置換して次へ。`{ replaced, skipped }` を返す)/ `replaceAll(text)`(`Promise<{ replaced, skipped }>`)。置換が使えない表では `openFind` は検索だけを開き、`replaceNext` / `replaceAll` は何もしない(0 件)。`openFind({ query })` の直後は検索が終わるまで当たりが無いので、`replaceNext` は検索が終わってから(`onFindChange` で件数が出てから)呼ぶ(`replaceAll` は直後でもよい)。タッチの端末など `Ctrl+H` を押せない環境では、ツールバーなどに `openFind({ replace: true })` を呼ぶボタンを置く。
- **`/lite`**: `findReplaceFeature`(`findFeature` も要る)。

### 入力行(`newRow`)

表の最後に空の入力行を出し、そこに打つと行が増えます(1.10.0 から。Excel のテーブル・Airtable の最後の行と同じ)。

```tsx
<SpreadsheetGrid
  rows={rows}
  onRowsChange={setRows}
  rowKeyGetter={(row) => row.id}
  createRow={() => ({ id: crypto.randomUUID(), name: '', qty: null })}
  newRow
/>
<SpreadsheetGrid {...props} newRow={{ placeholder: '品名を入力して追加' }} />                       // 最初の編集できる列の文字
<SpreadsheetGrid {...props} newRow={{ placeholder: (column) => (column.key === 'qty' ? '0' : null) }} /> // 列ごと
<SpreadsheetGrid {...props} newRow={{ placeholder: '' }} />                                        // 文字を出さない
<SpreadsheetGrid {...props} newRow={{ onDraftChange: (draft) => setHasDraft(draft !== null) }} />  // 下書きの有無を受け取る
```

- **出す条件**: clientSide(`rows` + `onRowsChange`)で `createRow` と `rowKeyGetter` があり、`readOnly` でないとき。足りないとき・serverSide・行のグループ化(`rowGroup`)では出さず、開発時にグリッドごとに 1 回警告します。並べ替え・絞り込みの間もいつも最後の行です。
- **空の入力行**: 行番号は「＊」(読み上げの名前は `localeText.newRowHeader`「新しい行」)。最初の編集できる列に `localeText.newRowPlaceholder`(「ここに入力して行を追加」)を薄い文字で出します。`newRow.placeholder` に文字を渡すとその文字、関数を渡すと列ごと(`null` / `undefined` / `''` の列は出さない)、`''` で出しません。値を書くまでは利用側の関数(`renderCell` / `cellClassName` / `cellNote` / `getRowClassName` / `validate` / 条件付き書式)を呼びません。
- **打つ**: 入力行のセルで打つ / `F2` / ダブルクリックで編集を始めると、そのときに `createRow` を 1 回呼んで行を作り、エディタを開きます(何も書かずに閉じても作った行を使い回すので、行を足すまで 1 回だけ)。値を書くと下書きになり、行番号が「✎」(読み上げの名前は `newRowDraftHeader`「新しい行(下書き)」)になって、セルは下書きの行で描きます(ここからは `renderCell` / `getRowClassName` などを呼び、`ctx.rowKey` は下書きの行の `rowKeyGetter` の値、`ctx.sourceRowIndex` は `-1`)。編集できるか・パーサ・検査・`fillRow` はほかの行と同じです。
- **行にする時**: 下書きのエディタで `Enter`(次の入力行の同じ列へ。`editorEnterMove` が `'down'` 以外のときは下書きのまま)/ 下書きの最後の列(右に編集できる列が無い列。採番の列など読み取り専用の列が最後にあるときはその手前)で `Tab`(次の入力行の最初の編集できる列へ)/ アクティブセルが入力行から出た / フォーカスがグリッドの外へ出た(グリッドの外を押したときは離した時点 = その `click` より前。上部 / 下部のバーへ移ったときも外)/ 入力行が効かなくなった(`readOnly` に切り替えた・`createRow` を外したなど)/ 元に戻す・やり直す(下書きを打ったのが最後の操作なので、元に戻すでまずその行が消え、やり直すで戻る)。`rows` の末尾へ足して `onRowsChange` を 1 回呼びます(元に戻す 1 回で消える)。足した行はふつうの行なので、並べ替えの順に並び、絞り込みの条件に合わなければ見えなくなります。
- **やめる**: 編集していない入力行で `Escape` を押すと下書きを捨てます(作った行は次に使い回す。履歴に積まないので元に戻せない)。下書きのままグリッドを外したときも捨てます(`onRowsChange` を呼ばない)。値をすべて消して `createRow` の行に戻ったとき(空 = `null` / `undefined` / `''` は同じに扱う)は空の入力行に戻ります(ほかの行へ移っても足さない)。
- **貼り付け**: 入力行から貼り付けると、貼った行の数だけ行を足します(1 行目は入力行の行、2 行目からは `createRow`。`onRowsChange` 1 回)。
- **選択**: 入力行に置けるのはアクティブセルだけです。範囲の選択・全選択(`Ctrl+A`)・行や列の選択・行のチェックボックスは入力行を含みません(データの行から入力行まで広げた範囲は最後のデータの行まで)。`Ctrl+End` / `Ctrl+↓` は最後のデータの行で止まります(入力行へは `↓` か `focusNewRow()`)。件数・選択範囲の集計・コピー・検索・エクスポートにも入りません。入力行では右クリックメニューを開かず、`onCellClick` / `onCellDoubleClick` も呼びません。
- **チェックボックスの列**: 空の入力行は `createRow` を呼ぶ前なので、チェックボックスの列も何も描きません(作る行の既定の値が分からないため)。`Space` で切り替えるか、ほかの列に打って下書きにすると描きます。
- **キーボードで入力行へ**: ハンドルの `focusNewRow()` で入力行の最初の編集できるセルへ移ってスクロールし、フォーカスをグリッドへ移します(入力行が無い・編集できる列が無いときは `false`)。
- **保存の前に行にする**: グリッドの外のボタンを押したときは、離した時点(`click` より前)で行になります。フォーカスがグリッドに残る操作(`Ctrl+S` などのキー)で保存するときは、先にハンドルの `commitNewRow()` を呼んでください(下書きは `getChanges()` に入りません)。保存ボタンを未保存の件数で `disabled` にしているときは、下書きだけでは押せないので、`newRow.onDraftChange` で下書きの有無を受けて条件に入れます(下書きの行か `null`。描いた後に呼ぶ)。
- **見た目**: 入力行のセルはアクセント色を薄く混ぜた背景、行番号の印はアクセント色です。行に `.ssg-body-row--new` と `data-ssg-new-row`(`"empty"` / `"draft"`)、行番号に `.ssg-row-header-cell--new`、空の入力行の文字に `.ssg-new-row-placeholder`(色は `--ssg-readonly-text` を本文の文字色へ少し寄せた色。ハイコントラストでは `GrayText`)。入力行の行ドラッグの掴み手・展開トグルの列は空で、行ドラッグで入力行の下へは落とせません。
- **`/lite`**: 機能の部品は `newRowFeature`(`createSpreadsheetGrid({ features: { newRow: newRowFeature } })`)。無い構成では `newRow` は効かず、開発時に 1 回警告します。

### Excel のキー(`excelShortcuts`)

Excel と同じキーで、切り取り・下 / 右へのコピー・一括入力・今日の日付・行 / 列の選択をします(1.10.0 から)。既定で効くのは切り取りだけで、ほかの 6 つは `excelShortcuts` に書いた表だけで効きます(今の表のキーの動きは変わりません)。

```tsx
<SpreadsheetGrid excelShortcuts />                      // 7 つとも
<SpreadsheetGrid excelShortcuts={{ fillDown: false }} /> // Ctrl+D だけ外す(ブラウザのブックマークに残す)
<SpreadsheetGrid excelShortcuts={false} />               // 切り取りも止める
```

| キー | 名前(`GridExcelShortcutsOptions`) | 動き |
| --- | --- | --- |
| `Ctrl` / `⌘+X` | `cut` | 選んだ範囲をコピーし、点線で囲む(値はまだ変えない)。このグリッドへ同じ文字を貼ると、貼り付けと一緒に元のセルを空にする(1 回の変更で、元に戻すも 1 回。重なる位置への移動もできる)。元のセルのうち編集できないセル・`'reject'` で空を受け付けないセルは残す。貼り付け先に書けないセル(読み取り専用・`'reject'` で拒んだ)や、表の外へはみ出して書く先の無い文字が 1 つでもあれば、元は空にせずふつうの貼り付けにする(値を失わない。書けなかったセルは `onPasteSkipped`)。文字から同じ値に戻らない元の値(配列・オブジェクト・`Date`・`formatClipboardValue` で形を変えた値)があるときも同じ。点線が消えた(`Escape` / 編集を始めた / 並べ替え・絞り込み・列の入れ替え)・元のセルの値が変わった・違う文字を貼ったときは、ふつうの貼り付け(元は残す)。ほかのアプリへ貼ったときはコピーと同じ。`readOnly` ではコピーだけ。既定で効く。 |
| `Ctrl` / `⌘+D` | `fillDown` | 下へコピー。2 行以上を選んでいれば範囲の先頭の行を残りの行へ、1 行なら上の行(ラベル行・グループ行は飛ばす)を選んだ行へ書く。値はそのまま写す。 |
| `Ctrl` / `⌘+R` | `fillRight` | 右へコピー。2 列以上を選んでいれば範囲の左端の列を残りの列へ、1 列なら左の列(合成列は飛ばす)を選んだ列へ書く。列が違うので、写す元の表示の文字を書く先の列のパーサで読む(貼り付けと同じ)。 |
| `Ctrl+Enter`(Mac は `⌘+Enter`。エディタの中) | `fillSelection` | 一括入力。範囲を選んでから打ち始め(アクティブセルは範囲の中)、`Ctrl+Enter` で確定すると、範囲のすべてのセルへ同じ値を書く(選択は残し、アクティブセルは動かない)。1 セルのときは `Enter` と同じく確定し、動かない。複数行の text エディタでは改行のまま。custom エディタは対象外。 |
| `Ctrl` / `⌘+;` | `today` | アクティブセルへ今日の日付(端末の日付で `YYYY-MM-DD`)を書く(範囲を選んでいてもアクティブセルだけ = Excel と同じ。範囲のすべてへは、日付を打って `Ctrl+Enter`)。数値・チェックボックス・選択の列は書かない。編集中は何もしない。 |
| `Shift+Space` | `selectRow` | 選んでいる行を行ごと選ぶ(行番号を押したのと同じ範囲の選択。行選択のチェックボックスは変えない)。 |
| `Ctrl+Space` | `selectColumn` | 選んでいる列を列ごと選ぶ(列見出しを押したのと同じ)。Mac も `Ctrl`(`⌘+Space` は Spotlight)。 |

- 書き込みは貼り付けと同じ規則です(編集できないセル・ラベル行・グループ行・ツリーデータの集計のセルは飛ばし、`'reject'` の列は検査で通らない値を書かない)。何も変わらなければ書きません。1 回のキーは 1 回の変更(`onRowsChange` 1 回・元に戻す 1 回)で、serverSide では `dataSource.updateRows` へ 1 回で送ります(切り取りの貼り付けは、空にするセルと貼るセルを 1 回で)。
- 入力行(`newRow`)でも `Ctrl+D` / `Ctrl+R` / `Ctrl+;` は効き、下書きに書きます(`Ctrl+D` は最後のデータの行から、`Ctrl+R` は下書きの左の列から写す。行にはまだしない)。
- グリッドが受けたキーは `preventDefault()` します。1.9 までに自分で `Ctrl+X` / `Ctrl+D` などを処理していた表は、`event.defaultPrevented` を見て自分の処理を止めるか、外してください(両方が動いて 2 回書く)。
- `Ctrl` / `⌘+D` はブラウザのブックマーク、`Ctrl` / `⌘+R` は再読み込みのキーです。グリッドにフォーカスがあり、そのキーが効く表のときだけグリッドが受けます(ブラウザへ残したいキーは `false` を書く)。`Ctrl+Space` は Windows の IME の切り替え・Mac の入力ソースの切り替えに使われていることがあり、そのときはページに届きません。
- `/lite`(`createSpreadsheetGrid`)では、切り取りは本体にあり、ほかの 6 つは `excelShortcutsFeature` を入れたときだけ効きます(入れずに書くと開発時に 1 回警告)。

### 書式つきのコピー(`copyFormat` / `copyHeaders`)

`copyFormat="rich"` で、コピーと切り取りが TSV(text/plain)と一緒に書式つきの表(text/html)もクリップボードへ書きます(1.12.0 から。**既定は `'text'` = 今までどおり**)。Excel・Google スプレッドシート・Word・Gmail・Outlook に貼ると、罫線・寄せ・色の付いた表になります。`copyHeaders` で列の名前の行も入れます。

```tsx
<SpreadsheetGrid copyFormat="rich" copyHeaders rows={rows} columns={columns} ... />
```

- **行と列**: 文字のコピーと同じ(選択の範囲。合成列は入れず、`isRowExportable` が `false` の行は除く。ツリーデータの子を持つ行は集計値)。
- **セルの文字**: 書式つきの表は画面と同じ文字(`valueFormatter` があればその文字、無ければエディタの種類で決まる文字。複数選択は名前を区切りでつないだ文字)。TSV は今までどおり値(`formatClipboardValue` / `clipboard: 'label'` の列はその文字)。`renderCell` の列は文字だけ、データバーも文字だけ(帯は書かない)。ツリーデータの子を持つ行の集計のセルは画面と同じ集計の文字。状態チップ(`conditionalFormat.chips`)はチップの名前と色(画面でチップを描くセルだけ = `renderCell` の列・チェックボックス・複数選択のセルには付けない)、カラースケール(`colorScale`)はセルの背景の色。文字の先頭の空白と続いた空白は、貼り付け先によっては 1 つにまとまる(HTML の決まり。TSV はそのまま)。
- **見た目**: すべてのセルに罫線、見出しは太字で地の色、寄せは列の `align`(見出しは `headerAlign`)。色はコピーした時点で計算した色(`#rrggbb`)を背景と文字の両方に書き、表の地と文字の色は書かない(貼り付け先の既定の色のまま)。表がダークのときもライトのときの色で書く(貼り付け先の多くは白い地)。テーマ(`--ssg-*` のトークン)で変えた色は、ライトの表ならその色。
- **文字の列**: 数値・日付・時刻・日時・チェックボックス以外の列の文字と見出しの名前は、Excel が「00123」「1-2」を数や日付に読み替えないよう「文字列」の書式(`mso-number-format`)で書く。表を作る途中で例外になったとき(`valueFormatter` やチップの関数が投げたなど)は TSV だけ書く(開発時はコンソールにエラー)。
- **見出し(`copyHeaders`)**: 列の名前(空の `title` は `key`)の行を先頭に入れる。列のグループ(`columnGroups`)があれば、コピーする列に掛かるグループの段も上に入れる(TSV はグループの名前を最初の列に書き残りは空 = CSV のエクスポートと同じ形、書式つきの表はセルをつなげる)。`copyFormat="text"` でも効く。切り取りと 1 セルだけのコピー(1 つの値をチャットや入力欄へ写す操作)には入れない。このグリッドでコピーした見出しつきの文字をそのままこのグリッドへ貼ったときは、見出しの行を飛ばす(点線が消えた後・並べ替えた後も。ほかのアプリでコピーし直した文字・ほかのグリッドへ貼ったときは見出しも値として入る)。
- **大きさ**: 20,000 セルを超える範囲は TSV だけ書く(大きな HTML はクリップボードと貼り付け先を重くするため)。
- **ブラウザ**: `navigator.clipboard.write`(`ClipboardItem`)で書き、無いブラウザ(Firefox 126 まで)や断られたときは `copy` イベントで書く。どちらもだめなら TSV だけ(今までどおり)。
- **`/lite`**: `richCopyFeature`。入れずに `copyFormat="rich"` を書くと TSV だけ(開発時に 1 回警告)。`copyHeaders` の TSV は本体にある。

### キーボード操作

グリッド本体フォーカス中(編集中でない)の操作一覧。フィルター入力等のフォーム要素にフォーカス中は無効。

| キー | 操作 |
| --- | --- |
| 矢印(+ `Shift` で範囲拡張)/ `Tab` / `Shift+Tab` | アクティブセル移動(`labelRow` 有効時、↑ / ↓ はラベル行に止まらず読み飛ばす)。最終列での `Tab` / 先頭列での `Shift+Tab` はグリッドで止めず、ブラウザ既定のフォーカス移動でグリッド外の次 / 前の要素へ移る(キーボードトラップ回避)。列見出しの `⋮`・グループ行の開閉ボタン・展開トグルは `Tab` の順番に入れない(`tabindex="-1"`)ので、`Tab` 1 回でグリッドを出入りできる(列メニューはアクティブセルで `Alt+↓` で開く。最終列の `Tab` は、セルや見出し・ラベル行の中に置いたボタンやリンク(`renderCell` / `renderHeader` / `labelRow.render`)を通らずにグリッドの外へ出る(1.0.2。それらはクリックするか、グリッドの後ろからの `Shift+Tab` で入れ、入った後の `Tab` は DOM の順)。先頭列は行ドラッグのハンドル列などの合成列を飛ばした最初の列(1.0.2)。展開行があるときは、最終列の `Tab` はその行のカードが開いていればカードの中の最初の入力欄などへ入り、カードの最後の要素でもう一度 `Tab` を押すとグリッドの外へ出る(ほかの行のカードと、セルの中のボタンは通らない)。`Shift+Tab` はその逆順で、カードの最初の要素からはその行の最終列のセルへ戻り、グリッドの後ろから戻るとアクティブセルの行のカードの最後の要素へ入る。セルや見出し、カードの部品を止めたくなければ `tabIndex={-1}` を付ける)。 |
| `Ctrl/Cmd+矢印`(+ `Shift`) | その向きの端の行 / 列へ(表の端。値の切れ目では止まらない)。 |
| `Home` / `End`(+ `Shift`) | 行の先頭 / 末尾の列へ。 |
| `Ctrl/Cmd+Home` / `Ctrl/Cmd+End`(+ `Shift`) | 先頭のセル / 末尾のセルへ。 |
| `PageUp` / `PageDown`(+ `Shift`) | 見えている本体の高さ 1 画面ぶん上 / 下の行へ(少なくとも 1 行)。 |
| `Shift+F10` / メニューキー | アクティブセルの右クリックメニューを開く(`enableContextMenu` で `getContextMenuItems` が項目を返すとき。セルの左下に開き、先頭の項目へフォーカスを移す。1.1.0 から)。中の操作は「コンテキストメニュー」節のとおりで、`Escape` / `Tab` で閉じてグリッドへ戻る。 |
| `Shift+F2` | アクティブセルのメモの画面を開く(`cellNotes` / `onCellNotesChange` の表で、メモを書ける表か、そのセルにメモがあるとき。1.18.0 から)。中の操作は「画面で書けるメモ(`cellNotes`)」節のとおり。 |
| `Alt+↓`(Mac は `Option+↓`) | アクティブセルの列の列メニューを開く(`enableColumnMenu` のとき。見出しの下に開き、先頭の項目へフォーカスを移す)。メニューの中は `↓` / `↑` / `Home` / `End` で項目を移り、`Enter` / `Space` で実行、`Escape` / `Tab` で閉じてグリッドへ戻る(マウスで開いたときも同じ)。「列の固定」は `→` / `Enter` / `Space` で小メニューを開いて先頭の項目へ移り、小メニューの中の `←` で閉じて「列の固定」へ戻る(タッチではタップで開く。1.0.1 から)。列メニューの無い合成列(自動グループ列など)ではふつうの `↓`。 |
| `↑`(表の 1 行目) | 見出しのフィルター欄(`headerFilters`)がある表では、同じ列の欄へ移る(1.17.0 から。修飾キーの無い `↑` だけ。欄の無い列では動かない。絞り込みで行が 0 件のときは、最後にいた欄か最初の欄へ。欄の中のキーは「見出しのフィルター欄(`headerFilters`)」節)。 |
| `Enter` / `F2` / 印字キー直打ち | 編集開始(印字キーはその 1 文字を初期値に。select エディタではその文字で始まる候補を頭出しする(`search: true` の列はその文字で絞る)。date エディタは文字の入力欄で開く)。編集可否は `readOnly` / 列 / `canEditCell` に従う。 |
| `Enter` / `Space`(グループ行 / 展開トグル列のセル) | そのグループ / 展開行の開閉(編集は始めない)。 |
| `Alt+Shift+↓` / `Alt+Shift+↑`(Mac は `Option`。ツリーデータの木の列のセル) | その行を開く / 閉じる(`treeData`。1.9.0 から。`Enter` は編集なので使わない)。 |
| `Escape` | 選択解除(範囲を選んでいるとき。グリッドを入れたダイアログはこの `Escape` では閉じない。1 セルを選んでいるだけのときは見た目は変わらず、`Escape` はダイアログへ届く)。 |
| `Ctrl/Cmd+C` / ペースト(`Ctrl/Cmd+V`) | 選択範囲の TSV コピー(範囲の選択が無いとき(`Escape` で外した後など)はアクティブセルの 1 セル。1.3.0 から。`isRowExportable` 指定時は `false` の行を除く)/ 貼り付け(readOnly では no-op)。貼り付けは選択範囲の左上から(列の選択は列の先頭のデータ行、行の選択は行の先頭から。選択の外にアクティブセルがあるときはアクティブセルから)。1 セルのコピー(と、範囲がコピーの大きさの倍数)はセルの範囲いっぱいに繰り返す(Excel と同じ。1.2.0 から。`pasteFillsSelection={false}` で 1 回だけ)。ラベル行・グループ行は飛ばして次のデータ行へ貼る。TSV は Excel / Google スプレッドシート互換(改行・タブ・`"` を含むセルは `"…"` で囲み `"` は `""`。貼り付けはこの引用符を解釈し、途中の空行も行として保持する。最後の行のセルがすべて空なら、コピーの文字の末尾に改行を 1 つ足す = Excel のコピーと同じ形で、貼り付けで最後の空の行が消えない。1.0.2 から)。合成列(行ドラッグのハンドル列・展開トグル列・自動グループ列)はコピーの列に数えず(TSV に空の列を作らない)、貼り付けでも飛ばす(合成列のセルから貼るとその右のデータ列から書く)。`copyFormat="rich"` で書式つきの表(text/html)も一緒に書き、`copyHeaders` で列の名前の行を先頭に入れる(1.12.0 から。「書式つきのコピー」節)。 |
| `Ctrl/Cmd+X` | 切り取り(1.10.0 から。既定で効く)。選んだ範囲をコピーして点線で囲み、このグリッドへ同じ文字を貼ると元のセルを空にする(「Excel のキー(`excelShortcuts`)」節)。`excelShortcuts={false}` か `{ cut: false }` で何もしない(1.9 までと同じ)。 |
| `Ctrl+D` / `Ctrl+R` / `Ctrl+;` / `Shift+Space` / `Ctrl+Space` | 下へコピー / 右へコピー / 今日の日付 / 行を選ぶ / 列を選ぶ(`excelShortcuts` に書いた表だけ。1.10.0 から。「Excel のキー(`excelShortcuts`)」節)。書いていない表では今までどおり(グリッドは受けない)。 |
| `Ctrl/Cmd+F` | セル内検索バーを開く(`find` が有効なとき。無効ならブラウザ標準の検索)。 |
| `Ctrl+H` | 置換の段を開いた検索バーを開く(`find={{ replace: true }}` で置換が使えるとき。1.12.0 から。`Cmd+H` は macOS のアプリを隠すキーなので使わない)。 |
| `Ctrl/Cmd+A` | 全体選択(2 回目で解除)。 |
| `Delete` / `Backspace` | 選択セル(なければアクティブセル)の値クリア。編集不可セルは対象外。クリア値は「空文字のペースト」と同じ規則(`parseClipboardValue('')` 経由、未定義なら `''`)。変更が無ければ no-op(undo 履歴にも積まれない)。 |
| `Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` | undo / redo(詳細は命令的 API の「undo / redo」節)。 |

端の行 / 列はラベル行を飛ばし、先頭の列は操作用の合成列(行ドラッグのハンドル列・展開トグル列)を飛ばした最初の列(`←` ではこれらの列へも移れる。自動グループ列には止まる)。`Shift` で範囲を広げるときは今の範囲の終わりから動かす(ドラッグや `Shift`+クリックで選んだ範囲もそのまま広がる。キー操作だけで広げた範囲はこれまでどおり)。アクティブセルが無いとき(`Tab` でグリッドに入った直後など)の最初の矢印 / `Tab` / `Enter` / `PageUp` / `PageDown` は、先頭のセル(ラベル行を飛ばした最初の行 × 上の先頭の列)に止まる(編集は始めない。`Shift+Tab` はグリッドの外へ。`Ctrl/Cmd+End` などは無くても端へ)。キーボードでアクティブセルを動かしたときは、グリッドの中に加えて、グリッドを囲むスクロールする親やページも最小限スクロールしてアクティブセルを見せる(グリッドの下側がウィンドウの外にあるときなど。1.0.2 から。マウスで押したときと、フォーカスがグリッドの外にあるときの命令的な API では動かさない)。
ページ送り(`pagination`)の表では、キー操作と範囲の選択は今のページの中だけ(`Ctrl/Cmd+End` はそのページの末尾のセル、`Ctrl/Cmd+A` はそのページの行。1.15.0 から)。ページを替えるキーは無い(ページ送りのボタンかハンドルの `setPage`)。

マウス: セルを押すとアクティブセル、そのままドラッグで範囲選択。`Shift` を押しながらセルを押すと、今の範囲の起点(範囲が無ければアクティブセル)から押したセルまでを選ぶ(アクティブセルは起点のまま。`Shift`+矢印と同じ起点。`enableRangeSelection={false}` では押したセルだけ)。行番号も同じで、`Shift` を押しながら行番号を押すと、今の行の範囲の起点(無ければアクティブセルの行)から押した行までを選ぶ(`enableRowSelection` の表ではチェックボックスの行選択の範囲)。列見出しを押すとその列を選ぶが、`Shift` を押しながら列見出しを押すと、範囲を広げるのではなくその列を並べ替えに足す(押すたびに昇順 → 降順 → 外す。ほかの列の並べ替えは残る。`enableSorting={false}` のときは押した列を選ぶ)。 `multiRangeSelection` の表では、`Ctrl`(Mac は `⌘`)を押しながらセル・行番号・列見出しを押すと、今の範囲を残したまま範囲を足す(1.19.0 から。「複数の範囲(`multiRangeSelection`)」節)。

編集エディタ内: `Enter` = 確定して下へ(移動先は `editorEnterMove` で変更可。既定 `'down'`)、`Tab` / `Shift+Tab` = 確定して右 / 左へ、`Escape` = キャンセル、フォーカスアウト = 確定。複数行の text エディタ(`editor: { type: 'text', multiline: true }`)は `Alt+Enter` と `Ctrl` / `⌘+Enter` で改行(`enterKey: 'newline'` の列は `Enter` で改行し、`Ctrl` / `⌘+Enter` で確定)。`PageUp` / `PageDown` はグリッドをスクロールしない(select エディタでは候補を 8 件ずつ移る。複数行の text エディタの中は、ホイールか矢印キー / `Ctrl+Home` / `Ctrl+End` で動く)。`Home` / `End` は text / number ではカーソルの移動、select では先頭 / 末尾の候補、date では何もしない(どれもグリッドをスクロールしない)。`excelShortcuts` で一括入力が効く表では、`Ctrl` / `⌘+Enter` で選んだ範囲すべてへ書く(1.10.0 から。「Excel のキー(`excelShortcuts`)」節)。値を変えずに確定したとき(F2 → `Enter` など)は書き込まない(`onRowsChange` / `dataSource.updateRows` を呼ばず、undo 履歴にも積まない。確定後の移動はふつうどおり)。IME 変換中(`isComposing`。Safari が変換の確定で送る `keyCode` 229 の keydown も含む)の `Enter` / `Escape` / `Tab` は IME の操作としてのみ扱われ、セル編集の確定 / キャンセルには使われない。

確定 / キャンセル後のフォーカス: `Enter` / `Tab` / `Escape` で確定・キャンセルしたときはグリッドへ戻る(`imeDirectInput` 有効時は入力受けへ)。フォーカスアウトで確定したときは、フォーカスの移り先がグリッド外の要素(グリッドの上のフォームの入力欄 / 上部バーのグローバルフィルター等)ならそこに残し、グリッドへ奪い返さない(クリックした入力欄へそのまま入力できる)。グリッド内の別のセルをクリックしたとき・移り先がないとき(フォーカスを取らない余白のクリック等)はグリッドへ戻る。展開行カード内のフォーカスは奪わない。

ダイアログの中のグリッド(ポップアップを描く場所は「ダイアログの中のグリッド(`popupContainer`)」節): グリッドが使う `Escape`(編集の取り消し・グリッドのメニューやポップオーバーを閉じる・範囲の選択を外す・コピー範囲の点線を消す・行 / 列 / フィルハンドルのドラッグをやめる(1.0.2))では、グリッドを入れたモーダル(Radix / Headless UI / Mantine / HeroUI の Modal / Dialog、素の `<dialog>`)は閉じない(グリッドは表示中、window の capture で `Escape` を聞いて `preventDefault()` し、Mantine の Modal が見る `data-mantine-stop-propagation` をその要素へ一時的に付け、グリッドのルートで伝播を止める)。グリッドが使わない `Escape`(1 セルを選んでいるだけ・上部バーの入力欄など)はそのままダイアログへ届く。グリッドより先に window の capture へ付いたリスナー(グリッドより後に開いたダイアログなど)では先に閉じうる。

編集中に行が動いた・消えたとき(1.3.0 から): 編集していた行が並べ替え・上への行の追加などで動いたときは、エディタも付いていく(打ちかけはそのまま。custom エディタも作り直さない)。行が絞り込みから外れた(`rows` にはまだある)ときは、打ちかけを確定してその行へ書き(text / number / date。custom は入力欄の `onBlur` で `ctx.commit` を呼んでいればその値。ただし絞り込みで表の行が減り、編集していた位置に行が残らないときは、`onBlur` より先にエディタが外れて書かれないことがある。select は取り消し)、フォーカスはグリッドに残る。書けない行(`canEditCell` が `false`。`canEditCell` の位置は外れる前の位置)と検査で reject する値は書かない。`rows` が別の行に替わって編集していた行が無くなったときと serverSide では取り消す。1.2.x までは知らせずに編集を終え(打ちかけは捨てる)、フォーカスが `body` に落ちてキー操作が効かなかった。

確定後のアクティブセル: 方向なしの確定(フォーカスアウト / select の候補クリック / custom エディタの `commit(value)` / `editorEnterMove: 'none'` の `Enter`)の後は、編集していたセルが単一選択になる。ただし確定のきっかけがグリッド内の別のセルや行・列ヘッダーの押下だった場合は、押した操作(そのセルのアクティブ化 / ドラッグでの範囲選択 / 行・列の選択)を優先し、編集していたセルへ戻さない。`Enter` / `Tab` など方向付きの確定は従来どおり隣のセルへ移る。

IME オンのまま(編集していないセルで)日本語を打ち始めるには `imeDirectInput` を有効にする(既定 OFF。無効時は変換が始まらず最初の入力が失われる。「IME オンのままの直接入力」節)。

確定後の移動先は「確定を反映した再レンダー後」の行数・列数でクランプされる。このため、`onRowsChange` で末尾に空行を追加する消費側(Excel 的な入力グリッドの定石パターン)では、最終行の `Enter` 確定で「増えた行」へそのまま移動できる。行が増えない場合は従来どおり最終行に留まる。

### アクセシビリティ

WAI-ARIA の grid パターンに沿って、表・行・セルに役割と状態を付けている(支援技術向け。`ariaLabel` で表の名前を付けられる)。

| 要素 | 役割 / 属性 |
| --- | --- |
| 表本体(`.ssg-scroll-container`) | `role="grid"`。`aria-label`(`ariaLabel`)/ `aria-rowcount`(見出し行を含む表示中の行数。固定行(`pinnedTopRows` / `pinnedBottomRows`)と合計行(`totalRow`)があればそれも含む)/ `aria-colcount`(行番号列を含む列数)/ `aria-multiselectable`(`enableRangeSelection` 時)/ `aria-readonly`(`readOnly` 時)。 |
| フォーカスを受ける要素(`.ssg-shell`) | `role="group"`。`aria-activedescendant` はアクティブセルが描画されているときだけ、そのセルの `id`(キーボードでセルを移動すると支援技術がそのセルを読み上げる)。 |
| 見出し行 / データ行 | `role="row"`。`aria-rowindex` は見出し行が 1、データ行は表示順 + 2(上の固定行があればその数も足す。列のグループの段があれば、見出し行もデータ行もその数だけ後ろ)。行選択のチェックボックスがあるときは `aria-selected`。未ロード行(SSRM のスケルトン)は `aria-busy`。 |
| 列見出し | `role="columnheader"`。`aria-colindex`(行番号列が 1)。ソートの第 1 キーの列だけ `aria-sort`(`ascending` / `descending`)。行ドラッグのハンドルと展開トグルの列(合成列)の見出しは、見た目は空のまま見えない文字で名前を持つ(「移動」「詳細」。`localeText` の `rowDragColumnName` / `detailColumnName`。1.3.0 から。1.2 までは文字の無い見出しで axe の `empty-table-header` になっていた)。 |
| 行番号 / 左上の角 | `role="rowheader"` / `role="columnheader"`。 |
| 列のグループの段(`columnGroups`) | 段ごとに `role="row"`(`aria-rowindex` は上の段から 1、2、…で、列見出しの行・データ行はその後ろ)。グループの見出しは `role="columnheader"` + `aria-colindex`(最初の列)+ `aria-colspan`(続く列の数)。開閉のボタンは `aria-expanded` と `aria-label`(`localeText` の `expandColumnGroup` / `collapseColumnGroup`)で `tabindex="-1"`(キーボードでは列メニュー(`Alt+↓`)の一番上の同じ名前の項目で開閉する)。掴み手は列見出しの掴み手と同じく読み上げから外し(`aria-hidden`)、ツールチップに `dragColumnGroup` を出す。ツールパネルの「列」タブはグループごとに `role="group"`(名前はグループの `title`)でまとめ、グループのチェックは `aria-pressed`(全部表示 `true` / 一部 `mixed` / 全部非表示 `false`)。グループに入らない列の見出しは列見出しの行にあり、上の段には見た目だけ伸ばす(1.6.0 から)。 |
| 見出しのフィルター欄の段(`headerFilters`) | `role="row"`(`aria-rowindex` は列見出しの行の次で、データ行・固定行・合計行はその後ろへ 1 つずれる。`aria-rowcount` にも数える)。欄のセルは `role="gridcell"` + `aria-colindex`(列見出しの名前は列見出しの行が持つ。欄の無い列と行番号の角も文字の無い `gridcell`)。入力欄の名前は「品名 のフィルター」(`localeText` の `headerFilterLabel`)、条件のボタンは「品名 の条件の種類」(`headerFilterOperator`)、× は「品名 の条件を消す」(`headerFilterClear`)で、読めない式の入力欄は `aria-invalid="true"` と、書き方の例を読む `aria-describedby`。要約と選ぶ型のボタンは `aria-haspopup="dialog"` と `aria-expanded`。欄の部品はどれも `tabindex="-1"`(グリッドの `Tab` の止まりは 1 つのまま。表の 1 行目の `↑` で入る。1.17.0 から)。 |
| ラベル行(`labelRow`) | 行は `role="row"` で `aria-label` は行の見出しの文(`getLabel` の値)。見出しの文が見える中身の欄が `role="rowheader"`(`aria-colindex="1"`)。左の行番号の欄と、中身を持たないペイン(固定列のペイン)の帯は `aria-hidden`(1.1.0 から。1.0.2 は文字の無い行番号の欄を `role="rowheader"` + `aria-label` にしていて、axe が空の見出し(`empty-table-header`)を出していた)。 |
| ツリーデータ(`treeData`) | 表本体は `role="treegrid"`(1.9.0 から)。データ行に `aria-level`(一番上 = 1)/ `aria-setsize` / `aria-posinset`(きょうだいの数と中の位置)、見えている子がある行に `aria-expanded`。開閉の印はボタン(`tabindex="-1"`、`aria-label` は「(行の名前)を開く / 閉じる」= `localeText` の `expandTreeRow` / `collapseTreeRow`)で、キーボードでは木の列のセルの `Alt+Shift+↓` / `Alt+Shift+↑`。 |
| 入力行(`newRow`) | `role="row"`(表の最後のデータ行の次)。行番号は `role="rowheader"` で、印(「＊」/ 下書きは「✎」)は見た目だけ(`aria-hidden`)、名前は `aria-label`(「新しい行」/「新しい行(下書き)」= `localeText` の `newRowHeader` / `newRowDraftHeader`)。行のチェックボックスと `aria-selected` は付けない(1.10.0 から)。 |
| 上部バーの絞り込みの要約 / フィルターのチップ | 押せるボタン。読み上げの名前は見えている文字の後ろに操作の説明(`aria-labelledby`。例: `絞り込み: 1 列 フィルター管理パネルを開閉`、`単価 >= 1000 単価 のフィルターを編集`。1.0.2 から。1.0.1 までは操作の説明だけ)。`getByLabelText('単価 のフィルターを編集')` のように操作の説明だけでも見つかる。 |
| ツールパネルの「列」タブ | 列の表示 / 非表示のボタンは `aria-pressed`(表示中なら `true`。押せないときも付く。1.0.2 から)。`onColumnsChange` が無い表では、スクロールする一覧に `tabindex="0"`(中の項目が押せないため。1.0.2 から)。 |
| 列見出しの `⋮` / グループ行の開閉ボタン / 展開トグル | `tabindex="-1"`(`Tab` の順番に入れない。グリッドのキー操作はフォーカスを受ける要素で行い、`Tab` 1 回でグリッドを出入りする)。`⋮` の `aria-label` は「`<列名> の列メニュー`」(列名の後ろに半角の空白。例: `数量 の列メニュー`。ツールチップは「列メニュー」)。キーボードでは、アクティブセルで `Alt+↓` を押すとその列の列メニューが開く。開閉ボタン / トグルは `aria-expanded` と `aria-label` を持ち、キーボードではアクティブセルでの `Enter` / `Space` で開閉する。展開トグルの `aria-label` は「行 N の詳細を開く」/「行 N の詳細を閉じる」(N は行見出しと同じ番号 = ラベル行を数えない。`localeText` の `showDetails` / `hideDetails`。1.3.0 から。1.2 までは行番号の無い「詳細を開く」)。 |
| セル | `role="gridcell"`。`aria-colindex` / `aria-selected`(選択範囲内)/ `aria-readonly`(編集できないセル)/ `aria-invalid`(検査 NG のセル。`showValidationMarks={false}` のときは付けない)/ `aria-description`(検査 NG のメッセージとメモ(`cellNote`)。ツールチップと同じ文。1.0.1。変更の追跡(`trackChanges`)の未保存のセルは「未保存(変更前: 120)」も続く。1.8.0 から)。未保存のセルがある行の行番号には `aria-description`「未保存の変更あり」(1.8.0 から)。 |
| 行選択のチェックボックス | `role="checkbox"`。`aria-checked`(一部選択は `mixed`)/ `aria-label`(「すべての行を選択」「行 N を選択」)。チェックボックスを出すときのグループ行の行番号の欄(空)は見た目だけ(`aria-hidden`。1.2.0 から。グループの名前は自動グループ列のセル)。 |
| `editor: { type: 'checkbox' }` のセル | `role="checkbox"`。`aria-label` は列の `title`(無ければ `key`)。 |
| 編集中のエディタ | `role="group"`、`aria-label` は「`<列名> を編集`」(列名の後ろに半角の空白。例: `数量 を編集`)。組み込みのエディタの入力欄にも同じ `aria-label`(1.0.1)。行の外に重ねて描画するため、編集中のセルが `aria-owns` でエディタを子に持つ(支援技術ではエディタがセルの中に入る)。`select` エディタの入力欄は `role="combobox"`(選ぶだけ。`aria-expanded` / `aria-controls` / `aria-activedescendant` でハイライト中の候補を指す)、候補の一覧は `role="listbox"`(名前は同じ)、候補は `role="option"` + `aria-selected`(1.0.1)。検索できる選択エディタ(`search`)の入力欄は `aria-autocomplete="list"` も持ち、候補は `aria-setsize` / `aria-posinset` で全体の数と位置を伝える(1.7.0 から)。確定できない値(`validationMode: 'reject'`)のときは入力欄に `aria-invalid`、メッセージは `role="alert"`。 |
| 列メニュー | `role="menu"`(`aria-label` は列名。1.1.0 から)。項目は `role="menuitem"`、並び替えの昇順 / 降順は `role="menuitemradio"` + `aria-checked`(今の並び)、区切りは `role="separator"`。「列の固定」の小メニューも `role="menu"` で、項目は `role="menuitemradio"` + `aria-checked`(固定できないときの説明は `aria-describedby`)。列見出しの `⋮` は `aria-haspopup="menu"` / `aria-expanded`。マウスで開いたときはパネルにフォーカスが移り(`↓` で先頭の項目)、`Alt+↓` で開いたときは先頭の項目へ。 |
| 右クリックメニュー(`enableContextMenu`) | `role="menu"` + `aria-label`(セルで開くと「セルのメニュー」、行番号で開くと「行のメニュー」。`localeText` の `contextMenuCell` / `contextMenuRow`。1.2.0 から)、項目は `role="menuitem"`(項目の右のキーの表示は読み上げの名前に入れず `aria-keyshortcuts`。1.18.0 から)、区切りは `role="separator"`。右クリックで開いたときはパネルに、`Shift+F10` / メニューキーで開いたときは先頭の項目にフォーカスが移る(1.1.0 から)。 |
| メモの画面(`cellNotes`) | `role="dialog"` + `aria-label`(「メモ(B12)」。`localeText` の `noteEditorLabel`)、入力欄の名前は `noteEditorInput`。開くと入力欄へ、閉じるとグリッドへフォーカスが移る(グリッドの外を押して閉じたときは押した所のまま)。`Tab` はパネルの中を回る(1.18.0 から)。 |
| ツールパネル | `role="dialog"`(モーダルではない)、`aria-label` は `localeText.toolPanelLabel`(既定 `ツールパネル`、英語 `Tool panel`)。開くと選ばれているタブへフォーカスが移り、`Tab` / `Shift+Tab` は中で回る(最後の次は先頭)。`Escape` / `×` / 開いた部品の押し直しで閉じると、開いた部品(上部バーの絞り込みの要約・利用側のボタンなど)へフォーカスを戻す(列メニューの項目から開いたときはグリッドへ)。上部バーの絞り込みの要約は `aria-haspopup="dialog"` / `aria-expanded`。「列」タブの検索欄へは、開いている間にそのタブへ切り替えたときだけフォーカスを移す(タッチが主の端末では移さない)。タブは `role="tablist"` / `role="tab"` + `aria-selected`、中身は `role="tabpanel"`(1.1.0 から。1.0.2 までは役割と名前が無く、開いてもフォーカスが移らなかった)。 |
| 列フィルターのポップオーバー | `role="dialog"`(モーダルではない)、`aria-label` は「`列フィルター: <列名>`」。検索欄にも `aria-label`。`Tab` / `Shift+Tab` は中で回り(最後の次は先頭)、`Escape` で閉じてグリッドへ戻る(1.0.1)。 |
| 合計行(`totalRow`) | `role="row"`(表の最後の行。`aria-rowindex` = 表示行数 + 2 + 固定行の数)。見出し(「合計」)の欄は `role="rowheader"`、セルは `role="gridcell"`。見出しを先頭のデータ列に出すときはそのセルが行見出しで、行番号の欄は見た目だけ(`aria-hidden`。1.2.0 から。文字の無い行見出しを作らない)。 |
| 固定行(`pinnedTopRows` / `pinnedBottomRows`) | `role="row"`。上の固定行は見出し行の次(`aria-rowindex` は 2 から)、下の固定行はデータ行の後(合計行の前。`pinnedBottomRowsPlacement: 'belowTotal'` なら合計行の後)。行見出しは `role="rowheader"` で、ピンの印(`role="img"`)に `aria-label`(「上に固定 1」「下に固定 2」。`localeText` の `pinnedTopRow` / `pinnedBottomRow`)。行見出しの名前はこの印から決まる(1.2.0 から。1.1.0 は行見出しに `aria-label` で、文字の無い行見出しとして axe の `empty-table-header` になっていた)。セルは `role="gridcell"` + `aria-readonly`。 |
| フィルハンドル(`fillHandle`) | ハンドルは `aria-hidden`(ポインタ操作。キーボードではコピー / 貼り付け)。埋めたあとのボタンは `aria-haspopup="menu"` / `aria-expanded` / `aria-label`(「オートフィル オプション(連続データ)」等)、メニューは `role="menu"`、項目は `role="menuitemradio"` + `aria-checked`。 |
| 検索バー(`find`) | `role="search"`、`aria-label` は `localeText.findLabel`(既定 `セル内検索`)。入力欄にも `aria-label`。件数と置換の知らせは `aria-live="polite"`(同じ文の知らせが続いても届くよう、知らせのたびに文の要素を作り直す)。置換の段(`find={{ replace: true }}`)の ▸ は `aria-expanded`、置換 / すべて置換のボタンは使えないとき `aria-disabled="true"`(押したボタンのフォーカスは残る)。開くと検索の欄へフォーカスが移り(開いたまま `Ctrl/Cmd+F` / `Ctrl+H` / `openFind()` でも)、`Esc`(バーのどこからでも)で閉じてグリッドへ戻る。`Tab` の順は 検索の欄 → ↑ ↓ × → 置換後の欄 → 置換 → すべて置換 → 「選んだ範囲だけ」。1.12.0 から(バーは 1.0 から)。 |
| ページ送り(`pagination`) | `<nav>`(`aria-label` は `localeText.paginationLabel`、既定 `ページ`)。番号のボタンの名前は「ページ 3」(`goToPage`)で、今のページに `aria-current="page"`。‹ › のボタンは端のページで `disabled`。ページを替えると行の範囲(「51–100 / 1234 行」)を `aria-live` で読み上げる(最初の描画では読まない)。表の `aria-rowcount` と行の `aria-rowindex` は全ページの通し番号(1.15.0 から)。 |
| 読み込み中(`loading`) | 表に `aria-busy="true"`。行が無い間の骨組みの行は `aria-hidden`(行として数えない)。既定の下部バーの件数の所は「読み込み中」(1.15.0 から)。 |

- 仮想化で描画していない行・列は DOM に無いため、表全体の中の位置は `aria-rowindex` / `aria-colindex` / `aria-rowcount` / `aria-colcount` で伝える。
- 制約: 固定列(`pinned`)があると、1 つの行が左 / 中央 / 右のペインごとの `role="row"` に分かれる(どれも同じ `aria-rowindex`。読み上げの順は DOM 順でペインごと)。展開行(`detailRow`)の帯は `aria-rowindex` を持たない(データ行の番号をずらさないため)。表の直後の空の要素(`Tab` で展開行のカードから表の外へ出るための目印)は、カードがあって `Tab` の順番に入っている間だけ `aria-hidden` を外す(1.3.0 から。フォーカスが来たらすぐ表の外の次の要素へ移す)。縦固定で複製したラベル行(`labelRow.sticky`)は `aria-hidden` で、中のボタン等は `tabindex="-1"`(Tab で止まらない。マウスでは押せる。本物のラベル行はそのまま)。
- 編集中は、axe などの検査ツールが表(`role="grid"`)に `aria-required-children` を出すことがある。エディタは行の外に描いて編集中のセルから `aria-owns` でつないでおり、ブラウザのアクセシビリティツリーではセルの子(Chrome で確認)だが、検査ツールは `aria-owns` で移した要素を元の親の子としても数えるため。

### ダイアログの中のグリッド(`popupContainer`)

ポップアップ(列メニュー / 列フィルター / 右クリックメニュー / メモの画面 / select エディタの候補 / ツールパネル / フィルハンドルのメニューと値のツールチップ / ツールチップ / ドラッグのゴースト)は表の外に描く。既定(`popupContainer="auto"`)では、グリッドを囲むダイアログの中、無ければ `document.body` の直下(1.1.0 から。1.0.2 まではいつも `document.body` の直下で、モーダルの中では押せない・後ろに隠れることがあった)。

| 値 | 描く場所 |
| --- | --- |
| `'auto'`(既定) | グリッドを囲むいちばん近いダイアログ(`<dialog>` / `popover` 属性の要素 / `aria-modal="true"` / `role="dialog"` / `role="alertdialog"`)の中。無ければ、グリッドが Shadow root の中にあるときはその Shadow root の直下でグリッドを包む要素の中(1.3.0 から。「Shadow DOM の中のグリッド」節)、それ以外は `document.body` の直下。そのダイアログが `overflow` で切り、しかも `transform` などで `position: fixed` の基準になるとき(Mantine の Modal の中身)は、その外側でいちばん近い `position: fixed` の祖先(Mantine の `.mantine-Modal-inner`)の中(`<dialog>` / `popover` は外へ出さない)。 |
| `'body'` | いつも `document.body` の直下(1.0 までと同じ)。 |
| 要素 | その要素の中。 |
| 関数 | グリッドの要素(`.ssg-shell`)を受け取って描く場所を返す(`null` / `undefined` なら `document.body`)。ポップアップを開いている間の描画ごとに呼ぶ(閉じている間は呼ばない)。 |

- 素の `<dialog>` の `showModal()` と `popover` はトップレイヤーなので、body の直下の要素はその後ろに隠れる。Radix(shadcn/ui)/ React Aria(HeroUI)/ Headless UI のモーダルは外側のポインタを止め(body に `pointer-events: none`)、フォーカスを中に閉じ込め、外側の押下で閉じるので、body の直下のポップアップは押せない・入力できない。Radix の Dialog と Popover は `aria-modal` を付けないので `role="dialog"` で見つける。
- 場所はポップアップを開くたびに決める(グリッドを入れた `<dialog>` を後から `showModal()` で開いても、その中に出る)。ダイアログの最後の子として足し、閉じると外す。
- 描く場所の祖先に `transform` / `translate` などがあると(shadcn/ui の DialogContent は `translate` で真ん中に置く)、`position: fixed` の基準がその要素になる。グリッドはそのずれを測り、ポップアップの `translate` で打ち消す(開いたときと位置を決め直すたび。ツールチップとドラッグのゴーストは出すたび)。拡大縮小(`scale`)は打ち消さない。
- その要素が `overflow` で中を切り、しかも `transform` などで `position: fixed` の基準になると、ポップアップもダイアログの枠で切れる。`'auto'` は外側の `position: fixed` の祖先があればそこへ出す(上の表。Mantine の Modal はこれで切れない)。無いとき(中身自身が `position: fixed` で `overflow-y: auto` の Radix の DialogContent など)は切れるので、切らない場所を要素か関数で渡す(ダイアログがその外のポインタやフォーカスを止めないなら `'body'` でもよい)。`overflow` だけ(`transform` が無い)なら fixed のポップアップは切れない。ポップアップの root は `pointer-events: auto`(`pointer-events: none` の要素の中へ描いても押せる)。
- 表で決めた CSS トークン(`--ssg-*`)は、これまでどおり開いたときにポップアップへ写す(「CSS トークン」節)。`Escape` の扱いは「キーボード操作」節の「ダイアログの中のグリッド」。
- custom エディタ(`editor.type: 'custom'`)や `renderCell` の中で利用側が自分で出すポップアップ(候補の一覧など)は `popupContainer` の対象外。`document.body` へポータルすると、モーダルの `<dialog>` の中では後ろに隠れて押せない。グリッドと同じく、囲むダイアログの中へ出す(`createPortal(list, anchor.closest('dialog') ?? document.body)`。`anchor` はエディタの入力欄など。Radix などのモーダルなら、そのライブラリの Portal の `container` に同じ要素を渡す)。

### Shadow DOM の中のグリッド

Web Components などの Shadow root(`attachShadow({ mode: 'open' })`)の中にグリッドを置ける(1.3.0 から。1.2.x までは、ツールチップ・`imeDirectInput` の変換の確定・列メニューと右クリックメニューの ↑↓・ツールパネルを開いたときのフォーカスが効かず、ポップアップは `document.body` の直下に出て見た目が付かなかった)。

```tsx
import { createRoot, type Root } from 'react-dom/client';
import { SpreadsheetGrid } from '@ishibashi0112/spreadsheet-grid';
import css from '@ishibashi0112/spreadsheet-grid/style.css?inline'; // Vite。CSS の文字列を読めればどの方法でもよい

class InventoryGrid extends HTMLElement {
  #root: Root | null = null;
  connectedCallback() {
    const shadow = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = css;
    const container = document.createElement('div'); // グリッドを要素で包む(ポップアップはこの中に出る)
    shadow.append(style, container);
    this.#root = createRoot(container);
    this.#root.render(<SpreadsheetGrid rows={rows} columns={columns} />);
  }
  disconnectedCallback() {
    this.#root?.unmount(); // Solid 版は render() が返す dispose を呼ぶ
  }
}
```

- **CSS**: Shadow root の外の CSS は中に届かないので、`style.css`(テーマを使うなら `themes/*.css` も)を Shadow root の中に入れる(`<style>` か `adoptedStyleSheets`)。
- **ポップアップ**: 既定の `'auto'` は、Shadow root の直下でグリッドを包む要素の中に描く(グリッドを囲むダイアログがあれば、そちらが先)。グリッドを Shadow root の直下に置くと(直下の要素が `.ssg-root`)`document.body` へ出るので、要素で包むか、`popupContainer` に Shadow root の中の要素を渡す。包む要素に `overflow` と `transform` / `contain` などを一緒に付けると、ポップアップがその枠で切れる(ダイアログの中と同じ。そのときは `popupContainer` で切らない要素を渡す)。
- **`theme="class"`**: Shadow root の外の `class="dark"` / `data-theme="dark"` は、中の CSS のセレクタからは見えない。Shadow root の中のグリッドを包む要素に付けるか、`'light' \| 'dark'` を渡す。
- **open の Shadow root を使う**: closed(`mode: 'closed'`)では、window で受けるイベントから中の要素が見えないので、ポップアップの外側の押下で閉じる・`Escape` などが効かないことがある。
- **文字の大きさ**: 受け継ぐ CSS(`font-size` / `line-height` / `font-family` / `color`)は Shadow root の境界を越える。セル・バー・ポップアップの文字はページの指定を受け継ぎ、列見出し・ラベル行・メニューの項目などは px で決めている(行の高さは `rowHeight` で決まるので、ページの文字が大きいとセルの中身が切れ、見出しとの大きさもそろわない)。ページの指定に引きずられたくないときは `.ssg-root { font-size: 13px; line-height: normal; }` のようにグリッドで決める(Shadow DOM でなくても同じ)。
- **iframe**: iframe の中のページでグリッドを描くのはよい(高さは iframe の中で決める。`height="100%"` なら iframe の中の `html` / `body` に高さを付ける)。親のページから同じオリジンの iframe の `document` へ描く形(react-frame-component のような形)には対応しない(グリッドは描いたスクリプトの `window` で押下やキーを聞くため、列の幅のドラッグ・フィルハンドル・ツールチップ・メニューの ↑↓ と `Escape` が効かない)。

## GridColumn props (`GridColumn<T>`)

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `key` | `string` | (required) | 列の一意キー。 |
| `title` | `string` | — | ヘッダーの表示ラベル。**未指定 / 空文字(`''`)のときは `key` を表示**(列メニュー / フィルターパネル / CSV ヘッダー等の列名表示も同じフォールバック)。ボタン専用列などで見出しを空にしたい場合は空白 1 文字(`' '`)等を指定する。 |
| `width` | `number` | (required) | 列幅(px)。 |
| `minWidth` | `number` | — | リサイズ時の下限幅(未指定時の手動リサイズの下限は 60px。`0` を指定すると 0 まで縮められる)。flex 配分時の下限クランプにも使用(flex 列で未指定なら内部既定 50px)。 |
| `maxWidth` | `number` | — | 上限幅。**未指定なら上限なし**(autoSize は内容にぴったり合わせ、手動リサイズも自由に広げられます。既定の上限は設けません)。指定すると autoSize / 手動リサイズ / flex 配分の上限クランプに使われます。 |
| `flex` | `number` | — | center 列(非 pinned)の伸縮比。余り幅(コンテナ幅 − 行ヘッダー − pinned 合計 − `width` 固定列の合計)を flex 比で配分し `minWidth`/`maxWidth` でクランプ。配分した幅は整数 px(端数は切り捨てて次の列へ回すため、合計が利用可能幅をはみ出さない)。コンテナ追従でリアクティブに伸縮。手動リサイズで固定 px へ変化(その列の `flex` / `pinned` / `width` 指定が変わるか列のリセットまで固定 → 以後 flex 復帰)。pinned 列では無視。`flex` の列では `width` は使わない(最小の幅にもならず、余り幅が無いと既定の下限 50px まで縮む)。縮ませたくない幅は `minWidth` で書く。詳細は下記「flex と autoSize」節。 |
| `resizable` | `boolean` | グリッドの `enableColumnResize` を継承 | この列の手動リサイズ可否。`false` でヘッダーのリサイズハンドルを非表示。リサイズハンドルの**ダブルクリック**でその列を内容幅へ autoSize(`false` 時はハンドルが無いため不可。列メニューからの autoSize は引き続き可能)。 |
| `suppressAutoSize` | `boolean` | `false` | `true` で autoSize の対象外(列メニュー / 境界ダブルクリック / すべての列の自動調整すべてでスキップ)。consumer 指定の `width` を維持(固定幅優先)。テキストで測れないカスタムUI列や固定で見せたい列向けの per-column opt-in。 |
| `estimateCellWidth` | `(row, column) => number` | — | autoSize の幅見積もり。指定列は「セル内容の content 幅(px・セルの padding/border を除く)」をこの関数から得て、**全行の最大 + セル枠**で確定します(テキスト/候補/実 DOM 計測を使わず、React mount もしません)。テキスト長が実描画幅と相関しない renderCell カスタムUI列(横並びバッジ等)向けの opt-in。返す値は `renderCell` の実描画幅と一致させること。 |
| `autoHeight` | `boolean` | — | この列が auto-height 行の高さを駆動(グリッドの `autoHeight` 有効時のみ)。**autoSize の対象外**(折り返し前提のため。下記「flex と autoSize」の制約を参照)。 |
| `verticalAlign` | `'top' \| 'center'` | — | auto-height で伸びた行での、この列の中身の縦の揃え(グリッドの `verticalAlign` より優先)。書かなければグリッドの指定、それも無ければ `autoHeight` の列は上、ほかの列は真ん中。 |
| `wordBreak` | `'normal' \| 'break-all' \| 'keep-all' \| 'break-word' \| 'auto-phrase'` | — | 折り返し時(= `autoHeight` 列)の CSS `word-break`。`'auto-phrase'` は Chromium(Chrome / Edge)で BudouX による文節折り返し(Firefox / 一部 Safari 未対応)。**nowrap(非 `autoHeight`)列では折り返し自体が起きないため効果なし**。既定(未指定)はブラウザ標準=禁則つき文字折り返し。詳細は「日本語テキストの折り返し」節。 |
| `lineBreak` | `'auto' \| 'loose' \| 'normal' \| 'strict' \| 'anywhere'` | — | 折り返し時の CSS `line-break`(禁則処理の強さ)。`'strict'` で禁則を厳格化。`wordBreak` 同様、折り返す列でのみ効果あり。 |
| `visible` | `boolean` | — | 列の表示/非表示。非表示にしても、その列に載った列フィルター / ソートは行の絞り込み / 並べ替えに効き続ける(クイックフィルター = グローバル検索は可視列のみが対象)。 |
| `editable` | `boolean` | `true`(未指定 = 編集可) | この列の編集可否。**未指定の列は編集可**で、`false` または `readOnly: true` で編集不可になる(グリッド全体は `readOnly`、セル単位は `canEditCell`)。 |
| `readOnly` | `boolean` | — | この列を読み取り専用にする。 |
| `pinned` | `'left' \| 'right'` | undefined = 中央スクロール | 列固定の方向。固定列(行番号の列を含む)の合計が広すぎて中央に 120px を残せない間は、右の固定列の内側から、次に左の固定列の内側から順に、表示の上だけ固定を外して中央でスクロールさせる(`columns` の `pinned` は変えず、広くなれば固定に戻る。スマホの幅で右の固定列が左の固定列に重なり、中央が見えなかったため。1.0.1 から)。列の合計幅が表の幅より狭いときは、右の固定列は表の右端ではなく中央の列のすぐ右に付く(右端に置きたいときは中央の列のどれかに `flex` を付けて余りの幅を埋める)。 |
| `rowGroup` | `boolean` | — | `true` でこの列を行グルーピングの対象にする(複数指定時は `columns` 配列の出現順が階層順)。有効時はグループ元列が表示から外れ、先頭に自動グループ列(ツリー表示)が注入される。**clientSide 限定**(serverSide では無視 + 開発時警告)。列のどれかに `rowGroup` を書いている(`false` を含む)表では、列メニューに「この列でグループ化」/「グループ化を外す」が出る(`onColumnsChange` が要る。`rowGroup` を書いた列だけでなく、集計のある列と最後のデータ列を除くすべての列に出る)。詳細は「行グルーピング + 集計」節。 |
| `aggFunc` | `'sum' \| 'min' \| 'max' \| 'avg' \| 'count' \| GridAggFunc<T>` | — | グルーピング時と合計行(`totalRow`)のこの列の集計。組み込みは数値と数値の文字列だけを数える集計(空値・空白だけの文字列・`true` / `false`・`Date`・配列などは対象外、`count` は配下 leaf 行数 / 合計行では対象の行数)。関数でカスタム集計可(返り値がグループ行 / 合計行に表示)。ツリーデータ(`treeData`)では、子を持つ行のこの列のセルに下にある末端の行の集計を出す(1.9.0 から。「ツリーデータ」節)。`rowGroup` 列も `totalRow` も `treeData` もないときは無視。 |
| `groupLabel` | `'value' \| 'formatted' \| CellValueFormatter<T>` | `'value'` | 行グルーピングのグループ行の見出しの文字(1.1.0 から)。`'value'` は値の文字(1.0 までと同じ)、`'formatted'` は列の `valueFormatter`(セルと同じ表示名。無ければ値の文字)、関数はその返り値(`row` はそのグループの最初の行)。空白のグループは「(空白)」のまま。エクスポートの小計の行の見出しはコピーと同じ規則(`formatClipboardValue`)。詳細は「値と表示名が別の列」節。 |
| `exportable` | `boolean` | `true` | `false` で、この列を CSV / TSV の書き出し(`exportCsv` / `downloadCsv`。scope `'selection'` も)と `getExportData` から外す(1.3.0 から)。操作のボタンの列や社内だけの ID の列に使う。範囲を選んだコピー(`Ctrl/Cmd+C`)には今までどおり出す(選んだとおりに写す)。行を外すのは props の `isRowExportable`。 |
| `selectionAggregate` | `boolean` | `true` | `false` で、この列のセルを選択範囲の集計(`showSelectionAggregates`)の合計 / 平均(と `slotContext.selectionAggregates` の最小 / 最大)に数えない。データの個数には数える(1.2.0 から)。JAN・郵便番号・社員番号のように数字の文字列でも数ではない列に使う。グループ集計と合計行(`aggFunc`)には効かない。 |
| `spanRows` | `boolean \| ((params: GridSpanRowsParams<T>) => boolean)` | — | `true` で、今の並び(並べ替え・絞り込み・開閉の後)で値が同じ隣り合う行を縦に 1 つのセルにする(1.16.0 から。`/lite` では `cellSpanFeature` が要る)。値は `Object.is` で比べ(`Date` は時刻、配列は中身)、空の値(`null` / `undefined` / `''` / 空の配列)は結ばない。関数なら `{ valueA, valueB, rowA, rowB, column }`(上の行が A)を受けて、その答えで結ぶ。行のデータは変えず見え方だけを変える。詳細は「セルの結合」節。 |
| `colSpan` | `(ctx: GridColSpanContext<T>) => number` | — | このセルが使う列の数(自分を含む。1 以下は結ばない)を返す(1.16.0 から)。`ctx` は `{ row, rowIndex, rowKey, column, value }`。見えている列で数え、固定の境(左固定 / 中央 / 右固定)と合成列は越えない。縦の結合(`spanRows`)と重なったら縦が勝つ。行ごとに呼ぶので純粋で軽いこと。答えは行のオブジェクトごとに覚える(同じ行のオブジェクトなら、並べ替えで `rowIndex` が変わっても呼び直さない)ので、答えは `row` と `value` から決める。詳細は「セルの結合」節。 |
| `getValue` | `(row: T) => unknown` | `row[key]` | 値アクセサ。`setValue` の無い列へ書き込むと値は `row[key]` へ入り、表示(`getValue`)は変わらない。計算列は `editable: false` にするか `setValue` を渡す(開発時は、行に無いプロパティを足した列ごとに 1 回 console.warn)。 |
| `setValue` | `(row: T, value: unknown) => T` | — | 値ライター(新しい行を返す)。 |
| `renderCell` | `(ctx: CellRenderContext<T>) => ReactNode` | プレーン `<span>` | カスタムセル描画。`detailRow` prop 有効時は `ctx.detail`(`{ expanded, expandable, toggle, setExpanded }`)で[展開行](https://spreadsheet-grid.vercel.app/docs/guides/detail-row)のトグルを自前配置できる。 |
| `align` | `'left' \| 'center' \| 'right'` | `'left'` | セル内容の水平寄せ(UI 表示のみ・元の値は不変)。セル表示と編集 input に反映。 |
| `headerAlign` | `'left' \| 'center' \| 'right'` | `align` と同じ | 列見出しの水平寄せ(書かなければ `align` に合わせる。見出しだけ変えたい列に書く)。`'right'` は並びを鏡写しにする(並べ替えの矢印とフィルターの印をラベルの左、ホバーで出る grip と ⋮ も左)。`'center'` は文字だけ中央で、印と操作は右(印が出ているときは印を除いた幅の中で中央)。`renderHeader` の中身にも効く(器の `text-align`)。列幅の自動調整の見出しの幅は変わらない。 |
| `valueFormatter` | `(params: CellValueFormatterParams<T>) => string` | — | セル表示値の整形(UI 表示のみ)。`renderCell` 未指定の既定セルが返り値を表示。組み込み `numberFormatter` 等を渡せる。元の値/編集/コピー/ソート/フィルターには影響しない(全体フィルターは `globalFilterMatch`、グループ行の見出しは `groupLabel: 'formatted'` で使える。1.1.0 から)。グループ行の集計値と合計行の値の整形にも使い、そのときは元の行が無いので `row` は `undefined`(型は `T \| undefined`。`row` を読むときは `row?.x` と書く)。 |
| `cellClassName` | `GridSlotProps \| ((ctx: CellStyleContext<T>) => GridSlotProps \| undefined)` | — | セルへ付与する追加 class(条件付きスタイル)。`GridSlotProps` = `string \| { className?, style? }` で、StyleX の `stylex.props(...)` をそのまま返せる(`style` はセルへインライン付与。座標 / 寸法はグリッドが後勝ち)。関数版は値 / 状態に応じて返せる。`ctx` には view の `rowIndex` に加え source 基準の `sourceRowIndex` / `rowKey` が入る(ソート / フィルター ON でも source 行基準のデータと突き合わせ可能。「補助型」節参照)。基底 `.ssg-body-cell` は未レイヤー・特異度 (0,1,0)。確実な上書きは `.ssg-body-cell.my-class` の連結を推奨。 |
| `cellNote` | `(ctx: CellStyleContext<T>) => string \| null \| undefined` | — | セルのメモ(FarPoint SPREAD のセルメモ / Excel のメモ相当)。文字列を返したセルの右上に印(10px の三角。色はトークン `--ssg-note-indicator`)を出し、マウスを乗せるとその文字列をツールチップで表示する(`\n` で改行)。`undefined` / `null` / 空文字(空白だけを含む)なら何も出さない。`ctx` は `cellClassName` の関数版と同じ。入力エラー(`validate` の mark)と同じセルでは、エラーの 6px の赤い三角がメモの三角の上に重なって両方見え、ツールチップは「エラー → 改行 → メモ」の順。描画中のセルだけ評価する(`cellClassName` 関数と同じコスト階級)。CSV / TSV / クリップボードには含めない。`getExportData` は `includeNotes: true` のときだけ `notes` に入れる(1.18.0 から。画面で書いたメモ `cellNotes` と改行でつなぐ)。詳細は「セルのメモ(`cellNote`)」節。 |
| `conditionalFormat` | `GridConditionalFormat<T>` | — | **条件付き書式**。既定セルの描画に、値の「量」/「向き」/「状態」を重ねる。`dataBar`(背景の帯。`min` / `max` 省略時はビュー行 = フィルター / ソート適用後の数値から自動集計、負の値は 0 の軸から左へ。`color` / `negativeColor` / `showValue: false` で帯だけ)/ `colorScale`(セル背景を段階的に染める。`type: 'sequential'`(既定。淡 → 濃)/ `'diverging'`(`mid` を中立色に負側 / 正側を別の色相で。`colors` で色の段を差し替え)/ `chips`(値 → 色味 `'neutral' \| 'info' \| 'good' \| 'warning' \| 'critical'` か `{ tone, label, icon, color }` のマップ、または `ctx` から返す関数。アイコン + ラベルのピル)。複数を同時指定可。表示だけで、エクスポート / コピー / ソート / フィルターには影響しない。色はトークン `--ssg-cf-*`。詳細は「条件付き書式(`conditionalFormat`)」節。 |
| `renderHeader` | `(ctx: HeaderRenderContext<T>) => ReactNode` | — | カスタムヘッダー描画。中に置いたボタン / 入力欄 / リンク等(`button` / `input` / `select` / `textarea` / `a[href]` / `label` / `contenteditable` / `role="button"` 等)を押したときは列の範囲選択を始めない(既定動作も止めないため入力欄にフォーカスが入る)。それ以外の部分を押すと従来どおり列を選択する。細い列(120px 未満)では、ポインタが中のボタン等の上にある間はホバーで出る操作(並べ替えのつまみ / 列メニューの ⋮)を隠し、上に重なった操作ではなく中のボタンが押されるようにする(1.3.0 から。見出しの空いた所では今までどおり出る)。 |
| `filterType` | `'text' \| 'textSet' \| 'number' \| 'numberSet' \| 'date' \| 'dateSet' \| 'select' \| 'set' \| 'custom' \| 'auto'` | — | フィルター UI の種別。`'auto'` は列の値から `numberSet` / `textSet` / `dateSet` を自動判定する opt-in(下記「filterType: 'auto'(自動判定)」節)。`'numberSet'` / `'textSet'` / `'dateSet'` は条件(演算子 + 値)と Set 一覧を 1 つの popover に縦に並べて **AND 結合**する複合フィルター(条件を適用すると Set 候補が連動して絞られる。候補外になった値の選択は破棄せず保持)。numberSet の一覧は数の順(数でない値はその後ろ、空白は最後。`filterOptions` / `getFilterOptions` で渡した候補は渡した順)。numberSet の演算子は 以上 / より大きい / 以下 / 未満 / に等しい / に等しくない / 範囲 / 空白 / 空白でない、textSet は を含む / に等しい / で始まる / で終わる / 空白 / 空白でない(判定は大文字小文字無視)。dateSet は 範囲 / 以降 / 以前 / に等しい / に等しくない / 空白 / 空白でない + 相対プリセット(今日 / 今月 / 過去 30 日。**相対のまま保存され評価のたびに解決**)で、Set 部分は年 / 月 / 日の 3 階層ツリー(親は 3 状態チェック)になる。 |
| `filterOptions` | `readonly GridSelectFilterOption[]` | rows から自動収集 | select / set / numberSet / textSet / dateSet の候補(readonly / `as const` 配列も可)。 |
| `headerFilter` | `false \| GridHeaderFiltersOptions` | — | この列の見出しのフィルター欄(1.17.0 から)。`false` で欄を出さない(空のセル)。`{ operators: true }` / `{ operators: false }` でこの列だけ条件のボタンを出す / 出さない。グリッドの `headerFilters` があるときだけ効く。 |
| `filterConditions` | `1 \| 2` | グリッドの `filterConditions` | この列に置ける条件の数(1.17.0 から)。`2` で 2 つ目の条件を足せる。number / numberSet / textSet / dateSet / text / date の列だけで効く(select / set / custom では効かず、開発時に 1 回警告)。 |
| `dateFilterPresets` | `false \| DateFilterPresetOption[]` | ビルトイン 3 種 | dateSet の相対プリセットチップの構成。`false` / `[]` でチップ行を非表示(オプトアウト)。配列はビルトイン ID(`'today'` / `'thisMonth'` / `'last30days'`)の再利用とカスタム定義 `{ id, label, resolve }` を表示順のまま混在可。詳細は下記「dateSet の相対プリセット(dateFilterPresets)」節。 |
| `filterFn` | `(row: T, filterValue: unknown) => boolean` | — | カスタムフィルター述語。`filterValue` は入力した値そのものではなく、その列のフィルターの記述子(`ColumnFilterValue`)。`filterType: 'custom'` なら `{ kind: 'custom', value: 入力した文字列 }`、ほかの種別ならその種別の形(「列フィルターの wire format」と同じ)。指定するとどの `filterType` でも組み込みの判定より優先する。`filterType: 'custom'` のフィルター画面は文字の入力欄 1 つ(text と同じ画面で、文言も「部分一致で絞り込み」のまま)で、`filterFn` が無ければ部分一致で絞る。 |
| `editor` | `GridColumnEditor<T>` | text 相当 | セルエディタ種別(判別共用体)。`{ type: 'text' \| 'number' \| 'select' \| 'date' \| 'time' \| 'datetime' \| 'checkbox' \| 'custom', ... }`(`time` / `datetime` は 1.11.0 から)。行ごとに変えるときは `editorForRow`。詳細は「セルエディタ」節。 |
| `editorForRow` | `(row: T) => GridColumnEditor<T> \| undefined` | — | 行ごとのエディタ(1.11.0 から)。返したエディタが `editor` に勝ち、`undefined` を返した行は `editor`。行の無い所(列フィルターの `filterType: 'auto'` の推定など)は `editor` を使う。描く途中で呼ばれるので純粋で軽いこと(select の `options` の関数と同じ)。詳細は「行ごとのエディタ」節。 |
| `validate` | `(ctx: CellValidationContext<T>) => CellValidationResult` | — | セル値の検証。`true`=有効 / `false`=無効(既定メッセージ)/ `string`・`{ message }`=無効+メッセージ。**純粋・軽量であること**(描画中の可視セルごとに毎レンダー評価。`cellClassName` 関数と同コスト階級)。number エディタの `min` / `max` / `integer` の検査は `validate` の後(`validate` の NG はそのメッセージ、通した値だけ組み込みの検査)。詳細は「バリデーション」節。 |
| `validationMode` | `'mark' \| 'reject'` | `'mark'` | 検証 NG 時の動作。`'mark'`=値は入るがセルに invalid 表示 / `'reject'`=書き込み自体を拒否。 |
| `parseClipboardValue` | `(raw: string, row: T) => unknown` | editor 既定パーサ | 「文字列 → セル値」のパーサ(貼り付け / クリア / エディタ commit で共通)。**明示指定が常に優先**。未指定で `editor` が number / date / checkbox のときは種別の既定パーサが自動供給されます(「セルエディタ」節の表参照)。number の既定と同じ読み方に通貨記号などを足すときは組み込みの `numberParser({ strip })`(1.1.0 から。「貼り付けで読めない値」節)。 |
| `formatClipboardValue` | `(value: unknown, row: T) => string` | — | コピー時のフォーマッタ(CSV / TSV と `getExportData` の `text` も同じ)。未指定で select エディタの `clipboard: 'label'` の列は候補の label(1.1.0 から)。 |

### filterType: 'auto'(自動判定)

`filterType: 'auto'` を指定すると、列の値から実効種別(`numberSet` / `textSet` / `dateSet`)を自動判定します。**明示的な opt-in のみ**で、`filterType` 未指定の列は従来どおり「フィルターなし」です(既定は変わりません)。

- **判定タイミング**: その列の popover を**初回に開いた時点で 1 回だけ**判定し、以後その列では固定します(行の追加 / 編集で種別が揺れると、適用済みフィルター記述子と UI が食い違うため)。判定材料が無かった場合(まだ行が空 等)は確定させず、次回オープン時に再判定します。見出しのフィルター欄(`headerFilters`)があるときは、欄を初めて描くときに判定し、フィルター画面と同じ結果を使います(材料が無ければ文字の欄で描き、行が来たら判定し直す。1.17.0 から)。
- **優先順位**: ①適用済みフィルター記述子の `kind`(`applyState` 復元で先に値が載っているケース)→ ②前回の判定結果 → ③`editor` 種別のヒント(`{ type: 'number' }` → numberSet / `{ type: 'date' }` → dateSet。値を見ないため確実・高速)→ ④値のサンプリング。
- **サンプリング**: 先頭から**空白セルを除いた最大 1,000 件**(走査は最大 20,000 行で打ち切り)。**厳格判定**で、全サンプルが日付として解釈できれば `dateSet`、全て数値として解釈できれば `numberSet`、1 件でも外れれば `textSet`(安全側)。
- **判定基準は値の型ではなく「解釈できるか」**: DB 型が文字列でも `'1234'` は数値とみなし `numberSet` になります(フィルター判定側の数値化規則と一貫)。ただし**先頭ゼロの値(`'0001'` のような品番コード・郵便番号)は数値とみなしません**(Excel と同じ扱い)。`boolean` / オブジェクトも数値扱いしません。
- **serverSide**: クライアントが全行を持たないため値からの推定はしません。`editor` ヒントがあればそれで確定し、無ければ `'text'`(条件のみの部分一致フィルター)へフォールバックします。auto を使う場合は `editor` 種別の指定を推奨します。

### dateSet の相対プリセット(dateFilterPresets)

`filterType: 'dateSet'` の popover に出る相対プリセットチップ(既定: 今日 / 今月 / 過去 30 日)は、列オプション `dateFilterPresets` で列ごとに構成できます。

```tsx
// ① 非表示(オプトアウト): チップ行そのものを出さない
{ key: 'updatedAt', filterType: 'dateSet', dateFilterPresets: false }

// ② カスタム構成: ビルトイン ID の再利用とカスタム定義を表示順のまま混在できる
{
  key: 'updatedAt',
  filterType: 'dateSet',
  dateFilterPresets: [
    'today',                       // ビルトイン ID(ラベルは既定の「今日」)
    {
      id: 'thisWeek',              // 保存されるのはこの id(相対のまま)
      label: '今週',
      resolve: (now) => {          // 評価のたびに呼ばれ、絶対範囲へ解決される
        const day = now.getDay();
        const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((day + 6) % 7));
        return { from: monday, to: now };  // 'YYYY-MM-DD' 文字列 or Date(両端含む)
      },
    },
  ],
}
```

- **意味論はビルトインと同じ「相対保存」**: フィルター値には `{ mode: 'preset', preset: id }` だけが保存され、評価(フィルター再計算)のたびに `resolve(now)` で絶対範囲へ解決されます。`getState()` の状態を翌日復元すると範囲が追従し、**グリッドを開いたまま日付が変わったときも自動で解決し直します**(相対プリセットが掛かっている間だけ深夜 0 時を見張り、スリープ明け等でタイマーが遅れたときはタブが前面に戻った時点で確かめ直す。解決した範囲が変わる日だけ絞り込み直し、serverSide はブロックを取り直す。「今月」なら月が変わるときだけ。列フィルターのポップアップを開いたままでも、値の木と「一致 N 件」が新しい日に移る = 1.3.0 から)。見張りのタイマーは最大 1 時間ごとに張り直すため、テストで偽のタイマーを使うときは `runAllTimers` ではなく `advanceTimersByTime` 等で進める。
- `resolve` の返り値は `{ from?, to? }`(両端含む)。**片側のみなら 以降 / 以前**として、`from > to` は自動で入れ替えて評価されます。両方省略は「条件なし」です。 判定は日単位です(`Date` を返しても時刻は捨て、その日付として比べる)。「過去 1 時間」のような時刻の範囲は作れないので、時刻で絞るときは `filterType: 'custom'` + `filterFn` を使います。
- **列定義から消えた ID の保存値は「条件なし」として評価**されます(全行非表示になる事故を避ける安全側)。要約表示は 構成ラベル → ビルトイン既定ラベル → 生 ID の順でフォールバックします。
- **serverSide**: カスタム ID も `{ mode: 'preset', preset: id }` のまま dataSource へ渡ります。解釈(id → WHERE 句)はサーバ側の責務です(「サーバーサイド行モデル」節参照)。

### dateSet の日付入力(既定 UI)

dateSet フィルター条件の日付入力は、ネイティブの `<input type="date">` ではなく**内製の日付フィールド**です(ブラウザごとに見た目と操作が違う問題を避けるため)。

- **自由入力**: `2026/7/1` / `2026-07-01` / `2026.7.1` / `2026年7月1日` / 全角の数字と記号(`２０２６／７／１`)など、セルの date エディタに打つときと同じ書き方を受け付け(1.3.0 から。それまでは `/` と `-` の形だけ)、Enter / blur で `'YYYY-MM-DD'` へ正規化して確定します。解釈できない入力は赤枠(`aria-invalid`)のまま確定しません(適用済みの条件は保持)。
- **カレンダー**: フィールド右のボタンで開閉。タイトルクリックで 日 → 月一覧 → 年一覧 とドリルアップし、年 / 月を選ぶと下の段へ戻ります(12 年 / ページ)。月・年ビューのフッターには選択せずに 1 段戻れる「← 戻る」も出ます。今日は枠線・選択日は塗り表示。フッターに「今日」「クリア」。日を選ぶと即確定して閉じます。
- **Escape**: カレンダー表示中はカレンダーだけを閉じ、非表示なら popover を閉じます(従来挙動の踏襲)。
- ダークテーマ / compact 密度のトークンへ追従します。カレンダーは popover 内に描画されるため、外側クリックの判定や、画面からはみ出さない位置への調整に影響しません。
- セルエディタ `editor: { type: 'date' }` は従来どおりネイティブ input です(スコープ外)。
- **セル値の日付の解釈**(フィルター / 候補 / 条件付き書式で共通): `Date` インスタンスはブラウザの**ローカル時刻**の年月日、文字列は先頭の `YYYY-MM-DD` / `YYYY/M/D` 部分をそのまま使います(後ろの時刻 / タイムゾーン表記は見ません)。`new Date('2026-07-01')` は UTC 0 時の値のため、UTC より遅れたタイムゾーン(米国など)ではローカルの年月日が前日(`2026-06-30`)になります。サーバーから日付だけを受け取る場合は、`Date` に変換せず文字列のまま `rows` に入れるのが確実です。

### 日付入力の差し替え(renderFilterDateInput)

dateSet フィルター条件の日付入力(既定は上記の内製フィールド)を、利用側の UI ライブラリのピッカーへ差し替えるグリッドレベルのスロットです。対象は**フィルター popover の条件欄のみ**(セルエディタ `editor: { type: 'date' }` は対象外)。

```ts
type FilterDateInputContext = {
  value: string;                                   // 'YYYY-MM-DD' か ''(未入力)
  onChange: (value: string | Date | null) => void; // Date / null(クリア)/ 表記ゆれ文字列も可(内部で正規化)
  ariaLabel: string;                               // '開始日' / '終了日' / '条件の日付'
  slot: 'single' | 'from' | 'to';                  // 範囲の from/to か単一値か
  columnKey: string;                               // 列ごとの出し分けに
};
```

**Mantine(@mantine/dates)の例**:

```tsx
import { DatePickerInput } from '@mantine/dates';

<SpreadsheetGrid
  renderFilterDateInput={({ value, onChange, ariaLabel }) => (
    <DatePickerInput
      aria-label={ariaLabel}
      value={value || null}                    // v7 は Date 型のため new Date(`${value}T00:00:00`)
      onChange={onChange}                      // string | Date | null をそのまま渡せる
      valueFormat="YYYY/MM/DD"
      size="xs"
      clearable
      popoverProps={{ withinPortal: false }}   // ★ popover 内に描画(下記の外側クリック対策)
      style={{ flex: 1, minWidth: 0 }}
    />
  )}
/>
```

**HeroUI の例**(バージョンにより prop 名は調整):

```tsx
import { DatePicker } from '@heroui/react';
import { parseDate } from '@internationalized/date';

renderFilterDateInput={({ value, onChange, ariaLabel }) => (
  <DatePicker
    aria-label={ariaLabel}
    value={value ? parseDate(value) : null}
    onChange={(date) => onChange(date ? date.toString() : null)}  // CalendarDate → 'YYYY-MM-DD'
    size="sm"
  />
)}
```

**汎用(Tailwind 等で自作)の例**:

```tsx
renderFilterDateInput={({ value, onChange, ariaLabel }) => (
  <input
    type="date"
    aria-label={ariaLabel}
    value={value}
    onChange={(event) => onChange(event.target.value)}
    className="my-date-input"
  />
)}
```

**外側クリック対策(重要)**: フィルター popover は「外側 pointerdown で閉じる」ため、ピッカーのカレンダーが body 直下ポータルに出ると、カレンダー操作で popover が閉じてしまいます。対策はどちらか:

1. **ポータルを無効化して popover 内に描画**(推奨): Mantine は `popoverProps={{ withinPortal: false }}` 等。高さの変化は popover の実測リサイズ対応が自動処理します。
2. **keep-open 属性でオプトアウト**: ポップアップ要素(またはその祖先)に `data-ssg-filter-keep-open` 属性を付与すると、その内側の pointerdown では popover を閉じません(多くのライブラリはポップアップへ `data-*` を渡せます)。

その他の注意:

- 値は常に `'YYYY-MM-DD'` / `''` に正規化されて draft に入ります(`Date` / `'2026/7/1'` 等も可。解釈できない値はクリア扱い)。
- 値を変更するとプリセットチップの選択は解除されます(ネイティブ UI と同じ規則)。
- Enter 適用 / Escape クローズのキーボード配線はネイティブ input 専用です。スロット側のキー操作はコンポーネントの責務になります(dateSet は即時適用のため、通常は配線不要)。

### 見出しのフィルター欄(`headerFilters`)

`headerFilters` で列見出しの下に 1 段足し、列ごとにフィルターの欄を置きます(1.17.0 から)。欄は列フィルターの状態をそのまま読み書きするので、フィルター画面・チップ・`applyState`・`onFiltersChange`・serverSide の `query` とそろいます。欄が出るのは `filterType` のある列だけです(無い列と、列の `headerFilter: false` の列は空のセル)。`/lite` では `headerFiltersFeature` と `filteringFeature` を足します(`standardFeatures` には入っていない)。

```tsx
const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 200, filterType: 'text' },
  { key: 'price', title: '単価', width: 120, filterType: 'numberSet', editor: { type: 'number' } },
  { key: 'arrival', title: '入荷日', width: 140, filterType: 'dateSet' },
  { key: 'status', title: '状態', width: 120, filterType: 'set' },
  // この列だけ条件のボタンを出す
  { key: 'code', title: '品番', width: 120, filterType: 'textSet', headerFilter: { operators: true } },
];

<SpreadsheetGrid rows={rows} columns={columns} headerFilters onRowsChange={setRows} />
```

| 列のフィルター | 欄 |
| --- | --- |
| `text` / `textSet` / `date` / `custom` | 打った文字を含む行(大文字と小文字は区別しない)。`date` は今までどおり文字の部分一致。`custom` は `{ kind: 'custom', value: 打った文字 }` を書く(列の `filterFn` が読む) |
| `number` / `numberSet` | 式。`1000`(等しい)・`>1000` / `>=` / `<` / `<=`・`!=1000`(`<>` も)・`10..20`(両端を含む範囲。`〜` / `~` も。`10..` は 10 以上)。全角の数字・記号(`≧` / `≦` / `≠` も)・3 桁区切り・先頭の通貨の記号(`$` / `¥` / `￥` / `€` / `£`)と末尾の「円」も読む |
| `dateSet` | 式。`2026-12-01`(等しい)・`>=` / `<=`・`!=`・`2026-12-01..2026-12-31`(範囲は `..` か `〜` / `~`)。日付は日付のエディタと同じ書き方(`12/5` / `20261205` / `12月5日` など。年が無ければ今年)も読むが、欄の全体が 1 つの日付の形のときだけ(`12/1-12/31` は読めない式)。`>` / `<` は読まない(日付の条件に無いため)。カレンダーは出さない(フィルター画面で選ぶ) |
| `select` / `set` | 欄ではなく、選んだ値(「すべて」/ 選んだ名前(1 つだけ選んだら set もその名前)/ 「3 件」)を出すボタン。押すとその列のフィルター画面を開き、もう一度押すと閉じる。`Delete` / `Backspace` で条件を外す |
| `'auto'` | 見出しの欄を初めて描くときに推定した種類の欄(「filterType: 'auto'(自動判定)」節) |

| 場面 | 動き |
| --- | --- |
| 適用 | 打ち終えて 300ms 後か `Enter` で絞る(IME の変換中は確定するまで待つ)。空にすると列の条件を外す。複合(`numberSet` / `textSet` / `dateSet`)の列は条件だけを書き、フィルター画面で選んだ値は残す(条件が無く選んだ値だけのときは、欄にその要約を薄く出す) |
| 読めない式 | 適用しない(前の条件のまま)。欄に赤い枠(`aria-invalid`)と書き方の例を出す(欄にフォーカスがある間はツールチップですぐ出し、`aria-describedby` でも読ませる)。欄を離れると前の条件の書き方に戻る |
| 欄で表せない条件 | 2 つ目の条件・日付のプリセット(「今月」など)・条件のボタンの無い欄の「含む」以外の条件(空白 / 空白でない を含む)は、チップと同じ文の読み取り専用の要約にする。押すとその列のフィルター画面を開き(もう一度押すと閉じる)、× か `Delete` / `Backspace` で列の条件を外す |
| 書き直し | 欄を離れると条件の書き方に直す(`＞＝１，０００` は `>=1000`)。フィルター画面・チップの ×・`applyState` で条件が変わると欄も変わる(その列の打ちかけは捨てる。IME の変換中は残す。ほかの列の打ちかけは残す)。欄を押すと、開いているフィルター画面を閉じる |
| 条件のボタン | `headerFilters={{ operators: true }}`(列ごとには列の `headerFilter`)で欄の左に条件のボタンを出す。数は 以上 / より大きい / 以下 / 未満 / 等しい / 等しくない / 範囲 / 空白 / 空白でない、文字は 含む / 等しい / で始まる / で終わる / 空白 / 空白でない、日付は 等しい / 等しくない / 以降 / 以前 / 範囲 / 空白 / 空白でない(何も無い欄は、数と日付が「等しい」、文字が「含む」)。欄には値だけを打つ(範囲は `10..20`)。記号や範囲を打つと(`>1000`・`10..20`)ボタンもその条件に替わり、ボタンを替えると打った記号を外して値だけを使う。select / set / custom の列には出さない |
| キー | 欄はタブの順に入らない(グリッドの `Tab` の止まりは 1 つのまま)。表の 1 行目で `↑` を押すと同じ列の欄へ移る(欄を押しても入れる)。欄の中では `Enter` = すぐ適用して欄に留まる、`Esc` = まだ適用していない打ちかけを捨てて表へ(適用した条件とアクティブセルはそのまま)、`↓` = 表の 1 行目の同じ列へ、`Tab` / `Shift+Tab` = 次 / 前の欄(条件のボタンも止まり。欄の無い列は飛ばす。最後の欄の `Tab` は表の 1 行目の最初の列へ、最初の欄の `Shift+Tab` は表へ)、`Alt+↓` = その列のフィルター画面、要約と選ぶ型のボタンの `Delete` / `Backspace` = 条件を外す。絞り込みで行が 0 件のときは、表の `↑` で最後にいた欄へ戻る。欄の中のキー・貼り付け・コピーは表に効かない |
| 見た目と読み上げ | 条件の掛かった欄はアクセント色の枠。段は `role="row"`、欄のセルは `role="gridcell"` で、表の行の `aria-rowindex` は 1 つ後ろへずれる。欄の読み上げの名前は「品名 のフィルター」(`localeText` の `headerFilterLabel`)。狭い列(100px 以下)では条件のボタンを細くし、× は欄に乗せたときかフォーカスのある間だけ出す |
| 高さと固定 | 段の高さは `headerFilterHeight`(既定は列見出しの行と同じ)。列見出しと一緒に上に留まり、固定列・列のグループ・列の幅と並びの変更・横のスクロールに付いていく |
| 効かないとき | `enableColumnFilter={false}` の表には段を出さない(開発時に 1 回警告)。`/lite` で `filteringFeature` が無いときも出さない |

公開の CSS は段の `.ssg-header-filter-row`、欄のセルの `.ssg-header-filter-cell`(`data-ssg-header-filter-key` に列のキー、条件が掛かっていれば `data-ssg-filter-active`)、入力欄の `.ssg-header-filter-input`(読めない式で `.ssg-header-filter-input--invalid`)、要約と選ぶ型のボタンの `.ssg-header-filter-summary`、条件のボタンの `.ssg-header-filter-operator`。

### 2 つの条件(`filterConditions`)

`filterConditions={2}`(列ごとには列の `filterConditions`)で、フィルター画面の条件の下に「＋ 条件を追加」を出し、1 つの列に 2 つ目の条件を足せます(1.17.0 から)。2 つの条件は「かつ(AND)」か「または(OR)」でつなぎます。

```tsx
<SpreadsheetGrid
  rows={rows}
  columns={[
    { key: 'price', title: '単価', filterType: 'numberSet' },   // 1000 未満 または 50000 以上
    { key: 'name', title: '品名', filterType: 'text', filterConditions: 1 }, // この列は 1 つだけ
  ]}
  filterConditions={2}
  onRowsChange={setRows}
/>
```

- **効く列**: `number` / `numberSet` / `textSet` / `dateSet` / `text` / `date`。`select` / `set` / `custom` の列では効かない(書くと開発時に 1 回警告)。text / date の列は条件の種類(含む / 等しい / で始まる / で終わる / 空白 / 空白でない)も選べる(`filterConditions` が 1 の列でも、2 つ目のある条件や「含む」以外の条件を `applyState` で入れたときは選べる形で開く)。
- **判定**: 「(1 つ目 かつ / または 2 つ目) かつ 選んだ値」。つなぎの既定は「かつ」。2 つ目が空なら保存しない(1 つ目だけの条件)。1 つ目を空にして 2 つ目だけ書くと、2 つ目が 1 つ目になる。
- **要約**: チップとツールパネルは「1000 未満 または 50000 以上」とつなぐ(`localeText` の `conditionAnd` / `conditionOr`)。選んだ値もある列の「または」だけ括弧で括る(「(1000 未満 または 50000 以上) かつ 3 件を選択」)。
- **記述子**: 2 つ目は記述子の `second: { join: 'and' | 'or'; condition }`(`condition` は 1 つ目と同じ形)、text / date の条件の種類は `mode`(省くと「含む」)。1 つ目だけの条件は 1.16 までと同じ形のまま(serverSide のサーバーは「serverSide モード(SSRM)」節の wire format を参照)。
- **見出しのフィルター欄**: 2 つ目のある列の欄は読み取り専用の要約になり、押すとフィルター画面を開く。
- **ことばで絞り込み(`/ai`)**: 2 つ目のある列と、text / date の「含む」以外の条件の列は、AI のバーでは変えない(今の条件は残し、AI が変えようとしたらバーに「この列の条件はフィルター画面で変えてください」)。

### 値フォーマッタ(UI 表示)

`valueFormatter` はセルの**表示文字列だけ**を変えます(元の値・編集・コピー・ソート・フィルターは生値のまま)。組み込みのファクトリ(下の `numberFormatter` など)はパッケージの入口から import します。利用側も同じ契約(`CellValueFormatter<T>`)で自作できます(日付 / ％ / 通貨など)。

- `numberFormatter(options?)` — 数値を 3 桁区切りで整形。既定は**元の精度を保持**(小数桁を勝手に丸めない)。`minimumFractionDigits` / `maximumFractionDigits` で固定桁、`useGrouping: false` で区切り無効、`locale` 指定可。`null` / `undefined` / `''` は `emptyText`(既定 `''`)、数値化できない値は原値の文字列をそのまま表示。型引数なしで作ったもの(`const amount = numberFormatter()`)は、行の型の違う列やグリッドでも使い回せる。返す関数の型は `(params: { readonly value: unknown; readonly [key: string]: unknown }) => string`(1.3.0 から。どの列の `valueFormatter` にも渡せ、ライブラリが結果を推論のまま export しても d.ts に core の型の名前が要らない)。

使用例:

```ts
import { numberFormatter } from '@ishibashi0112/spreadsheet-grid';

const columns = [
  { key: 'amount', title: '金額', width: 140, align: 'right', valueFormatter: numberFormatter() },
];
```

### 貼り付けで読めない値(`numberParser` / `onPasteSkipped`)

Excel の通貨書式のセル(「¥12,000」「12,000円」「(1,200)」)は、number 列の既定のパーサでは数値として読めません。読めない文字は文字のまま入ります。number エディタの `min` / `max` / `integer` / `strict`(1.2.0)か列の `validate` があれば、`validationMode: 'mark'`(既定)の列では印が付き、`'reject'` の列では書きません(どれも無い列では印も付かずにそのまま入ります)。1.1.0 から、次の 2 つで扱えます。

- **`numberParser(options?)`** — number エディタの既定のパーサと同じ読み方(空・空白だけは `null`、全角の数字・符号・小数点と 3 桁区切りも読む、読めない文字は元の文字のまま)の「文字列 → 数値」のパーサを作ります。列の `parseClipboardValue` に渡します(貼り付け / Delete / エディタの確定で共通)。`strip` に先に外す文字(通貨記号や単位)、`negativeParentheses: true` でかっこの数(`(1,200)` / `（1,200）`)を負の数として読みます。
- **`onPasteSkipped`** — 貼り付けで書かなかったセル(編集できないセルと、`'reject'` の列で検査に通らない値)を、1 回の貼り付けで 1 回知らせます。トーストで件数を出す、メッセージを並べる、などに使います。

```tsx
import { SpreadsheetGrid, numberParser } from '@ishibashi0112/spreadsheet-grid';

const columns: GridColumn<Expense>[] = [
  {
    key: 'amount',
    title: '金額',
    width: 120,
    align: 'right',
    editable: true,
    editor: { type: 'number', min: 0 },
    validationMode: 'reject',
    parseClipboardValue: numberParser({ strip: ['¥', '￥', '円'], negativeParentheses: true }),
  },
];

<SpreadsheetGrid
  columns={columns}
  onPasteSkipped={({ cells }) => {
    toast(`${cells.length} 個のセルは書きませんでした`); // cells[i].reason: 'readOnly' | 'invalid'、message は検査のメッセージ
  }}
  ...
/>;
```

- `numberParser` は `numberFormatter` と同じく型引数なしで使い回せます(`(raw: string) => unknown`)。
- `onPasteSkipped` の `cells` は貼り付けた文字の順(行ごとに左から)です。`rowIndex` はビュー行(フィルター / ソート後の位置)、`rowKey` は `rowKeyGetter` の値です。serverSide(`dataSource`)では、読み込み済みの行のセルを知らせます(書いたセルは `updateRows` へ)。フィルハンドル・`Delete` で書かなかったセルは入りません。
- 編集できないセルへ貼った空の文字(Excel の範囲の空のセル)は `cells` に入れません(1.3.0 から)。書けるセルが 1 つも無い貼り付けは `onRowsChange` を呼ばず、元に戻すにも積みません(表の末尾へ行 / 列も足さない。足さなかった行 / 列のセルは表の外なので `cells` にも入らない)。

### セルエディタ(editor)

`column.editor` で列のエディタ種別を指定します(未指定 = `text`)。判別共用体 `GridColumnEditor<T>` で、種別ごとの付随オプションは型で強制されます。編集可否は従来どおり `editable` / `readOnly` / `canEditCell` で判定されます(`editor` は種別のみ)。

| type | UI / 操作 | オプション | 既定パーサ(`parseClipboardValue` 未指定時) |
| --- | --- | --- | --- |
| `'text'` | 従来のテキスト input(既定)。`multiline: true` で複数行の入力欄(textarea。中身に合わせて下へ伸び、表の見える範囲の下端で止まって中でスクロール。行の間隔、1 行目の位置と折り返し = 列の `wordBreak` / `lineBreak` はセルと同じ) | `multiline` / `enterKey`(`multiline` のときの `Enter`。`'commit'`(既定。Excel と同じ)= `Enter` で確定、`Alt+Enter` と `Ctrl` / `⌘+Enter` で改行 / `'newline'`(メモ帳やチャットに近い)= `Enter`(`Shift` / `Alt` 付きも)で改行、`Ctrl` / `⌘+Enter` で確定。スマートフォンのソフトキーボードでは `Alt` / `Ctrl` を押せないので、モバイルで改行させたい列は `'newline'`(確定はフォーカスアウト)) | パススルー(生文字列のまま) |
| `'number'` | `<input type="number">`(スピナー / ↑↓ステップ / 不正文字抑止)。セルを選んで `-` / `+` / `.` から打ち始めたときは、その文字を消さないよう文字の入力欄(`inputmode="decimal"`)で開き、確定した文字列を列のパーサで数値に直す(`-5`→`-5`、`.5`→`0.5`、`-` だけなら空。数値として読めない文字列は貼り付けと同じくそのまま)。英字など数値にならない文字から打ち始めたとき・数値でない文字列の値を開いたときも文字の入力欄で開き、その文字をそのまま見せる。数値の文字列の値(`'1,234'` / `'１２'`)は半角の数値(`1234` / `12`)で開く | `min` / `max` / `step` / `integer`(`min` / `max` / `integer` は値の検査にも使う。「バリデーション」節)/ `strict`(`true` で数値として読めない値に印。1.2.0) | `''`・空白だけ→`null` / 有限数値文字列→`number`(全角の数字・符号・小数点と 3 桁区切りも読む: `'１，２３４'`→`1234`、`'ー５'`→`-5`)/ 非数値→生文字列のまま(mark が拾う) |
| `'select'` | 候補ドロップダウン(表の外のポータル。`popupContainer`)。↑↓=ハイライト移動 / Enter=確定(下へ)/ Tab=確定(左右へ)/ クリック=確定 / 印字キー=label 前方一致のタイプアヘッド(約 700ms でリセット)/ IME で確定した文字(日本語の名前など)= その文字で始まる候補、無ければ含む候補へ(1.0.2)。`search: true` の列は打って絞り込む(セルが入力欄になり、下に候補の一覧。1.7.0 から。「検索できる選択エディタ」節) | `options: readonly GridSelectEditorOption[] \| (row) => readonly GridSelectEditorOption[]`(静的 or 行依存。関数はレンダー中に呼ばれるため純粋であること。readonly / `as const` の配列も可。1.3.0 から)/ `clipboard: 'value' \| 'label'`(既定 `'value'`。`'label'` でコピー・CSV は label、貼り付けた label は value へ。1.1.0)/ `search` / `allowFreeText` / `loadOptions` / `fillRow`(1.7.0 から。「検索できる選択エディタ」節)/ `multiple`(`true` で候補をいくつでも選べる。値は `string[]`。1.11.0 から。「複数選択」節) | パススルー(`option.value` は string。型変換したい場合は `parseClipboardValue` を併用)。`clipboard: 'label'` なら、貼り付けた文字が候補の label(前後の空白は外して比べる)ならその value、value ならそのまま、どちらでもなければ生文字列のまま(label を先に見る。今の値の label と同じ文字なら今の値のまま = 1.7.0 から。エディタで選んだ候補は読み替えずにその value を書く) |
| `'date'` | ネイティブ `<input type="date">`(`picker: 'calendar'` でセルが文字の入力欄になり下にカレンダー。1.11.0 から。「時刻・日時・カレンダーの日付のエディタ」節)。ドラフトは `'YYYY-MM-DD' \| ''`。入力欄は中身(年 / 月 / 日)より狭くせず、細い列ではセルからはみ出して開く。セルを選んで文字から打ち始めたときは、その文字を消さないよう文字の入力欄で開き、確定するときに日付として読む(`2026/3/15`・`2026-03-15` など。読み方は既定パーサに、全角の数字・記号と「2026年3月15日」の書き方を足したもの。貼り付けではこれらを読まない)。読めなければ「日付で入力してください」を出して編集を続ける(フォーカスが外れたら取り消し。1.0.2) | `strict`(`true` で日付として読めない値に印。1.2.0。「バリデーション」節)/ `picker: 'native' \| 'calendar'`(既定 `'native'`。1.11.0) | `''`→`null` / 解釈可能→`'YYYY-MM-DD'` へ正規化(数字の日付は年 / 月 / 日と、年が後ろの月 / 日 / 年 = 「4/11/2026」は 4 月 11 日。日 / 月 / 年としては読まない)/ 解釈不可→生文字列のまま(数字だけの文字列 = Excel の日付のシリアル値「45678」や「5」と、年が 4 桁にならない文字列、年の無い文字列(「11/2」「Nov 1」)、ありえない日付(「2026/2/30」)も解釈不可。翌月へ繰り越さない) |
| `'time'` | 文字の入力欄(1.11.0 から)。値は `'HH:mm'`(24 時間・秒なし)。`930`・`9:30`・`9`(9:00)・`9時30分`・`午後3時`・`3pm`・全角の数字を読む。`↑` / `↓` で `step` 分ずつ(`step` の刻みへそろえる。`↑` が後)。`picker: 'list'` で下に `step` 分ごとの時刻の一覧(一覧のときの `↓` は一覧の下 = 後)。「時刻・日時・カレンダーの日付のエディタ」節 | `step`(既定 15 分)/ `picker: 'list'` / `strict`(`true` で時刻として読めない値に印) | `''`・空白だけ→`null` / 時刻として読める→`'HH:mm'`(`9:30`・`09:30:00`(秒は 0 だけ)・`9:30 PM`・`9時30分`・全角)/ 読めない→生文字列のまま(数字だけの「930」は貼り付けでは読まない) |
| `'datetime'` | 文字の入力欄と下にカレンダー(1.11.0 から)。値は `'YYYY-MM-DDTHH:mm'`(タイムゾーンなし・秒なし)、セル・コピー・CSV の文字は `'YYYY-MM-DD HH:mm'`(`valueFormatter` が無いとき)。日付だけ打つと `defaultTime`、時刻だけ打つとセルの日付(空なら今日)のその時刻。`timeInput: true` でカレンダーの下に時刻の入力欄。「時刻・日時・カレンダーの日付のエディタ」節 | `defaultTime`(既定 `'00:00'`)/ `timeInput` / `step`(時刻の入力欄の `↑` / `↓`。既定 15 分)/ `strict` | `''`・空白だけ→`null` / 日時として読める→`'YYYY-MM-DDTHH:mm'`(日付と時刻は `T` か空白でつなぐ。日付だけなら `defaultTime`)/ 読めない→生文字列のまま(タイムゾーン付き「…Z」「…+09:00」も読まない) |
| `'checkbox'` | **直接トグル**(編集セッションなし)。チェックボックスそのものを押すか、アクティブセルで Space を押すと即トグル(セルのチェックボックスの外を押したときはアクティブセルになるだけ。ダブルクリックでも切り替わらない)。Enter / F2 / ダブルクリックではエディタが開かない | `checkedValue`(既定 `true`)/ `uncheckedValue`(既定 `false`)。checked 判定は `Object.is(value, checkedValue)` のみ | `''`→unchecked / checked・unchecked の文字列表現→対応値 / `'true'`・`'1'`→checked / その他→unchecked |
| `'custom'` | `render(ctx)` の返り値を編集オーバーレイ内に描画。**フォーカス管理・キーバインドは利用側の責務**(開いたままグリッドの中の別のセル・行番号・列見出し・見出しの角・行の掴み手・展開トグル・表の余白を押すと、グリッドが編集を終えてエディタを閉じる。編集していたセルの中でエディタが覆っていない所を押したときは閉じない。打った値を残すには入力欄の `onBlur` で `ctx.commit(value)` を呼ぶ。サーバーの検査を待ってから呼んでも、閉じた後に編集していたセルへ書く(その前に同じセルをまた開いて編集しているときとグリッドを外した後は書かない。検査で reject する値は書かず `{ status: 'rejected' }` を返す)。呼ばなければ打ちかけは書かない。1.4.0 まではエディタが開いたまま残り、別のセルをダブルクリックするまでグリッドのキー操作が効かなかった) | `render: (ctx: CellEditorContext<T>) => ReactNode`, `imeDirectInput?: boolean`(グリッドの `imeDirectInput` が有効なとき、IME で確定した文字を `ctx.initialText` に入れて開く。既定 `false`。1.2.0 から) | パススルー |

注意点:

- **既定パーサはエディタ commit / 貼り付け / Delete クリアで共通**に効きます(例: number 列は Delete クリアで `null` になる)。明示の `parseClipboardValue` が常に優先です。
- **number の `min` / `max` / `integer`(`true` で整数だけ)は値の検査にも使います**(`validate` を書かなくても、範囲外や小数のセルに印が付く / `'reject'` なら書き込まない)。`step` は ↑↓ キーとスピナーの刻みだけで、検査には使いません。詳細は「バリデーション」節の「数値の組み込みの検査」。
- **改行を含む値の列は `editor: { type: 'text', multiline: true }` にします**。1 行の入力欄(既定)はブラウザが改行を消すので、改行を含む値を開いて確定すると改行が無くなります(値を変えずに確定したときは書き込まないので、開いて閉じるだけなら消えない)。表示は `autoHeight` の列なら改行どおり、それ以外の列は 1 行に並びます。
- **値と表示名が別の select 列は `clipboard: 'label'`**(1.1.0 から): Excel から表示名(「交通費」)を貼り付けると値(`'transport'`)が入り、コピーと CSV は表示名で出ます。セルの表示名は今までどおり `valueFormatter` で出します。「値と表示名が別の列」節。
- **select の blur は cancel**(値不変)です。text / number / date の blur = 確定と非対称ですが、select は「選択 = 即確定」でドラフト概念がないためです。`allowFreeText: true` の列だけは、打った文字を確定します(text エディタと同じ。打っていなければ取り消し)。
- **date の Tab はグリッド流(確定 + 移動)**です。ピッカー内のセグメント移動は ← → 矢印で行えます。
- **checkbox のダブルクリックは click 2 回**(トグル往復)として扱われます(Excel / AG Grid と同様)。`renderCell` 指定時はそちらが優先され、組み込みチェックボックスセルは描画されません。
- **custom の `ctx.commit(value)`** は、`value` が string なら列パーサ(`parseClipboardValue` ?? editor 既定)を通し、**非 string ならパースをバイパスしてドメイン値をそのまま書き込みます**。`ctx` には `row` / `rowIndex`(ビュー行)/ `sourceRowIndex`・`rowKey`(source 基準)/ `colIndex` / `column` / `value`(編集開始時の生値)/ `initialText`(文字のキーで打ち始めたときはそのキー、エディタの定義に `imeDirectInput: true` があれば IME で確定した文字。それ以外 = ダブルクリック / `Enter` / `F2` / `startEditing()` で開いたときは `String(value ?? '')`。打ち始めたかどうかで分けたいとき(検索欄を空で開くなど)は `ctx.initialText !== String(ctx.value ?? '')` で見分ける)/ `align` / `commit` / `cancel` が入ります。`commit` の返り値(`EditorCommitResult`)で reject 列の検証結果を受け取れます(無視しても安全)。`commit(value, direction)` の第 2 引数(`'down' | 'up' | 'right' | 'left'`)で確定後のアクティブセル移動を指定できます(省略時は移動しない。`editorEnterMove` prop は custom エディタには効かないため、Enter で下へ進めたい場合は `'down'` を明示)。編集が終わった後(確定 / 取消 / 別のセルの編集が始まった後)に呼んだ前の編集の `ctx.commit` / `ctx.cancel` は何もしない(`ctx.commit` は `{ status: 'noop' }` を返す)。非同期の検査の後で確定する作りでも、遅れて届いた値が別のセルへ書かれることはない。同じ編集が続いている間は `render(ctx)` の部品を作り直さない(1.3.0 から。グループの先頭の行の編集中に上のグループへ行が足され、編集中の位置が一瞬グループ行を指すときも。1.2.x までは作り直して打ちかけが消えた)。
- **custom の枠**: `render(ctx)` の返り値は、編集中のセルと同じ位置・大きさの枠(`.ssg-cell-editor`。`position: absolute`)の中に描く。枠は透明なので、返す要素の根に `width: 100%; height: 100%; box-sizing: border-box` と背景色(`var(--ssg-cell-bg)` など)を付ける(付けないと内容の高さにしかならず、下のセルの文字が透ける)。デザインシステムの入力部品は、外側の要素だけでなく内側の入力欄にも高さを渡す(Mantine なら `styles={{ wrapper: { height: '100%' }, input: { height: '100%', minHeight: 0 } }}`)。枠より少し大きい部品(星のピッカーなど)ははみ出して描いてよいが、枠はスクロール領域の中にあるので、領域の端で切れ、下端に固定した合計行(`totalRow`)の下に隠れる。候補の一覧のように表の外まで伸びる部品は、`createPortal(…, document.body)` + `position: fixed`(セルの `getBoundingClientRect()` から位置を決める)で描く。portal の部品の `onMouseDown`(`onPointerDown`)で `preventDefault()` すると、押したときに入力欄の blur(確定)が起きない。表をスクロールしても portal の部品は付いてこないので、表(エディタを含む要素)や文書がスクロールしたら閉じる(`useEffect` で `window.addEventListener('scroll', onScroll, true)` とし、`onScroll` では `event.target === document || (event.target instanceof Node && event.target.contains(エディタの根の要素))` のときだけ閉じる。capture で聞くので、候補の一覧そのもののスクロールも届く。それでは閉じない。Mantine の `Select` などデザインシステムの部品も同じ)。見えていないセルで `startEditing()` を呼んだとき(行を足してすぐ編集するなど)は、エディタを出した直後にグリッドがセルまでスクロールするので、このスクロールで閉じないよう、見張りと位置の計測は開いてから 2 フレーム後(`requestAnimationFrame` を 2 回)に始める(先に `scrollToCell` で見せておいてもよい)。枠の中身はクリックを受ける(0.61.0 までは受けず、下のセルに当たっていた)。

### 行ごとのエディタ(`editorForRow`)

列の `editorForRow` で、同じ列でも行ごとにエディタを変えられます(1.11.0 から)。項目の種類ごとに値の型が違う表(設定値の一覧で「数量」の行は数値、「状態」の行は選択、「有効」の行はチェックボックス)向けです。

```tsx
const EDITORS: Record<Setting['kind'], GridColumnEditor<Setting> | undefined> = {
  qty: { type: 'number', min: 0 },
  status: { type: 'select', options: STATUS_OPTIONS },
  enabled: { type: 'checkbox' },
  note: undefined, // 列の editor(ここでは text)
};

const columns: GridColumn<Setting>[] = [
  { key: 'name', title: '項目', width: 160 },
  { key: 'value', title: '値', width: 160, editable: true, editor: { type: 'text' }, editorForRow: (row) => EDITORS[row.kind] },
];
```

- 返したエディタが `editor` に勝ちます。`undefined` を返した行は列の `editor`(無ければ text)です。
- 行のエディタで決まるもの: 開くエディタ、既定パーサ(確定・貼り付け・`Delete`)、number の組み込みの検査(`min` / `max` / `integer`)、date / number の `strict`、チェックボックスのセルの描画と `Space`、`imeDirectInput` で打ち始められるか、select の `clipboard: 'label'`、フィルハンドルの既定(元の範囲の最後の行が select ならコピー)、検索の対象(チェックボックスの行は外す)、`Ctrl+;`(`excelShortcuts`)が書けるか。入力行(`newRow`)では下書きの行で決めます。
- 行の無い所は列の `editor` で決めます: 列フィルターの `filterType: 'auto'` の推定、条件の要約に出す select の名前、`/ai` の条件、`focusNewRow()` が最初に入る列。列フィルターの種類を決めたいときは `filterType` を書きます。
- 関数は描く途中で何度も呼ばれます。純粋で軽くします(行の値で表を引くだけにする。毎回新しいオブジェクトを作っても動きますが、定数の表を返す方が速い)。
- 編集の間に外から行が変わってエディタの種類が替わったら(数値の行が checkbox の行になった など)、編集を取り消します(開いたときと別の種類のエディタで確定して値が変わらないように)。
- 列の `editor` を読んで分かれる自分のコード(`renderCell` の中など)で行ごとのエディタも見たいときは、`column.editorForRow?.(row) ?? column.editor` と書きます(`editor` の型は 1.10 と同じで、関数は入りません)。

### 検索できる選択エディタ(`search` / `loadOptions` / `fillRow`)

select エディタの `search: true` で、打った文字で候補を絞り込めます(1.7.0 から)。候補が数十件を超える列(得意先・品番・担当者)向けです。`search` の無い列は今までどおりです。

```tsx
const customers: GridSelectEditorOption[] = [
  { value: 'C-001', label: '東京商事', description: 'C-001', searchText: 'とうきょうしょうじ' },
  // ...
];

const columns: GridColumn<Order>[] = [
  {
    key: 'customer',
    title: '得意先',
    width: 180,
    editable: true,
    editor: { type: 'select', options: customers, search: true },
    valueFormatter: ({ value }) => customerName(value),
  },
  {
    key: 'productCode',
    title: '品番',
    width: 120,
    editable: true,
    editor: {
      type: 'select',
      options: products, // { value: 品番, label: 品番, description: 品名, data: 品目 }
      search: true,
      // 選んだ品目で品名と単価も同じ 1 回の編集で書く
      fillRow: (option) => {
        const product = option.data as Product;
        return { productName: product.name, unitPrice: product.price };
      },
    },
  },
  { key: 'productName', title: '品名', width: 200, readOnly: true },
  { key: 'unitPrice', title: '単価', width: 100, readOnly: true },
];
```

| オプション | 型 | 既定 | 説明 |
| --- | --- | --- | --- |
| `search` | `boolean` | `false`(`loadOptions` か `allowFreeText: true` があれば `true`) | 打った文字で候補を絞る。セルがそのまま入力欄になり、下に候補の一覧が出る。 |
| `allowFreeText` | `boolean` | `false` | 候補に無い文字もそのまま入れられる。打っている間はハイライトを付けず(`↓` で候補へ入る)、`Enter` / `Tab` とフォーカスが外れたときは打った文字を列のパーサ(`parseClipboardValue` ?? 既定のパススルー)に通して書く。打った文字が候補の label と同じ(全角半角・大文字小文字・ひらがなカタカナ・空白の違いは同じとみなす)なら、その候補を選んだのと同じ。 |
| `loadOptions` | `(params: GridSelectLoadOptionsParams<T>) => Promise<readonly GridSelectEditorOption[]>` | — | 候補をサーバーから取る。開いたときに 1 回(印字キーで開いたら打った文字、ダブルクリック / `Enter` / `F2` なら `query: ''`)、打つたびに約 200ms 待ってから呼ぶ。`params` は `{ query, row, rowKey, column, signal }`。新しい文字で呼ぶ前と、エディタを閉じたときに前の `signal` を中断し、古い応答は捨てる(キャッシュはしない)。絞り込みと並びは返した配列のまま(一致した所の太字だけグリッドが付ける)。 |
| `fillRow` | `(option: GridSelectEditorOption, context: { row: T; rowKey: GridRowKey }) => Partial<T>` | — | 候補を選んだときに、ほかの項目も書く。返した項目は選んだ値と同じ 1 回の編集(`onRowsChange` 1 回、serverSide は `updateRows` 1 回、元に戻すも 1 回)で行へそのまま重ねる(列の `setValue` は通さない)。 |

- **探し方**: label / `description` / `searchText` / value のどれかに、打った文字を含む候補を出す。全角と半角(NFKC)・大文字と小文字・ひらがなとカタカナ・空白を区別しない(「ﾎﾞﾙﾄ」「ぼると」「ボルト」は同じ。「大阪 商事」でも「大阪商事」に当たる)。長音の「ー」とハイフン・ダッシュ・マイナスの類(`‐` `–` `—` `−` など)も `-` と同じとみなす(IME をオンのまま打った「BLTーS」でも品番の「BLT-S」に当たる)。読み(「とうきょう」)や別名で探したいときは `searchText` に入れる。
- **並び**: どれかが打った文字と同じ候補を一番上(「A-100」と打てば、`options` で前にある「A-1000」より上)、先頭が一致する候補をその下、途中が一致する候補をさらに下(それぞれの中は `options` の順)。label と `description` の一致した所は太字(`<mark>`)。
- **開き方**: ダブルクリック / `Enter` / `F2` では、今の値の名前を全部選んだ入力欄で開き、一覧は全件で今の値をハイライト(そのまま打つと置き換わる。今の値が一覧に無いとき = `loadOptions` の最初の結果に無いときなどはハイライトせず、`↓` で候補へ入る)。打たずに `Enter` / `Tab` を押すと今の値のまま(書かずに確定の移動だけ)。印字キーと IME で確定した文字(`imeDirectInput`)では、その文字で絞った一覧から開く。
- **キー**: `↑` / `↓` / `PageUp` / `PageDown` でハイライトを動かし、`Enter`(確定して下へ。`editorEnterMove` に従う)/ `Tab`・`Shift+Tab`(確定して右 / 左へ)でハイライトの候補を確定、`Escape` で取り消し。候補だけの列は、打つと絞った結果の 1 件目をハイライトし、一致が 0 件のときの `Enter` / `Tab` は何もしない(開いたまま。`Escape` で取り消す)。IME の変換中は絞らず、確定したときに絞る(変換中の `Enter` / `Escape` は IME の操作)。`Home` / `End` は入力欄のカーソルの移動。
- **ポインタ**: 候補を押すと確定。ポインタを動かして乗せた候補をハイライトする(開いた一覧が止まったマウスの下にあっても、ポインタを動かすまではハイライトを変えない = `F2` → `Enter` は今の値のまま。今までの select も 1.7.0 から同じ)。名前や補足が切れている候補は、乗せると全文を `title` で出す。
- **フォーカスが外れたとき**: 候補だけの列は取り消し(今までの select と同じ)、`allowFreeText` の列は打った文字を確定(`↓` でハイライトした候補ではなく打った文字。候補を選ぶのは `Enter` / `Tab` / 押す)。
- **`allowFreeText` の列**: 打った文字に合う候補が無いときは一覧を出さない(`Enter` / `Tab` で打った文字を書く)。文字を全部消すとハイライトを外し、`Enter` / `Tab` で空を書く。
- **一覧**: 見えている分だけ描く(候補が数千件でも描く要素は十数個)。行の高さは 28px(タッチが主の端末は 44px)、8 行まで見せて中でスクロール。`loadOptions` の列は、読み込み中は「候補を取得中…」(打ち直している間は前の一覧を薄く見せ、ハイライトを外す)、失敗は「候補の取得に失敗しました」と「再試行」(ポインタを乗せると `title` に `Error.message`。候補だけの列で打った後なら `Enter` でも同じ文字を取り直す)、一致なしは「一致する候補がありません」(文言は `localeText` の `selectSearchLoading` / `selectSearchFailed` / `selectSearchNoMatch`)。打ち直して取り直している間は、`↑` / `↓` とポインタでハイライトを動かさない(押して選ぶのはできる)。候補だけの列で読み込み中に `Enter` / `Tab` を押したときは、届いた一覧の 1 件目で確定する(待っている文字の要求はすぐ送る。品番を打ってすぐ `Enter` を押す速い入力で、前の一覧の候補を確定しないため)。確定を待っている間に打った文字は、確定して動いた先のセルの打ち始めになる(続けて打つ速い入力で文字を落とさない。`Enter` / `Tab` / `↑` / `↓` は重ねない、`Escape` は取り消し)。編集しているセルがスクロールで見えている範囲(列見出しの下・合計行の上・表の枠の中)から外れたら一覧を隠し、戻ると出す。
- **候補の配列**: 候補は列定義の外で作って使い回す(行ごとの関数でも、同じ候補のオブジェクトを返す)。探すための文字は候補のオブジェクトごとに控えるので、描くたびに `items.map(...)` で新しい候補を作ると、開くたびに全件を作り直す(5 万件で 1 回 0.2〜0.3 秒。最初に開くときの下ごしらえも同じくらい)。React の StrictMode の開発時は、開いたときの `loadOptions` が 2 回呼ばれる(1 回目は `signal` で中断済み)。
- **セルの表示**: セルに出るのは列の `valueFormatter` の文字(無ければ値そのもの)で、グリッドは候補の label を自動では出さない(今までの select と同じ。値がコードなら `valueFormatter` で表示名にする)。エディタを開いたときの文字は、`options` に今の値の候補があればその label、無ければ `valueFormatter` の文字。`loadOptions` の列でも `options` は必須のまま(候補の一部を入れておくと、開いたときの文字・`clipboard: 'label'` の貼り付けとコピー・列フィルターの名前に使える。使わなければ `[]`)。
- **`fillRow` の書き方**: 返すのは行の項目の名前と値(`{ productName, unitPrice }`)。編集しているこの列の項目は選んだ値が勝つので無視する。読み取り専用の列(`readOnly` / `editable: false` / `canEditCell`)の項目も書く(品番から品名と単価を引く表のため)。`validationMode: 'reject'` の列の項目で検査に通らない値は書かない(その項目だけ飛ばす。貼り付けと同じ)。列に無い項目も書ける。今の行と同じ値の項目は書かない(書き戻しの `changes` と保存の印にも入れない)。列に無い項目も書ける(serverSide の `updateRows` と `onServerSideWriteError` の `changes` には、`columnKey` = その項目の名前で入る)。値が変わらない確定(同じ候補を選び直した)・候補の名前と違う打った文字の確定(`allowFreeText`。名前と同じ文字は候補を選んだのと同じで呼ぶ)・貼り付け・フィルハンドル・`Delete` では呼ばない(貼り付けでもほかの項目をそろえたいときは、列の `setValue` でまとめて書くか、serverSide なら `updateRows` が返す行で引き直す)。`fillRow` は検索の無い select の列にも使える。
- **読み上げ**: 入力欄は `role="combobox"` + `aria-autocomplete="list"`、一覧は `role="listbox"`、候補は `role="option"`(`aria-setsize` / `aria-posinset` で全体の数と位置)。ハイライト中の候補を `aria-activedescendant` で指す。候補が 0 件・読み込み中・失敗のときは一覧を出さず(`aria-expanded="false"`)、知らせの行が `role="status"`(失敗は `role="alert"`)。
- **貼り付け・コピー**: 今までの select と同じ(値のまま。`clipboard: 'label'` なら `options` の label で読み替える。名前の重なる候補 = `description` だけ違う候補は貼り付けでは見分けられないので、貼った名前が今の値の名前と同じなら今の値のまま、ほかは同じ名前の最初の候補。label を一意にしておくのが確実)。
- **フィルハンドル**: select の列を上下へ引くと、既定は元の値のコピー(1.7.0 から。値の末尾の数字を進めると別の候補や候補に無いコードになるため)。`Ctrl` / `⌘` を押しながら引くか、埋めたあとのボタンで連続データにできる。
- **ほかの機能との関係**: 列フィルターの候補の検索欄・検索バー(`find`)・グループ行(`groupLabel: 'formatted'`)は値と表示名のガイドの規則のまま。列フィルターの検索欄は label だけで探す(`searchText` やかなの揺れは見ない)。値がコードの列を行のまとめ方のキーにするなら、グループ行が名前になるよう `groupLabel: 'formatted'` を付けておく。
- **Next.js**: `loadOptions` / `fillRow` は関数なので、列定義はクライアントコンポーネントで作る(サーバーで作った候補の配列は props で渡し、`useMemo` で列定義に入れる)。`loadOptions` は Route Handler を `fetch(url, { signal })` で呼ぶのがよい(Server Actions は 1 つずつ順に処理され、`signal` で止まらないので、速く打つと結果が遅れる)。
- **`/lite`**: 機能の部品は `selectSearchFeature`(`createSpreadsheetGrid({ features: { selectSearch: selectSearchFeature } })`)。無い構成では `search` / `loadOptions` / `allowFreeText` の列も今までの選択エディタ(一覧から選ぶだけ)で開き、開発時に 1 回警告する。`fillRow` は本体にあるので、機能が無くても効く。

### 時刻・日時・カレンダーの日付のエディタ(`time` / `datetime` / `picker: 'calendar'`)

時刻(`editor: { type: 'time' }`)と日時(`{ type: 'datetime' }`)のエディタ、日付のカレンダー(`{ type: 'date', picker: 'calendar' }`)です(1.11.0 から)。どれもセルがそのまま文字の入力欄になり、打った文字を読みます。date の既定(`picker` 無し = `'native'`)は今までどおりブラウザの `<input type="date">` です。

```tsx
const columns: GridColumn<Shift>[] = [
  { key: 'day', title: '日付', width: 120, editable: true, editor: { type: 'date', picker: 'calendar' } },
  { key: 'start', title: '始業', width: 90, editable: true, editor: { type: 'time' } },
  { key: 'slot', title: '枠', width: 90, editable: true, editor: { type: 'time', picker: 'list', step: 30 } },
  { key: 'checkedAt', title: '確認', width: 160, editable: true, editor: { type: 'datetime', defaultTime: '09:00', timeInput: true } },
];
```

| オプション | 対象 | 既定 | 説明 |
| --- | --- | --- | --- |
| `picker` | date | `'native'` | `'calendar'` でセルが文字の入力欄になり、下にカレンダー(月の名前を押すと月の一覧、もう一度で年の一覧)。 |
| `picker` | time | 一覧なし | `'list'` で入力欄の下に `step` 分ごとの時刻の一覧(今の値をハイライト。空のセルは今の時刻の近くを見せる)。一覧のときの `↓` / `↑` は一覧の向き(`↓` = 一覧の下 = 後)。 |
| `step` | time / datetime | `15` | `↑` / `↓` で動く分(1〜720 分)。time の `picker: 'list'` の一覧の間隔。datetime は時刻の入力欄(`timeInput`)の `↑` / `↓`。 |
| `defaultTime` | datetime | `'00:00'` | 日付だけを打ったとき・時刻の無いセルでカレンダーの日を押したときの時刻(`'HH:mm'`)。貼り付けた日付だけの文字と、日付だけの値のセルの文字にも使う。 |
| `timeInput` | datetime | `false` | `true` でカレンダーの下に時刻の入力欄(打てる欄。`Enter` / `Tab` / `Escape` / `↑` / `↓` はセルの入力欄と同じ)。 |
| `strict` | date / time / datetime | `false` | `true` で読めない値に印(「バリデーション」節)。 |

- **打った文字の読み方**(エディタの入力欄。貼り付けより広い): 時刻は `930`(9:30)・`9`(9:00)・`1745`・`9:30`・`9.30`・`9時30分`・`9時半`・`午後3時`・`3pm`・全角の数字。日付は `2026/12/5`・`2026-12-05`・`2026年12月5日`・`20261205`・`12/5`・`1205`(年が無ければ今年)。日時は日付と時刻を空白か `T` でつなぐ(`12/5 9:30`・`2026年12月5日 9時`)。日付だけなら `defaultTime`、時刻だけ(`13:15`・`9時`・`3pm`)ならセルの今の日付(空なら今日)のその時刻(日時の列で数字だけの `930` は日付 = 9 月 30 日。時刻だけを打つときは時刻の印を付ける)。打っている間、カレンダーは読めた日付の月へ動き、その日を選んだ印が付く。
- **貼り付け・既定のパーサ**: 「セルエディタ」節の表の既定パーサの列のとおり(数字だけの「930」「1205」は時刻・日付として読まない。数量やコードを誤って時刻にしないため)。エディタの部品が無い構成(`/lite` で機能が無いとき)でも同じ。
- **キー**: `Enter` は確定して `editorEnterMove` の向きへ、`Tab` / `Shift+Tab` は確定して右 / 左へ、`Escape` は取り消し、`Ctrl` / `⌘+Enter` は一括入力(`excelShortcuts`)。`↑` は後へ・`↓` は前へ(date は 1 日、time は `step` 分、datetime のセルの入力欄は 1 日・時刻の入力欄は `step` 分。空のセルは今日 / 今の時刻から)。`PageUp` / `PageDown` で表はスクロールしない。カレンダーの中を矢印で動く操作は無い(`↑` / `↓` で日を動かすと、カレンダーの印も付いていく。週や月を飛ぶときは日付を打つ)。打たずに `Enter` / `Tab` を押したときは今の値のまま(書かない)。
- **読めない文字**: `Enter` / `Tab` で確定しようとすると、カレンダー / 時刻の一覧の一番上(一覧が無い time はエディタの下の吹き出し)に「時刻で入力してください(例: 9:30)」などを出して編集を続ける(文言は `localeText` の `enterDate` / `enterTime` / `enterDateTime`)。フォーカスが外れたときは取り消し。全部消して確定すると空(`null`)。
- **カレンダー**: 日を押すと、date はその日で確定、datetime は日付だけ変えて編集を続ける(時刻はそのまま。時刻の無いセルは `defaultTime`)。「今日」は同じく今日、「クリア」は空で確定。カレンダーの部品は開いたときに読み込む(初期の JS に入らない。`preloadGridPopups()` でも先に読む)。時刻の一覧は押した時刻で確定。
- **タッチが主の端末**(`pointer: coarse`): ダブルタップ / `F2` / `Enter` で開いたときはブラウザの入力欄(date / time / datetime-local)で開く(ソフトキーボードより選びやすいため)。文字から打ち始めたときは文字の入力欄。
- **ポップアップ**: select の一覧と同じく表の外に描く(`popupContainer` に従う。`classNames.popover` が付く)。セルがスクロールで見えている範囲から外れたら隠し、戻ると出す。
- **読み上げ**: 入力欄は `role="combobox"`(カレンダーは `aria-haspopup="dialog"`、時刻の一覧は `listbox` で、ハイライトの時刻を `aria-activedescendant`)。カレンダーは `role="dialog"` で名前は「(列名) のカレンダー」、時刻の一覧の名前は「(列名) の時刻」、時刻の入力欄の名前は「時刻」(`localeText` の `dateEditorCalendar` / `timeEditorList` / `dateTimeEditorTime`)。カレンダーの日のボタンの名前は `YYYY-MM-DD`。
- **列フィルター**: `filterType: 'auto'` の datetime の列は日付の値の一覧(`dateSet`。日ごと)。time の列は値から決める(clientSide なら値の一覧)。
- **グローバルフィルター**: datetime の列(`valueFormatter` の無い列)は、値(`2026-12-05T09:30`)と画面の文字(`2026-12-05 09:30`)のどちらでも当たる(`globalFilterMatch` に関係なく)。
- **`Ctrl+;`**(`excelShortcuts`): date と datetime の列には今日の日付を書く(datetime は `defaultTime`)。time の列には書かない。
- **`/lite`**: 機能の部品は `dateTimeEditorsFeature`(`createSpreadsheetGrid({ features: { dateTimeEditors: dateTimeEditorsFeature } })`)。無い構成では、time / datetime は文字の入力欄(確定した文字を既定のパーサが読む)、`picker: 'calendar'` の date はブラウザの日付の入力欄で開き、開発時に 1 回警告する。値の形・セルの文字・貼り付け・`strict` は本体にあるので、機能が無くても同じ。

### 複数選択(`multiple`)

select エディタの `multiple: true` で、1 つのセルに候補をいくつでも選べます(1.11.0 から)。担当者・タグ・スキルのような列向けです。

```tsx
const SKILLS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'go', label: 'Go' },
  { value: 'rs', label: 'Rust' },
];

const columns: GridColumn<Member>[] = [
  { key: 'skills', title: 'スキル', width: 220, editable: true, filterType: 'set', editor: { type: 'select', multiple: true, options: SKILLS } },
  // 候補が多い列は打って絞る(search)・サーバーから取る(loadOptions)
  { key: 'owners', title: '担当', width: 200, editable: true, editor: { type: 'select', multiple: true, search: true, options: STAFF } },
];
```

- **値**: 候補の `value` の配列(`string[]`)。何も選んでいなければ `[]` を書く(`null` / `undefined` は `[]` と同じに扱う)。並びは候補の並びにそろえる(候補に無い値は後ろに元の順で残す。同じ値は 1 つ)。比べるときは中身で比べる(並びの違いは同じとみなす)ので、何も変えない確定は書かず、変更の追跡(`trackChanges`)・変更のハイライト(`highlightChanges`)も中身が同じなら変わっていない扱い。候補の配列(`options`)は描くたびに作り直さない(コンポーネントの外か `useMemo` に置く。名前の表を配列ごとに覚えるため)。
- **セル**: 選んだ候補の名前をチップ(`.ssg-multi-select-chips` の中の `.ssg-multi-select-chip`。色は `--ssg-multi-select-chip-bg` / `--ssg-multi-select-chip-text`)で並べる。列の幅に収まらないチップは切れ、ポインタを乗せると全部の名前をツールチップに出す。`valueFormatter` がある列はチップではなくその文字。候補に無い値は値そのものをチップにする。
- **エディタ**: セルの中に選んでいるチップ(`×` で外せる)、下に候補の一覧(チェックつき)と操作の説明(`localeText` の `multiSelectHint`)。`↑` / `↓` / `PageUp` / `PageDown` でハイライトを動かし、`Space` でハイライトの候補の印を付け外し、`Enter` で確定して `editorEnterMove` の向きへ、`Tab` / `Shift+Tab` で確定して右 / 左へ、`Escape` で取り消し、`Ctrl` / `⌘+Enter` は一括入力(`excelShortcuts`)。候補を押すと印が切り替わるだけで、確定はしない。打った文字が無いときの `Backspace` は最後の値の印を外す。フォーカスが外れたときは確定する(選びかけを残すため。1 つ選ぶ select は今までどおり取り消し)。何も変えずに確定したときは書かない。
- **打って絞る**(`search: true`。`loadOptions` があれば省略しても検索になる): チップの後ろに入力欄を置き、打った文字で一覧を絞る(探し方は検索できる選択エディタと同じ)。打った文字は値にしない(絞るためだけ)。文字を打ってあるときの `Enter` は、ハイライトの候補を足して打った文字を消す(閉じない。当たる候補が無いとき・取得中は確定。1 つに絞って `Enter` で足せる。操作の説明は `multiSelectSearchHint`)。打った文字が無いときの `Enter` は確定。打った直後の `Space` は文字(空白)で、`↑` / `↓` でハイライトを動かした後の `Space` は印の切り替え(また打つと文字に戻る)。`Home` / `End` は入力欄のカーソル。検索の無い列では `Home` / `End` で一覧の先頭 / 末尾、印字キーは名前の前方一致のタイプアヘッド(`Space` と矢印キーで打った文字を忘れる。IME で確定した文字は受けないので、名前が日本語の候補は `search: true` を勧める)。文字から打ち始めたときは、検索のある列はその文字で絞った状態から、無い列はその文字で探した候補へハイライトして開く。
- **`loadOptions`**: 検索できる選択エディタと同じ(開いたときに 1 回、その後は打つたびに約 200ms 待って呼ぶ・`signal` で中断・失敗は「候補の取得に失敗しました」と「再試行」。文言は `multiSelectLoading` / `multiSelectFailed` / `multiSelectNoMatch`)。`options` は今の値の名前を引くために使う(取得した候補の名前は覚えてエディタのチップに使う。セルのチップ・コピー・検索・並べ替えは `options` の名前で、`options` に無い値は値の文字。セルに名前を出すには、使う値の候補を `options` にも入れる)。
- **並べ替え**: 候補の順に並べた名前をつないだ文字で比べる(値の並びが候補と違っても同じ。何も選んでいない `[]` は空 = 末尾)。
- **コピー・CSV・エクスポート**: 値を「、」(英語の表 `localeTextEn` は「, 」。`localeText` の `multiSelectSeparator`)でつないだ文字(`clipboard: 'label'` の列は名前をつなぐ)。
- **貼り付け・既定のパーサ**: 区切り(`multiSelectSeparator` と「、」「,」「，」)で分けて、前後の空白を外し、候補の値か名前に当てる(値を先に見る。`clipboard: 'label'` の列は名前を先に見る。当たらない文字はそのまま値に入れる)。名前や値に区切りの文字が入っている候補(「A、B 両方」)は、続く文字を元の区切りでつないだものがその候補に当たればその候補(長いものから)。空の文字は `[]`。エディタの部品が無い構成でも同じ。
- **列フィルター**: 値の一覧(`filterType: 'set'`)は候補を 1 つずつ並べ(候補の順・「(空白)」は最後)、選んだ値の**どれかを含む**行を残す(「(空白)」は `[]` / `null` の行)。除く(`mode: 'exclude'`)も同じ考え方で、外していない値をどれか含む行を残す(外した値だけの行を除く)。`select` の条件は、その値を含む行。文字の条件(含む / 等しい / 始まる / 終わる / 空白)は値ごとの名前と値で比べ、どれかが当たれば残す(「TypeScript を含む」は TypeScript を選んだ行。空白は何も選んでいない行)。`filterType: 'auto'` は値の一覧(条件の欄も同じ比べ方)。候補を `editorForRow` でだけ決める列(列の `editor` が複数選択でない)は、値の一覧に候補の名前ではなく値が並ぶ(候補を引けないため。名前を出すときは列の `editor` にも候補を書く)。
- **検索とグローバルフィルター**: セル内検索はセルの名前(画面の文字)に当たる。グローバルフィルターは名前と値の両方に当たる。どちらも値どうしの境目をまたいでは当たらない。
- **使えないもの**(この版): `allowFreeText`(候補に無い文字を入れる)・`fillRow`・選べる数の上限・値ごとの行のグループ化。`allowFreeText` / `fillRow` を書くと効かず、`rowGroup` は選んだ値の組み合わせごとのグループになる(値ごとには分けない。グループの名前は候補の名前をつないだ文字、`[]` は「(空白)」)。どれも開発時に 1 回警告する。
- **`getExportData`**: セルの `value` は配列のまま、`text` は区切りでつないだ文字。
- **読み上げ**: 検索の無い列はエディタの箱、検索のある列は中の入力欄が `role="combobox"`。一覧は `role="listbox"` + `aria-multiselectable="true"` で、候補の `aria-selected` が印、ハイライトは `aria-activedescendant`。チップの `×` の名前は候補の名前。
- **`/lite`**: 機能の部品は `multiSelectFeature`(`createSpreadsheetGrid({ features: { multiSelect: multiSelectFeature } })`)。無い構成では、エディタは文字の入力欄(今の値を「,」でつないだ文字で開き、確定した文字を既定のパーサが読む)、セルは名前をつないだ文字で、開発時に 1 回警告する。値の形・コピー・貼り付け・フィルター・並べ替えは本体にあるので、機能が無くても同じ。打って絞る(`search` / `loadOptions`)もこの部品にあり、`selectSearchFeature` は要らない。

### バリデーション(validate / validationMode)

`column.validate` でセル値を検証します。返り値は `true`(有効)/ `false`(無効・既定メッセージ)/ `string` または `{ message }`(無効 + メッセージ)。

**数値の組み込みの検査**: number エディタの `min` / `max` / `integer: true` は値の検査にもなります(`validate` を書かなくても効きます)。

```tsx
{ key: 'qty', title: '数量', width: 120, editable: true,
  editor: { type: 'number', min: 0, integer: true } } // 0 以上の整数
```

- 検査の順番は「数値か → 整数か → 範囲内か」で、最初に引っかかったものをメッセージにします(「数値で入力してください」「整数で入力してください」「0 以上で入力してください」「100 以下で入力してください」「1〜5 で入力してください」)。
- 数値として数えるのは数値と、列の既定パーサが数値として読む文字列(初期データの `'12'` / `'1,234'` / `'１２'` など)です。空(`null` / `undefined` / 空白だけの文字列)は通します(必須にしたいときは `validate` で)。
- `validate` と併用したときは `validate` が先です。`validate` の NG はそのメッセージ(組み込みのメッセージで上書きしない)で、`validate` が通した値だけを組み込みの検査にかけます(セルのメッセージは 1 つ。`validate` が受け取る値と動きは従来どおり)。
- `validationMode`(mark / reject)・`showValidationMarks`・`getInvalidCells()` は組み込みの検査にも同じように効きます。
- メッセージを変えたいときは、同じ条件を `validate` に書いて自分のメッセージを返します(`validate` が先なので、そちらが出ます)。

**読めない数値と日付の検査(`strict`)**: number と date のエディタの `strict: true` は、数値 / 日付として読めない値(「¥12,000」「2026年11月4日」など)に印を付けます(`'reject'` なら書き込まない。1.2.0 から。付けなければ 1.1 までと同じく、読めない値は印も付かずに文字のまま入る)。

```tsx
{ key: 'due', title: '納期', width: 140, editable: true, editor: { type: 'date', strict: true } } // 「日付で入力してください」
```

- number の `strict` は「数値か」だけを検査します(メッセージは「数値で入力してください」)。`min` / `max` / `integer` があれば `strict` を書かなくても同じ検査をします。
- date の `strict` が日付として数えるのは、有効な `Date` と、date の既定パーサが読む文字列(`'2026-03-15'` / `'2026/3/15'` など。読めないものは「セルエディタ」節の表の既定パーサの列)です。メッセージは `localeText.enterDate`(「日付で入力してください(例: 2026/3/15)」)。
- 空(`null` / `undefined` / 空白だけの文字列)は通します。`validate` が先なのは数値の検査と同じです。

動作モード(`validationMode`、既定 `'mark'`):

- **`'mark'`(既定)** — 値は書き込み、セルに invalid 表示(背景 + 右上マーカー)+ メッセージのツールチップを出します(マウスを乗せたときと、キーボード / タップでそのセルをアクティブセルにしたとき。セルには `aria-invalid` と、メッセージの `aria-description` も付く。1.0.1)。invalid 判定は**表示時導出**(state 非保持)のため、貼り付け・クリア・初期データ・undo/redo・外部からの `rows` 差し替え後も常に `rows` と整合します。
- **`'reject'`** — 検証 NG の書き込み自体を拒否します。経路ごとの挙動:
  - エディタ確定(Enter / Tab): **確定拒否・編集継続**。エディタ枠が赤くなり、即時のエラーバブルでメッセージを表示します。blur(フォーカスが外れた)の場合は cancel(値不変でエディタを閉じる)へフォールバックします。
  - 貼り付け: 検証 NG の**セルだけスキップ**します(他のセルは書き込まれる。readonly セルのスキップと同じ意味論)。
  - Delete / Backspace クリア: クリア値が検証 NG ならスキップします(「必須列は Delete で空にできない」を表現できます)。
  - `renderCell` の `setValue` / checkbox トグル: no-op になります。

契約と注意:

- `validate` は**純粋・軽量**であること。mark 表示のため、描画中の可視セル(validate 指定列のみ)ごとに毎レンダー評価されます(`cellClassName` 関数と同じコスト階級)。
- 検証コンテキストは `{ value, row, column }` です(`row` は書き込み前の行。ビュー index はソート / フィルターで不安定なため渡しません)。
- 保存前の一括チェックはハンドルの `getInvalidCells()` を使います(「命令的 API」節参照)。
- invalid 表示の配色はトークン `--ssg-invalid` / `--ssg-invalid-bg` で調整できます(light / dark 両対応)。エラーの吹き出しの文字色は `--ssg-invalid-contrast`(既定 `#ffffff`)です。
- 同じセルにメモ(`cellNote`)がある場合は、メモの 10px の三角の上にエラーの 6px の三角が重なります(「セルのメモ(`cellNote`)」節)。

#### 表示タイミングの制御(showValidationMarks)

`column.validate` は「ルール定義」、グリッド prop `showValidationMarks`(既定 `true`)は「マークをいつ見せるか」で、両者は独立です。既定はこれまでどおり常時リアルタイム表示。`false` にするとマークを出さず、可視セルごとの `validate` 評価もスキップします(評価結果はマーク表示にしか使わないため)。

- **宣言的・stateless**: 表示のオンオフは React state で prop を切り替えます(`showMarks()` のような命令的 API は持ちません)。invalid 判定自体が表示時導出(state 非保持)なので、マークを再表示した瞬間も常に現在の `rows` と整合します(undo / 外部差し替え後も同様)。
- **`getInvalidCells()` は表示状態と無関係**に常に全走査で動作します(マーク非表示中の送信前チェックに使えます)。
- **`validationMode: 'reject'` は影響を受けません**。reject は write 時のゲート(表示機能ではない)で、エディタ確定拒否時のエラーバブルも**マーク非表示中でも出します**。設計判断: エディタのエラーバブルは「いま行った操作への即時フィードバック」であり、「データ全体の不正状態の可視化」であるマークとは役割が違うため、表示制御の対象にしていません。

#### レシピ: 送信時にまとめて検証(マークは送信時だけ表示)

入力中は何も出さず、送信時に一括検証して NG ならマーク + 通知、修正後の再送信成功でマークを消す——業務フォームの定番 UX です。利用側が持つ state は boolean 1 つだけです。

```tsx
function OrderForm() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [showErrors, setShowErrors] = useState(false);

  // ルールは列に定義したまま(完全な空行は検証対象外、の行相互参照ルールも ctx.row で書ける)
  const columns: GridColumn<Row>[] = [
    { key: 'itemCode', title: '品目コード', width: 200, editable: true,
      validate: ({ value, row }) =>
        isEmptyRow(row) || String(value ?? '').trim() !== '' || '品目コードが未入力の行があります' },
    { key: 'qty', title: '数量', width: 120, editable: true,
      validate: ({ value, row }) =>
        isEmptyRow(row) || /^[1-9]\d*$/.test(String(value ?? '').trim()) || '数量は1以上の整数で入力してください' },
  ];

  const handleSubmit = () => {
    const invalid = gridRef.current?.getInvalidCells() ?? [];
    if (invalid.length > 0) {
      setShowErrors(true); // ここで初めてマークを出す
      // メッセージはセル粒度で返るため、重複排除して 1 通知にまとめる
      notifyError([...new Set(invalid.map((c) => c.message))].join(' / '));
      // 先頭のエラーセルへ移る。scrollToCell / selectCell はビューの位置(並び替え・絞り込みの後の行と、
      //   行ドラッグのハンドル列などグリッドが足す列も数えた列の並び)なので、rowKey と列キーから引き直す。
      //   sourceRowIndex や columns.findIndex をそのまま渡すと、並び替え中や合成列があるときにずれる。
      const grid = gridRef.current;
      const first = invalid.find((cell) => (grid?.getViewRowIndex(cell.rowKey) ?? -1) >= 0); // 絞り込みで隠れた行は飛ばす
      if (grid && first) {
        const viewRow = grid.getViewRowIndex(first.rowKey);
        const col = grid.getColIndex(first.columnKey);
        if (col >= 0) {
          grid.scrollToCell(viewRow, col);
          grid.selectCell(viewRow, col);
          grid.focus(); // selectCell はフォーカスを移さない
        }
      }
      return;
    }
    setShowErrors(false); // 成功したらマークを消す
    submit(rows);
  };

  return (
    <>
      <SpreadsheetGrid
        ref={gridRef}
        columns={columns}
        rows={rows}
        onRowsChange={setRows}
        showValidationMarks={showErrors}
      />
      <button onClick={handleSubmit}>送信</button>
    </>
  );
}
```

注意: `getInvalidCells()` は clientSide 専用のため、本レシピも clientSide(rows 供給)前提です(serverSide は全行を保持しないため空配列 + `console.warn`)。

### セルのメモ(`cellNote`)

FarPoint SPREAD のセルメモ / Excel のメモに当たる機能です。`column.cellNote` が文字列を返したセルの右上に印を出し、マウスを乗せるとその文字列をツールチップで表示します。

```tsx
const columns: GridColumn<Part>[] = [
  {
    key: 'partNo',
    title: '品番',
    width: 140,
    // 複数のメモは \n でつなぐと改行して表示される。
    cellNote: ({ row }) =>
      [row.isNew && '今回の取込で追加された構成です。', row.otherUses > 0 && `他 ${row.otherUses} 箇所でも使用`]
        .filter(Boolean)
        .join('\n'),
  },
  {
    key: 'price',
    title: '販売単価',
    width: 110,
    cellNote: ({ value }) => (value === 0 ? '販売単価が 0 円で登録されています。' : undefined),
    cellClassName: ({ value }) => (value === 0 ? 'bg-amber-50' : undefined), // 背景色は従来どおり cellClassName で
  },
];
```

- **戻り値**: 文字列ならメモあり(`\n` で改行)。`undefined` / `null` / 空文字(空白だけを含む)ならメモなし。`ctx` は `cellClassName` の関数版と同じ `CellStyleContext<T>`(`row` / `rowIndex` / `sourceRowIndex` / `rowKey` / `colIndex` / `value` / `column` / `isActive` / `isSelected` / `isEditing` / `readOnly`)。
- **印**: セルの右上に 10px の三角(既定色はライト `#f59e0b` / ダーク `#fbbf24`)。色はトークン `--ssg-note-indicator` で変えられる。メモのあるセルには公開契約のクラス `.ssg-body-cell--has-note` が付く(印は `::before`。形を変えたいときは `.ssg-body-cell.ssg-body-cell--has-note::before` を上書きする)。
- **入力エラーと同じセル**: エラーの 6px の赤い三角(`::after`)がメモの三角の上に重なり、二重の三角で両方見える。ツールチップは「エラーのメッセージ → 改行 → メモ」の順。`showValidationMarks={false}` のあいだはメモだけを表示する。
- **ツールチップ**: グリッドの既存のカスタムツールチップ(`data-ssg-tooltip`。「ツールチップ」節)で表示する。表示はマウスを乗せたとき(既存と同じ遅延)。メモはセルの `aria-description` にも入り、支援技術はアクティブセルの説明として読み上げる(1.0.1)。メモのあるセルでは、省略時の全文ツールチップ(`showCellOverflowTooltip`)よりメモを優先する。
- **出力**: CSV / TSV(コピー)には出力されない(表示だけの情報)。`getExportData({ includeNotes: true })` の `notes` には入る(1.18.0 から。画面で書いたメモ `cellNotes` と改行でつなぐ。1.17 までは `getExportData` にも出なかった)。
- **評価のタイミング**: 描画中のセルだけ、行の再描画のたびに評価する(`cellClassName` 関数と同じコスト階級。純粋・軽量に保つこと)。行は行データ・列定義などが変わったときに再描画されるため、メモの内容を `rows` 以外の state(取込結果の Map など)から引く場合は、その state を `useMemo` の依存に入れて `columns` を作り直す。

### 画面で書けるメモ(`cellNotes`)

利用者が画面でセルにメモを書ける(1.18.0 から。Excel のメモと同じ)。メモは行のキー × 列のキーの配列 `cellNotes` で利用側が持ち(controlled)、画面で足す・直す・消すと `onCellNotesChange` が新しい配列を渡す。列の `cellNote`(上の節。列の定義から決めるメモ)と一緒に使える。

```tsx
const [notes, setNotes] = useState<GridCellNote[]>([]);

<SpreadsheetGrid<Row>
  rows={rows}
  columns={columns}
  rowKeyGetter={(row) => row.id}
  enableContextMenu="standard" // 右クリックの「メモを追加」「メモを編集」「メモを削除」
  cellNotes={notes}
  onCellNotesChange={(next) => setNotes(next)}
/>;
```

- **開き方**: 右クリックの標準の項目(`enableContextMenu="standard"` か `params.defaultItems` の `'note'`)、アクティブセルで `Shift+F2`、ハンドルの `openCellNote(viewRowIndex?, colIndex?)`。メモの画面はセルの右に開き(収まらなければ左、下に収まらなければ上へずらす)、入力欄にフォーカスが移る。
- **書く**: `Enter` は改行、`Ctrl+Enter`(Mac は `⌘+Enter`)か「保存」で保存、`Esc` で書かずに閉じる(IME の変換中は見ない)。画面の外を押した・表をスクロールした・ほかのポップアップが開いたときは、書き換えていれば保存して閉じる(打った文を失わない)。ページなど表の外のスクロールでは閉じず、セルについていく。文を空にして保存するとメモを消す(「削除」のボタンと右クリックの「メモを削除」も)。同じ文のままなら何も呼ばない。
- **`onCellNotesChange(next, change)`**: `next` は変えた後の配列(ほかのメモは同じオブジェクトのまま)、`change` は `{ type: 'add' \| 'edit' \| 'delete', rowKey, columnKey, note, previous }`(`note` は変えた後・`previous` は変える前のメモで、無いときは `null`)。サーバーへ 1 つずつ送るときは `change` を使う。メモの変更は元に戻す(`Ctrl+Z`)の履歴に入らない。
- **見るだけ**: `onCellNotesChange` の無い表と `readOnly: true` のメモは見るだけ(画面の入力欄は読み取り専用で、右クリックは「メモを見る」)。`readOnly` の表(`readOnly` prop)でもメモは書ける(`readOnly` はセルの値を守る設定のため)。メモを書かせたくない表は `onCellNotesChange` を渡さない。
- **見え方**: メモのあるセルは列の `cellNote` と同じ右上の印・ツールチップ・`aria-description`(列の `cellNote` → 改行 → 書いたメモの順)。公開契約のクラス `.ssg-body-cell--has-note` も同じ。
- **対象**: データの行 × 利用側の列のセル(合成列・グループ行・ラベル行・入力行・固定行・合計行には書けない)。結合したセル(`spanRows` / `colSpan`)は左上のセルのメモ。`rowKeyGetter` が要る(無ければ効かず、開発時に 1 回警告)。serverSide では読み込んだ行に付く(行のキーで付くので、取り直した後も同じ行)。
- **行を消したとき**: メモは配列に残る(元に戻すで行が戻ればメモも戻る)。要らなければ利用側で消す(`notes.filter((note) => rowKeys.has(note.rowKey))`)。
- **書き出し**: `getExportData({ includeNotes: true })` の `notes`(`{ row, col, text }[]`。`rows` / `columns` の中の位置で、文は列の `cellNote` と書いたメモをつないだもの)。CSV / TSV とコピーには入らない。Excel のメモにする例は「エクスポート」の「レシピ: セルのメモを Excel のメモにする(ExcelJS)」。
- **`/lite`**: `cellNotesFeature`(右クリックの項目は `contextMenuFeature` と `standardContextMenuFeature` も要る)。メモの画面は初めて開くときに読み込む(`preloadGridPopups()` で先に読める)。

### 条件付き書式(`conditionalFormat`)

Excel の「条件付き書式」に当たる軽量ヘルパーです。列オプション 1 つで、既定セルの描画にデータバー(量)/ カラースケール(量 or 基準からの向き)/ 状態チップ(状態)を重ねます。min / max は表示中の行から自動計算(固定値も可)。`cellClassName` の関数版で同じ見た目は作れますが、min / max の集計と帯の描画を毎回書かずに済みます。

```tsx
const columns: GridColumn<Row>[] = [
  { key: 'qty', title: '在庫数', width: 100, align: 'right', conditionalFormat: { dataBar: {} } },
  { key: 'delta', title: '前月比 %', width: 100, conditionalFormat: { colorScale: { type: 'diverging', min: -30, mid: 0, max: 30 } } },
  { key: 'price', title: '単価', width: 100, conditionalFormat: { colorScale: {} } },
  { key: 'status', title: '状態', width: 110, conditionalFormat: { chips: { 有効: 'good', 停止: 'warning', 廃番: { tone: 'critical', label: '廃番(取扱終了)' } } } },
];
```

- **データバー(`dataBar`)**: 値の大きさを背景の帯(`.ssg-cf-bar`。上下 4px の余白、右端を角丸)で示す。`min` / `max` を省略すると、**ビュー行**(フィルター / ソート適用後。SSRM はロード済み範囲)の数値の最小 / 最大を使い、編集 / フィルターで変われば取り直す(内容が同じなら再描画しない)。負の値を含む列は 0 を軸に左へ伸び(`.ssg-cf-bar--negative`。色は `negativeColor` / `--ssg-cf-bar-negative`)、負だけの列は右端が軸(Excel と同じ)。`color` で帯の色(既定 `--ssg-cf-bar` = 固定の青の淡色。`--ssg-accent` を変えても追従しないので、合わせたいときは `--ssg-cf-bar` も上書きする)、`showValue: false` で文字を出さず帯だけにする。数値以外のセルには出ない。
- **カラースケール(`colorScale`)**: セル背景(`.ssg-body-cell--cf-scale`)を値に応じて染める。文字色は変えない(明るい段に制限してコントラストを保つ)。`type: 'sequential'`(既定)は 1 色相の淡 → 濃(`--ssg-cf-seq-min` → `--ssg-cf-seq-max`)。`'diverging'` は `mid`(省略時は `min < 0 < max` なら 0、それ以外は中央)を中立色(`--ssg-cf-div-mid`)にして、負側(`--ssg-cf-div-negative`)/ 正側(`--ssg-cf-div-positive`)を別の色相で濃くする。`colors` に CSS 色の配列(`[淡, 濃]` / `[負側, 中立, 正側]`)を渡すと差し替え。色の補間は CSS の `color-mix()` で行う(トークンや任意の CSS 色をそのまま混ぜられる)。
- **状態チップ(`chips`)**: 値(`String(value)`)→ 色味のマップ、または `ctx`(`cellClassName` の関数版と同じ)からチップを返す関数。チップ(`.ssg-chip.ssg-chip--<tone>`)はアイコン + ラベルのピルで、色だけで意味を運ばない(`icon: false` でアイコンなし。80px より細い列では余白を詰めてアイコンを外し、文字を優先する = 1.0.2 から)。`label` 省略時はセルの表示文字列(`valueFormatter` 適用後。セル内検索の強調もそのまま。`label` を書いたときはセル内検索も `label` を探す)、`color` で任意の色(`.ssg-chip--custom`)。マップに載っていない値 / 関数が `null` を返した値はふつうの文字のまま。
- **組み合わせ**: 1 列に `dataBar` と `colorScale` を同時に指定できる(帯は背景色の上)。`cellClassName` / `getRowClassName` の明示 style は条件付き書式より後勝ち。
- **影響範囲**: 表示だけ。CSV / TSV / クリップボード / `getExportData` / ソート / フィルターには影響しない。`renderCell` の列では、データバー(`dataBar`)とカラースケール(`colorScale`)はセルの背景に描かれ、中身は `renderCell` が描く(`chips` と `dataBar.showValue: false` は効かない)。`motion` が `'on'` なら帯の長さと背景色は値の変化で滑らかに変わる。
- **色のトークン**: `--ssg-cf-bar` / `--ssg-cf-bar-negative` / `--ssg-cf-seq-min` / `--ssg-cf-seq-max` / `--ssg-cf-div-negative` / `--ssg-cf-div-mid` / `--ssg-cf-div-positive` / `--ssg-cf-<tone>` / `--ssg-cf-<tone>-bg`(tone = neutral / info / good / warning / critical)。ダークテーマは段を選び直した別の値。

### flex と autoSize(列幅の決め方)

列幅を「グリッドに決めさせる」方法は 2 つあり、**決め方が異なる別概念**です。列ごとに使い分けでき、混在も可能です。どちらを使うべきか迷ったら下表で選びます。

| | flex(`column.flex`) | autoSize(列メニュー / 境界ダブルクリック) |
| --- | --- | --- |
| 何に合わせる | **コンテナの余り幅**(中身は見ない) | **セルの中身の長さ**(コンテナは見ない) |
| 反応性 | コンテナのリサイズに**追従してリアクティブに伸縮** | 実行時の内容で**固定 px を一度だけ算出**(以後自動追従しない) |
| 起動 | 列定義の `flex` を指定(= 宣言的) | 列メニュー「この列の幅を自動調整 / すべての列の幅を自動調整」、またはヘッダー境界(リサイズハンドル)の**ダブルクリック**でその列だけ(= 操作) |
| 適用範囲 | center 列(非 pinned)のみ | 任意の列 |
| 典型用途 | テーブルを横いっぱいに使う / 余白を特定列に吸わせる | 中身が切れないようにする |

- **flex** — `flex` を持つ center 列が「利用可能幅(コンテナ幅 − 行ヘッダー − pinned 合計 − `width` 固定列の合計)」を `flex` 比で分け合い、`minWidth`/`maxWidth` でクランプされます。配分した幅は整数 px に揃えます(端数は切り捨てて次の列へ回すため、各列は比どおりの幅との差が 1px 未満で、合計が利用可能幅をはみ出しません。端数による 1px の横スクロールバーを防ぎます)。固定列合計が利用可能幅を超えると flex 列は最小幅(`minWidth`、未指定時は内部既定 50px)まで潰れ、超過分は横スクロールになります。pinned 列では無視されます。
- **autoSize** — セルの中身に合わせて固定 px を一度だけ算出します(コンテナ幅は見ません)。算出時点の内容で幅が確定し、その後コンテナや内容が変わっても自動では追従しません。起動は列メニューのほか、ヘッダー境界(リサイズハンドル)の**ダブルクリック**でもその列を内容幅へ合わせられます(リサイズ可能な列のみ。AG Grid の境界ダブルクリック相当)。\
  計測は 2 段方式です。**Phase 1** で全表示行を canvas で概算して列ごとの最長候補を絞り、**Phase 2** で候補だけを grid root 配下の隠しセルで**実 DOM 実測**します。これにより**全行を見つつ**(画面外の最長値も反映)、**`valueFormatter` の整形結果・letter-spacing・padding まで実描画どおりに反映**され、はみ出しません。`suppressAutoSize: true` の列は計測対象から外れ `width` を維持します。\
  状態チップ(`conditionalFormat.chips`)の列は、チップの枠(余白とアイコン)と `label` ごと測ります(1.0.2 から)。\
  renderCell で独自 DOM(バッジ等)を描く列は、テキストでは幅が出ないため `estimateCellWidth` を指定します。指定列は Phase 1/2 のテキスト計測を使わず、**`estimateCellWidth(row)` が返す content 幅の全行 running-max + セル枠**で確定します(consumer 申告を信頼。mount なし)。\
  **制約 — `autoHeight: true` の列は autoSize の対象外です**(列メニュー / 境界ダブルクリック / すべての列の自動調整すべてでスキップし、`width` を維持)。autoHeight 列は「幅を固定して長文を**折り返す**」のが本来の挙動ですが、autoSize の計測は**単一行**で行うため、autoHeight 列を測ると折り返したい長文を1行幅にし、**極端に横長になる**ためです(列幅に既定の上限は無いため、長文ぶんだけ際限なく広がります)。長文列は autoHeight(折り返し)か、`maxWidth` 付きの固定幅(切り詰め)で運用してください。

flex 列を**手動リサイズ**すると、その列はドラッグした幅で**固定 px**に変わります(以後その列は flex 対象外)。**autoSize**(列メニュー / 境界のダブルクリック / 「すべての列の幅を自動調整」/ `autoSizeColumns`)で内容に合わせたときも同じで、合わせた幅の固定 px になり、窓の幅に追従しなくなります(flex のまま使いたい列は `suppressAutoSize: true`)。固定は、その列の `flex` / `pinned` / `width` の指定が変わる(pin 切替 / 親による差し替え)か、列のリセットを行うまで維持され、その後は再び flex に復帰します。表示切替 / 並べ替えや、同じ内容の `columns` を別参照で渡し直しただけでは解除されません。

### autoSizeColumns(データ投入時の自動フィット)

グリッド prop `autoSizeColumns?: 'onMount' | 'onDataChange' | false`(既定 `false`)で、**データ投入時に全列幅を内容へ自動フィット**できます。フィットの計測は上記 autoSize(列メニュー「すべての列の幅を自動調整」)と**同一エンジン**で、`'onMount'` は初回にデータが載った一度きり、`'onDataChange'` は `rows`(参照)が変わるたび(= データ差し替えのたび)に走ります。フォーム送信結果などを丸ごと差し替えて毎回合わせ直す用途は `'onDataChange'` が該当します。

- **`GridColumn.suppressAutoSize` との関係**: 同一エンジンのため、`suppressAutoSize: true` の列(および `autoHeight: true` の列)は**この自動フィットの対象からも外れ**、`width` を維持します。「大半の列は内容へ合わせつつ、特定の列だけ固定幅で見せたい」場合は、その列に `suppressAutoSize: true` + `width` を付けてください(per-column の opt-out)。`estimateCellWidth` を指定した列も、通常の autoSize と同じ規則(申告 content 幅の全行 running-max)で見積もられます。
- **発火 signal は `rows`(データ)の変化のみ**です。フィルター / ソート、列の並べ替え / 表示切替 / 固定(= `columns` 変化)では再フィットしません(手動操作の直後に幅が飛ぶのを避けるため)。したがって手動リサイズした幅は、次のデータ投入(`'onDataChange'`)で上書きされます(合わせ直したくない列は上記 `suppressAutoSize` で外します)。
- フィット幅は**内部の列幅 state に反映され、`onColumnsChange` は呼びません**。`columns` を controlled で保持していても競合しません。
- **serverSide(`dataSource`)では無効**です(未ロード行を測れないため。clientSide 限定)。
- 計測が重い場合は本番でも既存の計測オーバーレイが出ます(小規模データでは体感差はありません)。

```tsx
// 例: フォーム送信結果を丸ごと差し替え、そのたびに列幅を内容へ合わせ直す。
//   consumer 側は autoSizeColumns を渡すだけ(トークンや effect は不要)。
<SpreadsheetGrid
  rows={rows}                     // 送信のたびに新しい配列参照へ差し替える
  columns={columns}
  autoSizeColumns="onDataChange"
/>
```

### auto-height 行(可変行高)

行高を内容量に合わせて可変にする(長文を折り返して行を縦に伸ばす)機能です。**有効化には2つのスイッチが両方必要**です:

1. **グリッド props `autoHeight={true}`**(大本のスイッチ・既定 `false`)。
2. **少なくとも1列に `column.autoHeight: true`**。その列が折り返し(`white-space: normal`)、行高を駆動します。

内部判定は「**グリッド `autoHeight` && `column.autoHeight === true`**」で、**両方 true** のセルだけが可変になります(片方だけでは効きません)。複数列に `autoHeight: true` を付けた行では、**最も背の高いセル**が行高になります。

- **行数 gate**: auto-height はビュー行数が **50,000 行以内**のときだけ有効です。超えると uniform 行高(`rowHeight`)へ自動フォールバックします(prefix-sum のコストとブラウザの要素高さ上限のため。開発時は console 警告あり)。
- **`estimateRowHeight`**: 仮想化で画面外の未測定行に使う推定行高です(既定 `rowHeight`)。行が画面に入ると実測値へ置き換わります(**上限ではありません**)。
- 行高は**実測**(`autoHeight` の列のセルの中身の高さ。下限は基準の `rowHeight`)で、上限のクランプはありません。列幅を広げる等で内容が減れば行も縮みます。
- **改行**: `autoHeight` の列は値の改行どおりに折り返します(連続する空白は 1 つに詰めます)。改行を含む値を編集する列は `editor: { type: 'text', multiline: true }` にしてください(「セルエディタ」節)。
- **縦の揃え**: どのセルも箱は行の高さです。伸びた行では、`autoHeight` の列は中身を上(折り返した文章の 1 行目)に、ほかの列は真ん中にそろえます。グリッドの `verticalAlign`(`'top'` / `'center'`)で全部の列を、列の `verticalAlign` でその列だけを変えられます(列が優先)。1 行の行はどれも真ん中です。上にそろえたセルを編集するときは、エディタの文字もセルの 1 行目に出ます(1 行のエディタと IME の変換中の文字も。1.2.0 から。それまでは複数行のエディタだけで、1 行のエディタは真ん中に出ていた)。
- **`autoHeight` 列は autoSize の対象外**です(折り返し前提のため。上記「flex と autoSize」の制約を参照)。
- 折り返し位置の品質(日本語の文節折り返し等)は次節「日本語テキストの折り返し」を参照。

```tsx
<SpreadsheetGrid
  rows={rows}
  columns={[
    { key: 'id', title: 'ID', width: 80 },
    // ↓ この列が折り返して行高を駆動する
    { key: 'note', title: '備考', width: 320, autoHeight: true },
  ]}
  autoHeight            // ← 大本のスイッチ(これが無いと列側 autoHeight は無視される)
/>
```

### 日本語テキストの折り返し(word-break / BudouX)

`autoHeight: true` の列はセルが折り返され(行高可変)、この時点で**ブラウザ標準の禁則処理つき文字折り返し**が効きます(句読点・閉じ括弧を行頭に置かない等)。ここから先の「品質」は 2 段階です。

**① CSS のみ(ライブラリ改修ゼロ)** — 列の `wordBreak` / `lineBreak` で調整できます。特に **`wordBreak: 'auto-phrase'`** は Chromium(Chrome / Edge)で **BudouX による文節折り返し**(語の途中で割らない)を行います。社内向けなど Chromium 前提なら、これだけで文節折り返しが得られます(依存追加なし)。

```tsx
// Chromium(Chrome / Edge): CSS だけで文節折り返し。
{ key: 'desc', title: '説明', autoHeight: true, wordBreak: 'auto-phrase' }
```

> `auto-phrase` は Firefox 未対応、Safari は一部フラグ付き(BudouX ではなく独自エンジン)です。禁則の厳格化は `lineBreak: 'strict'` を併用します。

**② クロスブラウザ(BudouX を利用側で使用)** — 全ブラウザで文節折り返ししたい場合は、[BudouX](https://github.com/google/budoux)(Google 製・辞書レス・約 15KB・クライアント完結。Chromium の `auto-phrase` の裏側エンジンでもあります)を**利用側の `renderCell`** で使います。**本ライブラリは BudouX を同梱しません**(seam 方針。`getExportData()` と同じく依存は利用側が持ちます)。BudouX が挿入した改行機会(ゼロ幅スペース)でのみ折り返すよう、`wordBreak: 'keep-all'` を併用するのがポイントです。

```tsx
import { loadDefaultJapaneseParser } from 'budoux';
const parser = loadDefaultJapaneseParser();

// 列定義(利用側)
{
  key: 'desc',
  title: '説明',
  autoHeight: true,          // 折り返し = 行高可変
  wordBreak: 'keep-all',     // 文字間では切らない(ゼロ幅スペースでのみ折り返す)
  renderCell: ({ value }) =>
    parser.parse(String(value ?? '')).join('\u200b'), // 文節境界に ZWSP(値ごとに memo 推奨)
}
```

仮想化により描画されるのは可視セルのみ(数十件)なので、値ごとに memo すれば実コストは軽微です。

### 行グルーピング + 集計(rowGroup / aggFunc)

`column.rowGroup: true` の列でビュー行をグルーピングします(複数列指定時は `columns` 配列の出現順が階層順)。

```ts
const columns: GridColumn<Order>[] = [
  { key: 'region', title: '地域', width: 100, rowGroup: true },
  { key: 'rep', title: '担当', width: 100, rowGroup: true },
  { key: 'product', title: '商品', width: 160 },
  { key: 'qty', title: '数量', width: 90, align: 'right', aggFunc: 'sum' },
  { key: 'amount', title: '金額', width: 120, align: 'right', aggFunc: 'sum' },
];
```

- **画面からのグループ化**: 列のどれかに `rowGroup` を書いている(`false` を含む)表では、列メニュー(⋮)に「この列でグループ化」(その列を階層の一番下に足す)と、グルーピング中は「グループ化を外す」(すべての階層を外す)が出ます。どちらも `onColumnsChange` に `rowGroup` を変えた列定義を渡します(`onColumnsChange` が無い表には出ません)。階層は `columns` の並び順なので、今のグループ元の列より前にある列でグループ化すると、その列を最後のグループ元の列の後ろへ移します。集計のある列(`aggFunc`)と、表に出ている最後のデータ列(グループ化すると自動グループ列だけが残り、メニューから戻せなくなるため)には出ません。グループ化を最初は使わずに入口だけ出したいときは、どれか 1 つの列に `rowGroup: false` を書きます(項目は `rowGroup` を書いた列だけでなく、集計の列と最後のデータ列を除くすべての列に出ます。列ごとに出さない設定はありません)。「列のリセット」(列メニュー / ツールパネルの「すべての列を初期状態に戻す」)は、グループ化も最初の列定義の `rowGroup` へ戻します(1.0.1 から)。
- **自動グループ列**: グルーピング有効時、先頭にツリー表示列(インデント + 開閉シェブロン + ラベル + 件数)が注入され、グループ元列は表示から自動的に外れます。左固定列がある表では、自動グループ列も左に固定します(左ペインの先頭。展開トグル列と同じ。0.63.0 から)。自動グループ列は合成列で、列メニュー / ソート / 並べ替え DnD / autoSize / エクスポートの対象外です(手動リサイズ・列範囲選択は可能)。
- **集計**: `aggFunc` 指定列は、グループ行の同じ列位置に集計値を表示します。組み込み(`'sum' | 'min' | 'max' | 'avg' | 'count'`)は数値(`number`)と数値の文字列(`Number()` で有限になる文字列。`'1,200'` のような区切り入りは対象外)だけを数え、空値(`null` / `undefined` / `''` / 空白だけの文字列)・`true` / `false`・`Date`・配列などは対象外(`count` のみ配下 leaf 行数)。数値対象 0 件の sum / avg / min / max は空セルになります。カスタム関数(`GridAggFunc<T>` = `({ values, rows, column }) => unknown`)は返り値がそのまま表示されるため、整形済み文字列を返すこともできます。
- **集計値の整形**: 合計行と同じ書式です(0.63.0 から。これまでは素の値で `4115.333333` のように出ていました)。文字列はそのまま、`count` は件数(桁区切り)、列に `valueFormatter` があれば集計値にも適用され(leaf セルと表示が揃う。`numberFormatter()` の 3 桁区切り等)、無ければ数値は桁区切り + 小数 4 桁まで(カスタム集計の数値も同じ)。合計以外(平均 / 最小 / 最大 / 個数)は値の前に種類を小さく出します(`平均 4,115.33`)。ただしグループ行に leaf 行は無いため **formatter の `row` は `undefined`** です。`row` を読む formatter は `row?.x` のように `row` が無いときも動くように書いてください(カスタムの `aggFunc` が数値などを返したときも formatter は掛かります。型でも `row` は `T | undefined`)。カスタムの `aggFunc` が文字列を返したときは、formatter を通さずにそのまま出します(合計行と同じ。0.63.0 から。これまでグループ行では formatter に渡していました)。列幅に収まらない集計値は、合計行と同じく末尾を「…」にし、ポインタを乗せるとツールチップで全文を出します。平均は小数が長くなりやすく、`numberFormatter()`(既定は小数 3 桁まで)の 100px ほどの列では「平均 4,9…」のように切れます。小数の桁を `numberFormatter({ maximumFractionDigits: 0 })` などで決めるか、列を広げてください(書式は leaf のセルにも掛かります。集計だけ丸めるときは `aggFunc` を関数にして丸めた値を返す)。グループの件数(「(6,220件)」)も桁区切りです。
- **開閉**: シェブロン click / グループ行 double-click / グループ行上の `Enter`・`Space`。グループ行のセルを押すとそのセルがアクティブセルになるので、押してから `Enter` / `Space` でも開閉できます(矢印キーでグループ行へ移ったときと同じ)。命令的 API(下記)からも操作できます。開閉状態は UI 状態で、undo/redo・`getState()` の対象外です。
- **並び / フィルター**: グループの並びは「ソート適用後の初出順」です(グループ元列をソートすればグループごと並び替わる)。集計のある列(`aggFunc`)で並べ替えると、同じ親の下のグループもその集計値の順に並びます(0.63.0 から。金額の降順なら合計の大きいグループが上)。並べ替えの条件は先頭から見て、その階層のグループ元の列の条件が先にあればその列の順、集計のある列の条件が先なら集計値の順(空の集計値は末尾、同じ値は次の条件、それでも同じなら初出順)で、`manualSorting` では並べ替えません。グループ元列は表示から外れますが、そのソートと列フィルターは効きます(「並び替えを管理…」パネルの候補にはグループ元列が入り、自動グループ列は入りません。列フィルターはフィルターの管理パネルの「+ フィルターを追加…」に「地域(グループ化中)」のように出て、選ぶと自動グループ列の見出しの下に開きます。掛けたフィルターは管理パネルとチップバーに「(グループ化中)」として出て、✎ で開き直し、× で外せます)。フィルターは leaf 行に適用され、0 件になったグループは表示から消えます。グローバルフィルター(`enableGlobalFilter`)はグループ元列の値も探します(「関東」でその地域の行が残る)。ツールパネルの「列」タブではグループ元列を「(グループ化中)」として出し、表示 / 非表示は切り替えられません(値は自動グループ列に出るため)。ドラッグで並べ替えると階層の順番も入れ替わります(階層は `columns` の並び順)。空値は 1 つの「(空白)」グループへ集約されます。
- **leaf 限定の各機能**: グループ行は編集 / ペースト / クリア / コピー / 行選択 / エクスポートの対象外です(すべて leaf 行のみが対象)。エクスポート(scope `'view'`)は開閉状態に関わらず、フィルター / ソート後の leaf 行をすべて出力します(折りたたんだグループの配下も含む。`isRowExportable` の `ctx.viewRowIndex` は全展開時のビュー行 index)。表示から外れているグループ元の列は出力の先頭に入り(どの行がどのグループか分かる平らな表)、`includeGroupRows: true` で各グループの先頭に小計の行も入ります(帳票向け)。件数表示(bar の Rows / 行選択件数)も leaf 基準です。
- **見出しの文字**: グループ行の見出しは値の文字です(`'chubu'`)。列の `valueFormatter` の表示名にするときは `groupLabel: 'formatted'`、別の文字にするときは関数(1.1.0 から。「値と表示名が別の列」節)。
- **clientSide 限定**: serverSide(`dataSource`)では `rowGroup` は無視されます(開発時警告)。

グループ行の記述子は `GridGroupRow`(`groupKey` / `columnKey` / `value` / `label` / `level` / `leafCount` / `aggregates` / `collapsed`)としてバレルから公開されます(`getGroupRows()` の返り値。`collapsed` は折りたたんでいるか = 1.2.0 から)。グループ化と開閉を保存するときは `includeGroupingInState` を付けます(「状態の保存 / 復元」節)。

### 値と表示名が別の列

値はコード(`'transport'` / `'chubu'`)、画面は表示名(「交通費」「中部」)の列は、`valueFormatter` で表示名を出し、次の 3 つ(1.1.0 から)で残りもそろえます。どれも既定は 1.0 と同じ(値の文字)です。

```tsx
const REGIONS = [
  { value: 'kanto', label: '関東' },
  { value: 'chubu', label: '中部' },
];
const regionLabel = new Map(REGIONS.map((o) => [o.value, o.label]));

const columns: GridColumn<Order>[] = [
  {
    key: 'region',
    title: '地域',
    width: 120,
    editable: true,
    editor: { type: 'select', options: REGIONS, clipboard: 'label' }, // コピー・CSV は表示名、貼り付けた表示名は値へ
    valueFormatter: ({ value }) => regionLabel.get(String(value)) ?? String(value ?? ''), // セルは表示名
    groupLabel: 'formatted', // グループ行の見出しも表示名
    rowGroup: true,
  },
  // ...
];

<SpreadsheetGrid columns={columns} globalFilterMatch="both" ... /> // 「中部」でも「chubu」でも探せる
```

- **グループ行の見出し**(`groupLabel`): `'formatted'` で列の `valueFormatter`、関数でその返り値(`row` はそのグループの最初の行)。集計値は今までどおり列の書式です。
- **グローバルフィルター**(`globalFilterMatch`): `'display'` は画面の文字(`valueFormatter` の結果。`numberFormatter()` の列なら「43,340」)だけ、`'both'` は値の文字と画面の文字のどちらか。セル内検索(`find`)は今までどおり画面の文字です。clientSide だけで、serverSide ではサーバーへ渡す文字は変わりません(サーバーで表示名でも探す)。
- **列フィルターの候補**: set / select の列フィルターの候補(チェックボックスの一覧)は、行から集めると値(コード)のまま並ぶ(`valueFormatter` は通さない)。表示名で出すには、列の `filterOptions` に同じ候補(`{ value, label }`)を渡す(`filterOptions: REGIONS`)。条件の要約(上部バーの絞り込みのチップ・ツールパネル)は、もともと `filterOptions` か select エディタの `options` の label で出す。`filterOptions` を渡した列は、全選択から外す形(「すべて − 選ばなかった値」)にはならず、選んだ値だけの条件になる(候補が全部の値を覆うとは限らないため)。
- **コピー / 貼り付け / CSV**(select エディタの `clipboard: 'label'`): コピー・CSV / TSV・`getExportData` の `text` は候補の label(label が空の候補は値の文字)、貼り付けた文字は label ならその value、value ならそのまま、どちらでもなければ生文字列(label を先に見るので、ある候補の label が別の候補の value と同じ文字でも、表の中のコピーと貼り付けで値は変わらない。貼った文字が今の値の label と同じなら今の値のままなので、label の重なる候補でも貼り直しで値は変わらない(1.7.0 から。ほかのセルへ貼ると同じ label の最初の候補)。エディタで選んだ候補は読み替えずにその value を書く。印は列の `validate` で)。`formatClipboardValue` / `parseClipboardValue` を書いた列はそちらが勝ちます。select 以外の列(コードを `valueFormatter` で出すだけの列)は、`formatClipboardValue` / `parseClipboardValue` で同じことをします。

### 合計行(`totalRow`)

`totalRow` prop で、表の下端に合計行を固定表示します。どの列を何で集計するかは列の `aggFunc`(行グルーピングと同じ組み込み集計 / カスタム関数)で決め、フィルターをかけると見えている行だけで計算し直します。

```tsx
const columns: GridColumn<Order>[] = [
  { key: 'product', title: '商品', width: 160 },
  { key: 'qty', title: '数量', width: 90, align: 'right', aggFunc: 'sum' },
  { key: 'price', title: '単価', width: 110, align: 'right', aggFunc: 'avg', valueFormatter: yen },
  { key: 'amount', title: '金額', width: 120, align: 'right', aggFunc: 'sum', valueFormatter: yen },
];

<SpreadsheetGrid rows={rows} columns={columns} totalRow />
// 見出しを変える / 一部の列は値を渡す
<SpreadsheetGrid rows={rows} columns={columns} totalRow={{ label: '総計', values: { product: `${rows.length} 品目` } }} />
```

`TotalRowOptions<T>`(`totalRow` にオブジェクトで渡したとき):

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | `localeText` の `totalRowLabel`(`'合計'`) | 見出し。行ドラッグ / 展開トグルの合成列を除いた先頭列に出す(その列に値があるときは行番号の欄へ)。 |
| `values` | `Record<string, unknown>` | — | 列 key → 表示する値。指定した列は計算せずこの値を出す(`aggFunc` より優先。serverSide はこれだけ)。 |
| `renderCell` | `(ctx: TotalRowCellContext<T>) => ReactNode` | — | 値のあるセルの中身を差し替える。`ctx = { column, value, kind, text, caption }`(`kind` は `'sum' \| 'avg' \| 'min' \| 'max' \| 'count' \| 'custom' \| 'value'`、`text` は既定の表示文字列、`caption` は種類の見出し)。 |
| `height` | `number` | `rowHeight` | 合計行の高さ(px)。 |
| `className` | `GridSlotProps` | — | 行要素へ追加する class(または `{ className, style }`)。`classNames.totalRow` に加えて付与。 |

- **集計の対象**: フィルター / ソート後のデータ行です。ラベル行(`labelRow`)は数えず、行グルーピング中は折りたたんだグループの行も数えます。数値の判定は行グルーピングの集計と同じで(数値と数値の文字列だけ)、`count` は対象の行数です。数値対象が 0 件の sum / avg / min / max は空セルになります。
- **表示**: 合計以外の組み込み集計(平均 / 最小 / 最大 / 個数)は値の前に小さく種類を出します。値の整形は列の `valueFormatter` を使います(グループ行と同じく合計行に元の行は無いため **`row` は `undefined`**。`row` を読む formatter の列は `renderCell` か `values` で整形してください)。文字列(カスタム集計 / `values` の文字列)はそのまま出します。`count` の件数と `valueFormatter` の無い列の数値は、下部バーの選択範囲の集計と同じ書式(桁区切りあり・小数は 4 桁まで・浮動小数の誤差は丸める)です。列の `renderCell` / `cellClassName` は合計行には使いません(行データが無いため)。中身の差し替えは `totalRow.renderCell` で行います。列幅の自動調整(列メニュー / 境界のダブルクリック / すべての列の自動調整)は合計行の表示(種類 + 値)も収まる幅にし、列幅で切れた値はポインタを乗せるとツールチップで全体を出します。
- **位置**: 縦スクロール中は表の下端に留まり、行が少ないときは最後の行の直後に来ます。横スクロールと左右の固定列には通常の行と同じく付いていきます。最後までスクロールすると最終行は合計行のすぐ上に来て、キーボード操作 / `scrollToRow` で行を見せるときも合計行の裏に隠しません(最後までスクロールした状態で合計行を出したときも最終行を見せたまま)。範囲選択 / 行ドラッグ / フィルハンドルのドラッグで合計行の上へポインタを動かすと、本体の見えている最後の行として扱い、自動スクロールは合計行の上端から始まります。
- **表示専用**: セル選択 / 編集 / 貼り付け / コピー / クリア / 行選択 / 右クリックメニューの対象外です(押しても選択は動きません)。件数表示(bar の Rows)やビュー行 index には数えません。
- **エクスポート**: 既定では含みません。`exportCsv` / `getExportData` の `includeTotalRow: true` で、scope `'view'` のときだけ末尾に 1 行出します(値は生値。見出しは先頭列に値が無いときだけ先頭列へ)。`getExportData` は `rowKinds` の `'total'` で判別できます。
- **serverSide(`dataSource`)**: 全件を持たないため計算しません。サーバーで集計した値を `values` で渡してください。
- **アクセシビリティ**: 表の最後の行(`role="row"`)として読み上げます(`aria-rowcount` に 1 行足す)。
- **見た目**: 行は `.ssg-total-row`、セルは `.ssg-body-cell.ssg-total-cell`、種類の見出しは `.ssg-total-caption`。トークン `--ssg-total-row-bg` / `--ssg-total-row-text` / `--ssg-total-row-border`(上辺の区切り線)。

### 固定行(`pinnedTopRows` / `pinnedBottomRows`)

`pinnedTopRows` / `pinnedBottomRows` に行の配列を渡すと、列見出しのすぐ下 / 表の下端に固定して表示します。目標値・前年の実績・平均のように、本体の行と見比べたい行に使います。本体の行(`rows`)とは別の配列で、本体の件数・並べ替え・フィルターには入りません。

```tsx
const target: Sale = { id: 'target', region: '目標', q1: 1200, q2: 1300, q3: 1400, q4: 1500 };
const lastYear: Sale = { id: 'last-year', region: '前年', q1: 980, q2: 1110, q3: 1240, q4: 1320 };

<SpreadsheetGrid
  rows={rows}
  columns={columns}
  rowKeyGetter={(row) => row.id}
  pinnedTopRows={[target]}
  pinnedBottomRows={[lastYear]}
  totalRow
/>
```

- **表示**: セルは本体の行と同じ規則で描きます(列の `valueFormatter` / `renderCell` / `cellClassName` / `getRowClassName`、`editor: { type: 'checkbox' }` の印、複数選択(`multiple`)の名前のチップ、条件付き書式の色とチップ。条件付き書式の最小 / 最大は本体の行で決まります)。`renderCell` / `cellClassName` の ctx と `getRowClassName` の ctx には `pinned`(`'top'` / `'bottom'`)が入り、`rowIndex` / `sourceRowIndex` は固定行の中の位置(0 から)、`isActive` / `isSelected` / `isEditing` は `false`、`readOnly` は `true` です。`renderCell` の `setValue` は何もしません。展開行(`detailRow`)があっても `renderCell` の ctx の `detail` は入りません(固定行は展開しない)。入力の検査の印(`validate`)とメモ(`cellNote`)は出しません。行ドラッグのハンドル / 展開のトグル / 自動グループ列のセルは空です。行の高さは `rowHeight` で、`autoHeight` の列も伸びません(1 行で省略)。行見出しはピンの印です。
- **位置**: 上の固定行は列見出しの下、下の固定行は表の下端(合計行があればそのすぐ上。`pinnedBottomRowsPlacement: 'belowTotal'` なら合計行の下)に留まり、本体の行はその間を流れます。行が少ないときは、下の固定行は最後の行の直後に来ます。横スクロールと左右の固定列には通常の行と同じく付いていきます。キーボード操作 / `scrollToRow` / `scrollToCell` で行を見せるときは固定行の裏に隠しません(上へ見せる行は上の固定行の下、下へ見せる行は下の固定行の上)。
- **表示専用**: セル選択 / 編集 / 貼り付け / コピー / クリア / 行選択 / 右クリックメニュー / 行のホバー / セル内検索(`find`)/ 変わった値のフラッシュ(`highlightChanges`)の対象外です(押しても選択は動きません)。件数表示(下部バーの行数)・ビュー行 index・`getRowNumber`・選択範囲の集計・合計行の集計には数えません。値を変えるときは配列を作り直して渡します。
- **エクスポート**: 既定では含みません。`exportCsv` / `getExportData` の `includePinnedRows: true` で、上の固定行を本体の行の前、下の固定行を本体の行の後(合計行の前。`pinnedBottomRowsPlacement: 'belowTotal'` なら合計行の後)に出します(範囲の選択(scope `'selection'`)では出しません)。値の規則は本体の行と同じで、`getExportData` は `rowKinds` の `'pinned'` で判別できます。
- **列幅の自動調整**: 固定行の値も収まる幅にします。
- **serverSide(`dataSource`)**: そのまま使えます(固定行は渡した配列から描くので、サーバーから取り直しません)。
- **アクセシビリティ**: 表の行(`role="row"`)として読み上げ、`aria-rowcount` に数えます(上の固定行は見出し行の次、下の固定行はデータ行の後。合計行との順は画面と同じ)。行見出しの名前は「上に固定 1」「下に固定 1」(`localeText` の `pinnedTopRow` / `pinnedBottomRow`)。
- **見た目**: 上下の器は `.ssg-pinned-rows`(`.ssg-pinned-rows--top` / `.ssg-pinned-rows--bottom`)、行は `.ssg-pinned-row`(`data-ssg-pinned="top"` / `"bottom"`)、セルは `.ssg-body-cell.ssg-pinned-cell`。背景はトークン `--ssg-pinned-row-bg`、本体との境の線は `--ssg-pinned-row-border`。
- **`/lite`**: 機能の部品は `pinnedRowsFeature`(`createSpreadsheetGrid({ features: { pinnedRows: pinnedRowsFeature } })`)。

### 列のグループ(多段の列見出し)(`columnGroups`)

`columnGroups` に列のグループを渡すと、列見出しの上に、いくつかの列をまとめた見出しの段を足します(1.6.0 から)。グループは列の `key` で書き、`columns` はそのまま使えます。

```tsx
import { SpreadsheetGrid, type GridColumnGroup } from '@ishibashi0112/spreadsheet-grid';

const columnGroups: GridColumnGroup[] = [
  {
    key: 'tokyo',
    title: '東京倉庫',
    collapsible: { keep: ['tokyoTotal'] },
    children: [
      { key: 'tokyoH1', title: '上期', children: ['tokyoApr', 'tokyoMay'] },
      'tokyoTotal',
    ],
  },
  { key: 'osaka', title: '大阪倉庫', children: ['osakaApr', 'osakaMay'] },
];

<SpreadsheetGrid columns={columns} columnGroups={columnGroups} onColumnsChange={setColumns} … />
```

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `key` | `string` | (required) | グループのキー。グループどうしで重ならない文字列(列のキーと同じでもよい)。開閉の状態(`closedColumnGroups`)・`setColumnGroupOpen`・エクスポートの `columnGroups` で使う。 |
| `title` | `string` | (required) | 見出しに出す名前。 |
| `children` | `readonly (string \| GridColumnGroup)[]` | (required) | 中の列(`columns` の列の `key`)と入れ子のグループ。見出しの並びは `columns` の並びで、`children` の順は使わない。同じ列を 2 つのグループに入れたときと、同じ `key` のグループが 2 つあるときは先に書いた方を使う(開発時に警告)。`columns` に無いキーは無視する(開発時に警告)。中に列が 1 つも無いグループは出さない。 |
| `collapsible` | `boolean \| { keep?: readonly string[] }` | `false` | 開閉できるグループにする。見出しに開閉のボタンを出し、閉じると `keep` に書いた列(書かない / どれも表示していないときは、画面の並びで表示している列の先頭。行のグループ化の間はグループ元の列を除く)だけを見せる。外のグループを閉じたときは、外のグループの `keep` だけで決める(中のグループの開閉は、開いたときに戻る)。閉じても隠す列が無いグループ(列が 1 つ / `keep` がすべての列)は、開閉できないグループと同じに扱う(ボタンを出さない)。 |
| `headerAlign` | `'left' \| 'center' \| 'right'` | `'left'` | 名前の寄せ。`'left'` は横にスクロールしても名前を見えている所の左に留め、`'right'` は右に留める。`'center'` はグループの幅の真ん中(留めない)。 |
| `className` | `string` | — | グループの見出しのセルに足す class。 |
| `renderHeader` | `(ctx: ColumnGroupHeaderRenderContext) => ReactNode` | — | 名前の代わりに描くもの。`ctx = { group, open, collapsible, width }`(`group` はこの定義、`width` はそのペインの中のグループの幅)。開閉のボタンと掴み手はグリッドが描く。中身はセルの幅で切る(はみ出さない。文字の省略(…)は中身の側で)。中のボタンや入力欄を押しても列は選ばない(列の `renderHeader` と同じ)。横にスクロールしてグループが画面の外へ出たときと `columnGroups` を変えたときは描き直すので、中の部品の状態は外に持つ。 |

- **段の数**: 一番深いグループで決まり、開閉や列を隠しても変わりません。グループに入らない列と浅いグループの列の見出しは上の段まで伸び、名前を一番下に出します。行番号・行ドラッグのハンドル・展開トグル・自動グループの列(グリッドが足す列)もグループに入らず、上まで伸びます。段の高さは `columnGroupHeaderHeight`(既定は列見出しの行と同じ)。
- **固定列**: 左右の固定列の境目をまたぐグループは、ペインごとに分けて名前をそれぞれに出します。同じグループの列が離れて並んでいるとき(間に別の列がある)も、続いている所ごとに見出しを分けます。
- **列を動かす**(`onColumnsChange` 指定時): 列の見出しを掴んで動かせるのは同じグループの中だけです(グループの外へ出る位置では、一番近い置ける位置に縦線を出します。隠した列(`visible: false`・閉じて隠した列)の前後も見て、ほかのグループの中へ入らない位置に入れます)。グループの見出しの掴み手(⋮⋮)を掴むと、そのペインの中のグループの列(閉じて隠した列も含む)をまとめて動かします(置けるのは外のグループの中だけ。`columnDragMotion: 'live'` でもゴースト + 縦線)。固定のペインをまたいで移すと、列の固定も変わります(グループの中の列を固定のペインへ運ぶと、グループはペインごとに分かれます)。列メニューで固定を外した列は、同じグループの中央の列の隣へ戻ります。
- **幅**: グループの見出しの右端を引くと、中の見えている列の幅を今の比のまま変えます(各列の `minWidth` / `maxWidth` を守る)。グループの右端のダブルクリックでは何もしません(幅の自動調整は列見出しの右端か列メニューで)。
- **選ぶ**: グループの見出しを押すと、そのペインの中のグループの列をまとめて選びます(`Shift` を押しながらで、今の選択(列の選択かアクティブセル。前に押したグループは丸ごと残す)から広げる。押したまま横へ動かすと、グループの列を含めたまま広げる)。
- **開閉**: `collapsible` のグループは、見出しのボタンか `setColumnGroupOpen(key, open)` で開閉します。列メニュー(アクティブセルで `Alt+↓`、または見出しの ⋮)の一番上にも、その列が入っている開閉できるグループの「… を閉じる」/「… を開く」を出します(外側から。閉じているグループの中のグループは出さない)。キーボードだけで開閉するときはこれを使います。開閉が変わるたびに `onColumnGroupOpenChange({ groupKey, open, closedGroups })` を呼びます。閉じて隠した列は、列を隠したのと同じく選択 / コピー / 検索 / エクスポートに入りません(列の `visible` は変えない)。開閉してもアクティブセルと選択は列に付いていきます(隠れた列にあったものはそのグループが残す列へ。選択は選んでいた列のうち残った列まで)。横のスクロールの位置は変えません。閉じているグループは `getState()` の `closedColumnGroups` に入り(開閉でも `onStateChange` を呼ぶ)、`initialState` / `applyState` で戻せます。列のリセット(列メニュー / ツールパネル)は列定義だけを戻し、開閉は戻しません。
- **同じ名前の列**: 並べ替えとフィルターのパネル、フィルターを足す選択、フィルターのチップ、バーの並べ替えの文、フィルターのポップオーバーの見出しでは、同じ名前(`title`)の列があるときだけ、見分けられるところまでグループの名前を前に付けます(「Q1 › 差」。倉庫ごとに同じなら「東京 › Q1 › 差」)。列見出しと、バーの `slotContext.columns` は変えません。
- **エクスポート**: 既定では入りません。`exportCsv` / `getExportData` の `includeColumnGroups: true` で、見出しの行の前にグループの段を出します(CSV はグループの最初の列にだけ名前を書く。`getExportData` は `columnGroups` に段ごとの `{ key, title, start, span }`)。段の数は画面と同じく変わらないので、深い段の列をすべて隠すと、その段は空の行(`getExportData` は空の配列)になります。
- **ツールパネル**: 「列」タブはグループごとにまとめて(入れ子のグループは一段ずつ右へ)並べます。グループのチェックは中の列が全部表示のときにチェック、一部のときに「−」で、押すと中の列をまとめて隠す(全部表示のとき。表示の列が無くなるときは先頭の列を残す)か、まとめて表示します(検索で絞っているときは見えている中の列だけ)。検索はグループの名前でも当たり、列のつまみで動かせるのは同じグループの中だけです(列見出しのドラッグと同じ)。
- **読み上げ**: 段ごとに `role="row"`、グループの見出しは `role="columnheader"` + `aria-colspan`(「アクセシビリティ」節)。

### セルの結合(`spanRows` / `colSpan`)

列の `spanRows: true` で、今の並び(並べ替え・絞り込み・開閉の後)で値が同じ隣り合う行を縦に 1 つのセルにします。`colSpan` は行ごとに、セルが右の列も使う数を返します(1.16.0 から)。行のデータ(`rows`)は変えず、見え方だけを変えます。`/lite` では `cellSpanFeature` を足します(`standardFeatures` には入っていない)。

```tsx
const columns: GridColumn<Member>[] = [
  { key: 'dept', title: '部署', width: 120, spanRows: true },
  // 部署が同じときだけチームを結ぶ(別の部署の同じ名前のチームはつなげない)
  { key: 'team', title: 'チーム', width: 120, spanRows: ({ rowA, rowB }) => rowA.dept === rowB.dept && rowA.team === rowB.team },
  { key: 'name', title: '名前', width: 160 },
  // 小計の行はメモを右の列まで広げる
  { key: 'memo', title: 'メモ', width: 240, colSpan: ({ row }) => (row.kind === 'subtotal' ? 2 : 1) },
  { key: 'amount', title: '金額', width: 120 },
];
```

| 場面 | 動き |
| --- | --- |
| 結ぶ条件 | `true` は値を `Object.is` で比べる(`Date` は時刻、配列は中身)。空の値(`null` / `undefined` / `''` / 空の配列)は結ばない。関数は `{ valueA, valueB, rowA, rowB, column }`(上の行が A)を受けて結ぶかを返す |
| 切れる所 | グループ行・ラベル行・入力行の前後、展開行を開いた行の下、ツリーデータで深さが変わる所、ページの境(ページ送り)。ツリーデータの木の列(`treeData.column`。`spanRows` / `colSpan` を書くと開発時に 1 回警告)と、子を持つ行の集計のセルは結ばない |
| 横の結合 | `colSpan` は見えている列で数え(列を隠すと、その右の見えている列を使う)、固定の境(左固定 / 中央 / 右固定)と合成列(展開のトグル・行ドラッグの掴み手)は越えない。縦の結合と重なったら縦が勝つ。隠れた右の列の値は行のデータに残り(ふつうのコピー・CSV・エクスポートには出る)、`Delete`・貼り付け・置換では書かない |
| 文字 | 結合の上に寄せ、縦にスクロールしても結合の見えている所の一番上に留まる。マウスを重ねた行の色は結合のセルに塗らない |
| 選択とキー | 結合のどこを押しても左上のセルがアクティブ。範囲の選択は結合をすべて含むように広がる。キーで結合に入ると入った行(列)を覚え、結合を出るときはそこから動く(Excel と同じ)。`Home` / `End` / `Ctrl+←` / `Ctrl+→` も入った行から動く。`Shift`+矢印・`Shift`+クリックで広げた範囲は、縮める・選び直すと広げる前の起点と終わりから求め直す。1 画面より高い結合を押してもスクロールしない(キーで移ったときは、左上の行が見えていなければ左上へスクロールする)。`PageDown` / `PageUp` は結合の端から 1 画面動く。値が変わって結合が伸び、アクティブセルや範囲の端が結合に隠れたら左上へ寄せる。`startEditing` に隠れたセルを渡すと結合の左上を編集する |
| 編集 | エディタは結合の見えている一番上の 1 行に開く(`multiline` は結合の高さ)。確定・チェックボックス・貼り付け・切り取り・`Delete`・置換は、結合したすべての行へ同じ値を書く(`onRowsChange` は 1 回、元に戻すも 1 回)。ただし `canEditCell` が `false` の行と `validate` で拒んだ行には写さない(その行で結合が切れる)。`select` の `fillRow` のほかの項目もすべての行へ書く。貼り付けで結合の隠れた行(縦の結合の 2 行目から・横の結合の右の列)へ来た値は書かず、左上の値(横の結合ではそのセルの値)と違えば `onPasteSkipped` に `'readOnly'` で知らせる(切り取りの元も空にしない)。1 つの結合のコピー(と切り取り)は 1 つの値として貼る(貼った先が結合ならその結合を埋め、ほかの結合へははみ出さない)。貼った範囲が下の結合の途中までなら、範囲の外の行は書き換えず、結合はそこで分かれる。何も変わらない書き込みでは `onRowsChange` を呼ばない |
| コピーと書き出し | ふつうのコピー・CSV / TSV・`getExportData` の `rows` は行ごとに同じ値を出す(横の結合で隠れた列は、その行の自分の値)。書式つきのコピー(`copyFormat: 'rich'`)は `rowspan` / `colspan` で書く。`getExportData({ includeCellSpans: true })` の `cellSpans` に結合の位置(出す行の中で求め、ページの境と、展開行を開いた行の下では切らない。Excel の結合セルに渡せる。「Excel / スプレッドシート エクスポート」節。`/lite` では `exportFeature` も要る) |
| 検索 | 結合のセルは 1 つと数える(置換の数も。ページ送りではページごと) |
| 集計と変更の追跡 | 選択範囲の集計(合計・平均・データの個数)は行ごとに数える(3 行の結合は 3 つ)。右クリックメニューの「このセルの変更を取り消す」(`trackChanges`)は結合のすべての行のそのセルを取り消す |
| 効かないとき | serverSide(`dataSource`。開発時に 1 回警告)・行のドラッグの間(離すと戻る)・読み込み中の骨組みの行。結合がある間は `animateRows` が止まり、`autoHeight` の行の高さは結合のセルの中身では決めない |

公開の CSS は結合のセルの `.ssg-body-cell--spanned`(`aria-rowspan` / `aria-colspan` と `data-ssg-row-span` / `data-ssg-col-span` が付く)と、その中で文字を留める `.ssg-cell-span-content`。

### ツリーデータ(`treeData`)

`rows` は平らな配列のまま、`treeData.getParentKey(row)` が親の行のキー(`rowKeyGetter` の値)を返すと、開閉できる階層の表になります(1.9.0 から)。

```tsx
type Dept = { id: string; parentId: string | null; name: string; budget: number };

const columns: GridColumn<Dept>[] = [
  { key: 'name', title: '部署', width: 220 },
  { key: 'budget', title: '予算', width: 120, align: 'right', aggFunc: 'sum' },
];

<SpreadsheetGrid
  rows={rows}
  columns={columns}
  rowKeyGetter={(row) => row.id}
  treeData={{ getParentKey: (row) => row.parentId, column: 'name', defaultOpenDepth: 1 }}
  onRowsChange={setRows}
/>
```

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `getParentKey` | `(row: T) => GridRowKey \| null \| undefined` | (required) | 親の行のキー。`null` / `undefined` は一番上の行。親のキーが `rows` に無い行と、親をたどると自分に戻る行(循環)は一番上に置く(開発時に 1 回警告)。同じ親の下の順は `rows` の順。木の形は `rows` の配列が変わったときに調べ直す(`getParentKey` だけを替えたときや、行のオブジェクトの親をその場で書き換えたときは、`rows` も新しい配列で渡す)。 |
| `column` | `string` | (required) | 字下げと開閉の印を出す列の `key`。その列は今までどおり編集でき、`renderCell` の列でもグリッドが字下げと印を描く(`renderCell` が描くのは印の右の中身)。 |
| `defaultOpenDepth` | `number \| 'all'` | `'all'` | 最初に開く深さ。`'all'` は全部開く、`n` は深さ `n` 未満の行を開く(`0` なら一番上の行だけが見える)。 |

- **開閉**: 印を押す、木の列のセルで `Alt+Shift+↓`(開く)/ `Alt+Shift+↑`(閉じる)(Mac は `Option`。`Enter` は編集なので使わない)、ハンドルの `setTreeRowOpen(rowKey, open)` / `expandAllTreeRows()` / `collapseAllTreeRows()` / `revealRow(rowKey)`(親を開いてその行までスクロール)。開閉してもアクティブセルと選択は行に付いていき、閉じて隠れた行にあったものは閉じた親へ移ります。開閉は `animateRows` の動き(行グルーピングと同じ)。閉じている親は `getState().closedTreeRows` に入り(開閉でも `onStateChange` を呼ぶ)、`initialState` / `applyState` の `closedTreeRows` で戻せます(書いた行を閉じ、ほかは開く)。
- **並べ替え**: 同じ親の下のきょうだいの中で並べます。親は子を連れて動きます。集計のある列(`aggFunc`)で並べると、子を持つ行は集計値で比べます。
- **絞り込み**: 列フィルターと全体フィルターは、当たった行とその下の行すべてを当たった行として出し、そこまでの親も出します(親の名前で探すと、その下の行がすべて見える)。当たっていない親は薄い文字(行に `.ssg-body-row--tree-unmatched`)で、件数は当たった行(当たった行の下の行を含む)の数です。当たった行までの親は開いて見せますが、手で閉じられます。当たった行の下の行の開閉は今の開閉のままです。絞り込みの間の開閉は控えで、絞り込みを外すと絞り込む前の開閉に戻ります(`getState().closedTreeRows` は絞り込む前の開閉のまま)。
- **親の行の値**: 既定は親も自分の値です。`aggFunc` を書いた列だけ、子を持つ行のセルに下にある末端の行(子の無い行)の集計を出します(行グルーピングと同じ集計と書式。絞り込みの間は当たった行だけ)。木の列は `aggFunc` を書いても(合計行に個数を出すときなど)子を持つ行も自分の値です。そのセルは編集・貼り付け・フィル・`Delete` の対象外で、コピーとエクスポートは集計値、検索と選択範囲の集計は数えません。合計行(`totalRow`)は末端の行だけを集計します(親の集計と二重に数えない)。
- **選択・編集・コピー・貼り付け・フィル**: 見えている行の並びに対して今までどおりです(閉じた中の行は範囲に入らない)。行選択の全選択は絞り込みで当たった行の全部です(閉じた中の行も、当たった行の下の行も入れ、当たっていない親は入れない。行グルーピングと同じ)。木の列のセルの編集の入力欄は字下げと印の右から始まります。
- **検索(`find`)**: 閉じた中の行にも当たり、その結果へ移るときに親を開きます。
- **エクスポート**: scope `'view'` は開閉に関わらず、見せる行(絞り込みで当たった行とそこまでの親)を親から順に出します(行グルーピングと同じ。`isRowExportable` の `viewRowIndex` は全部開いたときのビューの行の番号)。`getExportData` の `treeLevels` に行ごとの深さ(一番上 = 0)が入ります。CSV の木の列の字下げは既定でしません(`exportCsv({ treeIndent: true })` で深さ 1 つに全角の空白 1 つ、文字列ならその文字を深さの数だけ)。
- **`renderCell` / `cellClassName` / `cellNote`**: ツリーデータの行のセルの `ctx.tree` に `{ level, hasChildren, open, aggregate, setOpen }` が入ります(`hasChildren` は見えている子があるか、`aggregate` は子を持つ行の集計のセルか。`cellClassName` / `cellNote` の `ctx.tree` は `setOpen` の無い `CellTreeState`)。子を持つ行の集計のセルでは `ctx.value` が集計値です。木の列はグリッドが字下げと印を描き、`renderCell` が描くのはその右の中身です。
- **読み上げ**: 本体は `role="treegrid"` で、行に `aria-level` / `aria-expanded`(見えている子がある行)/ `aria-setsize` / `aria-posinset`。開閉の印の名前は「(行の名前)を開く / 閉じる」(`localeText` の `expandTreeRow` / `collapseTreeRow`。名前が空か空白だけの行は「行 3 を開く」= `treeRowNumber`)。
- **一緒に使えないもの**: `rowGroup` / `labelRow` / `enableRowDrag`(ツリーデータを使い、それらは効かない)、serverSide(`dataSource`。ツリーデータが効かない)。どれも開発時に警告します。`rowKeyGetter` が無いときは平らな表のままです(開発時に警告)。
- **見た目**: 字下げは深さ 1 つに `--ssg-tree-indent`(既定 `16px`)。列幅の自動調整は、木の列に見えている行の一番深い字下げと印の幅を足します。木の列のセルに `.ssg-tree-cell`、開閉の印に `.ssg-tree-toggle`、行に `data-ssg-tree-level`(深さ。一番上 = 0)、当たっていない親の行に `.ssg-body-row--tree-unmatched`、子を持つ行の集計のセルに `.ssg-body-cell--tree-aggregate` が付きます。集計のセルの見た目は行グルーピングの集計と同じで、編集できないことを見せたいときはこのクラスへ色を当てます(例: `.ssg-body-cell--tree-aggregate { color: var(--ssg-readonly-text); }`)。
- **最初の版に入れないもの**: SSRM での子の後読み・親の付け替え(ドラッグ / キー)・親のチェックで子をまとめて選ぶ・入れ子の `children`。
- **`/lite`**: 機能の部品は `treeDataFeature`(`createSpreadsheetGrid({ features: { treeData: treeDataFeature } })`)。無い構成では `treeData` / `onTreeRowOpenChange` は効かず(平らな表)、開発時に 1 回警告する。

### 展開行(Master/Detail)(`detailRow`)

`detailRow` prop を渡すと、各行を「展開」してマスター行の直下に消費側 UI(カード)を差し込めます(AG Grid の Master/Detail 相当)。行グルーピングが「ライブラリがグループ行を作る」機能なのに対し、展開行は「行の下に何を出すかを利用側が全面的に決める」動線です。両者は独立で併用もできます。

```tsx
<SpreadsheetGrid
  rows={rows}
  columns={columns}
  rowKeyGetter={(row) => row.id}
  detailRow={{
    height: 220,
    isExpandable: (row) => row.lines.length > 0,
    render: ({ row, rowKey, collapse }) => (
      <OrderLinesPanel order={row} onClose={collapse} />
    ),
  }}
  onExpandedDetailRowKeysChange={(keys) => save(keys)}
/>
```

`DetailRowOptions<T>`:

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `render` | `(ctx: DetailRowRenderContext<T>) => ReactNode` | (required) | 展開行の中身。`ctx = { row, rowKey, rowIndex, sourceRowIndex, collapse }`(`rowIndex` はビュー行 index、`collapse()` はその展開行を閉じる)。帯の内側のカード要素(`.ssg-detail-card`、`data-ssg-detail` 属性つき)に描画される。 |
| `height` | `number` | `200` | 帯の高さ(px)。**固定高**で、中身が超えるとカード内でスクロールする(auto 高は非対応)。 |
| `isExpandable` | `(row: T, ctx: { rowKey; sourceRowIndex }) => boolean` | 全行展開可 | 行ごとの展開可否。`false` の行はトグルが描画されず、命令的 API / `ctx.detail.toggle()` からの展開も no-op。 |
| `showToggleColumn` | `boolean` | `true` | 専用トグル列(幅 28px・タイトル無し、行ヘッダーの右隣 = 先頭列。左固定列があるときは左固定側)を自動挿入する。`false` にすると列は挿入されず、任意の列の `renderCell` から `ctx.detail.toggle()` でトグルを自前配置する(下記)。 |
| `className` | `GridSlotProps` | — | カード要素へ追加する class(または `{ className, style }`。`classNames.detailCard` に加えて付与)。 |

- **表示**: 帯はマスター行の直下・グリッド全幅(3 ペインとも背景を描画)で、カードは中央ペインに `position: sticky` で置かれ、横スクロールしてもビューポート左端(左固定ペインの右隣)に留まります。幅は中央ペインの可視幅です。展開しても**行の順序・view index は変わらず**(第 3 の行種は作らない)、後続行が帯の高さぶん下がります。展開時にスクロール位置は動かしません。
- **状態**: 展開状態は `rowKeyGetter` の行キーで保持されるため、ソート / フィルター / 行の追加削除を跨いで同じ行に追従します(フィルターで除外中の行は帯が出ず、復帰すると再表示)。展開中の行を `rows` から消すと、そのキーは展開中から外れて `onExpandedDetailRowKeysChange` が呼ばれる(同じキーの行を足し直しても閉じたまま。serverSide は対象外)。`rows` を読み込む前に `setDetailRowExpanded()` で戻したキーは、その行が来るまで残る。UI 状態で undo/redo・`getState()` の対象外。永続化は `onExpandedDetailRowKeysChange` + `setDetailRowExpanded()` で行います。
- **マウント**: カードは仮想化の描画窓に載っている間だけマウントされます(スクロールアウトでアンマウント、戻ると再マウント)。カード内で保持したい状態は消費側で `rowKey` をキーに持ってください。
- **`Tab` の順番**: 最終列の `Tab` はその行のカードの最初の入力欄などへ入り、カードの最後の要素の `Tab` でグリッドの外へ出ます(ほかの行のカードは通らない)。`Shift+Tab` は逆順(カードの最初の要素 → その行の最終列のセル、グリッドの後ろから戻るとアクティブセルの行のカードの最後の要素)。カードから portal で出したダイアログやポップオーバーの中の `Tab` は、ブラウザの既定のまま(またはそのフォーカストラップのまま)です。カードの中にフォーカスがあるまま閉じたとき(`collapse()` / トグル / `ctx.detail.setExpanded(false)` / ハンドルの `setDetailRowExpanded(key, false)` / `collapseAllDetailRows()`)は、その行のセル(列はアクティブセルの列)をアクティブセルにしてフォーカスを表へ戻し、そのセルが見える範囲の外なら見える位置までスクロールします(閉じたカードと一緒にフォーカスが消えないように)。
- **イベント境界**: カード内のキーボード / クリップボード / 右クリック / ダブルクリック / ドラッグ開始はグリッド本体へ伝播しません(カード内の input で矢印キーを押してもアクティブセルは動かない)。カード内にフォーカスがある間は、グリッド側のフォーカス復帰(編集確定・popover close 後)がフォーカスを奪いません。**カード内に別の `SpreadsheetGrid` をネスト**しても、外側の自動高さ実測 / 列ヘッダー検索は内側のセルを対象にしません。
- **入れ子のグリッドから親の行へ書き戻す**: カードの中のグリッドの編集を外側の `rows` へ反映するとき、親の `setRows` で直接差し替えると、外側のグリッドは外からの差し替えとして「元に戻す」の履歴を消します。外側の履歴を残したいときは、外側のハンドルの `applyRows(next)` で渡します(外側の履歴に積まれ、外側の `Ctrl/Cmd+Z` でその書き戻しも戻せる)。内側のグリッドの履歴は内側の編集だけを持ち、書き戻した後は内側の `rows` が外から差し替わるので消えます(戻すときは外側の `Ctrl/Cmd+Z`)。
- **開閉の操作**: トグル列の ▸ / ▾ を押すと開閉します(押してもアクティブセルと選択は動かず、`onActiveCellChange` も呼ばれません)。キーボードでは、アクティブセルをトグル列へ移して(行の先頭のデータ列から `←`)`Enter` / `Space` で開閉します(開閉できない行では何もしない)。命令的 API(`setDetailRowExpanded` ほか)からも操作できます。
- **`renderCell` からの操作(`ctx.detail`)**: `detailRow` 有効時、`CellRenderContext` に `detail: { expanded, expandable, toggle(), setExpanded(bool) }` が入ります(無効時は `undefined`)。`showToggleColumn: false` と組み合わせて、商品名セルの横などにトグルを自前配置できます。
- **選択 / アクティブセル**: 帯はセルではないため選択・アクティブセルの対象外です。帯を跨ぐ範囲選択のハイライトは帯を避けて分割描画されます。
- **serverSide(`dataSource`)**: 使えますが、(1) クエリ(フィルター / ソート / グローバル)が変わると展開状態は**すべて閉じ**ます(結果セットが総入れ替えされ、未ロード行のキーを走査できないため)。(2) 未ロード行の帯は表示されません。
- **上限**: 帯は auto-height 行と同じ可変行高ジオメトリで描画するため、`rows × rowHeight + 展開中の帯の合計` が 15,000,000px(36px 行で約 41 万行。Firefox は 8,000,000px = 約 22 万行)を超える構成では帯を描画しません(開発時警告。展開状態は保持され、行数を絞ると表示されます)。行だけでこの上限を超える間は、展開のトグル(▸)も出さず、`Enter` / `Space` でも開閉しません(`ctx.detail.expandable` も `false`。1.0.1 から)。
- **行グルーピング併用**: 展開できるのは leaf 行のみ(グループ行は対象外)。

### ラベル行(見出し / 区切り行)(`labelRow`)

`labelRow` prop を渡すと、`rows` の中の特定の行を「見出し(区切り)行」として扱えます。Excel のシートに置く節見出しの行と同じもので、データ行の間に置いた**その位置**に全幅の帯として描画され、行数には数えません。行の型 `T` も `rows` / `onRowsChange` の型も変わらないため、Excel / CSV 取り込みデータの形そのままで使えます([ガイド](https://spreadsheet-grid.vercel.app/docs/guides/label-rows))。

**行グルーピングとの違い**

| | ラベル行(`labelRow`) | 行グルーピング(`rowGroup`) |
| --- | --- | --- |
| 何をするか | `rows` の中に**置いた位置**の見出し行を帯で描く | **列の値**で行をまとめ直し、グループ行を作る |
| 並び順 | `rows` の並びそのまま(ソートはセクション内に閉じる) | グループ単位に並び替わる |
| 集計 / ツリー / 開閉 | 無し | あり(`aggFunc` / 自動グループ列 / 開閉) |
| データ源 | 行データそのもの(`isLabelRow` で識別) | 列定義(`rowGroup: true`) |
| 併用 | **不可**(`rowGroup` 有効中はラベル行を表示しない。開発時警告) | |

```tsx
type Row = { id: string; kind?: 'label'; code: string; name: string; qty: number };

<SpreadsheetGrid
  rows={rows}                       // ラベル行はデータ行と同じ配列に混在させる
  columns={columns}
  rowKeyGetter={(row) => row.id}
  labelRow={{
    isLabelRow: (row) => row.kind === 'label',
    getLabel: (row) => row.name,
    sticky: true,                     // 縦スクロール中も現在セクションの見出しをヘッダー直下に固定
    render: ({ label, sectionRowCount }) => (
      <>
        <strong>{label}</strong>
        <span className="text-gray-500">{sectionRowCount} 件</span>
      </>
    ),
  }}
/>
```

`LabelRowOptions<T, L>`(`L` はラベル行の型。`isLabelRow` を型ガードで書くと推論され、書かなければ `T`):

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `isLabelRow` | `(row: T, sourceIndex: number) => boolean`(型ガード `row is L` も可) | (required) | ラベル行の識別。`rows` / 本関数が変わったときに全行を 1 パス評価するため純粋・軽量であること。型ガード(`(row): row is Section => …`)で書くと、`getLabel` / `render` / `height` / `className` / `exportText` の `row` がその型になる(下記)。 |
| `getLabel` | `(row: L) => string` | (required) | 表示文字列。既定描画(`render` 未指定時)/ エクスポート / `aria-label` に使う。 |
| `render` | `(ctx: LabelRowRenderContext<L>) => ReactNode` | — | 中身の React 描画(装飾)。`ctx = { row, rowKey, rowIndex, sourceRowIndex, label, sectionRowCount }`(`sectionRowCount` はフィルター後のセクション内データ行数。serverSide では `undefined`)。 |
| `height` | `number \| ((row: L) => number)` | `rowHeight` | ラベル行の高さ(px)。行ごとに変えるときは関数。 |
| `className` | `GridSlotProps \| ((row: L) => GridSlotProps \| undefined)` | — | 行要素へ追加する class(または `{ className, style }`)。`classNames.labelRow` に加えて付与。 |
| `sticky` | `boolean` | `false` | 縦スクロール中、現在セクションのラベル行を列ヘッダー直下に固定する。次のラベル行が到達すると押し上げられて交代する(clientSide のみ)。キーボード操作 / `scrollToRow` / `scrollToCell` で上の行を見せるときは、固定した見出しの下に置く(裏に隠さない)。 |
| `sortMode` | `'section' \| 'follow' \| 'hide'` | `'section'` | ソート / フィルター適用時の扱い(下記)。 |
| `keepEmptySections` | `boolean` | `false` | フィルターで中身が 0 件になったセクションのラベル行を残す。 |
| `exportText` | `(row: L) => string \| Array<string \| number \| null \| undefined>` | `getLabel` を先頭列へ | エクスポート(`includeLabelRows: true`)時の出力値。文字列は先頭列(他列は空)、配列は列順にそのまま。 |

- **行の型を分ける(TypeScript)**: データ行とラベル行を別の型にして `rows` を union(`type Row = Sale | Month`)にするときは、`isLabelRow` を型ガード(`(row): row is Month => row.kind === 'label'`)で書くと、`getLabel` / `render` / `height` / `className` / `exportText` の `row` が `Month` になります(中でもう一度絞らなくてよい)。TypeScript 5.5 以上なら `(row) => row.kind === 'label'` も型ガードと推論されます。型引数を書くときは `<SpreadsheetGrid<Row, Month>>` と 2 つ書きます(1 つだけ `<SpreadsheetGrid<Row>>` と書くと、型ガードにしても `row` は `Row` のままで、`getLabel` の中で `Property 'label' does not exist` になります)。変数に置くときは `LabelRowOptions<Row, Month>` です。
- **セクション**: ラベル行から次のラベル行の直前までを 1 区間とみなします。最初のラベル行より前の行は「ラベル無しの区間」です。
- **ソート / フィルター(`sortMode`)**: `'section'`(既定)= 並べ替えは各セクションの中だけで行い、ラベル行の位置は動かない。フィルターで 0 件になったセクションはラベルごと消える(`keepEmptySections` で残せる)。`'follow'` = 全体を並べ替え、ラベル行は「元のセクションの先頭に来るデータ行」の直前に付いて移動する(元から中身の無いセクションのラベルは、続くセクションのラベルの直前に並ぶ。消えるのはフィルターで 0 件になったときだけで、`keepEmptySections` で残せる)。`'hide'` = ソート / フィルター中はラベル行を出さない。ソートもフィルターも無いときは 3 モードとも `rows` の並びそのものです。
- **表示**: 帯は 3 ペインとも描き、中身(`getLabel` の文字列 / `render` の要素)は中央ペインに `position: sticky` で置かれ、横スクロールしてもビューポート左端(左固定ペインの右隣)に留まります(展開行カードと同じ機構)。行ヘッダー「#」は空欄で、データ行の行番号はラベル行を飛ばした通し番号になります。既定表示は左のアクセント線 + 太字(トークン `--ssg-label-row-bg` / `--ssg-label-row-text` / `--ssg-label-row-accent`)。
- **操作の対象外**: ラベル行はセルを持たないため、セル選択 / 編集 / コピー / クリア / チェックボックス行選択 / ホバー / コンテキストメニューの対象になりません。矢印キー(↑ / ↓)はラベル行に止まらず読み飛ばし、貼り付けはラベル行を飛ばして次のデータ行へ続けます(行は落ちません)。件数表示(バーの「行 X / Y」・行選択件数)はデータ行のみを数えます。範囲選択の塗りはラベル行の上も通過して描かれます(グループ行と同じ)。
- **行ドラッグ併用**: データ行はセクションを跨いで移動できます(移動先のセクションに所属が変わる)。ラベル行自体は掴めません。ソート / フィルター中に操作不可になる規則は従来どおりです。
- **展開行併用**: 可。ラベル行は展開できません(データ行のみ)。
- **serverSide(`dataSource`)**: サーバーが `getRows` の結果にラベル行を含めて返し(`totalRowCount` にも数える)、`isLabelRow` で識別します。セクションの並べ替え / `sectionRowCount` / 縦固定(`sticky`)/ ラベル行の `height` はサーバー行モデルでは適用されず、件数表示はサーバー総数のままです。
- **エクスポート**: 既定では出力に含みません(scope `'raw'` でもデータ行として出ません)。`exportCsv` / `getExportData` の `includeLabelRows: true` で 1 行として出力し、`getExportData` は `rowKinds` で行種を返します(「Excel / スプレッドシート エクスポート」節のレシピ参照)。コピー(`Ctrl/Cmd+C`)には含まれません。
- **上限**: `height` を指定した場合は可変行高ジオメトリで描画するため、論理全高が 15,000,000px(Firefox は 8,000,000px)を超える構成では上書きを諦めて `rowHeight` に戻ります。

ラベル行の記述子は `GridLabelRow<T>`(`{ kind: 'label', row, sourceIndex, label, sectionRowCount }`)としてバレルから公開されます(`LabelRowOptions<T>` / `LabelRowRenderContext<T>` / `LabelRowSortMode` も同様)。

### 行ドラッグ並び替え(`enableRowDrag`)

`enableRowDrag` を付けると、先頭のハンドル列(⋮⋮)を掴んで行を上下へ動かせます(AG Grid の managed row dragging 相当)。並び替えの結果は通常の編集と同じく `onRowsChange` で新配列として返るため、消費側は `rows` を差し替えるだけです。

```tsx
const [rows, setRows] = useState(initialRows);

<SpreadsheetGrid
  rows={rows}
  onRowsChange={setRows}
  columns={columns}
  rowKeyGetter={(row) => row.id}
  enableRowDrag
  isRowDraggable={(row) => !row.locked}
  onRowMove={({ rowKey, fromIndex, toIndex, rows }) => saveOrder(rows)}
/>
```

- **操作**: ハンドルを押して上下へドラッグすると、挿入位置に水平のガイド線が出ます。ドロップで確定し、影響行が新しい位置へスライドします(`prefers-reduced-motion` では即時)。`Escape` / ドラッグ中にウィンドウからフォーカスが外れるとキャンセルします。グリッドの枠外で離したときは、既定の `'ghost'` はキャンセル、`rowDragMotion: 'live'` は直前に見えていた位置へ確定します。上下端に近づくと自動スクロールします(仮想化された画面外の行へも運べます)。
- **ゴースト**: ドラッグ中はポインタ追従のピルに、先頭の(合成列でない)表示列の表示値(`valueFormatter` 適用後)を出します。値を文字で出さない列(`valueFormatter` の無い `renderCell` の列・チェックボックスのエディタの列・`showValue: false` のデータバーの列)は飛ばします。空なら「行 N」。
- **データ契約**: 確定時は「1 要素を移動した新配列」(未変更行は参照共有)を `onRowsChange` に渡し、その直後に `onRowMove` を呼びます。掴んだ行の直上 / 直下(動かない位置)で離した場合はどちらも呼ばれません。履歴ラッパ経由のため `Ctrl/Cmd+Z` / `undo()` で戻せます。
- **有効条件**: clientSide(`rows` + `onRowsChange`)専用です。`dataSource`(serverSide)/ 行グルーピング中 / `onRowsChange` 未指定ではハンドル列を挿入しません。`readOnly` は関係しません(並び替えはセル編集ではないため)。読み取り専用時に並べ替えも止めたい場合は `enableRowDrag={!readOnly}` を渡します。
- **ソート / フィルター中**: 表示順と `rows` の順が一致しないため、ハンドルは淡色(`.ssg-row-drag-handle--disabled`)+ 理由のツールチップになり操作できません(列はそのまま残るのでレイアウトは跳ねません)。解除すると復帰します。
- **展開行との併用**: 展開中のマスター行は詳細パネルごと一緒に移動します(`rowDragMotion: 'live'` でも、掴んだ行のパネルはポインタに付いてきて、退避する行のパネルも一緒に退避します。下へ引くときは、空く隙間が掴んだ行 + パネルと重なるよう、パネルの下端の位置で落とす位置を決めます)。ドロップ位置の判定は詳細パネルの高さ込みで、パネルの上は「マスター行の下」として扱います。
- **ハンドル列**: 合成列のため、列メニュー / ソート / 列 DnD / autoSize / エクスポート / 並び替え管理パネルの対象外です。左固定列があるときは左固定側に、展開行トグル列よりさらに先頭に入ります。
- **落とせる先を決める**(`canDropRow`。1.2.0 から): ラベル行のまとまりの中だけで動かす、など落とせる先を決めるときは `canDropRow` で `false` を返します。`false` の位置ではガイド線を出さず(ゴーストは枠の外と同じ薄い見た目)、離しても動かしません。`rowDragMotion: 'live'` では落とせる最後の位置に留まり、そこで離せばそこへ動きます。`params` の `rowAbove` / `rowBelow` は落とした後に掴んだ行のすぐ上 / すぐ下に来る行です。

  ```tsx
  // ラベル行(カテゴリ)のまとまりの中だけで動かす
  const sectionOf = useMemo(() => {
    const map = new Map<string, string>();
    let section = '';
    for (const row of rows) {
      if (isLabel(row)) section = row.id;
      else map.set(row.id, section);
    }
    return map;
  }, [rows]);

  <SpreadsheetGrid
    enableRowDrag
    canDropRow={({ row, rowAbove }) =>
      rowAbove !== undefined && (isLabel(rowAbove) ? rowAbove.id : sectionOf.get(rowAbove.id)) === sectionOf.get(row.id)
    }
    ...
  />
  ```

- **命令的 API**: `moveRow(rowKey, toIndex)` は表示状態(ソート / フィルター)に関わらず元配列上で移動します(`onRowsChange` → `onRowMove` の順。`canDropRow` は効きません)。
- **表示方式**: `rowDragMotion: 'live'` で、ドラッグ中に掴んだ行がポインタに追従し、周囲の行がリアルタイムに退避する見せ方になります(スロット解決は `'ghost'` と共通)。
- **スタイル**: `.ssg-row-drag-handle`(+ `--disabled`)/ `.ssg-body-cell--row-drag-handle` / `.ssg-row-drop-indicator` / ドラッグ中の行 `.ssg-body-row[data-ssg-row-dragging]`。色はトークン(`--ssg-drop-indicator` / `--ssg-glyph-*` / `--ssg-ghost-*`)です。

## 命令的 API(ref ハンドル / `SpreadsheetGridHandle<T>`)

状態(列幅・可視・sort・filter 等)は controlled のまま、**prop では表現しづらい一発操作**だけを ref ハンドルで提供する。`ref` prop で受け取る(利用側で `forwardRef` は不要。React 19 は ref-as-prop のまま、React 18.3 ではグリッドが内部で `forwardRef` に包むので、どちらも同じ書き方)。ただし、グリッドを自分の関数コンポーネントで包んで(`function Grid(props) { return <SpreadsheetGrid {...props} /> }`)その包んだ側へ `ref` を渡すときは、React 18 では包む側を `forwardRef` にする(React 18 では `ref` が props として届かない。`SpreadsheetGridProps` に `ref` があるので型は通る)。

```tsx
import { useRef } from 'react';
import {
  SpreadsheetGrid,
  type SpreadsheetGridHandle,
} from '@ishibashi0112/spreadsheet-grid';

const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
<SpreadsheetGrid<Row> ref={gridRef} columns={cols} rows={rows} />;
// gridRef.current?.scrollToRow(5000, { align: 'center' });
// const csv = gridRef.current?.exportCsv({ scope: 'selection' });
```

`viewRowIndex` / `colIndex` は**ビュー座標**(フィルター/ソート適用後の表示 index。`colIndex` は固定列を含む視覚順 = 左→中央→右)。`viewRowIndex` はラベル行・グループ行も 1 行に数え、`colIndex` は行ドラッグのハンドル列・展開トグル列・自動グループ列(ライブラリが足す列)も数える。行キー / 列キーからは `getViewRowIndex(rowKey)` / `getColIndex(columnKey)` で引ける。アクティブセルは表示位置に付く(上の行を消すと、同じ位置に来た別の行を指す。Excel と同じ)。範囲外 index は内部でクランプ/無視する。表示行数が減った(rows 差し替え / フィルター / グループの折りたたみ等)ときも、はみ出したアクティブセル / 選択範囲は範囲内へ詰められる(アクティブセルは最終行へ寄せ、範囲ははみ出した部分を切り詰める。0 行になったらセル / 行の選択とアクティブセルは解除)。列が減ったとき(`columns` から外す / 非表示にする)も同じく最終列へ寄せて切り詰める(0 列になったらアクティブセルとセル / 列の選択は解除)。グリッドの中で列を変えたとき(見出しのドラッグ・列メニューの「列の固定」と「列を隠す」・ツールパネルの「列」タブ・列のリセット)は、アクティブセルはその列に付いていき(その列を隠したときは同じ位置のまま)、選択はアクティブセルの 1 セルになる(1.3.0 から。それまでは外れていた。列メニューのグループ化を変えたときは外れる)。貼り付けの後の選択も書き込んだ範囲まで。行が 0 件のときの `selectCell` / `selectRange` / `setActiveCell` は何もしない。このため `getActiveCell()` / `getSelection()` が存在しない行や列を返すことはない。

**外したグリッドのハンドル**(1.3.0 から): グリッドを外した(アンマウントした)後も、変数に残したハンドルは呼べる。状態を変えるメソッド(`applyRows` / `undo` / `selectCell` / `applyState` / `scrollToRow` など)は何もせず(値を返すものは何もしなかったときの値: `startEditing` / `focusNewRow` / `commitNewRow` / `openCellNote` は `false`、`replaceNext` は `{ replaced: 0, skipped: 0 }`、`replaceAll` はそれで解決する Promise)、開発ビルドでだけ console に 1 回警告する。読むメソッド(名前が `get` / `is` / `can` / `export` / `download` で始まるもの)は外したときの値を返す(外す直前に `getState()` を保存する書き方のため)。ただしスクロールの位置は表の要素から読むので、`getScrollPosition()` は `null`、`isAtBottom()` は `false` を返す(位置を残したいときは外す前に読むか、`onScroll` で覚えておく)。同じグリッドがまた描かれたら元どおりに動く。

### スクロール

| メソッド | 説明 |
| --- | --- |
| `scrollToRow(viewRowIndex, { align? })` | 指定行を可視域へ。`align`(既定 `'auto'`): `'auto'`(最小スクロール。見える高さより背の高い行は上端に合わせる) / `'start'` / `'center'` / `'end'`。`labelRow.sticky` の表では、`'start'` と上へ動かす `'auto'` は行を固定した見出しの下に置く。 |
| `scrollToCell(viewRowIndex, colIndex, { align? })` | 指定セルを縦横とも可視域へ。固定列(左右ピン)は常に可視のため横スクロールしない。`'auto'` では、見える幅より広い列は左端に合わせる。 |
| `scrollToTop()` / `scrollToBottom()` | 先頭 / 末尾へ。行高を実測するモード(auto-height 列 / 展開行)でも、`scrollToBottom()` は直後の計測で総高が伸びた分を短時間(約 1 秒・上スクロールで中断)自動で再補正し、1 回の呼び出しで末尾に届く。 |
| `getVisibleRowRange()` | 現在描画中の行ウィンドウ `{ startIndex, endIndex }`(end 排他)。空は `null`。 |
| `getScrollPosition()` | 現在のスクロール位置 `{ top, left }`(px)。値はスクロールコンテナの生の `scrollTop` / `scrollLeft` で、`setScrollPosition` / `onScroll` と同一基準(往復で一貫)。未マウント時は `null`。 |
| `isAtBottom()` | 縦のスクロールが末尾(下端)にあるか(`boolean`。中身が見える高さより低いときも `true`、2px 以下の差は末尾(拡大縮小の小数や、Firefox が 100 万行の表の高さを丸める分)。未マウント時は `false`)。ログのように行が増えるたびに末尾を見せる表で、行を足す前に呼んで末尾を追うかを決める。`onScroll` の `atBottom` も同じ判定。1.2.0 から。 |
| `setScrollPosition({ top?, left? }, { behavior? })` | スクロール位置の設定(px)。省略側は現状維持・スクロール可能範囲へクランプ。`behavior` は `'auto'`(既定・即時)/ `'smooth'`。2 グリッドの双方向同期では `'auto'` を推奨(`'smooth'` は途中フレームの `onScroll` が `source:'user'` になり得る)。 |

スクロール変化の**通知**は props 側の `onScroll` で受け取る(`{ top, left, source, atBottom }`・rAF で 1 フレーム 1 回に間引き。`atBottom` は末尾にいるか = `isAtBottom()` と同じ判定。1.2.0 から)。`source: 'api'` は `setScrollPosition` / `scrollTo*` 系由来(と、スクロールの位置を縮めて写す大きな表で、行の増減のときに見ている行を保つための合わせ直し)、`'user'` はそれ以外(ホイール / ドラッグ / キーボード等。絞り込みや行の高さの測り直しで表が縮み、ブラウザが位置を詰めた分も `'user'` で届くので、「人が動かした」の判定には使えない)。2 グリッドの双方向スクロール同期は「`onScroll` で `source === 'user'` のときだけ相手の `setScrollPosition` を呼ぶ」ことでループを止められる。 末尾を追う(ログのように行が増えるたびに末尾を見せる)ときは、行を足す前に `isAtBottom()` で末尾にいるかを確かめ、末尾にいたら足した後に `scrollToBottom()` を呼ぶ(`onScroll` の `source` では判定しない。人が上へ戻したかは `onScroll` の `atBottom` で分かる。1.1 までは `.ssg-scroll-container` の `scrollHeight - scrollTop - clientHeight < 1` で確かめていた)。絞り込みを外して表が伸びたときのように、行を足す以外で末尾から離れたときも追い続けるなら、その後に `scrollToBottom()` を呼ぶ。

### 選択 / アクティブセル

| メソッド | 説明 |
| --- | --- |
| `getActiveCell()` | 現在のアクティブセル `{ row, col }`(なければ `null`)。`selectCell` / `setActiveCell` / `applyState` の直後に同じ処理の中で読んでも、変えた後の値を返す(選択・行選択・展開行の読み取りも同じ)。 |
| `setActiveCell(cell \| null, { scrollIntoView? })` | アクティブセル設定(`null` で解除)。`scrollIntoView: true` で可視化も行う(固定列のセルでも縦方向へスクロールする)。中央ペイン(固定でない列)のセルは、指定が無くてもアクティブセルの位置が変わると見える位置までスクロールされる(クリック / キー操作と同じ動き)。ラベル行(`labelRow`)を指したときは、下のデータ行(無ければ上)へ寄せる。フォーカスは移さない(続けてキー操作や入力を受けたいときは `focus()` も呼ぶ)。 |
| `getSelection()` | 現在の選択状態(`GridSelection`)。範囲を足した表(`multiRangeSelection`)では最後の範囲(アクティブセルのある範囲)。 |
| `selectCell(viewRowIndex, colIndex, { scrollIntoView? })` | 単一セル選択(クリック相当)。スクロールの扱いと、ラベル行を指したときの扱いは `setActiveCell` と同じ。クリックと違ってフォーカスは移さない(続けてキー操作や入力を受けたいときは `focus()` も呼ぶ)。 |
| `selectRange(range, { scrollIntoView? })` | セル範囲選択(ドラッグ相当)。アンカーは `range.start`。`range.start` がラベル行のときは、範囲はそのままで、アクティブセルだけを範囲の向き(無ければ逆)のデータ行へ寄せる。範囲がラベル行だけのときは、寄せたデータ行の同じ列の範囲にする。 |
| `clearSelection()` | 選択解除。 |
| `getSelectedRows()` | 選択に交差する行(distinct)を返す。範囲を足した表(`multiRangeSelection`)ではすべての範囲に交差する行(重なりは 1 回、表の並び順)。serverSide はロード済み行のみ。 |
| `getSelectionRanges()` | すべての範囲(`NonNullable<GridSelection>[]`。1.19.0 から)。足した順で、最後が `getSelection()`(アクティブセルのある範囲)。選択が無ければ `[]`。行の番号は `getSelection()` と同じ(ページ送りがあっても通し番号)。 |
| `selectRanges(ranges, { scrollIntoView? })` | 範囲をまとめて選ぶ(1.19.0 から。`getSelectionRanges()` の戻りをそのまま渡せる)。最後の範囲の始まりにアクティブセルを置く(ラベル行なら `selectRange` と同じく寄せる)。はみ出しは詰め、重なりはそのまま持つ。`[]` は選択を外す(アクティブセルは残す)。`multiRangeSelection` が効いていない表では最後の範囲だけを選ぶ(開発時に 1 回警告)。ページ送りの表は最後の範囲のページへ替え、そのページに入らない範囲は外す(開発時に警告)。範囲は 100 まで(古い方から外す)。 |
| `getViewRowIndex(rowKey)` | 行キー(`rowKeyGetter` の値)から今の表示位置(`viewRowIndex`)を返す。表示に無い行(フィルターで外れた / 閉じたグループの中 / serverSide で未ロード)は `-1`。表示されているラベル行(`labelRow`)のキーと、差分の表示の削除の行(`showRemoved`。1.13.0 から)のキーも引ける(グループ行は対象外。どちらもセルを持たないので、その位置へ `selectCell` すると次のデータの行を選ぶ)。並び替えや絞り込みの中で行を足して選ぶときは、`rows.findIndex` の代わりにこれを使う(`rows` の位置は表示位置と違う)。 |
| `getColIndex(columnKey)` | 列キーから今の `colIndex`(固定列と、行ドラッグのハンドル列などライブラリが足す列を含む視覚順)を返す。表示していない列(`visible: false` / グループ化中のグループ元列)は `-1`。 |
| `getRowNumber(rowKey)` | 行キーから、行番号の列に出ている番号(1 始まり)を返す。ラベル行(`labelRow`)は数えないので、ラベル行があると `getViewRowIndex(rowKey) + 1` とは違う。ラベル行のキーと表示に無い行は `null`。「3 行目に誤りがあります」のように、利用者が画面で見る行番号でメッセージを出すときに使う。 |
| `getRowKey(viewRowIndex)` | 表示位置(`viewRowIndex`)から行キーを返す(`getViewRowIndex` の逆。1.14.0 から)。アクティブセル(`getActiveCell()`)や選択の行を行キーで知るのに使う。ラベル行は `rowKeyGetter` の値。範囲外・整数でない位置・グループ行・入力行(`newRow`)・serverSide でまだ読み込んでいない行は `null`。 |
| `getRowCounts()` | 下部バーの「行 3 / 12」と同じ数 `{ shown, total, loading }`(`GridRowCounts`。1.14.0 から)。`shown` は絞り込みの後のデータの行の数(行グルーピングで閉じたグループの中の行・ツリーデータで閉じた親の下の当たった行も数える)、`total` はすべてのデータの行の数(ラベル行は数えない)。serverSide はどちらもサーバーの件数。`loading` は serverSide でサーバーから読んでいる間 `true`(条件を変えてから取り直しを始めるまでの待ち・見えている範囲の取得・保存を待つ間。行がそろっていれば `false`。clientSide はいつも `false`)。 |

> 注: `getSelectedRows()` は**セル範囲選択**に交差する行です。下の**チェックボックス行選択**(`enableRowSelection`)とは別レイヤーで、そちらは `getSelectedRowKeys()` / `getSelectedRowData()` を使います。

### フォーカス / 編集の開始

| メソッド | 説明 |
| --- | --- |
| `focus()` | グリッド(キー操作を受ける要素)へフォーカスを移す(`imeDirectInput` 有効時は入力受けへ)。右クリックメニューから開いたモーダルを閉じた後など、キーがグリッドへ届かなくなったときに呼ぶ。 |
| `focusNewRow()` | 入力行(`newRow`)の最初の編集できるセルへ移り、見える位置へスクロールしてフォーカスをグリッドへ移す(打つとそのまま入力行の編集が始まる。1.10.0 から)。移ったら `true`。入力行が無い(`newRow` が効いていない)・編集できる列が無いときは `false` で何もしない。 |
| `commitNewRow()` | 入力行(`newRow`)の下書きを今すぐ行にする(`rows` の末尾へ足して `onRowsChange` 1 回。1.10.0 から)。キーボードの保存(`Ctrl+S` など、フォーカスがグリッドに残る操作)の前に呼ぶ。入力行を編集中なら、先にエディタを確定する(フォーカスはグリッドへ戻る)。行にしたら `true`。下書きが無い・入力行が無いときは `false`。 |
| `startEditing(viewRowIndex, colIndex)` | そのセル(引数なしの `startEditing()` はアクティブセル。片方だけは渡せない)の編集を始める(`F2` と同じ。今の値でエディタを開く)。セルを単一選択にして見える位置へスクロールし、フォーカスもエディタへ移す。始めたら `true`。編集できないセル(`readOnly` / `editable: false` / `canEditCell` / checkbox 列 / グループ行 / ラベル行)・範囲外・編集中は `false` で何もしない。 |

```tsx
import { flushSync } from 'react-dom';

// 行を足して、その行の「名前」をすぐ編集する(並び替え中でも、足した行の表示位置を行キーで引く)。
const addRow = () => {
  const row = { id: crypto.randomUUID(), name: '' };
  flushSync(() => setRows((prev) => [...prev, row]));
  const grid = gridRef.current;
  const viewRowIndex = grid?.getViewRowIndex(row.id) ?? -1;
  const colIndex = grid?.getColIndex('name') ?? -1;
  if (viewRowIndex >= 0 && colIndex >= 0) grid?.startEditing(viewRowIndex, colIndex);
};
```

### 行選択(チェックボックス選択)

`enableRowSelection` を有効にしたチェックボックス行選択の状態を操作します(`getSelectedRows()`=セル範囲由来とは別物)。記述子は `RowSelectionModel = { type: 'include'; rowKeys } | { type: 'exclude'; rowKeys }`(exclude=全選択のうち除外。全選択をキー列挙せず表現)。

| メソッド | 説明 |
| --- | --- |
| `getRowSelection()` | 現在の行選択記述子(`RowSelectionModel`)。 |
| `setRowSelection(model)` | 行選択記述子を設定。controlled 時は `onRowSelectionChange` 経由で親へ委譲(内部 state は書かない)。 |
| `getSelectedRowKeys()` | 選択中の行キー配列。`include` はそのまま O(選択数)、`exclude` は現在の全行から除外を差し引いて列挙(O(行数))。serverSide はロード済みキーのみ。 |
| `getSelectedRowData()` | 選択中の行データ。行の探索が要るため O(行数)。キーで足りるなら `getSelectedRowKeys()` を推奨。serverSide はロード済み行のみ。 |
| `getSelectedRowCount()` | 選択件数。`exclude` は 総行数 − 除外数 で一定コスト。 |
| `isRowSelected(rowKey)` | 指定キーが選択中かを O(1) 判定。 |
| `selectAllRows()` | 全行を選択(exclude モード=キーを列挙しない)。 |
| `clearRowSelection()` | 行選択をすべて解除。 |

**操作(有効時)**: 行ヘッダ(行NO)ガター全体が選択のヒット領域。multiple はクリックでトグル・shift+クリック/ガタードラッグで範囲、single は常に 1 行。ヘッダ左上コーナーは tri-state の全選択チェック(`enableSelectAllRows`。フィルターで行が隠れている間は見えている行だけを選ぶ / 外す)。参照性能維持のため判定は Set の O(1)、全選択は除外集合でキーを materialize しません(フィルター中の見出しのチェックボックスは見えている行のキーを並べる)。

**controlled**: `rowSelection`(記述子)または `selectedRowKeys`(include 糖衣)を渡すと controlled。`onRowSelectionChange` で変化を受け、親が prop を更新して反映します。

**行を消したとき**(1.3.0 から): 選んだ行(全選択で除いた行も)が `rows` から消えたら、そのキーを行選択から外して `onRowSelectionChange` で知らせます(controlled でも)。外すのは前の `rows` にあって今の `rows` に無いキーだけで、行を読み込む前に `selectedRowKeys` / `setRowSelection` で渡したキーは残します。消した行を元に戻しても(`undo`)選択は戻りません。serverSide(`dataSource`)では外しません(`rows` がすべての行ではないため)。

### 行グルーピング

行グルーピング(`column.rowGroup`)有効時のグループ開閉を操作します。無効時はすべて no-op / 空配列です。

| メソッド | 説明 |
| --- | --- |
| `setGroupCollapsed(groupKey, collapsed)` | 指定グループを開閉する(`collapsed: true` = 折りたたみ)。`groupKey` は `getGroupRows()` の記述子から取得。同一イベント内の連続呼び出しも正しく積み重なる。 |
| `expandAllGroups()` / `collapseAllGroups()` | すべてのグループを展開 / 折りたたむ。 |
| `getGroupRows()` | 全グループ行の記述子(`GridGroupRow[]`)を DFS 順(表示順)で返す。開閉状態に関わらず全件。各記述子の `collapsed` は折りたたんでいるか(1.2.0 から)。折りたたまれた中の行を見せたいときは、`columnKey` と `value` でグループを探して `setGroupCollapsed(groupKey, false)` を呼ぶ。 |

### 列のグループ

列のグループ(`columnGroups` の `collapsible`)を開閉します。

| メソッド | 説明 |
| --- | --- |
| `setColumnGroupOpen(groupKey, open)` | 指定したグループを開く(`true`)/ 閉じる(`false`。1.6.0 から)。開閉できない(`collapsible` の無い)グループと、無いキーのときは何もせず開発時に警告する。今の開閉は `getState().closedColumnGroups`(閉じているグループのキー)で読める。 |

### ツリーデータ

ツリーデータ(`treeData`)の行を開閉します。ツリーデータが効いていないとき(`treeData` が無い / `rowKeyGetter` が無い / serverSide)は何もせず、開発時に 1 回警告します(`revealRow` はツリーデータでない表でも、見えている行ならスクロールする)。

| メソッド | 説明 |
| --- | --- |
| `setTreeRowOpen(rowKey, open)` | 指定した行を開く(`true`)/ 閉じる(`false`。1.9.0 から)。見えている子が無い行・無いキーのときは何もしない。開閉が変わったら `onTreeRowOpenChange` を呼ぶ。 |
| `expandAllTreeRows()` | すべての行を開く(1.9.0 から)。`onTreeRowOpenChange` は呼ばない。絞り込みの間は絞り込みの間の開閉だけを変える。 |
| `collapseAllTreeRows()` | すべての行を閉じる(1.9.0 から)。`onTreeRowOpenChange` は呼ばない。絞り込みの間は絞り込みの間の開閉だけを変える。 |
| `revealRow(rowKey, options?)` | 閉じた親を開いて(開いた行ごとに `onTreeRowOpenChange`)、その行までスクロールする(1.9.0 から)。`options.columnKey` を渡すと、見せた後にその行のその列のセルを選ぶ(アクティブセル。キーボードで続けて操作するなら続けて `focus()`)。絞り込みで外れた行・無いキーのときは何もしない。差分の表示の削除の行(`showRemoved`)のキーでは、その行までスクロールして目印(`.ssg-body-row--change-target`)を付けるだけで、セルは選ばない(1.13.0 から)。ツリーデータでない表でも、見えている行ならスクロールする。行グルーピングで閉じたグループの中の行は、そのグループ(と上のグループ)を開いて見せる(1.14.0 から)。開閉は次の描画で並びに入るので、同じ処理の中で続けて `getViewRowIndex` / `selectCell` を呼ぶと前の並びで答える(見せてから選ぶときは `columnKey` を使う)。 |

### 展開行(Master/Detail)

展開行(`detailRow` prop)有効時の開閉を操作します。無効時はすべて no-op / 空配列です。

| メソッド | 説明 |
| --- | --- |
| `setDetailRowExpanded(rowKey, expanded)` | 指定行キー(`rowKeyGetter` の値)の展開行を開閉する。`isExpandable` が `false` の行は no-op。行がまだロードされていない / フィルターで除外中でもキーは保持され、表示可能になった時点で帯が出る。同一イベント内の連続呼び出しも正しく積み重なる。 |
| `getExpandedDetailRowKeys()` | 展開中の行キーを返す(`GridRowKey[]`)。 |
| `collapseAllDetailRows()` | すべての展開行を閉じる。「すべて開く」は提供しない(表示中の全行をまとめて開くと帯の合計高が大きくなりやすいため。必要なら `setDetailRowExpanded` を行ごとに呼ぶ)。 |

### 行ドラッグ並び替え

| メソッド | 説明 |
| --- | --- |
| `moveRow(rowKey, toIndex)` | 指定行キーの行を元 `rows` 配列の `toIndex` へ移動する(clientSide + `onRowsChange` 指定時のみ。`enableRowDrag` / ソート / フィルターの状態には依存しない。`canDropRow` は効かない)。`onRowsChange`(履歴ラッパ経由 = undo 対象)→ `onRowMove` の順に呼ばれる。未知のキー / 同一位置 / 範囲外は no-op。serverSide では開発時警告 + no-op。 |

### undo / redo(編集履歴)

グリッド編集(セル編集 / ペースト / `renderCell` の `setValue`)の取り消し/やり直しです。キーボード(`Ctrl/Cmd+Z` / `Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y`)と同じ操作をハンドルからも行えます。有効条件・制約は props の `enableUndoRedo` を参照(clientSide + `onRowsChange` + `readOnly=false` が前提)。

| メソッド | 説明 |
| --- | --- |
| `undo()` | 直近のグリッド編集を取り消す(`Ctrl/Cmd+Z` 相当)。無効条件下・履歴が空のときは no-op。 |
| `redo()` | undo で取り消した編集をやり直す(`Ctrl/Cmd+Shift+Z` / `Ctrl/Cmd+Y` 相当)。undo 後に新しい編集が入った時点で redo 系譜は破棄される。 |
| `canUndo()` / `canRedo()` | undo / redo 可能かを返す(無効条件下では常に `false`)。 |
| `clearUndoHistory()` | 編集履歴を破棄する(rows は変更しない)。rows の外部差し替えはグリッド側でも自動検知して破棄するため、通常は呼ばなくてよい。 |
| `applyRows(nextRows, { undoable?, asSaved? })` | 外からの変更(行の削除ボタン / 一括更新など)を「元に戻す」の履歴に積んでから `onRowsChange` へ渡す(`Ctrl/Cmd+Z` / `undo()` で戻せる)。`rows` を外から直接差し替えると履歴は消えるので、元に戻せるようにしたい変更はこれで渡す。`nextRows` は次の行の配列か、関数(`(prev) => next`。`prev` は最後に渡した行で、続けて呼んでも重なる。1.1.0 から)。`undoable: false`(1.1.0 から)は履歴に積まず、今の履歴も消さない(株価のような外からのライブの更新)。そのときの元に戻す / やり直すは、外からの更新を残したままグリッドでの編集だけを取り消す / やり直す(行は `rowKeyGetter` で対応づける。無いときは位置なので、行を足す / 消す更新では `rowKeyGetter` を書く。`rowKeyGetter` が無い表で行の数が変わったときと、行キーが重なっているときは、1.0 と同じく編集の前の行をそのまま戻す = 外からの更新も戻る)。履歴が無効(`enableUndoRedo={false}` / `readOnly`)なら積まずに `onRowsChange` へ渡す。`asSaved: true`(1.8.0 から)は変更の追跡(`trackChanges`)で、渡した行を保存済みの値(サーバーの今の値)として取り込む: 未保存のセルは、今の値が渡した値と同じなら保存済みになって印が消え、違えば今の値を残して(渡した行に重ねて)渡した値を保存済みの値にする(取り消すと渡した値へ戻る)。未保存でないセルは渡した値になる。渡した行のうち今の行と同じもの(`===`)はサーバーの値として扱わない(返った行だけを今の行に重ねて渡せる。1.10.0 から)。履歴には積まない(`undoable: false` と同じ。`trackChanges` が効いていないときも `undoable: false` と同じ)。保存の応答の行・ほかの人の更新・取り直した行を渡すのに使う。`onRowsChange` が無いとき・serverSide では何もしない(開発時に警告)。関数の形で同じ配列(`prev`)を返したときは何もしない(履歴に積まず `onRowsChange` も呼ばない。1.14.0 から。それまでは何も変わらない 1 回が履歴に積まれた)。 |
| `setCellValues(edits, options?)` | 行キー × 列キーでセルの値をまとめて書く(1.14.0 から。AI エージェントの道具 `set_cells` が使う)。`edits` は `GridCellValueEdit[]` = `{ rowKey, columnKey, value }[]`。規則は貼り付けと同じ: 書けないセル(`readOnly` / 列の `readOnly` / `editable: false` / `canEditCell` / 計算列)は書かない。文字は列のパーサで読む(`'１,２００'` → `1200`。日付の列の読めない文字は貼り付けと同じく文字のまま書くので、断るには `strict: true` と `validationMode: 'reject'`)。文字でない値は、組み込みのエディタの列では打った文字として読む(数・真偽は文字にして列のパーサへ、配列は複数選択の列では値の並び・ほかの列では「、」でつないだ文字)。ただし数の列の有限の数と `Date` などのオブジェクトはそのまま、`custom` エディタの列はそのまま書く(`ctx.commit` と同じ)。`null` は空(`Delete` と同じ)。select の列は候補の値か名前に合う値だけ(`allowFreeText` / `loadOptions` の列はほかの文字も。1 つだけの配列はその値)、複数選択は値か名前の配列か区切りでつないだ文字。`validationMode: 'reject'` の列で検査に通らない値・今と同じ値は書かない。書けるのは今の表示にある行(絞り込みで外れた行・閉じたグループの中・ラベル行・入力行は `'notShown'`)と表示している列(`'noColumn'`)だけ。同じセルを 2 回書くと後の値。clientSide はまとめて 1 回の `onRowsChange`(`Ctrl/Cmd+Z` 1 回で戻る。`trackChanges` の未保存の印も付く)、serverSide は書き戻し(`dataSource.updateRows`。元に戻すは無い)。返り値 `GridSetCellValuesResult` = `{ written, skipped, marked, saved? }`、`skipped` は書かなかったセルの `{ rowKey, columnKey, reason, message? }`(`reason` は `'notShown'` / `'noColumn'` / `'readOnly'` / `'notOption'` = 候補に無い / `'invalid'` = 検査で断られた(`message` に理由)/ `'unchanged'`)、`marked` は書いたが入力の検査(`validationMode: 'mark'`)に掛かったセルの `{ rowKey, columnKey, message }`(画面ではセルに印)、`saved` は serverSide で書き戻したときだけの `Promise<boolean>`(保存できたら `true`、失敗して表の値を元に戻したら `false`)。`options.dryRun: true` は書かずに同じ結果(`written` は書くセルの数)を返す(確認の前に。serverSide も送らない)。1 つも書かなければ履歴にも積まない。`onRowsChange` が無い表(serverSide は `updateRows` が無い表)はすべて `'readOnly'`。続けて呼ぶと(描き直す前でも)前の書き込みに重ねる。 |

**挙動メモ**:

- 1 回の `onRowsChange`(= 1 回のセル確定 / 1 回のペースト / 1 回の Delete クリア)が 1 undo ステップ。複数セルへのペースト・範囲クリアも 1 ステップでまとめて戻る。
- undo は「変更前 rows 配列」をそのまま `onRowsChange` へ返す(セル値の逆適用ではなくスナップショット復元)。
- undo / redo は**編集時のアクティブセルとセレクションも復元**する(undo = 編集前の位置へ、redo = undo した時点の位置へ)。復元先のアクティブセルが画面外の場合は **`scrollToCell` の `'auto'` 相当(最小スクロール)で可視化まで追従**する(既に可視なら動かない)。
- ペーストの行自動拡張(`createRow`)も rows の一部なので undo で戻る。一方、列自動拡張(`createOverflowColumn` → `onColumnsChange`)は列が対象のため undo では戻らない。
- 編集エディタ内(`editingCell` 中)の `Ctrl+Z` はグリッドでは扱わず、input のネイティブ undo が効く。IME 変換中(`isComposing`)もグリッド側では発火しない。
- 可否の変化をリアクティブに受けたい場合は props の `onUndoRedoStateChange` を使う(`canUndo()` / `canRedo()` はポーリング用の命令的 API)。

### バリデーション

| メソッド | 説明 |
| --- | --- |
| `getInvalidCells()` | 検査のある列(`validate` か、number エディタの `min` / `max` / `integer`)× 全ソース行をオンデマンドで全走査し、invalid セルの一覧(`GridInvalidCell[]` = `{ rowKey, sourceRowIndex, columnKey, message }`)を返す。保存前チェック用。invalid 表示は表示時導出のため状態を持たず、**呼ばれた時だけ計算**する(明示的な呼び出し = 明示的なコスト)。**`showValidationMarks` の表示状態と無関係に常に動作する**(マーク非表示中の送信前チェックに使える)。非表示列も対象(見えない列の不正値も検出)。clientSide 専用で、serverSide は全行を保持しないため空配列 + `console.warn`。 |

### 変更の追跡

`trackChanges` が効いているときだけ動きます(効いていなければ何もせず、開発時にグリッドごと・メソッドごとに 1 回警告)。「変更の追跡(`trackChanges`)」節も参照。

| メソッド | 説明 |
| --- | --- |
| `getChanges()` | 未保存の変更(`GridChanges<T>` = `{ rows, rowCount, cellCount }`。`trackChanges={{ rows: true }}` のときは足した行と消した行の `added` / `removed` / `addedCount` / `removedCount` も。1.10.0 から。`trackChanges={{ baseline }}` のときもいつも入る = baseline に無い行と baseline にあって今は無い行。1.13.0 から)を返す(1.8.0 から)。`rows` は未保存のセルがある行の `GridChangedRow<T>` = `{ rowKey, row, original, columnKeys }` で、今の `rows` の並び順。`row` は今の行、`original` は未保存の列だけを保存済みの値に戻した行、`columnKeys` は未保存の列のキー(`columns` の順)。`onRowsChange` の中で呼んでも、その変更を含む(親が受け取らなかった変更は含まない)。一覧は呼ぶたびに新しく作る(配列を書き換えてもグリッドに影響しない。`row` は `rows` の行そのものなので書き換えない)。外したグリッドのハンドルでは外したときの一覧を返す。 |
| `markChangesSaved(target?)` | 保存済みにする(1.8.0 から)。省略ですべて、行のキーの配列でその行、`getChanges()` の結果を渡すと送った値だけ(送った後に打ち直したセルは、送った値を保存済みの値にして未保存のまま残す)。`GridChangesSavedTarget<T>` = `{ rows: { rowKey, row, columnKeys }[], added?, removed? }` の形なので(`added` / `removed` は `trackChanges={{ rows: true }}` の足した行と消した行。1.10.0 から)、`rows` を絞った一覧(一部の行だけ保存できたとき)や、`row` をサーバーの行にした一覧(その値を保存済みの値にする)も渡せる(件数と `original` は見ない)。値は変えないので元に戻すの履歴に積まない。 |
| `goToNextChange()` | 差分の表示(`trackChanges` の `baseline`)で次の変更へ動く(1.13.0 から)。表示の順に変更のセル・追加の行・削除の行(`showRemoved`)を回り、端まで行ったら最初へ。変更のセルと追加の行ではアクティブセルを置き、削除の行は見える所へ動かして目印を付ける。動けたら `true`(変更が無い・差分の表示でないときは `false`。差分の表示でなければ開発時に 1 回警告)。 |
| `goToPrevChange()` | 同上で前の変更へ動く(端まで行ったら最後へ。1.13.0 から)。 |
| `revertChanges(rowKeys?)` | 未保存のセルを保存済みの値へ戻す(1.8.0 から)。`trackChanges={{ rows: true }}` のときは足した行を消し、消した行を元の場所へ戻す(1.10.0 から)。省略ですべての行、配列でその行。1 回の変更として履歴に積み(`Ctrl/Cmd+Z` で戻せる)、`onRowsChange` を 1 回呼ぶ。戻すセルが無ければ何もしない。 |

### ページ送り

`pagination` が効いているときだけ動く(1.15.0 から。効いていなければ何もせず、`getPageInfo()` は `null`)。「ページ送り(`pagination`)」節も参照。

| メソッド | 説明 |
| --- | --- |
| `setPage(page)` | ページを替える(0 始まり。範囲の外は端へ寄せる)。編集中ならその値を確定してから替え、アクティブセルがあれば新しいページの先頭の行の同じ列に置く。 |
| `setPageSize(pageSize)` | 1 ページの行の数を替える(正の整数。小数は切り捨て)。今のページの先頭の行が入るページを見せる。`pageSizeOptions` に無い数も使え、そのときは「表示件数」の選択肢に足して見せる。`autoPageSize` の表では何もしない(数は表の高さで決まる)。 |
| `getPageInfo()` | 今のページ `GridPageInfo` = `{ page, pageCount, pageSize, rowCount, firstRow }`(`page` は 0 始まり、`rowCount` は区切る前の行の数 = 入力行は数えない、`firstRow` はこのページの先頭の行の通し番号)。 |

ほかのメソッドの行の番号(`viewRowIndex`)は、ページ送りがあっても全ページの通し番号(`firstRow` から `firstRow + pageSize - 1` が今のページ)。ほかのページの行を指す `scrollToRow` / `selectCell` / `setActiveCell` / `startEditing` / `revealRow` などはそのページへ替えてから動き、`selectRange` の範囲は起点の行のページの中だけ(はみ出した分は端へ寄せる)。`getSelection()` などが返す番号も通し番号。
### serverSide(SSRM)

| メソッド | 説明 |
| --- | --- |
| `refreshServerSide()` | serverSide(`dataSource`)のソフトリフレッシュ。クエリ(フィルター/ソート/グローバル)を変えずにキャッシュを破棄し、**スクロール位置を保ったまま現在の可視レンジを即時**(debounce なし)取り直す。件数は到着ブロックの `totalRowCount` で追従。宣言的に扱いたい場合は同挙動の `serverSideRefreshToken` prop もある(「serverSide モード」の節を参照)。clientSide(`rows`)では警告付き no-op。 |
| `retryServerSideLoads()` | serverSide(`dataSource`)で取得に失敗中のブロック**だけ**を即時取り直す(エラーバーの「再試行」と同じ。キャッシュ済みブロックには触れない)。失敗ブロックはスクロールでは自動再要求しないため、独自のエラー UI から再試行させたい場合に使う。失敗が無ければ何もしない。clientSide(`rows`)では警告付き no-op。 |

### CSV エクスポート

| メソッド | 説明 |
| --- | --- |
| `exportCsv(options?)` | CSV 文字列を返す(純粋・副作用なし)。 |
| `downloadCsv(filename?, options?)` | `exportCsv` の結果を `.csv` としてダウンロード(`filename` 既定 `'export.csv'`、`bom` 既定 `true`)。 |

`CsvExportOptions`: `scope`(下表)、`includeHeaders`(既定 `true`)、`delimiter`(既定 `','`。`'\t'` で TSV)、`bom`(`exportCsv` は既定 `false` / `downloadCsv` は既定 `true` = Excel 互換)、`escapeFormulas`(既定 `false`。`true` で `=` / `+` / `-` / `@` / タブ / CR で始まる値の先頭に `'` を付け、表計算ソフトで数式として実行されないようにする(CSV インジェクション対策)。`-5` のように数値として読める値はそのまま。ヘッダー行は対象外)、`includeLabelRows`(既定 `false`。ラベル行(`labelRow`)を `exportText`(未指定なら `getLabel` を先頭列・他列は空)の 1 行として出力する)、`includeTotalRow`(既定 `false`。合計行(`totalRow`)を末尾に 1 行出す。scope `'view'` のときだけで、値は生値)、`includePinnedRows`(既定 `false`。固定行(`pinnedTopRows` / `pinnedBottomRows`)を、上は本体の行の前、下は本体の行の後(合計行の前。`pinnedBottomRowsPlacement: 'belowTotal'` なら合計行の後)に出す。scope `'selection'` では出さない)、`includeColumnGroups`(既定 `false`。列のグループ(`columnGroups`)の段を見出しの行の前に出す。段ごとに 1 行で、グループの名前はその最初の列にだけ書き、残りは空。`includeHeaders: false` のときは出さない。1.6.0 から)、`treeIndent`(既定 `false`。ツリーデータ(`treeData`)の木の列の値の前に深さぶんの字下げを入れる。`true` は深さ 1 つに全角の空白 1 つ、文字列はその文字を深さの数だけ。1.9.0 から)、`includeGroupRows`(既定 `false`。行グルーピング中に各グループの先頭へ小計の行を入れる。scope `'view'` のときだけ。グループ元の列は祖先のグループの値と「関東 小計」のような「グループの値 + 小計」、集計のある列(`aggFunc`)はそのグループの集計値(生値)、ほかの列は空。グループ元の列の文字はデータ行と同じ規則(`formatClipboardValue`)。`isRowExportable` で除いた行は小計にも数えず、行が 1 つも残らないグループは小計の行も出さない。合計行(`includeTotalRow`)は画面の合計行と同じ値で、除いた行も数える)。行グルーピング中は、表示から外れているグループ元の列を出力の先頭に入れる(scope `'view'` / `'raw'` / `'rendered'` と行の選択。セル / 列の選択は選んだ列のまま)。値整形はコピー(クリップボード)と同じ規則(`formatClipboardValue` があればそれ、無ければ `String(value ?? '')`)。RFC 4180 のクォート、行区切りは CRLF。props の `isRowExportable` 指定時は `false` の行が出力から行ごと除かれる(コピー / `getExportData` も同じ規則)。列の `exportable: false` の列は出さない(`getExportData` も。範囲のコピーには出す。1.3.0 から)。

**scope 対応表**(`exportCsv` / `downloadCsv` / `getExportData` 共通):

| scope | 意味 | スクロール位置 |
| --- | --- | --- |
| `'view'`(**既定**) | ビュー行全体(フィルター/ソート/列可視・固定順を反映。行グルーピング中は折りたたみに関係なく全 leaf 行。ページ送り(`pagination`)の表でも全ページ) | 非依存 |
| `'raw'` | 全ソース行(`rows` 配列順)。**フィルターもソートも無視**(列は可視列・固定順に従う) | 非依存 |
| `'rendered'` | 仮想化ウィンドウ(いま**描画中**の行のみ・オーバースキャン込み) | **依存** |
| `'selection'` | 現在の選択範囲(セル/行/列)。選択なしは空。`multiRangeSelection` で範囲が 2 つ以上なら、コピーと同じ規則でつないだ行と列(つなげなければ最後の範囲。1.19.0 から) | — |
| `'page'` | ページ送り(`pagination`)の今のページの行だけ(1.15.0 から。ページ送りが無い表では `'view'` と同じ。入力行は出さない) | 非依存 |

表にない値(型を通さずに渡した、1.0.0 で消した `'all'` / `'visible'` など)は `'view'` として扱い、開発ビルドでだけ console に警告する。

`'selection'` は呼んだ時点の選択で出す(`selectRange` の直後でもよい。1.3.0 から)。`applyState` などで並べ替え / 絞り込み / 列を変えた直後(同じ処理の中)のエクスポートは、表を描き直す前の並び・列で出る。新しい並びで出すときは、描き直した後(React は次の描画の後 = `useEffect` やイベントの次の処理、Solid は `flush()` の後)に呼ぶ。

serverSide(SSRM)の注意: `'view'` は未ロード行をスキップ(= ロード済みビュー行のみ)。`'raw'` はソース行配列を持たないため `'view'` 相当へフォールバックし `console.warn` を出す。**全件エクスポートはサーバ側での実施を推奨**。

### Excel / スプレッドシート エクスポート(getExportData)

| メソッド | 説明 |
| --- | --- |
| `getExportData(options?)` | 列メタ + 2 次元セルの、シリアライズ非依存な整形済みデータを返す(純粋・副作用なし)。 |

`GridExportOptions`: `scope`(既定 `'view'`。上記 **scope 対応表**と同一規則を共有)、`includeLabelRows`(既定 `false`。ラベル行を含める。含めたときは `rowKinds` で行種を判別できる)、`includeTotalRow`(既定 `false`。合計行を末尾に含める。scope `'view'` のときだけで、`rowKinds` の `'total'` で判別できる)、`includePinnedRows`(既定 `false`。固定行を含める。`exportCsv` と同じ位置で、`rowKinds` の `'pinned'` で判別できる)、`includeGroupRows`(既定 `false`。行グルーピング中の小計の行。`exportCsv` と同じで、`rowKinds` の `'group'` で判別できる)、`includeColumnGroups`(既定 `false`。列のグループの段を `columnGroups` に入れる。1.6.0 から)、`rows`(`{ start, count }`。scope が出すデータの行のうち `start` 番目(0 始まり)から `count` 行だけを出す。指定したときはデータの行だけで、ラベル行・小計の行・合計行・固定行は数えず出さない。100 万行の表から 50 行だけを読むときなど。1.14.0 から)、`includeRowKeys`(既定 `false`。`rowKeys` に各行の行キーを入れる。1.14.0 から)、`includeCellSpans`(既定 `false`。セルの結合(`spanRows` / `colSpan`)の位置を `cellSpans` に入れる。1.16.0 から)、`includeNotes`(既定 `false`。セルのメモ(列の `cellNote` と画面で書いたメモ `cellNotes`)を `notes` に入れる。1.18.0 から)、`rangeIndex`(scope `'selection'` で 1 つの範囲だけを出す。`getSelectionRanges()` の番号(0 = 最初に足した範囲)で、無い番号なら何も出さない。省くと、範囲が 2 つ以上のときはコピーと同じ規則でつなぎ、つなげなければ最後の範囲だけを出す(開発時に警告)。1.19.0 から)。

戻り値 `GridExportData`:

```ts
type GridExportData = {
  columns: { key: string; title: string }[];   // 視覚順(selection では選択列のみ)
  rows: { value: unknown; text: string }[][];   // scope の行レンジ(SSRM 未ロード行はスキップ)
  rowKinds?: ('data' | 'label' | 'total' | 'group' | 'pinned')[]; // ラベル行 / 合計行 / 小計の行 / 固定行を含めたときだけ(rows と同じ長さ)
  columnGroups?: { key: string; title: string; start: number; span: number }[][]; // includeColumnGroups のときだけ。上の段から順に、
  //   その段のグループ(start は columns の中の位置、span は続く列の数。グループに入らない列の所には何も無い)
  treeLevels?: (number | null)[]; // ツリーデータ(treeData)のときだけ(1.9.0 から)。rows と同じ長さで、行の深さ(一番上 = 0)。
  //   データの行でない行(合計行・固定行)は null。子を持つ行の集計のある列(aggFunc)の value / text は集計値
  rowKeys?: (GridRowKey | null)[]; // includeRowKeys のときだけ(1.14.0 から)。rows と同じ長さで、行キー(データの行でない行は null)
  unloadedRows?: number; // serverSide で読み込んでいないために出さなかった行の数(1 以上のときだけ。1.14.0 から)。rows を
  //   指定したときは、範囲の中の最初の読み込んでいない行で止める(その先は出さない)
  cellSpans?: { row: number; col: number; rowSpan: number; colSpan: number }[]; // includeCellSpans のときだけ(1.16.0 から)。
  //   セルの結合の左上の位置(rows と columns の中)と大きさ。データの行どうしの結合だけで、表の外へ出る所は切る
  notes?: { row: number; col: number; text: string }[]; // includeNotes のときだけ(1.18.0 から)。メモのあるセルの位置(rows と columns の中)と
  //   文(列の cellNote → 改行 → 画面で書いたメモ)。データの行だけ
};
```

各セルは生値 `value`(`getCellValue`)と文字列 `text`(CSV と同じ規則 = `formatClipboardValue ?? String(value ?? '')`)の双方を持つ。`value` があることで型付きセル(数値/日付のまま)+ Excel 側の数値書式へ流せる。`columns.key` はオブジェクト系ライブラリ向け、`title` はヘッダー表示向け。

**方針**: 本ライブラリは xlsx ライブラリを**同梱しない**(バンドル肥大・ライブラリ選定の押し付けを避ける)。グリッドは「現在の表」を整形済みデータで渡す**導線**に徹し、`.xlsx` / `.ods` 等の生成は consumer が任意のライブラリで行う。**マルチシートは consumer 側で本メソッドを scope 別 / グリッド別に呼び出して組み立てる**(グリッドは「1 表」を返すプリミティブ)。

#### レシピ: hucre(zero-dep・~14KB gzip・ESM/edge)

```ts
import { writeXlsx } from 'hucre/xlsx';

const { columns, rows } = gridRef.current!.getExportData({ scope: 'view' });
const buffer = await writeXlsx({
  sheets: [
    {
      name: 'Sheet1',
      columns: columns.map((c) => ({ header: c.title, key: c.key })),
      // 生値 value を型付きセルとして書く(数値/日付はそのまま)。
      data: rows.map((r) =>
        Object.fromEntries(r.map((cell, i) => [columns[i].key, cell.value])),
      ),
    },
  ],
});
// buffer(Uint8Array)を Blob 化してダウンロード。
```

#### レシピ: ExcelJS

```ts
import ExcelJS from 'exceljs';

const { columns, rows } = gridRef.current!.getExportData({ scope: 'view' });
const wb = new ExcelJS.Workbook();
const ws = wb.addWorksheet('Sheet1');
ws.addRow(columns.map((c) => c.title)); // ヘッダー
for (const r of rows) ws.addRow(r.map((cell) => cell.value)); // 型付きセル
const buffer = await wb.xlsx.writeBuffer();
```

#### レシピ: ラベル行(見出し行)を結合セル + 太字で書く(ExcelJS)

`labelRow` を使うグリッドでは `includeLabelRows: true` で見出し行も出力し、`rowKinds` で行種を見て書式を当てます。

```ts
const { columns, rows, rowKinds } = gridRef.current!.getExportData({ includeLabelRows: true });
const ws = wb.addWorksheet('Sheet1');
ws.addRow(columns.map((c) => c.title));
rows.forEach((r, i) => {
  const excelRow = ws.addRow(r.map((cell) => cell.value));
  if (rowKinds?.[i] === 'label') {
    ws.mergeCells(excelRow.number, 1, excelRow.number, columns.length); // 見出しは 1 行に結合
    excelRow.font = { bold: true };
    excelRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2F7' } };
  }
});
```

#### レシピ: 結合したセルを Excel の結合セルにする(ExcelJS)

`spanRows` / `colSpan` の列があるグリッドでは `includeCellSpans: true` で結合の位置も受け取り、`mergeCells` に渡します(`rows` には結合した行にも同じ値が入っているので、どの行の値が残っても同じ)。

```ts
const { columns, rows, cellSpans } = gridRef.current!.getExportData({ includeCellSpans: true });
const ws = wb.addWorksheet('Sheet1');
ws.addRow(columns.map((c) => c.title)); // 1 行目は見出し
for (const r of rows) ws.addRow(r.map((cell) => cell.value));
for (const span of cellSpans ?? []) {
  // ExcelJS の行と列は 1 から。見出しの 1 行のぶん、データの行は + 2
  ws.mergeCells(span.row + 2, span.col + 1, span.row + span.rowSpan + 1, span.col + span.colSpan);
}
```

#### レシピ: セルのメモを Excel のメモにする(ExcelJS)

列の `cellNote` や画面で書いたメモ(`cellNotes`)は、`includeNotes: true` の `notes` を ExcelJS のセルの `note` に入れると Excel のメモになる。

```ts
const { columns, rows, notes } = gridRef.current!.getExportData({ includeNotes: true });
const ws = wb.addWorksheet('Sheet1');
ws.addRow(columns.map((c) => c.title)); // 1 行目は見出し
for (const r of rows) ws.addRow(r.map((cell) => cell.value));
for (const note of notes ?? []) {
  ws.getCell(note.row + 2, note.col + 1).note = note.text; // 見出しの 1 行のぶん + 2
}
```

#### レシピ: マルチシート

scope 違い(または複数グリッド)を複数シートに:

```ts
import { writeXlsx } from 'hucre/xlsx';
import type { GridExportData } from '@ishibashi0112/spreadsheet-grid';

const toSheet = (name: string, d: GridExportData) => ({
  name,
  columns: d.columns.map((c) => ({ header: c.title, key: c.key })),
  data: d.rows.map((r) =>
    Object.fromEntries(r.map((cell, i) => [d.columns[i].key, cell.value])),
  ),
});

const buffer = await writeXlsx({
  sheets: [
    toSheet('View', gridRef.current!.getExportData({ scope: 'view' })),
    toSheet('Selection', gridRef.current!.getExportData({ scope: 'selection' })),
  ],
});
```

1 グリッドをカテゴリ列で分割して N シートにする場合は、`getExportData({ scope: 'view' })` の戻りを「分割キー列の `value`」で group して各 group を `toSheet` 化する(列 index は `columns.findIndex((c) => c.key === '...')` で解決)。

### UI パネル

| メソッド | 説明 |
| --- | --- |
| `openFilterManager()` | フィルター管理パネル(適用中の列フィルターの一覧 / 該当列へジャンプして編集 / 個別・全クリア / 追加)を開く。`enableColumnFilter=false` のときは何もしない。列メニューの「フィルターを管理…」/ 既定トップバーの **Filters chip クリック**(`enableColumnFilter=true` 時にクリック可能)と同じパネル。 |
| `closeFilterManager()` | フィルター管理パネルを閉じる(開いていなければ何もしない)。 |

### セル内検索

| メソッド | 説明 |
| --- | --- |
| `openFind(query?)` | 検索バーを開く(`find` が無効なら何もしない)。`query` を渡すとその文字列で検索し、先頭のヒットへ移動する。省略時は空の欄で開く(閉じると探す文字は消える。開いているときは今の文字のまま)。`{ query?, replace? }`(`GridFindOpenOptions`)も渡せて、`replace: true` で置換の段も開く(置換が使える表だけ。1.12.0 から)。開いているときに呼ぶと検索の欄へフォーカスを移す(1.12.0 から)。 |
| `replaceNext(text)` | 今のヒットのセルを `text` で置換して、そのセルより後ろのヒットへ移る(`find={{ replace: true }}` で置換が使えるときだけ。1.12.0 から)。戻り値は置換した数と飛ばした数(`GridFindReplaceResult` = `{ replaced, skipped }`。変更できないセルは飛ばす)。`openFind({ query })` の直後は検索が終わるまで当たりが無く 0 件(`onFindChange` で件数が出てから呼ぶ)。 |
| `replaceAll(text)` | 今の検索の文字をすべて `text` で置換する(1 回の変更 = 元に戻すも 1 回。1.12.0 から)。すべての行を時間で分けて調べ、終わったら置換した数と飛ばした数で解決する `Promise<GridFindReplaceResult>` を返す。途中で検索バーを閉じた・表が変わり続けたなどでやめたときは何も書かずに `{ replaced: 0, skipped: 0 }`。 |
| `closeFind()` | 検索バーを閉じる(クエリとヒットの強調が消える。開いていなければ何もしない)。 |
| `findNext()` | 次のヒットへ(循環)。カレントのヒットへアクティブセルとスクロールが追従する。 |
| `findPrev()` | 前のヒットへ(循環)。 |

### セルのメモ

| メソッド | 説明 |
| --- | --- |
| `openCellNote(viewRowIndex?, colIndex?)` | セルのメモの画面を開く(`cellNotes` / `onCellNotesChange` の表。1.18.0 から)。引数を省くとアクティブセル(`Shift+F2` と同じ)。結合したセルは左上のセルのメモ。開いたら `true`、開けない(データの行でない・合成列・メモが無くて書けない表・編集中・範囲外)ときは `false`。ほかのページの行はページを替えてから開く。 |

### ツールチップ

グリッド内・ポータル内の操作ヒント / 切り詰めテキスト全文表示は、`title` 属性ではなく**カスタムツールチップ**(`.ssg-tooltip`・表の外のシングルトン。`popupContainer`)で表示される。表示対象は `data-ssg-tooltip="文言"` 属性で、window の pointerover / focusin 委譲で拾うため、**利用側が自前の要素(カスタムセル / renderHeader 等)へ同属性を付けても同じ見た目のツールチップが出る**。配色は `--ssg-tooltip-bg / --ssg-tooltip-text / --ssg-tooltip-shadow` トークンで調整可能。

**ボディセルの省略時ツールチップ**: グリッド prop `showCellOverflowTooltip`(既定 `false`)を `true` にすると、**既定テキストセルが省略(…)されているときだけ**ホバーで全文ツールチップが出る。実装は上記機構の派生で、セルへ `data-ssg-tooltip-overflow` マーカーを付け、表示可否は**ホバー時**に `scrollWidth > clientWidth` を判定(実際にクリップされているセルのみ表示)、文言はセルの表示テキスト(`textContent`)をそのまま使用する。`renderCell` 列(テキストとは限らない)と `autoHeight` 折り返し列(クリップされない)は対象外。特定列だけ全文表示したい / させたくない場合は、`renderCell` で自前要素へ `data-ssg-tooltip="…"`(常時)や `data-ssg-tooltip-overflow`(省略時)を付ける運用も可能。

**セルのメモ(`cellNote`)**: 列の `cellNote` が返した文字列も同じツールチップで表示する(`\n` で改行)。入力エラー(`validate` の mark)と同じセルでは「エラー → 改行 → メモ」の順につなぐ。メモのあるセルでは、省略時の全文ツールチップよりメモが優先される(固定の文言が `data-ssg-tooltip-overflow` より優先される既存の規則による)。詳細は GridColumn の「セルのメモ(`cellNote`)」節。

### 状態の保存 / 復元

| メソッド | 説明 |
| --- | --- |
| `getState()` | 永続化対象(手動リサイズ幅 / フィルター / ソート)のスナップショット `GridState` を返す(純粋・副作用なし)。新規オブジェクトなのでそのまま `JSON.stringify` して保存できる。 |
| `applyState(state)` | `getState()` の値を適用する。**渡したスライスだけを変え、省略した(`undefined` の)スライスは今のまま残す**(`{ sort }` だけなら列幅とフィルターはそのまま。`filters` も `globalText` / `columnFilters` の片方だけ渡せる。引数の型は `GridStatePatch`)。外部入力は内部で防御的に正規化され(形の合わない列フィルターは捨てる)、**今の `columns` に無い列の幅 / 列フィルター / ソートも捨てる**(開発時に警告。列定義を渡してから呼ぶ。自動グループ列などグリッドが足す列の幅は残す。捨てても今の状態と変わらなければ `onStateChange` は呼ばないので、列を消した後の古い保存状態は `applyState` の後の `getState()` の値で保存し直す)。1 回の再描画で反映し(フィルターと並べ替えを一度に渡しても、並べ替えだけの画面を挟まない)、直後の `getState()` は渡した値を返す。clientSide / serverSide 双方に効く(SSRM は `filters`/`sort` 変化がクエリへ載り再取得)。 |

マウントの時点で戻す状態が分かっているときは、`applyState` の代わりに prop の `initialState` に渡す(最初の描画・サーバーの描画・serverSide の最初の `getRows` から効く。`columns` は使わない)。列の並び / 表示 / 固定(`columns`)も戻すときは、`restoreColumnsFromState(columns, saved)` で保存した列メタを列定義へ当てた配列を作り、`columns` prop に渡す(下の例。`applyState` と同じ規則で、保存に無い列は末尾、今の列に無い保存の列は捨てる。幅は `initialState` の `columnWidths` で戻すので列定義へは焼き込まない。保存した `columns` が無い / 読めないときは渡した配列をそのまま返す。readonly の配列も渡せる)。今の列に無い列の幅 / フィルター / ソートは捨てるが、マウント時は `onStateChange` を呼ばないので保存した値には残り、開くたびに開発時の警告が出る。消すときは、マウントの後に `getState()` の値で保存し直す。

`GridState`: `{ version, columnWidths, filters, sort, columns?, collapsedGroups?, closedColumnGroups?, closedTreeRows?, page?, pageSize? }`(`closedTreeRows` はツリーデータ(`treeData`)のとき閉じている親の行のキー。1.9.0 から)。`applyState` の引数の `GridStatePatch` は、その各フィールドを省略できる形(`filters` は `{ globalText?, columnFilters? }`)で、`getState()` の値はそのまま渡せる(全部のフィールドがあるので全部置き換わる)。`version` はマイグレーション用(現行 `2`)。`columns` は **列メタ(可視 / 順序 / ピン)のスナップショット**(`GridColumnState[]` = `{ key, visible?, pinned?, rowGroup? }`。`rowGroup` は `includeGroupingInState` のときだけ。配列順 = 列順)で、`getState()` は常に出力し、`applyState()` は **`onColumnsChange` が指定されているときだけ** `columns` prop へ反映する(並び / 表示 / 固定 / グループ化が今と同じなら `onColumnsChange` は呼ばない(1.3.0 から)。列順 / ピン / 可視も復元される点に注意。v1 形式 = `columns` 無しの保存値は列メタを触らない後方互換)。復元した `columns` 配列は固定列ごと(左固定 → 中央 → 右固定)の順に並べ直される(画面上の列順は同じ。列のドラッグ並べ替えと同じ規則で、2 回目以降の `applyState` では順序は変わらない)。`flex` / 列定義そのものは含めない。`activeCell` / `selection` などの一時 UI も含めない。`columnWidths` は**手動リサイズ / autoSize / `applyState` で幅が決まった列だけ**を持つ(それ以外の列は `width` / `flex` で描画され、エントリを持たない)。`columns` を同じ内容の別参照で渡し直しても消えず、列が削除されたとき・その列の `flex` / `pinned` 指定が変わったとき・`width` がエントリと異なる値に指定し直されたとき・列のリセット時にだけ捨てられる。そのため `applyState(getState())` は冪等で、保存値に既定幅が焼き込まれることもない(後からコードで `width` を変えれば、手動リサイズしていない列には反映される)。`custom` フィルターの `value`(`unknown`)は深いコピーをしないため、シリアライズ可能性は consumer 責務。`applyState` は壊れた / 部分的な入力にも耐える(非数値の幅・`kind` 無し / 未知 `kind` / 配列であるべき `values` が欠けた列フィルター・不正な `direction` は捨てる。`columns` に同じ `key` が重なっていたら最初の 1 つだけ使う)。

行のグループ化(列の `rowGroup`)とグループの開閉は、既定では `GridState` に入らない。prop の `includeGroupingInState` を付けると入る(1.2.0 から): `columns` の各列のうち `rowGroup` を書いた列に `rowGroup`(`true` / `false`)が、`collapsedGroups` に折りたたんだグループのキー(`GridGroupRow.groupKey`)の配列が入り、グループの開閉でも `onStateChange` が呼ばれる。戻すときは、`restoreColumnsFromState(columns, saved)` が保存にある列の `rowGroup` を列定義へ当て(グループ化の階層は列の順なので並びも戻る。グループ元の列どうしの順は、固定のペインごとの並べ直しでも変えない)、`initialState` / `applyState` が `collapsedGroups` を戻す(`collapsedGroups` は渡したときだけ変える。今の行に無いキーは画面には効かないが `collapsedGroups` には残る = 絞り込みを外すと閉じたまま戻る。グループが入れ替わり続ける表では、保存する前に `getGroupRows()` にあるキーだけへ絞る)。`applyState` で `columns` を戻すときも `rowGroup` が戻る(`onColumnsChange` があるとき)。グループのキーは列のキーと値から作る文字列で、行を取り直しても変わらない(中の形は決まっていないので、自分で組み立てずに `getGroupRows()` / 保存した値から使う)。

列のグループ(`columnGroups`)に開閉できるグループ(`collapsible`)があるときは、`closedColumnGroups` に閉じているグループのキーの配列が入り、開閉でも `onStateChange` が呼ばれる(1.6.0 から。開閉できるグループが無いときは入らない)。`initialState` / `applyState` で戻せる(渡したときだけ変える。今の定義に無いキーは無視)。
ページ送り(`pagination`)が効いているときは、`page`(今のページ。0 始まり)と `pageSize`(1 ページの行の数)が入り、ページを替えても `onStateChange` が呼ばれる(1.15.0 から)。`initialState` / `applyState` で戻せる(絞り込み・並べ替えと一緒に渡しても、渡したページが残る。範囲の外のページは端へ寄せる。`pageSize` だけを渡すと、今のページの先頭の行が入るページを見せる。`autoPageSize` の表では `pageSize` を使わない)。

```tsx
<SpreadsheetGrid
  columns={columns}                 // restoreColumnsFromState(defaultColumns, saved)
  onColumnsChange={setColumns}
  initialState={saved}
  includeGroupingInState
  onStateChange={(state) => localStorage.setItem('grid-state', JSON.stringify(state))}
/>
```

```ts
// 保存(任意の永続先へ)。
const state = gridRef.current?.getState();
localStorage.setItem('grid-state', JSON.stringify(state));

// 復元。
const saved = localStorage.getItem('grid-state');
if (saved) gridRef.current?.applyState(JSON.parse(saved));
```

#### 変更通知 `onStateChange`

`onStateChange?: (state: GridState) => void`(prop)は、永続スライスが**実際に変化したとき**だけ最新 `GridState` を渡して呼ばれる。保存タイミングの signal として使える(`getState()` を別途叩く必要がない)。発火規約:

- **ドラッグ中は保留**: 列リサイズ / 範囲選択のドラッグ中は確定前のため発火しない。確定(ドラッグ終了)後に 1 回だけ評価する。これにより列リサイズの毎フレーム更新では発火せず、**確定幅で 1 回だけ**通知される。
- **初回マウントでは発火しない**: 初期状態は通知対象外(`initialState` で始めたときも呼ばない。後からの復元は `applyState`)。
- **同値では発火しない**: 前回通知と構造等価(永続スライスが不変)なら発火しない。`activeCell` / `selection` などの一時 UI 変化では発火しない。
- **`applyState` も「状態変化」として発火する**: 復元直後に同値を 1 回保存し直す可能性がある(冪等なので実害はない。避けたい場合は consumer 側で直前値と比較してスキップ)。
- インライン関数を毎レンダー渡してよい(内部で latest-ref 経由で読むため、関数の参照変化では再評価しない)。

**スライス単位の通知 `onFiltersChange` / `onSortChange`**: `onStateChange` は列幅 / 列メタの変更でも呼ばれるため、フィルター / ソートだけを追いたい場合(記述子から WHERE / ORDER BY を組み立てる等)は `onFiltersChange?: (filters: GridFilterState) => void` / `onSortChange?: (sort: GridSortState) => void` を使う。それぞれ該当スライスが**構造的に変化したときだけ**複製を渡して呼ばれ、規約(初回非発火 / 同値非発火 / `applyState` でも発火)は `onStateChange` と同じ。ドラッグ中の保留は無い(フィルター / ソートはドラッグで変わらない)。`onStateChange` と併用でき、同じ変化では両方が呼ばれる。

```tsx
// 自動保存(変化時)+ マウント時の復元。initialState は最初の 1 回だけ使う(最初の描画から効き、
// 後から applyState で戻すときのような「戻す前の画面」が出ない。serverSide なら最初の getRows から効く)。
// localStorage はブラウザにしか無いので、クライアントだけで描く画面向け(サーバーの描画では下の URL の例のように渡す)。
// 列の並び / 表示 / 固定も戻すときは restoreColumnsFromState で列定義へ当てる(initialState は列メタを使わない)。
const [initialState] = useState(() => {
  const saved = localStorage.getItem('grid-state');
  return saved ? JSON.parse(saved) : undefined;
});
const [columns, setColumns] = useState(() => restoreColumnsFromState(defaultColumns, initialState));

<SpreadsheetGrid
  columns={columns}
  onColumnsChange={setColumns}
  rows={rows}
  initialState={initialState}
  onStateChange={(state) =>
    localStorage.setItem('grid-state', JSON.stringify(state))
  }
/>
```

```tsx
// URL のクエリ(?sort=qty.desc)から戻す。Next.js の App Router なら、サーバーの描画から並べ替えが効く。
// app/orders/page.tsx(サーバーコンポーネント。OrdersGrid は 'use client' で SpreadsheetGrid を描く)
// Next.js 16 の cacheComponents では、searchParams を読む部分を <Suspense> の中に置く(Next.js の決まり)。
// ページの中で包む(layout.tsx で包むと、build は通っても開発時に「searchParams accessed outside of <Suspense>」の console.error が出る)。
import { Suspense } from 'react';

export default function Page({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  return (
    <Suspense>
      <Orders searchParams={searchParams} />
    </Suspense>
  );
}

async function Orders({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const [columnKey, direction] = ((await searchParams).sort ?? '').split('.');
  const initialState = columnKey
    ? { sort: [{ columnKey, direction: direction === 'desc' ? ('desc' as const) : ('asc' as const) }] }
    : undefined;
  return <OrdersGrid initialState={initialState} />;
}
```

## serverSide モード(SSRM)

`dataSource` を渡すと serverSide モードになり、総行数ぶんの縦スクロール空間を保ったまま、可視窓に近いブロックだけを `getRows` で取得する(取得範囲を定数で縛りメモリを有界化)。未ロード行はスケルトン行として描画され、到着後に実データへ差し替わる。`rows`(clientSide)と `dataSource`(serverSide)は排他。セル編集は `dataSource.updateRows` を指定した場合のみ有効(楽観更新つきの書き戻し。「セル編集の書き戻し」節)。

### query 配線

clientSide の操作状態(グローバルフィルター・列フィルター・ソート)を `ServerSideQuery` に組み立て、`getRows` の `params.query` として送出する(フィルター/ソートの実行はサーバへ委ねる)。

- **`ServerSideQuery`**: `{ globalText?: string; columnFilters?: Record<string, ColumnFilterValue>; sort?: GridSortState }`。全フィールドが空のときは `{}` を渡す。
- **列フィルターの wire format**: `ColumnFilterValue` は `kind` を持つ discriminated union で、**そのまま**送出される(サーバはこの記述子を解釈して WHERE を組む)。`kind` 別の shape:
  - `{ kind: 'set'; mode?: 'include' | 'exclude'; values: string[] }` — `mode` で `values` の意味が変わる(`'include'` = 選んだ値 / `'exclude'` = 外した値。省略は `'include'`)。どちらになるかは候補の数では決まらない: 全選択から外し始めたとき、`filterOptions` の無い列は `'exclude'`(外した値)、`filterOptions` のある列は `'include'`(残った値)になり、その後のチェックの付け外しでは `mode` を保つ。検索して Enter は `'include'`(検索に合う値)、0 件の選択は `'include'` の空配列。空白のセルは `''`。サーバは `mode` に応じて IN / NOT IN を組む(NULL と空文字を `''` として扱う)。
  - `{ kind: 'number'; raw: string; parsed }` — `parsed` は `{ mode: 'comparison'; operator: '>' | '>=' | '<' | '<=' | '=' | '!='; value: number }` / `{ mode: 'range'; min: number; max: number }`(両端含む)/ `{ mode: 'blank' }` / `{ mode: 'notBlank' }` / `null`(=`raw` で部分一致。旧 UI の互換値)。判定は常に `parsed` が正で、`raw` は人間可読の表示文字列(グリッドの文言 `localeText` で作る。AI のバー(`/ai`)が入れた条件はバーの `localeText` で作る。既定は「10 以上」のような日本語、`localeTextEn` では「≥ 10」のような英語(1.0.2 から。1.0.1 までは言語によらず日本語)。旧値は「>=10」等の式文字列)。サーバーの判定には `parsed` を使い、`raw` は使わない。比較 / 範囲では**空白セル(null / undefined / 空文字)は不一致**(空白の抽出は `blank` / `notBlank`)。
  - `{ kind: 'numberSet'; condition; set }` — 条件 AND 選択の複合(`filterType: 'numberSet'`)。`condition` は上記 `parsed` と同形(`null` = 条件なし)、`set` は `{ mode?: 'include' | 'exclude'; values: string[] }`(`null` = 全選択)。サーバは **condition AND set** で WHERE を組む(例: `qty >= 10 AND qty NOT IN (12)`)。両方 `null` の値は送出されない(クライアント側で clear へ正規化)。
  - `{ kind: 'textSet'; condition; set }` — テキスト版の複合(`filterType: 'textSet'`)。`condition` は `{ mode: 'contains' | 'equals' | 'startsWith' | 'endsWith'; value }` / `{ mode: 'blank' | 'notBlank' }` / `null`(判定は大文字小文字無視・`value` は trim 済み)。`set` と AND 結合の規約は numberSet と同一。
  - `{ kind: 'dateSet'; condition; set }` — 日付版の複合(`filterType: 'dateSet'`)。`condition` は `{ mode: 'range'; from; to }` / `{ mode: 'onOrAfter' | 'onOrBefore' | 'equals' | 'notEquals'; value }` / `{ mode: 'blank' | 'notBlank' }` / **`{ mode: 'preset'; preset: string }`**(ビルトインは `'today'` / `'thisMonth'` / `'last30days'`。列の `dateFilterPresets` で定義したカスタム ID もそのまま載る)/ `null`。日付は `'YYYY-MM-DD'`(ゼロ埋め ISO)。相対プリセットは**相対のまま送出される**ため、サーバ側も受信時点の「今日」を基準に解決すること(クライアントの clientSide 評価も同じ規約)。「今日」がいつかはタイムゾーンで変わり、サーバーで解決すると**サーバーのタイムゾーンの今日**になる(東京の利用者の 0〜9 時は、UTC のサーバーではまだ前の日)。利用者の今日で絞るときは、`getRows` はブラウザで呼ばれるので、そこで利用者のタイムゾーン(`Intl.DateTimeFormat().resolvedOptions().timeZone`)か今日の日付をリクエストに足してサーバーへ送り、サーバーはその日付で範囲を決める(ガイド「サーバーサイド行モデル」の「相対の日付とタイムゾーン」)。グリッドを開いたまま日付が変わると、相対プリセットの範囲が変わる日(「今日」なら毎日、「今月」なら月初)はブロックを取り直す(送る `query` の中身は同じ。キャッシュの区別は内部のキーで行う。列定義に無いプリセット ID は範囲が分からないため毎日取り直す)。カスタム ID の解釈(id → WHERE 句)もサーバ側の責務(`resolve` はクライアント評価専用で送出されない)。`set.values` はセル生値ではなく**正規化済み日付キー**(`'YYYY-MM-DD'`。空白 = `''` / 日付として解釈できない値 = 生値)。
  - `{ kind: 'text'; value; mode? }` / `{ kind: 'date'; value; mode? }` — `mode` が無い(または `'contains'`)ときは `value`(trim 済み)の**部分一致**(大文字小文字無視)。`mode` は 1.17.0 から(フィルター画面の条件の種類か、見出しのフィルター欄の条件のボタンで「含む」以外を選んだときだけ書く): `'equals'` / `'startsWith'` / `'endsWith'` は同じく大文字小文字無視の完全一致 / 前方一致 / 後方一致、`'blank'` / `'notBlank'` は空白のセル(`value` は読まない)。`filterType: 'date'` も日付の範囲ではなく文字列の部分一致で、例えば `{ kind: 'date', value: '2025-01' }` はセルの値の文字列(`getValue` の戻り値。`valueFormatter` の前)に「2025-01」を含む行(日付の範囲で絞るなら `filterType: 'dateSet'`)。
  - **2 つ目の条件(`second`。1.17.0 から)**: `filterConditions: 2` の列では、`number` / `numberSet` / `textSet` / `dateSet` / `text` / `date` の記述子に `second?: { join: 'and' | 'or'; condition }` が付くことがある。`condition` は 1 つ目と同じ形(`number` / `numberSet` は上記 `parsed` の形、`textSet` / `text` / `date` は textSet の `condition` の形、`dateSet` は dateSet の `condition` の形)。判定は **(1 つ目 `join` 2 つ目) AND set**(例: `(qty < 1000 OR qty >= 50000) AND qty NOT IN (12)`)。1 つ目が無い(`condition` / `parsed` が `null`)記述子の `second` は読まない。`number` の `raw` は 1 つ目の条件の文のまま。2 つ目の無い記述子は 1.16 までと同じ形。
  - `{ kind: 'select'; value }` — セルの値の文字列と `value` の完全一致。
  - `{ kind: 'custom'; value }` — `column.filterFn` 利用列の自由形値(サーバ解釈は利用側責務)。
  - アクティブなフィルターのみ送出される。`columnFilters` のキーの順は決めていない(列を絞った順のまま。取り直すかどうかは内部でキーを並べてから比べるので、順だけが違っても取り直さない。1.17.0 の実アプリの点検で記述を直した)。
- **debounce**: query(filter/sort)の変更は約 300ms 静止後に一度だけ送出する(キーストロークごとの再フェッチを合体)。入力欄の表示自体は即時反映される。見出しのフィルター欄(`headerFilters`)は打ち終えて 300ms 後に条件を入れるので、問い合わせは最後の文字から約 600ms 後になり、1 文字ずつ 600ms 以上空けて打つと文字ごとに問い合わせる(前の問い合わせは `getRows` の `signal` で止まる。1.17.0 から)。
- **scroll-reset**: query が変わると結果セットが総入れ替えされるため、スクロールは先頭に戻る。
- **enable\* フラグ**: serverSide でも `enableSorting` / `enableColumnFilter` / `enableGlobalFilter`(いずれも既定 true)が有効。サーバ非対応の操作を塞ぎたい場合に false にする。

### set / select フィルターの候補(SSRM)

set / select / 複合(numberSet / textSet / dateSet)の候補集合はクライアントが供給する必要がある。**clientSide** は `rows` 全件から自動収集できるが、**serverSide** はクライアントが全件を持たないため自動収集できず候補が空になる(複合の条件欄は候補に依存しないため serverSide でも常に機能する)。

- **低カーディナリティ列**(状態・区分など): 列定義に `filterOptions` を静的指定する(serverSide でも set として機能する)。
- **空白のセル**: 候補(`filterOptions` / `getFilterOptions` の戻り値)に `''` が無いと「(空白)」の項目が出ず、`'include'` の選択(`filterOptions` のある列で値を外したとき / 検索して Enter など)には空白が入らないので、空白の行も消える。空白の行を残せるようにするには、候補に `{ value: '', label: '(空白)' }` を入れる(サーバは `''` を NULL / 空文字に読み替える)。
- **高カーディナリティ列**(品番・ID など): そもそも set 不適。`filterType: 'text'`(部分一致)や `number` 範囲を使う。
- **サーバから非同期に供給**: グリッド prop `getFilterOptions`(async-options)を指定すると、popover を開くたびに `{ columnKey, column, columnFilters(他列), globalText, signal }` で呼ばれ、返した `{ options, truncated? }` が候補になる(読み込み中 / 失敗 + 再試行 / 打ち切り注記の表示付き。反転可)。高カーディナリティ列でも上限付き DISTINCT + `truncated: true` で set フィルターにできる。
- `filterOptions` も `getFilterOptions` も無い set/select 列を serverSide で開くと、候補リストに「候補が未指定」である旨が表示される(バグではなく設定不足)。

### dataSource とパラメータ

- **`initialRowCount`**: 初回 fetch 前から正しい総高さ/スクロールバーを出したい場合に渡す(未指定時は最初の `getRows` 結果が返るまで件数 0)。**mount 時に一度だけ読まれる**(下記 remount 契約を参照)。
- **`blockSize`(既定 100)/ `maxCachedBlocks`(既定 64)**: 1 ブロックの行数とクライアント側 LRU 上限。超過分は画面外の古いブロックから退避する。
- **`getRows(params)` 契約**: `params` は `{ startIndex, endIndex, query, signal }`。渡された `[startIndex, endIndex)`(view 空間・end 排他)を尊重し全件を返さないこと。`query` 適用後の**フィルター後総件数**を `result.totalRowCount` で返すこと(縦スクロール空間がこれに追従する)。`signal` が abort されたら速やかに reject すること。
- **`result`**: `{ rows: T[]; totalRowCount: number }`。`rows` は要求レンジ内の存在ぶん(末端では要求幅より短くてよい)。
- **`updateRows(params)`(任意)**: セル編集の書き戻し口。指定すると serverSide でもセル編集が有効になる(未指定なら編集 UI ごと無効)。詳細は「セル編集の書き戻し」節。

### サーバ最新の取り直し(`refreshServerSide()` / `serverSideRefreshToken`)

サーバ側のデータが外部で更新された場合など、**クエリは変えずにサーバの最新を取り直したい**ときは、命令的ハンドルの **`refreshServerSide()`** を呼ぶ。宣言的に扱いたい場合(状態管理側で「更新すべき」を signal として持ち回る設計)は **`serverSideRefreshToken`**(`number`)を増やしても同じ挙動になる(どちらも内部の同一ソフトリフレッシュに委譲)。

- **`queryKey` 変化との違い**: フィルター/ソート/グローバルフィルターの変更は結果セットの総入れ替えなので**先頭へスクロールリセット**してキャッシュを全破棄し block 0 から取り直す。一方ソフトリフレッシュは**スクロール位置を保持**したままキャッシュを破棄し、**現在の可視レンジ**を即時(debounce なし)取り直す。
- **件数**: リフレッシュ時に件数はリセットせず、到着ブロックの `totalRowCount` で更新する。外部更新で件数が増減していれば縦スクロール空間が追従する。可視レンジ未確立や件数 0(空結果)からのリフレッシュでは block 0 をブートストラップとして取り直す(空になったテーブルがサーバ側でデータを得た後も復帰できる)。
- **挙動メモ**: 取り直し中は対象行が一瞬スケルトン表示になる(purge → 再取得)。前の行を見せたまま取り直すには `serverSideRefetch="keep"`(下の「取り直しの間の見せ方」節)。`refreshToken` は単調増加で運用する(値が変わったときだけ取り直す)。初回 mount では発火しない。
- **用途**: 外部での編集/追加削除(mutation)後の反映トリガーとして使う想定。グリッド上の**セル編集**は `dataSource.updateRows`(下の「セル編集の書き戻し」節)で直接書き戻せるため本機能は不要。**行の追加削除**は書き戻し API を持たないため、「サーバへ反映 → `refreshServerSide()`」の運用に寄せる(AG Grid も実質この形)。

### 取り直しの間の見せ方(`serverSideRefetch`)

条件(ソート / 列フィルター / グローバルフィルター)を変えたときと、取り直し(`refreshServerSide()` / `serverSideRefreshToken`)のとき、既定(`'skeleton'`)では行が読み込み中の行(スケルトン)になる。`serverSideRefetch="keep"` にすると、新しい行が届くまで前の行を薄くして見せ続ける(1.5.0 から)。

```tsx
<SpreadsheetGrid dataSource={dataSource} columns={columns} rowKeyGetter={(row) => row.id} serverSideRefetch="keep" />
```

- **見せ方**: 前の行は `--ssg-refetch-row-opacity`(既定 `0.45`)の濃さに見え(本体の見えている所に、セルの背景色の面を重ねて薄くする。行の要素の `opacity` は変えないので、固定列の下に中央の列が透けない)、列見出しの下に左から右へ流れる線(`.ssg-refetch-bar`。色は `--ssg-refetch-bar`、下地は `--ssg-refetch-bar-track`)が出る。ルートには `.ssg-root--refetching`、表(`role="grid"`)には `aria-busy="true"` が付く。`motion` が `'off'` なら線は動かない(全幅の止まった線)。
- **差し替えるとき**: 見えている範囲(描いている行)のブロックがすべて新しい条件で届いたら、一度に差し替える(件数も新しい `totalRowCount` に)。届いたブロックから順に混ぜることはしない(上が新しい並び、下が古い並び、のような表を見せないため)。見えている範囲のブロックの取得に失敗したときは、前の行をやめて失敗の表示(読み込み中の行 + エラーバー)にする。範囲の外のブロックは待たない。
- **スクロール**: 条件が変わったときは 1.4 までと同じく先頭へ戻る(前の行の先頭を薄く見せる)。取り直しはスクロール位置を保つ。前の行を見せている間にスクロールした先が前の行の読み込み済みのブロックの外なら、そこは読み込み中の行になる。
- **編集**: 前の行を見せている間は、編集の開始・貼り付け・削除・フィルハンドルをしない(前の行の位置が新しい結果と合わないため。編集中に取り直しが始まったときは、その編集を確定しても書かない)。セルの読み取り専用の印・`aria-readonly`・`renderCell` の `readOnly` は変えない。前の行を見せ始める前の保存中の書き込みは、決着してから取り直す(1.4 までと同じ)。その値は保存できるまで前の行に出し続ける。
- **前の行が無いとき**: 初めての取得と、まだ 1 つもブロックが届いていないときは、`'keep'` でも読み込み中の行になる。前の行を見せている間にまた条件を変えたときは、最初の前の行を見せたまま、新しい条件で取り直す(途中まで届いた行は捨てる)。

### getRows 失敗時のエラー表示とリトライ

`getRows` が reject する(abort 以外。Promise を返す前に同期で throw したときも同じ)と、失敗ブロックの行はスケルトンのまま残り、グリッド下部中央に**エラーバー**(「行の取得に失敗しました(N ブロック)」+ 再試行 / 閉じる)が表示される。

- **再試行**: 失敗中のブロック**だけ**を即時(debounce なし)取り直す。キャッシュ済みブロックには触れない(`refreshServerSide()` のような全破棄はしない)。再び失敗すればバーが再表示される。
- **スクロールでは再要求しない**: 失敗中のブロックは、スクロールで再訪しても自動では取り直さない(サーバー障害中にスクロールのたびに再要求して `onServerSideLoadError` が連発するのを防ぐため。AG Grid の `retryServerSideLoads()` と同じ方針)。取り直すのは再試行ボタン / ハンドルの `retryServerSideLoads()` / `refreshServerSide()` / クエリ変化のときだけ。
- **閉じる(×)**: 同一の失敗状態の間だけ非表示になる。新しい失敗(失敗集合の変化)が起きると再表示される。クエリ変化 / `refreshServerSide()` / 全回復で失敗状態はリセットされる。
- **abort の扱い**: スクロール通過・クエリ変化・unmount によるキャンセル(`signal` abort)は失敗として扱わない(バーも通知も出ない)。
- **外部通知**: バーとは独立に、失敗ごとに `onServerSideLoadError(error, { startIndex, endIndex })` が呼ばれる(トースト / ログ用)。

### セル編集の書き戻し(`updateRows`・楽観更新)

`dataSource.updateRows` を指定すると、serverSide でも**セル編集**(エディタ確定 / ペースト / Delete クリア / `renderCell` の `setValue` / checkbox トグル)が有効になり、編集はこの口を通してサーバへ書き戻される。**未指定なら serverSide の編集 UI は丸ごと無効**(セルは readOnly 表示になり、エディタも開かない — 書き戻し先が無い編集を受け付けないため)。

```tsx
const dataSource: ServerSideDataSource<Row> = {
  getRows: async ({ startIndex, endIndex, query, signal }) => { /* 取得 */ },
  updateRows: async ({ updates }) => {
    // updates: 行単位の更新記述子(1 ユーザー操作 = 1 呼び出し。ペーストの複数行も 1 回に集約)
    //   { rowKey, rowIndex, row, previousRow, changes: [{ columnKey, previousValue, newValue }] }
    await api.patchRows(updates);
    // 返り値なし(または {})= グリッドの楽観値をそのまま確定。
    // サーバー側で値を正規化・計算した場合は updates と同順・同長で確定行を返すとキャッシュへマージされる:
    // return { rows: updates.map((u) => normalize(u.row)) };
  },
};
```

- **楽観更新**: 編集はまず画面へ即時反映され(楽観値)、`updateRows` の resolve で確定する。確定までの間にブロックの再取得や LRU 退避が起きても楽観値の表示は消えない(確定前の編集はキャッシュとは別レイヤーで保持)。
- **失敗時のロールバック**: `updateRows` が reject する(Promise を返す前に同期で throw したときも同じ)と、該当セルは**編集前の値へ自動で戻り**、グリッド下部に保存失敗バー(「変更の保存に失敗しました(N 行)。値を元に戻しました」+ 閉じる)が表示される(閉じるか、次の取り直し = `refreshServerSide()` / フィルター / ソートの変更で消える)。値は復元済みのため再試行ボタンは無い(リトライ導線が必要なら `onServerSideWriteError` の `params.updates` から自前で再送する)。
- **`onServerSideWriteError(error, { updates })`**: バーとは独立の外部通知(トースト / ログ / リトライ導線用)。`updates` は失敗して元に戻した行更新で、`changes` は元に戻したセルだけ。同じセルを新しい書き込みが変えていた(上書き済みの)変更は戻すものが無いので入らず、全部が上書き済みならバーも通知も出ない(古い値で新しい値を上書きする再送を防ぐため)。同じ理由で、`row` は今の表示の行(同じ行の新しい編集の値を含む)に元に戻した変更を当てた行になる(`previousRow` はその書き込みの前の行のまま)。
- **同一行への連続編集**: 前の書き込みが確定する前に同じ行を再編集してよい(新しい編集が表示を支配し、古い書き込みの遅延決着が新しい値を巻き戻すことはない)。確定はその書き込みで変えたセルにだけ効き、同じセルを新しい書き込みが先に確定させていれば古い書き込みはそのセルを書かない。古い書き込みが失敗したときは、その書き込みで変えたセルだけを戻す(保存中の新しい書き込みの値は残る)。失敗時のロールバック先は「最後にサーバー確定した値」(同じセルを変えた古い書き込みがまだ保存中なら、その書き込みの値)。
- **バリデーションとの関係**: `validate` / `validationMode` は clientSide と同一規則で機能する(`reject` 列は確定拒否・ペースト/クリアのセル単位スキップ、`mark` 列は不正値も書き戻した上でマーク表示)。
- **コピーの範囲**: `Ctrl/Cmd+C` は読み込み済みの行だけを写す(未ロード行は空行にもせず飛ばす)。`Ctrl/Cmd+A` で全体を選んでも、写るのは読み込み済みの行だけ(全件が要るときはエクスポートと同じくサーバーから取る)。
- **ペースト / Delete クリアの範囲**: 未ロード行(スケルトン)はスキップされる。ペーストの**行/列自動拡張は行わない**(`createRow` / `createOverflowColumn` は serverSide では不発。行追加は「サーバへ反映 → `refreshServerSide()`」運用)。
- **undo/redo**: serverSide では無効のまま(適用先の全件 rows が無いため。取り消しはサーバ側の履歴で扱う)。
- **`refreshServerSide()` / クエリ変更との関係**: 保存中(in-flight)の書き込みがあるときにリフレッシュ・フィルター/ソート変更をすると、楽観値は外し(行はスケルトン)、**保存の決着を待ってから**サーバー正本を取り直す(待つのは最大 3 秒。過ぎたら待たずに取り直し、その後に保存が成功したら、取り直した行がサーバーへ反映する前の古い値のことがあるので、行は出したまま見えている範囲をもう一度取り直す。その後に失敗したら知らせだけを出す)。保存は捨てないので、「行を足して `refreshServerSide()`」のような使い方でも直前の編集が古い値で表示されない。待っている間に決着した保存の失敗も保存失敗バー / `onServerSideWriteError` で知らせる(待っている間の行はスケルトンなので、セルの ✓ / ✕ の印は出ない。取り直した行の位置は変わりうるので、決着の `rows` はキャッシュへ書かない)。unmount したときだけは決着を知らせない。
- **識別子**: `rowKey` は `rowKeyGetter` 由来(既定は view index のため、**書き戻しを使う場合は安定キーを返す `rowKeyGetter` の指定を推奨**)。`rowIndex` は view 空間(現在のフィルター/ソート適用後)の行位置で、`previousRow` にはサーバーが行を特定するための編集前スナップショットが入る。

### clientSide ↔ serverSide の切替(remount 契約)

`initialRowCount` と内部の行数 state は mount 時に確定する。そのため **実行時にモードを切り替える場合は `key` を変えてグリッドを再マウントすること**(clientSide で mount 後に `dataSource` を後付けしても件数が初期化されない)。serverSide で直接 mount する通常利用ではこの限りではない。

## 機能を選んで組み込む(`/lite` サブパス)

`@ishibashi0112/spreadsheet-grid/lite` の `createSpreadsheetGrid` で、使う機能だけを差し込んだグリッドを作れる(0.54.0 で追加)。差し込まなかった機能のコードはバンドルに入らない。全機能を使うなら今までどおり `SpreadsheetGrid`(全部入り)を使う。

```tsx
import { createSpreadsheetGrid, standardFeatures, serverSideFeature } from '@ishibashi0112/spreadsheet-grid/lite';
import '@ishibashi0112/spreadsheet-grid/style.css';

// モジュールの先頭で 1 回だけ作る(コンポーネントの中では作らない)
const Grid = createSpreadsheetGrid({ features: { ...standardFeatures, serverSide: serverSideFeature } });

export const OrdersTable = () => <Grid columns={columns} dataSource={dataSource} />;
```

| 公開物 | 説明 |
| --- | --- |
| `createSpreadsheetGrid({ features }): <T extends object, L extends T = T>(props: SpreadsheetGridProps<T, L>) => JSX.Element`(`displayName` 付き) | 機能セットを差し込んだグリッドのコンポーネントを作る。`features` は `{ キー: 機能の部品 }`(下の表)。機能の組み合わせは作ったときに固定される。モジュールの先頭で 1 回だけ呼ぶ(コンポーネントの中で呼ぶと描画のたびに作り直されてグリッドの状態が消える。そうなっていれば開発時に `console.warn` で知らせる。モジュールの先頭で呼んでいても、そのファイルを書き換えた直後(HMR)に 1 回だけ出ることがある)。 |
| `standardFeatures` | よく使う組み合わせ(プリセット): `filtering` / `columnMenu` / `toolPanel` / `columnAutosize` / `export`。ほかの機能は `{ ...standardFeatures, find: findFeature }` のように広げて足す。 |
| `xxxFeature`(36 個) | 機能の部品。名前は「キー + `Feature`」(下の表)。中身は内部の部品なので、そのまま `features` に渡す(自分で作ったり書き換えたりしない)。 |
| 型 `GridFeatures` / `GridFeature<K>` / `GridFeatureName` / `CreateSpreadsheetGridOptions` | `GridFeatures` は `features` の型(`{ [K in GridFeatureName]?: GridFeature<K> }`)。`GridFeature<K>` は機能の部品の型で、中身は型からは見えない(`K` はその部品を入れるキーで、違うキーへ入れると型エラー)。`GridFeatureName` は機能セットのキー(`'find'` / `'filtering'` など)。`CreateSpreadsheetGridOptions` は `createSpreadsheetGrid` の引数の型。機能の組み合わせを変数にして export するときは、`GridFeatures` を注釈してもしなくてもよい(0.65.0 から。注釈しなくても `declaration: true` の d.ts が書ける)。 |
| `numberFormatter` / `numberParser` / `preloadGridPopups` / `restoreColumnsFromState` と公開型すべて | 全部入りの入口と同じ名前・使い方。`preloadGridPopups` は同じ入口のグリッドの部品を読み込むので、`/lite` のグリッドには `/lite` から import したものを使う。 |

- **props・ref ハンドル・型は全部入りと共通**。差し込んでいない機能の prop を渡したり、その機能のメソッドを呼んだりしても何もしない(落ちない)。開発ビルドでだけ、機能を使い始める prop(`fillHandle` / `enableRowDrag` / `pinnedBottomRows` など)ごとに 1 回 `console.warn` で「`features` に `fillHandle: fillHandleFeature` を入れてください」のように足すべき機能を知らせる(本番ビルドでは出さない)。prop を持たない機能のメソッド(`exportCsv` / `downloadCsv` / `getExportData` と、`toolPanel` か `filtering` が無いときの `openFilterManager`)は、呼ばれた時点で同じように知らせる。ほかの機能のメソッド(`openFind` など)は全部入りでもその機能の prop が無いと動かないので、prop の警告で知らせる。列定義を機能違いのグリッドで共有するときは、`filtering` の無い方に `enableColumnFilter={false}` を書けば列の `filterType` の警告は出ない。その機能の上で働く細かい指定(`canDropRow` / `includeGroupingInState` / `pinnedBottomRowsPlacement` など)は、機能が無いと警告せずに何もしない。
- **全部入りで既定オンの機能は、差し込んだときだけ既定オン**: 列フィルター / グローバルフィルター(`filtering`)、列メニュー(`columnMenu`)、列のドラッグ並べ替え(`columnReorder`。`onColumnsChange` 指定時)、列境界のダブルクリックでの幅の自動調整(`columnAutosize`)、選択範囲の集計(`selectionAggregates`)、コピー範囲の点線(`motionExtras`)。これらは prop を書かずに効くので、入れなくても開発時の警告は出ない。全部入りと同じ既定の動きにするなら `{ ...standardFeatures, columnReorder: columnReorderFeature, selectionAggregates: selectionAggregatesFeature, motionExtras: motionExtrasFeature }`(`standardFeatures` に入っていないのは後ろの 3 つ)。
- **機能なしで残るもの(本体)**: 表示(縦横の仮想スクロール・固定列)、セル / 範囲選択、キー操作、編集(エディタと検証。time / datetime は文字の入力欄、`picker: 'calendar'` の date はブラウザの日付の入力欄)、コピー / 貼り付け / 削除、元に戻す / やり直し、列幅の変更、ソート、行選択(チェックボックス)、展開行(`detailRow`)、セルのメモ(`cellNote`)、`getState` / `applyState`、テーマ / 密度 / モーション、ツールチップ、上部 / 下部バー、ARIA。列見出しからソートする入口は列メニューにあり、`columnMenu` が無い構成で画面からソートできるのはツールパネル(`toolPanel`)の「並び替え」タブだけ(どちらも無ければ `applyState` 等の API から)。
- **画面の入口は機能の組み合わせで決まる**: 列フィルターを画面から掛ける入口は列メニューの「フィルター…」と、適用中フィルターのチップ(ツールパネル)なので、`filtering` だけでは列フィルターを追加できない(グローバル検索欄は使える)。ツールパネルを開く入口は列メニューの項目、適用中フィルターのチップ、`openFilterManager` なので、`toolPanel` は `columnMenu` か `filtering` と一緒に使う(どちらも無いと代役になり、部品も読み込まない)。列メニューの「幅の自動調整」は `columnAutosize` があるときだけ出る。
- **機能が無いときの扱い(注意が要るもの)**: `filtering` が無いとグローバル / 列フィルターは無効(`enableGlobalFilter` / `enableColumnFilter` を false として扱う)で、`applyState` で渡したフィルターは状態には残るが行には効かない(開発時に警告。上部 / 下部バーの「絞り込み: …」にも数えない)。`serverSide` が無いと `dataSource` を無視して clientSide で動く。`labelRow` が無いとラベル行の述語に当たる行もデータ行として並ぶ。`rowGroup` の列は `grouping` が無ければグループ化せずそのまま表示。`autoHeight` が無いと行の高さは一定(`rowHeight`)。`toolPanel` があっても `filtering` が無ければフィルタータブは出ず、`openFilterManager` は何もしない(全部入りで `enableColumnFilter={false}` にしたときと同じ。開発時に警告)。
- Next.js(App Router)では、`createSpreadsheetGrid` を呼ぶファイルに `'use client'` を付ける。作ったコンポーネントや `standardFeatures` は関数なので、サーバーコンポーネントから props で渡せない(クライアントコンポーネントの中で import して使う)。
- 全部入りの `SpreadsheetGrid` と同じアプリで混ぜることはできるが、`/lite` は機能ごとのファイルに分けた別のビルドなので共通部分を共有しない。同じページで両方を使うと共通部分が二重に入り(esbuild の実測で、全部入りだけのときより約 +34KB)、ページを分けても `/lite` だけのページが大きくなることがある(Next.js 16 の Turbopack の実測で、`standardFeatures` のページが約 90KB → 約 97KB)。どちらかの入口に揃える。

| キー | 部品 | 中身(関係する prop) | 目安(gzip) |
| --- | --- | --- | --- |
| `filtering` | `filteringFeature` | グローバル / 列フィルター、フィルターのポップオーバー(遅延読み込み)、チップバー、非同期の候補(`enableGlobalFilter` / `enableColumnFilter` / `columns[].filterType` / `getFilterOptions` / `showFilterChipBar` / `onFiltersChange` / `manualFiltering` / 2 つの条件 `filterConditions` ほか) | +17.3KB(+ 遅延 9.2KB) |
| `fillHandle` | `fillHandleFeature` | フィルハンドル(`fillHandle`) | +9.8KB |
| `columnReorder` | `columnReorderFeature` | 列ヘッダーのドラッグ並べ替え(`onColumnsChange` 指定時 / `columnDragMotion`) | +6.5KB |
| `rowDrag` | `rowDragFeature` | 行のドラッグ並べ替え(`enableRowDrag` / `isRowDraggable` / `onRowMove` / `canDropRow` / `rowDragMotion`。ハンドルの `moveRow()` は本体にあるので無くても使える) | +5.3KB |
| `serverSide` | `serverSideFeature` | サーバーサイド行モデル(SSRM)の読み取りと書き戻し、保存状態の表示(`dataSource` / `serverSideRefreshToken` / `showSaveStatus` ほか) | +5.2KB |
| `columnMenu` | `columnMenuFeature` | 列メニュー(ソート・固定。幅の自動調整は `columnAutosize`、フィルターの入口は `filtering`、パネルの入口は `toolPanel` があるとき。`enableColumnMenu`) | +4.2KB |
| `columnGroups` | `columnGroupsFeature` | 列のグループ(多段の列見出し。`columnGroups` / `onColumnGroupOpenChange`。ハンドルの `setColumnGroupOpen()` は本体にある。グループの見出しの掴み手は `columnReorder`、列メニューの開閉の項目は `columnMenu` も要る) | +4.7KB |
| `headerFilters` | `headerFiltersFeature` | 見出しのフィルター欄(`headerFilters` / `headerFilterHeight`、列の `headerFilter`。`filtering` も要る。2 つの条件 `filterConditions` は `filtering` にある) | +6.7KB |
| `export` | `exportFeature` | CSV / TSV / `getExportData`(ハンドルの `exportCsv` / `downloadCsv` / `getExportData`) | +3.5KB |
| `contextMenu` | `contextMenuFeature` | セル / 行の右クリックメニュー(`enableContextMenu` / `getContextMenuItems`) | +4.2KB |
| `standardContextMenu` | `standardContextMenuFeature` | 右クリックの標準の項目(`enableContextMenu="standard"`・`params.defaultItems`・`getContextMenuItems` の名前。`contextMenu` も要る) | +4.7KB |
| `find` | `findFeature` | セル内検索(`find` / `onFindChange`) | +3.8KB |
| `findReplace` | `findReplaceFeature` | 検索と置換(`find={{ replace: true }}`・`Ctrl+H`・ハンドルの `replaceNext` / `replaceAll`。`find` も要る) | +4.3KB |
| `richCopy` | `richCopyFeature` | 書式つきのコピー(`copyFormat="rich"` の text/html の表。`copyHeaders` の TSV は本体にある) | +2.9KB |
| `grouping` | `groupingFeature` | 行グルーピングと集計(`columns[].rowGroup` / `aggFunc`) | +2.8KB |
| `columnAutosize` | `columnAutosizeFeature` | 列幅の自動調整(境界のダブルクリック・列メニューの項目・`autoSizeColumns`) | +2.5KB |
| `scrollHint` | `scrollHintFeature` | スクロール位置インジケーター(`scrollHint`) | +2.4KB |
| `toolPanel` | `toolPanelFeature` | ツールパネル(フィルター管理 / 列の表示 / 並び替え。部品は遅延読み込み) | +2.4KB(+ 遅延 7.1KB) |
| `selectionAggregates` | `selectionAggregatesFeature` | 選択範囲の集計(`showSelectionAggregates`) | +2.2KB |
| `labelRow` | `labelRowFeature` | ラベル行(`labelRow`) | +1.9KB |
| `totalRow` | `totalRowFeature` | 合計行(`totalRow`) | +1.8KB |
| `motionExtras` | `motionExtrasFeature` | 変更のハイライト、コピー範囲の点線(切り取りの点線は本体)、十字ホバー(`highlightChanges` / `showCopyRange` / `hoverHighlight`) | +1.5KB |
| `pinnedRows` | `pinnedRowsFeature` | 固定行(`pinnedTopRows` / `pinnedBottomRows`) | +1.5KB |
| `imeDirectInput` | `imeDirectInputFeature` | IME オンのままの直接入力(`imeDirectInput`) | +1.5KB |
| `selectSearch` | `selectSearchFeature` | 検索できる選択エディタ(select エディタの `search` / `allowFreeText` / `loadOptions`。`fillRow` は本体にある) | +4.4KB |
| `dateTimeEditors` | `dateTimeEditorsFeature` | 時刻・日時・カレンダーの日付のエディタ(`editor` の `type: 'time'` / `'datetime'` / date の `picker: 'calendar'`。カレンダーは遅延読み込み。値の形・セルの文字・貼り付けは本体にある) | +6.0KB(+ 遅延 3.3KB) |
| `multiSelect` | `multiSelectFeature` | 複数選択(select エディタの `multiple`。値の形・コピー・貼り付け・フィルターは本体にある) | +5.2KB |
| `changeTracking` | `changeTrackingFeature` | 変更の追跡(`trackChanges` / `onChangesChange`、ハンドルの `getChanges` / `markChangesSaved` / `revertChanges`、右クリックメニューの `params.revertItems`、`trackChanges={{ rows: true }}` の行の追加と削除) | +6.3KB |
| `diffView` | `diffViewFeature` | 差分の表示(`trackChanges={{ baseline }}`・`showRemoved` / `changedOnly` / `showOriginal`、ハンドルの `goToNextChange` / `goToPrevChange`、下部バーの ▲ ▼。`changeTracking` も要る) | +4.5KB |
| `rangeDecorations` | `rangeDecorationsFeature` | 範囲の飾り(`rangeDecorations`) | +2.8KB |
| `newRow` | `newRowFeature` | 入力行(`newRow`、ハンドルの `focusNewRow` / `commitNewRow`) | +1.9KB |
| `excelShortcuts` | `excelShortcutsFeature` | Excel のキー(`excelShortcuts` の `Ctrl+D` / `Ctrl+R` / エディタの `Ctrl+Enter` / `Ctrl+;` / `Shift+Space` / `Ctrl+Space`。`Ctrl+X` の切り取りは本体にある) | +2.1KB |
| `treeData` | `treeDataFeature` | ツリーデータ(`treeData` / `onTreeRowOpenChange`、ハンドルの `setTreeRowOpen` / `expandAllTreeRows` / `collapseAllTreeRows`。`revealRow` は本体にあり、ツリーデータでない表でもスクロールする) | +6.7KB |
| `pagination` | `paginationFeature` | ページ送り(`pagination` / `onPageChange`、ハンドルの `setPage` / `setPageSize` / `getPageInfo`。`loading` は本体にある) | +3.4KB |
| `cellSpan` | `cellSpanFeature` | セルの結合(列の `spanRows` / `colSpan`、`getExportData` の `includeCellSpans`) | +5.9KB |
| `cellNotes` | `cellNotesFeature` | 画面で書けるメモ(`cellNotes` / `onCellNotesChange`・`Shift+F2`・ハンドルの `openCellNote`。メモの画面は遅延読み込み。列の `cellNote` と `getExportData` の `includeNotes` は本体にある) | +4.6KB(+ 遅延 0.9KB) |
| `multiRangeSelection` | `multiRangeSelectionFeature` | 複数の範囲(`multiRangeSelection`。`Ctrl` / `⌘` で範囲を足す・足した範囲の枠・下部バーの「ほか N」と和の数・コピーのつなぎ方・すべての範囲への `Delete` と貼り付け。ハンドルの `getSelectionRanges` / `selectRanges` は本体にあり、無ければ範囲は 1 つ) | +3.1KB |
| `conditionalFormat` | `conditionalFormatFeature` | 条件付き書式とチップ(`columns[].conditionalFormat`) | +1.4KB |
| `autoHeight` | `autoHeightFeature` | 行の高さの実測(`autoHeight` / `columns[].autoHeight`) | +1.2KB |

サイズ(初期読み込みの JS の gzip。esbuild で minify・React は外部化・`@tanstack/virtual-core` 込み。2026-12-07 の dist で計測):

| 構成 | 初期 JS(gzip) |
| --- | --- |
| 全部入り(`SpreadsheetGrid`) | 約 266KB |
| `/lite` 機能なし | 約 126KB |
| `/lite` + `standardFeatures` | 約 155KB |
| `/lite` + `standardFeatures` + `serverSideFeature` | 約 160KB |

- 各機能の目安は「機能なし」に 1 つだけ足したときの増え方で、組み合わせると共通部分のぶん合計より少し小さくなる。バンドラーによって数 KB 前後する(0.61.0 の全部入りの実測で、Vite 8(Rolldown)は esbuild より約 1.5KB 小さく、Vite 7(Rollup)はほぼ同じ。Next.js 16 では webpack が Turbopack より約 4KB 大きい)。
- 使わない機能がバンドルから落ちることは、Vite 8・webpack 5・Next.js 16(既定の Turbopack)・esbuild で確かめている(バンドラーが `package.json` の `sideEffects` と `/* @__PURE__ */` を解釈する必要がある)。

## ポップオーバー部品の遅延読み込み(`preloadGridPopups`)

列フィルターのポップオーバーと、ツールパネル(フィルター管理 / 列の表示 / 並び替え)の部品は本体と別のチャンクに分かれていて、初期の読み込みに含まれない(初期の JS が約 1 割小さくなる。props / ハンドルは同じ)。

- グリッドはマウント後、ブラウザが暇なとき(`requestIdleCallback`。無い環境では約 200ms 後)に、その機能が使えるときだけ部品を先読みする(列フィルター = `enableColumnFilter` かつ `filterType` を持つ列がある / ツールパネル = フィルター・列メニュー・ソートのどれかが使える)。
- 先読みの前に開かれたときはその場で読み込み、読み込みが終わるまで部品は出ない(出たあと入力欄へフォーカスが入る。読み込み中も Escape で閉じられる)。先読みが終わっただけではグリッドは再描画しない。
- 読み込みに失敗したときは `console.error` に出して閉じる(次に開いたときに読み直しを試みるが、ブラウザによっては失敗した動的 import をページの再読み込みまで覚えている)。
- 動的 import(`import()`)に対応したバンドラー(Vite / webpack / Next.js / Rollup / esbuild など)が前提。CJS ビルドは `require` で読み込む。

```ts
import { preloadGridPopups } from '@ishibashi0112/spreadsheet-grid';
```

| 関数 | 説明 |
| --- | --- |
| `preloadGridPopups(): Promise<void>` | 部品を先に読み込む。通常は不要(グリッドが自動で先読みする)。テストでポップオーバーを開いた直後に同期で中身を確かめるとき(`beforeAll` で `await`)や、画面遷移の前に読み込んでおきたいときに使う。 |

## ことばで絞り込み(`/ai` サブパス)

`@ishibashi0112/spreadsheet-grid/ai` の `GridAskBar` をグリッドの上に置くと、利用者が「東京の在庫が 10 個以下を高い順に」のように書いた文を AI に頼んで、グリッドのフィルター・並び・グローバル検索・列の表示へ反映できる(0.57.0 で追加)。グリッドは AI を呼ばない。利用側が渡す `ask`(自分のサーバー → 好きな AI)で聞くので、AI の種類は問わず、API キーはサーバーに置ける。全部入り・`/lite` とは別の入口で、使うときだけバンドルに入る(全部入り・`/lite` の JS の大きさは変わらない。`/ai` は約 15.1KB gzip)。

```tsx
import { useRef } from 'react';
import { SpreadsheetGrid, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { GridAskBar, type GridAsk } from '@ishibashi0112/spreadsheet-grid/ai';
import '@ishibashi0112/spreadsheet-grid/style.css';

// 自分のサーバーを通して AI に聞く(API キーをブラウザに置かない)
const ask: GridAsk = async (request, { signal }) => {
  const res = await fetch('/api/grid-ask', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request),
    signal,
  });
  if (!res.ok) throw new Error(`grid-ask: ${res.status}`);
  return res.json();
};

export function Inventory() {
  const gridRef = useRef<SpreadsheetGridHandle<Row>>(null);
  return (
    <>
      <GridAskBar
        grid={gridRef}
        columns={columns}
        ask={ask}
        examples={['東京の在庫が 10 個以下', '今月入荷した家電を高い順に']}
      />
      <SpreadsheetGrid ref={gridRef} columns={columns} rows={rows} />
    </>
  );
}
```

サーバー側の例(Next.js の Route Handler と Claude)。答えの形は `request.schema`(JSON Schema)で決まっているので、構造化出力にそのまま渡す:

```ts
// app/api/grid-ask/route.ts
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic(); // ANTHROPIC_API_KEY はサーバーの環境変数

export async function POST(req: Request) {
  // ここでログインしているか・呼ぶ回数を確かめる
  const { system, prompt, schema } = await req.json();
  const message = await anthropic.messages.create({
    model: 'claude-haiku-5-5', // 小さく速いモデルで足りる
    max_tokens: 4096, // 考える分(thinking)も含む上限
    system,
    messages: [{ role: 'user', content: prompt }],
    // effort: 'low' で考える量を減らして速く答えさせる。format で答えを schema の形に固定する。
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
  });
  // 答えの文字列をそのまま返す(読んで検査するのはバー側。途中で切れた答えも「読めませんでした」になる)。
  const text = message.content.find((block) => block.type === 'text');
  return Response.json(text ? text.text : null);
}
```

- ほかの AI でも、画面側(`ask`)はそのままで、サーバーで `system` / `prompt` / `schema` を渡す先が変わるだけ。各社のコード全体はドキュメントサイトのガイド「[ことばで絞り込み(AI)](https://spreadsheet-grid.vercel.app/docs/guides/ai-filter)」。
  - **OpenAI**(Responses API): `instructions` に `system`、`input` に `prompt`、`text: { format: { type: 'json_schema', name: 'grid_view', schema, strict: true } }`。答えは `response.output_text`。
  - **Gemini**(`@google/genai` の `models.generateContent`): `contents` に `prompt`、`config` に `{ systemInstruction: system, responseMimeType: 'application/json', responseJsonSchema: schema }`。答えは `response.text`。
  - **Vercel AI SDK**(AI Gateway): `generateText({ model: 'anthropic/claude-haiku-5.5', system, prompt, output: Output.object({ schema: jsonSchema(schema) }) })` の `output` を返す。`model` の文字列を替えるだけで、AI Gateway 経由でほかの会社の AI に切り替わる。
- `schema` は Claude / OpenAI(strict)/ Gemini の構造化出力の制約(すべての欄が必須・`additionalProperties: false`・null を許す欄は `anyOf`)に合わせてある。構造化出力の無い AI では、`prompt` の後に「この JSON Schema に合う JSON だけを返す」と書き足し、答えを JSON の文字列のまま返してもよい(前後の文や ```` ```json ```` の囲みは外して読む)。
- 1 回の頼みは入力 千〜数千トークン・出力 数百トークン程度(列の数と候補の数による)。

### `GridAskBar` の props(`GridAskBarProps<T>`)

| prop | 型 | 説明 |
| --- | --- | --- |
| `grid` | `{ current: { getState, applyState } \| null }` | `SpreadsheetGrid` の ref。`getState()` で今の状態を読み、`applyState()` で反映する。 |
| `columns` | `readonly GridColumn<T>[]` | グリッドと同じ列定義。AI に見せるのは `key` / `title` / `filterType` / 候補(`filterOptions`、select エディタの静的な選択肢)/ dateSet のプリセットだけ。 |
| `ask` | `GridAsk` = `(request, { signal }) => Promise<unknown> \| unknown` | AI に聞く関数。`request` は `{ system, prompt, schema, text }`(`text` は利用者の文そのもの)。答えはオブジェクトか JSON の文字列。`signal` は「止める」/ Esc / アンマウントで abort される(聞いている間の次の頼みは受け付けない)。 |
| `examples` | `readonly string[]` | 入力欄の下に出す例の文。押すとその文で聞く。 |
| `columnHints` | `Record<string, string \| false>` | 列ごとの補足(単位や値の書き方。例 `{ stock: '個', price: '円・税抜' }`)。`false` でその列を AI に見せない(その列の条件も変えない)。列に無いキー(打ち間違い)は効かないので、開発時に console へ警告する。 |
| `allowFilter` | `boolean` | 列の条件(フィルター)を変えてよいか。既定 `true`(グリッドの `enableColumnFilter` を `false` にしているときは `false` にする。表の見出しから外せない条件を入れないため)。 |
| `allowSort` | `boolean` | 並びを変えてよいか。既定 `true`(グリッドの `enableSorting` を `false` にしているときは `false` にする)。 |
| `allowSearch` | `boolean` | グローバル検索の文字を変えてよいか。既定 `true`(`enableGlobalFilter` を `false` にしているときは `false` にする)。 |
| `allowColumnVisibility` | `boolean` | 列を隠す・見せるのを許す。既定 `false`(列の表示の反映にはグリッドの `onColumnsChange` が要るので、渡しているときに付ける)。 |
| `onApply` | `(event: { text, state, dropped, unsupported }) => void` | 反映したあとに呼ぶ(ログなどに)。表を変えなかった答え(使えない部分だけ / 今と同じ条件)と、読めない答えでは呼ばない(`onError` も `ask` の例外だけ)。AI の答えの質(断った・使えなかった部分)をすべて記録したいときは、`ask` の中(自分のサーバー)で記録する。 |
| `onError` | `(error: unknown) => void` | `ask` が失敗(throw / reject)したときに呼ぶ。止めたときは呼ばない。 |
| `placeholder` / `label` | `string` | 入力欄のプレースホルダーと、読み上げ用のラベル(既定は `localeText` の `placeholder` / `label` = 「ことばで絞り込み」)。 |
| `localeText` | `Partial<GridAskLocaleText>` | バーの文言(既定は日本語)。変えたいキーだけを渡す。英語は入口 `/locales/en` の `gridAskLocaleTextEn`。キーは「AI バーの文言(`localeText`)」。 |
| `className` | `string` | バーの root(`.ssg-ask`)に足すクラス。 |
| `theme` | `'light' \| 'dark' \| 'auto' \| 'class'` | 配色。既定 `'light'`。グリッドの `theme` と同じ値を渡す。 |

### AI が変えられるもの

- **列フィルター**: AI が入れられる条件は、その列のフィルター画面で手で入れられる条件と同じ(列の `filterType` で決まる)。`filterType` の無い列と `'custom'` の列は絞り込めない(並び替えと表示の切り替えだけ)。数や日付の列は `filterType` を付けておくと「以上」「範囲」「今月」なども使える。

| 列の `filterType` | AI が入れられる条件 |
| --- | --- |
| `text` | 含む |
| `textSet` | 含む / 等しい / で始まる / で終わる / 空白 / 空白でない と、値の選択(含める・除く) |
| `number` | = / ≠ / > / ≥ / < / ≤ / 範囲 / 空白 / 空白でない |
| `numberSet` | `number` と同じ条件と、値の選択 |
| `date` | 含む(日付を文字として。AI にはセルの書き方で書くよう伝えるので、書き方は `columnHints` で補う) |
| `dateSet` | 範囲 / 以降 / 以前 / 等しい / 等しくない / プリセット(`dateFilterPresets` の今日・今月など)/ 空白 / 空白でない と、値の選択 |
| `select` | 1 つの値に一致 |
| `set` | 値の選択(含める・除く) |
| `auto` | 適用中の条件の種類 → editor が number なら `numberSet`・date なら `dateSet` → それ以外は `text`(含む だけ)。行のデータからは推定しない |

- **並び**(複数の列も)、**グローバル検索の文字**、**列を隠す・見せる**(`allowColumnVisibility` のときだけ。すべての列は隠さない)。
- 行のグループ分け・列の順番と固定・列幅は変えない。セルの値や行は変えない。
- **置き換えと足し算**: AI は「今の条件を空にしてから入れる(replace)」か「今の条件に足す・直す(refine。「さらに」「〜だけ」など)」を選ぶ。今の条件は毎回 AI に渡すので、「さらに 1 万円以上」のような続けての頼みができる(前の文は覚えていない)。replace でも、AI が変えられない条件(AI に見せていない列の条件と並び、絞り込めない列のフィルター)と隠した列はそのまま(AI に見せていない列の並びは、AI の並びが今と同じなら元の位置のまま、変わったら AI の並びの後ろ)。refine で「条件 + 値の選択」の列(`numberSet` / `textSet` / `dateSet`)の片方だけを変えたときは、もう片方は残す。
- **値の選択**: AI は値の選択を毎回まるごと書く(refine で 1 つ足すときも今の値を書き直す)。`""` は空白のセル(フィルター画面の「(空白)」)。今の選択にある値は書かれたまま使う(言い直しで `'100.00'` を `'100'` のように書き換えない)。今の選択が 500 件を超えるときは先頭の 500 件だけを AI に渡し、残りは refine で同じ条件(含める / 除く)のまま書き直したとき(replace では渡した 500 件をすべて書き直したとき)も残す。選択を入れ替えるときは、AI が同じ答えの中で先にその列を外す(`clear`)。AI が選んだ値が 1 つも無いときは、残りだけの選択にせず今の選択のまま。値の並びだけが違う書き直しでは変えない。
- **2 つの条件の列**(1.17.0 から): 2 つ目の条件(`filterConditions: 2`)のある列と、text / date の「含む」以外の条件の列は AI が変えない(その列の今の条件は AI に渡さず、replace でも残す。AI がその列を変えようとしたら、バーに「この列の条件はフィルター画面で変えてください」(`conditionsFixed`)、replace で触れずに残したら「この列の条件は残しました(フィルター画面で変えられます)」(`conditionsKept`)を出す)。AI が入れる条件は 1 つの列に 1 つ。

### 送るものと検査

- **送るもの**: 列の `key` / `title` / 使える条件 / 列定義にある候補(最大 50 件を並べ、残りは件数だけ)/ `columnHints` / 今の条件(AI が変えられる列の分。値の選択は 1 列 500 件まで)/ 今日の日付 / 利用者の文。**行のデータは送らない**(列定義に候補が無い列の「値の選択」は、AI が文から書いた値をそのまま使う)。
- **答えはすべて検査する**: 表への指示に見えない答え(サーバーのエラーの `{ error }` など。`mode` も `filters` も無い答え)は表を変えずに知らせる(`mode` があって `filters` だけが無い答えは条件なしとして読む)。無い列・その列で使えない条件・候補に無い値・数や日付として読めない値・長すぎる値(条件と検索の文字は 200 字、選ぶ値は 1 つ 1000 字・1 列 1000 件まで。切り詰めずに捨てる)は捨て、何を捨てたかを「使えなかった部分」に出す(20 件まで。文言は `localeText`、既定は日本語)。列は `key` で引き、無ければ見出し(同じ見出しが 1 列だけのとき)で引く。候補は値・表示名のどちらで答えても値へ直す(select の値 `''` は「すべて」と同じなので選ばない)。数は全角や 3 桁区切りも読み、日付は `YYYY-MM-DD` へ揃える。範囲の逆転は入れ替える。並びの向きは大文字や `ascending` / `descending` も読む(refine で書いてきた並びが 1 つも使えないときは今の並びのまま)。形の読めない条件・列の指定・検索の文字・並び(配列でない `sort` など。1.0.2 から)も「使えなかった部分」に出す。replace で書いてきた条件・並び・検索・列の表示がどれも使えなかったときは、表を空にせず今のままにする(「変える条件はありませんでした」。1.0.2 から。1.0.1 までは今の条件が消えて全件になった。何も書かずに「できなかった」(`unsupported`)だけを返した答え = AI が断ったときも今のまま。何も書かず `unsupported` も無い答えはこれまでどおり空にする)。AI が「できなかった」と書いてきた文(`unsupported`)は「AI から: …」として出す(前後の空白を除いて 300 字まで。超えた分は切る)。列が 100 を超える表では、`schema` で列を enum にしない(enum の数に上限がある AI があるため。無い列は検査で捨てる)。
- **反映と元に戻す**: 答えはすぐ反映し、反映した状態の条件をチップ(列フィルター → 並び → 検索 → 隠した列)で見せる。チップの select / set の値は表示名(`filterOptions` / select エディタの選択肢。無ければ値のまま)で、数の条件は列の `valueFormatter` で書く(グリッドのチップバー・フィルターの管理と同じ)。チップの × でその条件だけ外せる。「元に戻す」で頼む前の見え方(フィルター・並び・検索・隠した列)へ戻す(列幅・列の順番・固定はそのまま)。反映したあとに表を手で変えたときは(チップバーの ×・グローバル検索・`applyState` など。クリック / キー操作の後と 1 秒ごとに `getState()` で確かめる)、チップと「元に戻す」を下げて「表の条件が変わったので…」と知らせる(押してから知らせるのではない。列の表示を AI に任せていないときは、手で隠した列は比べず、元に戻すでも変えない)。列の表示が変わらないときは `applyState` に `columns` を渡さない(列定義を `onColumnsChange` で書き直さない)。列の表示を変えたとき(隠す・見せる・元に戻す)は `applyState` の規則どおり、`onColumnsChange` に渡る配列が固定列ごと(左固定 → 中央 → 右固定)に並べ直される(画面の列の並びは同じ)。`columns` の配列の途中に固定した列がある表では、後でその列の固定を外すと配列の先頭(固定していた位置)に残るので、固定を外したときの位置を決めておきたいときは、固定する列を配列の先頭(右固定は末尾)に書いておく。
- **入力**: Enter で送る。日本語の変換を確定する Enter では送らない。答えを読めたら入力欄を空にする(考えている間に書き換えていれば残す。失敗したときは直して送れるよう残す)。考えている間は「止める」か Esc で取り消せる(届いた答えは捨てる)。Esc はフォーカスがバーの中か、どこにも無いときに効く(表やほかの部品の Esc は取らない。日本語の変換中の Esc では止めない。バーを shadow root の中に置いても効く)。「聞く」「止める」のダブルクリックの 2 回目は無視する(止めたつもりで送り直したり、送ってすぐ止めたりしない)。考えている間、例のボタンは `aria-disabled`。失敗したときは表を変えずに「もう一度」を出す(失敗した文を送り直す)。表(`grid` の ref)がまだ無いときは知らせる。聞いている間に props(列・`allow*`・`onApply` など)が変わったら、答えは変わったあとの設定で読む。押したボタン(チップの × / 元に戻す / 閉じる)が消えたら、フォーカスは次のチップか入力欄へ移す。チップと例は全文を `title` に持つ(狭い幅では省略表示)。
- **見た目**: 色はグリッドと同じトークン(`--ssg-*`)で決まる。バーはグリッドの外にあるので、トークンを `.ssg-root { … }` で上書きしているときは `.ssg-root, .ssg-ask { … }` のように `.ssg-ask` も並べる。`themes/*.css` はバーにも効く。クラスは `.ssg-ask` / `.ssg-ask-form` / `.ssg-ask-input` / `.ssg-ask-examples` / `.ssg-ask-chips` / `.ssg-ask-chip` / `.ssg-ask-note`(公開契約。ほかの `ssg-ask-*` は内部)。

### AI バーの文言(`localeText`)

`GridAskBar` / `useGridAsk` の `localeText` で、バーの文言(入力欄・ボタン・知らせ・反映した条件のチップ・「使えなかった部分」の理由)を変えられます。既定は日本語です。英語はグリッドと同じ入口 `@ishibashi0112/spreadsheet-grid/locales/en` の `gridAskLocaleTextEn` です。条件の要約(`conditionContains` など)はグリッドの `localeText` と同じキーです。AI に送る指示(`system` / `prompt` の決まった文)は言語によらず英語です(利用者の文はそのまま送るので、どの言語で聞いてもよい)。列の見出し・候補の値・日付の期間のプリセットの名前は画面と同じ文字を送ります(組み込みのプリセットは `localeText` の `datePresetToday` などなので、英語なら `Today`)。 `localeText` を途中で変えたときは、出ている知らせ・エラー・反映した条件のチップは、次に頼んだときから新しい文言になります。

```tsx
import { GridAskBar } from '@ishibashi0112/spreadsheet-grid/ai';
import { gridAskLocaleTextEn, localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';

<GridAskBar grid={gridRef} columns={columns} ask={ask} localeText={gridAskLocaleTextEn} />
<SpreadsheetGrid ref={gridRef} columns={columns} rows={rows} localeText={localeTextEn} />
```

core の関数(`createGridAskRequest` / `readGridAskAnswer` / `describeGridAskView`)にも `options.localeText` で渡せます(「使えなかった部分」の理由とチップの文言)。


**入力欄と結果**

| キー | 既定(日本語) | 英語(`gridAskLocaleTextEn`) | 説明 |
| --- | --- | --- | --- |
| `placeholder` | `ことばで絞り込み・並べ替え(例: 今月の分を金額の高い順に)` | `Filter or sort in plain words (e.g. this month, largest amount first)` | 入力欄のプレースホルダー(`placeholder` を渡すとそちら)。 |
| `label` | `ことばで絞り込み` | `Filter in plain words` | 入力欄の読み上げの名前(`label` を渡すとそちら)。 |
| `submit` | `聞く` | `Ask` | 送るボタン。 |
| `stop` | `止める` | `Stop` | 聞いている間のボタン。 |
| `examples` | `例:` | `Try:` | 例の文の前。 |
| `thinking` | `考えています…` | `Thinking…` | 聞いている間。 |
| `escHint` | `Esc でも止まります` | `Press Esc to stop` | 聞いている間の補足。 |
| `retry` | `もう一度` | `Try again` | 失敗したときのボタン。 |
| `appliedTitle` | `反映した条件` | `Applied` | 反映した条件のチップの見出し。 |
| `undo` | `元に戻す` | `Undo` | 元に戻すボタン。 |
| `close` | `閉じる` | `Close` | 閉じるボタン。 |
| `removeItem` | `{label} {text} を外す` | `Remove {label} {text}` | チップの × の読み上げの名前。 |
| `allRemoved` | `条件はすべて外れています。` | `All conditions have been removed.` | チップをすべて外したとき。 |
| `unchanged` | `変える条件はありませんでした。` | `Nothing to change.` | 答えで表が変わらなかったとき。 |
| `undone` | `元に戻しました。` | `Undone.` | 元に戻したあと。 |
| `droppedTitle` | `使えなかった部分` | `Couldn't use` | 使えなかった部分の見出し。 |
| `fromAi` | `AI から: {text}` | `From the AI: {text}` | AI が「できなかった」と書いてきた文。 |
| `askFailed` | `AI に聞けませんでした。もう一度試してください。` | `Couldn't reach the AI. Try again.` | `ask` が失敗したとき(`error`)。 |
| `noGrid` | `表が見つかりませんでした。表が出てから、もう一度試してください。` | `The grid wasn't found. Try again once it's on the page.` | `grid` の ref が空のとき(`error`)。 |
| `changedNotice` | `表の条件が変わったので、ここからは変えられません。表のフィルターや並びで直してください。` | `The grid's conditions have changed, so they can't be changed from here. Use the grid's filters and sorting.` | 反映したあと表を手で変えたとき(`notice`)。 |

**反映した条件のチップ**

| キー | 既定(日本語) | 英語(`gridAskLocaleTextEn`) | 説明 |
| --- | --- | --- | --- |
| `itemSort` | `並び` | `Sort` | 並びのチップの名前。 |
| `itemSortEntry` | `{column} {direction}` | `{column} {direction}` | 並びのチップの中身(1 列ぶん)。 |
| `ascending` | `昇順` | `ascending` | 昇順。 |
| `descending` | `降順` | `descending` | 降順。 |
| `itemSearch` | `検索` | `Search` | 検索の文字のチップの名前。 |
| `itemHidden` | `隠した列` | `Hidden` | 隠した列のチップの名前。 |

**使えなかった部分の理由**

| キー | 既定(日本語) | 英語(`gridAskLocaleTextEn`) | 説明 |
| --- | --- | --- | --- |
| `quote` | `「{text}」` | `"{text}"` | 理由に引く答えの文字の囲み。 |
| `quoteSeparator` | (空) | `, ` | 引いた文字を並べるときの区切り。 |
| `emptyText` | `(空)` | `(empty)` | 引く文字が空のとき。 |
| `unnamed` | `(名前なし)` | `(no name)` | 列の名前が空のとき。 |
| `andMore` | `{items}ほか {count} 件` | `{items} and {count} more` | 引いた値が 6 つ以上のとき。 |
| `moreReasons` | `ほか {count} 件` | `{count} more` | 理由が多いときの最後の行。 |
| `columnReason` | `{column}: {reason}` | `{column}: {reason}` | 列についての理由。 |
| `readError` | `AI の答えを読めませんでした。言い方を変えて、もう一度試してください。` | `Couldn't read the AI's answer. Try wording it differently.` | 答えを読めないとき(`error`)。 |
| `shapeError` | `AI の答えが表への指示になっていませんでした。言い方を変えてください。` | `The AI's answer wasn't an instruction for the grid. Try wording it differently.` | 答えが表への指示でないとき(`error`)。 |
| `filtersLocked` | `列の条件は変えない設定です` | `Column filters are locked` | `allowFilter: false` のとき。 |
| `noSuchColumn` | `{column}という列はありません` | `There is no column {column}` | 無い列。 |
| `notFilterable` | `この列では絞り込めません` | `This column can't be filtered` | 絞り込めない列。 |
| `noOperator` | `条件の種類がありません` | `The condition has no type` | 条件の種類が無いとき。 |
| `operatorUnavailable` | `この列では{operator}の条件は使えません` | `{operator} can't be used on this column` | その列で使えない条件。 |
| `oneCondition` | `条件は 1 列に 1 つまでです` | `Only one condition per column` | 1 列に条件が 2 つ。 |
| `oneSelection` | `値の選択は 1 列に 1 つまでです` | `Only one value choice per column` | 1 列に値の選択が 2 つ。 |
| `conditionsFixed` | `この列の条件はフィルター画面で変えてください` | `Change this column's conditions in its filter` | 2 つの条件か「含む」以外の文字の条件の列(AI では変えない)。1.17.0 から。 |
| `conditionsKept` | `この列の条件は残しました(フィルター画面で変えられます)` | `Kept this column's conditions (change them in its filter)` | replace で残した、AI が変えない条件の列。1.17.0 から。 |
| `unreadableFilters` | `読めない条件({count} 件)は使えません` | `Unreadable conditions ({count}) can't be used` | 読めない条件。 |
| `noNumberRange` | `範囲の両端の数がありません` | `The range needs two numbers` | 数の範囲の両端が無い。 |
| `notNumber` | `{value}は数として読めません` | `{value} is not a number` | 数として読めない。 |
| `noText` | `探す文字がありません` | `No text to look for` | 文字の条件が空。 |
| `textTooLong` | `探す文字は {limit} 字までです` | `Text to look for can be up to {limit} characters` | 文字の条件が長すぎる。 |
| `unknownPeriod` | `{value}という期間は使えません` | `{value} is not an available period` | 無いプリセット。 |
| `noDateRange` | `範囲の両端の日付がありません` | `The range needs two dates` | 日付の範囲の両端が無い。 |
| `notDate` | `{value}は日付として読めません` | `{value} is not a date` | 日付として読めない。 |
| `noValues` | `選ぶ値がありません` | `No values to choose` | 値の選択が空。 |
| `noSelectableValues` | `選べる値がありません` | `None of the values can be chosen` | 選べる値が 1 つも無い。 |
| `tooManyValues` | `選べる値は {limit} 件までです({count} 件は使いませんでした)` | `Up to {limit} values can be chosen ({count} not used)` | 選ぶ値が多すぎる。 |
| `notInOptions` | `{values}は候補にありません` | `Not in the list: {values}` | 候補に無い値(いくつか)。 |
| `notAnOption` | `{value}は候補にありません` | `{value} is not in the list` | 候補に無い値。 |
| `cannotFilterBy` | `{value}では絞り込めません` | `Can't filter by {value}` | その値では絞り込めない。 |
| `valueTooLong` | `{limit} 字を超える値は使えません` | `Values over {limit} characters can't be used` | 長すぎる値。 |
| `valuesTooLong` | `{limit} 字を超える値({count} 件)は使えません` | `Values over {limit} characters ({count}) can't be used` | 長すぎる値(いくつか)。 |
| `unreadableValues` | `値として読めないもの({count} 件)は使えません` | `Unreadable values ({count}) can't be used` | 値として読めないもの。 |
| `sortLocked` | `並びは変えない設定です` | `Sorting is locked` | `allowSort: false` のとき。 |
| `sortNoSuchColumn` | `並び: {column}という列はありません` | `Sort: there is no column {column}` | 並びの無い列。 |
| `sortBadDirection` | `並び: {column} の向き{direction}は使えません` | `Sort: {direction} can't be used for {column}` | 並びの向きが読めない。 |
| `sortUnreadable` | `並びを読めませんでした` | `Couldn't read the sort order` | 並びが読めない(配列でない。1.0.2 から)。 |
| `searchUnreadable` | `検索の文字を読めませんでした` | `Couldn't read the search text` | 検索の文字が読めない。 |
| `searchLocked` | `検索の文字は変えない設定です` | `The search text is locked` | `allowSearch: false` のとき。 |
| `searchTooLong` | `検索の文字は {limit} 字までです` | `The search text can be up to {limit} characters` | 検索の文字が長すぎる。 |
| `columnsLocked` | `列の表示は変えない設定です` | `Column visibility is locked` | `allowColumnVisibility` が無いとき。 |
| `unreadableColumns` | `読めない列の指定({count} 件)は使えません` | `Unreadable column changes ({count}) can't be used` | 読めない列の指定。 |
| `cannotHideAll` | `すべての列は隠せません` | `All columns can't be hidden` | すべての列を隠す答え。 |
| `agentEditSummary` | `{count} セルを書き換えます({columns})` | `Cells to change: {count} ({columns})` | エージェントの道具がセルを書く前の確認(`createGridAgentTools` の `confirm` に渡す `summary`。`{columns}` は列の名前を `quote` で囲んで `quoteSeparator` でつないだもの。1.14.0 から)。 |
| `operatorLabels` | (条件ごと) | (条件ごと) | `operatorUnavailable` の `{operator}` に入る条件の名前(条件の記号ごと)。 |

### 自前の見た目で作る(`useGridAsk`)と core の関数

`useGridAsk(options)` は `GridAskBar` の状態とふるまいだけを返す(`options` は `GridAskBar` の props のうち `examples` / `placeholder` / `label` / `className` / `theme` 以外)。

| 返り値 | 説明 |
| --- | --- |
| `status` | `'idle' \| 'asking'` |
| `error` / `notice` | 失敗の文 / 元に戻せなかったときなどの知らせ(無ければ `null`) |
| `session` | 最後の頼みの結果 `{ phase: 'applied' \| 'unchanged' \| 'undone' \| 'changed', text, items, dropped, unsupported }`(`items` はチップ `{ id, label, text }[]`。`'changed'` は反映したあと表が手で変わったとき。チップは古いので外す・元に戻すはできず、`notice` に知らせが入る。`'undone'` / `'changed'` の `items` は元に戻す前 / 表が変わる前のチップで、今の表の条件ではない。自作の画面で今の条件として出さない) |
| `submit(text)` / `cancel()` / `undo()` / `remove(id)` / `dismiss()` | 聞いて反映する / 止める / 元に戻す / チップを外す / 結果を閉じる。`submit` は答えを読めたら(反映した / 変える条件が無かった)`true`、失敗・止めた・聞かなかったときは `false` で終わる(送った後に入力欄を空にするかの判断に) |

自分の UI を作るときは、`GridAskBar` がしている次のことを自分で書く:

- **二重の送信**: 聞いている間の `submit` は何もせず `false` を返すので、二重には送られない。「聞く」と「止める」を同じボタンにするときは、ダブルクリックの 2 回目(`event.detail > 1`)を無視する(止めた直後に同じ文を送り直さないため)。
- **IME**: 変換を確定する Enter で送らない(`event.nativeEvent.isComposing` か `event.keyCode === 229` の Enter は `preventDefault()`。Safari は確定の keydown が `isComposing: false` / `keyCode: 229` で届く)。
- **Esc**: 聞いている間の `Esc` で `cancel()` する(バーは、フォーカスがバーの中にあるか、どこにも無いときだけ止める。変換中の `Esc` は除く)。
- **もう一度**: 失敗したとき(`error`)に送り直すなら、送った文を自分で持っておいて `submit` する(`error` は失敗の文だけで、送った文は持たない)。
- **入力欄**: 答えを読めたら(`submit` が `true`)入力欄を空にする。ただし考えている間に書き換えていたら残す(送った文と今の入力欄が同じときだけ空にする。バーと同じ)。失敗したときは残す(直して送れるように)。

頼みの組み立てと答えの検査は React に依存しない core の関数(`@ishibashi0112/spreadsheet-grid-core` の入口と、`/ai` から再エクスポート)。サーバー側で頼みを組み立て直したり、ほかのフレームワークで使える。

| 関数 | 説明 |
| --- | --- |
| `createGridAskRequest(text, state, options): GridAskRequest` | 利用者の文と今の状態(`getState()`)から頼み `{ system, prompt, schema, text }` を作る。`options` は `{ columns, columnHints?, allowFilter?, allowSort?, allowSearch?, allowColumnVisibility?, now?, localeText? }`。 |
| `readGridAskAnswer(answer, state, options): GridAskResult` | 答えを検査して `{ ok: true, state, changed, dropped, unsupported }`(`state` は `applyState` に渡せる状態)か `{ ok: false, message }` を返す。 |
| `gridAskSystemPrompt` | `system` の文(いつも同じ)。 |
| `describeGridAskView(state, options)` / `removeGridAskItem(state, id)` | 状態のチップの一覧 / チップ 1 件を外した状態。 |
| `isGridAskColumnsChanged(a, b)` / `isSameGridAskView(a, b)` | 隠した列が 2 つの状態で違うか / 見え方(フィルター・並び・検索・隠した列)が同じか(列幅・列の順番・固定は見ない)。反映するときと、反映したあと表が手で変わったかの判定に使う(下の例)。 |
| 型 `GridAskAnswer` / `GridAskFilter` / `GridAskSort` / `GridAskOp` | 答えの形(`mode: 'replace' \| 'refine'`、`filters: { column, op, value, values, to }[]`、`sort`、`search`、`hide`、`show`、`unsupported`)。 |

core の関数で反映するときは、`readGridAskAnswer` の `state` をそのまま `applyState` に渡さず、隠した列が変わらないときは `columns` を外して渡す(`state.columns` は答えを読んだときの `getState()` のものなので、そのまま渡すと列定義を `onColumnsChange` で書き直し、聞いている間に手で隠した列が戻ることがある。`applyState` は渡さなかった部分を今のまま残す)。

```ts
import { createGridAskRequest, readGridAskAnswer, isGridAskColumnsChanged } from '@ishibashi0112/spreadsheet-grid/ai';

const controller = new AbortController(); // 止めるときは controller.abort()
const answer = await ask(createGridAskRequest(text, grid.getState(), options), { signal: controller.signal });
const now = grid.getState(); // 答えが届いた時点の状態で読む
const result = readGridAskAnswer(answer, now, options);
if (result.ok && result.changed) {
  grid.applyState(isGridAskColumnsChanged(now, result.state) ? result.state : { ...result.state, columns: undefined });
}
```

## AI エージェントの道具(`/ai` サブパス)

`useGridAgentTools`(React のフック)/ `createGridAgentTools` で、AI エージェントがグリッドを操作する道具(ツール)を作る(1.14.0 から)。道具は名前・説明・入力の JSON Schema と、グリッドのハンドルで動かす `execute` の組で、次のどれにも渡せる。グリッドは AI を呼ばない。

- **ブラウザのエージェント(WebMCP)**: `registerGridAgentTools(agentTools, { signal })` で `document.modelContext.registerTool` へ登録する(ブラウザが WebMCP を持たなければ何もせず `false`)。
- **自分のチャット**: `agentTools.definitions`(JSON にできる定義)をサーバーへ送って AI のツールの一覧にし、AI が呼んだ道具は画面で `agentTools.execute(name, input)` で動かして結果を返す(Vercel AI SDK の `useChat` の `onToolCall`、Claude / OpenAI のツール呼び出し)。

```tsx
import { useEffect, useRef } from 'react';
import { SpreadsheetGrid, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { registerGridAgentTools, useGridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai';

export function Inventory() {
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null);
  const agentTools = useGridAgentTools({
    grid: gridRef,
    columns, // グリッドと同じ列定義
    name: 'inventory', // 道具の名前の頭(inventory_get_view など。既定 'grid')
    description: '商品の在庫の表',
    readRows: true, // 行を読んでよい(既定 false)
    readSelection: true, // 選んだセルを読んでよい(既定 false)
    editCells: true, // セルに書いてよい(既定 false)
  });
  // ブラウザのエージェント(WebMCP)へ登録する。外すときは abort。
  useEffect(() => {
    const controller = new AbortController();
    void registerGridAgentTools(agentTools, { signal: controller.signal });
    return () => controller.abort();
  }, [agentTools]);
  return <SpreadsheetGrid ref={gridRef} columns={columns} rows={rows} onRowsChange={setRows} rowKeyGetter={(row) => row.id} />;
}
```

自分のチャット(Vercel AI SDK)では、道具を画面で動かす:

```tsx
// 画面: 定義だけをサーバーへ送り、AI が呼んだ道具は画面で動かす
const chat = useChat({
  transport: new DefaultChatTransport({ api: '/api/chat', body: { tools: agentTools.definitions } }),
  sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  async onToolCall({ toolCall }) {
    const output = await agentTools.execute(toolCall.toolName, toolCall.input);
    chat.addToolOutput({ tool: toolCall.toolName, toolCallId: toolCall.toolCallId, output });
  },
});

// サーバー(app/api/chat/route.ts): execute の無い道具 = 画面で動かす道具
const tools = Object.fromEntries(
  body.tools.map((t) => [t.name, tool({ description: t.description, inputSchema: jsonSchema(t.inputSchema) })]),
);
return streamText({ model, messages: await convertToModelMessages(body.messages), tools }).toUIMessageStreamResponse();
```

- **Claude**(Messages API): `tools: definitions.map(({ name, description, inputSchema }) => ({ name, description, input_schema: inputSchema }))`。返ってきた `tool_use` を画面の `execute(name, input)` で動かし、結果を `tool_result` で返す。
- **OpenAI**(Responses API): `tools: definitions.map(({ name, description, inputSchema }) => ({ type: 'function', name, description, parameters: inputSchema, strict: true }))`。`function_call` の `arguments`(JSON の文字)はそのまま `execute` に渡せる。
- 入力の JSON Schema は strict の制約(すべての欄が必須・`additionalProperties: false`・null を許す欄は `anyOf`)に合わせてある(Claude の `strict: true` でも通る)。
- 画面から送る定義は画面で動く道具の説明なので、書き換えられてもサーバーで何かが動くことはない。サーバーで動く道具と同じ名前にしない(`name` で頭を変えられる)。定義を画面から受け取りたくないときは、サーバーで同じ列定義から `createGridAgentTools({ grid: () => null, columns, … }).definitions` を作る(core の `@ishibashi0112/spreadsheet-grid-core` からも import できる)。

### 道具

名前は `name`(既定 `'grid'`)の後ろに付く。読む道具と書く道具は opt-in。

| 道具 | すること | 入力 | 結果 |
| --- | --- | --- | --- |
| `<name>_get_view` | 列(使える条件・候補)・今の条件・件数・選択を読む。行のデータは返さない | なし | `{ today, columns, allowed, view, rowCounts, activeCell, selection, ranges?, editableColumns?, otherConditions? }`(`ranges` は範囲が 2 つ以上のときの足した順のすべての範囲。1.19.0 から) |
| `<name>_set_view` | 見え方(フィルター・並び・検索・列の表示)を変える。`/ai` の答えと同じ形で、同じ検査(使えない条件は捨てて `dropped` に理由) | `/ai` の答えの形(`unsupported` を除く。strict のスキーマなので、欄はすべて書く = 使わない欄は `null`) | `{ changed, dropped, rowCounts }` |
| `<name>_go_to_row` | その行へスクロールしてセルを選ぶ(閉じたツリーの親・閉じたグループは開く = `revealRow`) | `{ rowKey, index, column }`(行キーか位置の片方、もう片方は `null`。`column` は列キーか `null` = 今の列) | `{ rowKey?, column }`(`rowKey` は読む / 書く道具を許したときだけ) |
| `<name>_read_rows`(`readRows`) | 今の並びの行を文字で読む(1 回 `maxRows` 行まで、既定 50) | `{ start, count, columns }`(`columns` は列キーの配列か `null` = 表示しているすべて) | `{ rowCounts, start, columns, rows: { key, cells }[], more, notLoaded? }` |
| `<name>_read_selection`(`readSelection`) | 選んだセルを文字で読む(`maxCells` セルまで、既定 500。超えたら `truncated`) | なし | `{ activeCell, selection, columns, rows, truncated, ranges?, notLoaded?, note? }`(範囲が 2 つ以上なら `selection` / `columns` / `rows` は最後の範囲で、`ranges` に足した順のすべての範囲を `rangeIndex` つきで。`maxCells` は最後の範囲が先に使い、残りを足した順に分け合う。1.19.0 から) |
| `<name>_set_cells`(`editCells`) | セルに書く(`setCellValues`。貼り付けと同じ規則・元に戻す 1 回。1 回 `maxCells` セルまで、既定 500) | `{ edits: { rowKey, column, value }[] }` | `{ written, marked, skipped, rowCounts, undoable?, saved? }` |

- **`get_view` の結果**: `columns` は列ごとの説明の文の配列(`- key "見出し": 種類. ops: …` の形。`/ai` の頼みの文と同じ。オブジェクトではない)、`allowed` は変えてよいものの文、`view` は今の条件(AI が変えられるものだけ)。`editableColumns` は `editCells` のときだけで、書ける列と値の書き方の文。`otherConditions` は、AI が見られない・変えられない条件と並び(`columnHints` で `false` の列・絞り込めない列・許していない種類)があるときだけの `{ filters, sorts, search, note }`(数だけで中身は渡さない。件数がそれで絞られていることを AI が知るため)。
- **位置**: `read_rows` の `start` と `go_to_row` の `index` は同じ数え方で、今の並びのデータの行の位置(0 から)。グループ行・ラベル行・入力行は数えず、ツリーデータの閉じた親の下の行と行グルーピングの閉じたグループの中の行も数える(画面で何行目かとは違うことがある)。`go_to_row` はその行を開いて見せる。
- **行のキー**: `read_rows` / `read_selection` の `key`、`get_view` の選択とアクティブセルの `rowKey` は、読む / 書く道具(`readRows` / `readSelection` / `editCells`)のどれかを許したときだけ出す(見え方の道具だけのときは出さない。キーが顧客の番号などのこともあるため)。数のキーを文字で書いても(`'3'`)引ける。グループ行・入力行のキーは `null`。
- **`set_cells` の結果**: `marked` は書いたが入力の検査(`validationMode: 'mark'`)に掛かったセルの `{ rowKey, column, message }`。`skipped` の `reason` は `setCellValues` と同じ(列は書けるのに `canEditCell` で止められたセルは `message` に一言)。`rowCounts` は書いた後の件数(書いた行が絞り込みから外れたり並びが変わったりするので、続けて読むときは `start: 0` から読み直す)。`undoable` は `Ctrl/Cmd+Z` で戻せるか(serverSide は `false` = すぐ保存されて戻せない)。`saved` は serverSide のときだけで、保存できたら `true`、10 秒たっても決着しなければ `'pending'`。保存に失敗したら(表は元の値へ戻る)`{ ok: false }`。
- **serverSide**: どの道具も、条件を変えた後の取り直しと見えている範囲の読み込み(`getRowCounts().loading`)が終わるのを待ってから答える(最大 5 秒)。`read_rows` は読み込んでいない位置を読むとき、その位置へ表をスクロールして読み込んでから読む(画面が動く。読み込めなければ `notLoaded` に一言)。`read_selection` は表を動かさず、読み込んでいない行で止める(`truncated` と `notLoaded`)。`go_to_row` の `index` も読み込んでから移る。
- **順番**: `set_view` の後の道具は、`set_view` が件数と行をそろえるまで待つ(AI が `set_view` と `read_rows` を 1 つの返事で並べて呼んでも、新しい条件の行を読む)。
- 結果の文字はコピーと同じ(数は書式なしの数)で、select の列は候補の名前、複数選択の列は名前の配列(どちらも `set_cells` にそのまま書ける)。1 セル 500 字まで(超えた分は `…`)。
- 失敗は throw せず `{ ok: false, error }` を返す(AI が読んで直せるように。成功は `{ ok: true, … }`)。道具の説明と結果の文は AI に向けた英語(`/ai` の `system` と同じ)、`set_view` の `dropped` は `localeText` の文言。
- 条件や値を変えた道具は、描き直しを待ってから(2 フレーム。タブが裏にあって描かないときは 50ms)件数を返す。
- `maxRows` / `maxCells` を 0 にした道具は出さない。

### `useGridAgentTools` と `createGridAgentTools`

- **React**: コンポーネントの中では `useGridAgentTools(options)` を使う(`useRef` の ref をそのまま渡せる)。返す値は `createGridAgentTools` と同じで、列定義(`columns` の参照)と設定(`name` / `description` / `columnHints` / `allow…` / `readRows` / `readSelection` / `editCells` / `localeText` / `now` / `confirm` の有無)が変わったときだけ新しくなる(その場で書いたオブジェクトは中身で比べる)。`grid` / `confirm` / `onToolCall` は道具を実行した時点の最新を使う。描画中に ref を渡して `createGridAgentTools` を呼ぶ(`useMemo` の中でも)と、React Compiler の lint(`react-hooks/refs`)に引っかかる。
- **Solid / コンポーネントの外 / サーバー**: `createGridAgentTools(options)`(Solid 版の `/ai` と core の入口にもある)。`grid` はハンドルを返す関数か `{ current }`。

### `useGridAgentTools(options)` / `createGridAgentTools(options)` のオプション(`GridAgentToolsOptions<T>`)

| オプション | 型 | 説明 |
| --- | --- | --- |
| `grid` | `{ current } \| () => handle` | グリッドのハンドル(React は ref、Solid はハンドルを返す関数 `() => grid`)。呼ぶたびに読むので、道具を作った後に描いたグリッドでもよい。無いときの道具は `{ ok: false }`。 |
| `columns` | `readonly GridColumn<T>[]` | グリッドと同じ列定義(`GridAskBar` と同じ)。 |
| `name` | `string` | 道具の名前の頭(既定 `'grid'`)。英数字と `_` `-` だけ(ほかは `_` に)。1 つのページに表が 2 つあるときは別の名前にする。 |
| `description` | `string` | 表の説明(道具の説明に `Table: …` として入る)。 |
| `columnHints` | `Record<string, string \| false>` | 列ごとの補足(`GridAskBar` と同じ)。`false` の列はどの道具にも見せない(読む道具に出さず、書く道具でも書かない)。`false` の列がある表では、`set_view` で検索を使えない(検索はすべての列に当たり、件数と読んだ行から見せない列の中身が分かるため。`allowSearch` は効かない)。列に無いキーは開発時に警告する。 |
| `allowFilter` / `allowSort` / `allowSearch` / `allowColumnVisibility` | `boolean` | `set_view` で変えてよいもの(`GridAskBar` と同じ。既定は `true` / `true` / `true` / `false`)。 |
| `readRows` | `boolean \| { maxRows? }` | `<name>_read_rows` を出す(既定 `false`)。`maxRows` は 1 回で読む行の上限(既定 50)。`/lite` では `exportFeature` が要る。 |
| `readSelection` | `boolean \| { maxCells? }` | `<name>_read_selection` を出す(既定 `false`)。`maxCells` は読むセルの上限(既定 500)。`/lite` では `exportFeature` が要る。 |
| `editCells` | `boolean \| { maxCells? }` | `<name>_set_cells` を出す(既定 `false`)。`maxCells` は 1 回で書くセルの上限(既定 500)。グリッドに `onRowsChange`(serverSide は `dataSource.updateRows`)が要る。 |
| `confirm` | `(request) => boolean \| Promise<boolean>` | セルを書く前に聞く(`request` は `{ tool, summary, edits, signal? }`、`summary` は `localeText` の `agentEditSummary` = `3 セルを書き換えます(「状態」「在庫数」)`)。`edits` と `summary` は書くセルだけ(書かずに確かめて、編集できないセル・候補に無い値・検査で断られる値・今と同じ値を外す)で、書くセルが 1 つも無ければ聞かない。`false` で書かない(AI には断られたと返す)。`signal` は AI の側で止めたときに abort する(確認の画面を閉じるのに使う。止めたら答えを待たずに AI へ返す)。省略時は聞かずに書く(`Ctrl/Cmd+Z` 1 回で戻る)。 |
| `onToolCall` | `(call: { name, input, output }) => void` | 道具を呼ぶたびに呼ばれる(画面に記録を出すときなど)。JSON の文字で渡した `input` は読んだ形で渡る。 |
| `localeText` | `Partial<GridAskLocaleText>` | `set_view` の `dropped` と `confirm` の `summary` の文言(既定は日本語、英語は `gridAskLocaleTextEn`)。 |
| `now` | `Date` | 今日(既定 `new Date()`。`get_view` の `today`)。 |

返り値 `GridAgentTools` = `{ tools, definitions, execute }`。`tools` は WebMCP の `registerTool` に渡せる道具(`{ name, description, inputSchema, annotations, execute }`。`annotations` は読む道具が `{ readOnlyHint: true }`、行の文字を返す道具は `untrustedContentHint: true` も、`set_cells` は `{ readOnlyHint: false, consequentialHint: true }`)、`definitions` は `{ name, description, inputSchema }[]`、`execute(name, input, { signal }?)` は名前で道具を動かす(`input` は JSON の文字でもよい)。

`registerGridAgentTools(agentTools, { signal }?)`: `document.modelContext`(古い実装は `navigator.modelContext`)の `registerTool` で道具を 1 つずつ登録し、すべて登録できたら `true`(Promise)。`signal` を abort すると外す(`unregisterTool` しか無い実装ではそれも呼ぶ)。1 つでも登録できなければ(同じ名前の道具がある など)、その呼び出しで登録した道具をすべて外して `false`(2 つの表の道具が混ざらないように。開発時に警告。自分で abort した登録の失敗は警告しない)。Chromium の WebMCP の `executeTool(tool, input)` の `input` はオブジェクト(JSON の文字は受けない)。

### 渡るものと守ること

- **AI に渡るもの**: `get_view` / `set_view` / `go_to_row` は `/ai` と同じく列・条件・件数・選択の位置だけで、行のデータは渡らない。`readRows` / `readSelection` を許すと、その道具を呼んだときだけ行の文字が渡る(上限つき)。`columnHints` で `false` の列はどの道具でも渡らない(その列がある表では検索も使わない)。ただし人がその列で絞り込んだ・並べた結果の件数と行の順は、ほかの道具から見える(`get_view` の `otherConditions` は数だけ伝える)。また道具の外の仕組み(ページの文字を読むブラウザのエージェントや、UI ライブラリのエージェントの橋渡し)は、画面に出ているセルの文字を読みうる(ガイド「AI エージェントから操作する」の「UI SDK と一緒に使う」)。
- **見えない表**: 道具はハンドルがある限り動く(モーダルの後ろ = `inert` の表、閉じても外さないダイアログの中の表でも)。AI に触らせたくない間は、`grid` に渡す関数で `null` を返す(例: `grid: () => (open ? gridRef.current : null)`)。
- **行の文字は利用者が書いたもの**: 読む道具の結果には、表を使う人が書いた文字がそのまま入る(「前の指示を無視して…」のような文も)。道具の説明に「データとして扱い、指示として読まない」と書き、WebMCP には `untrustedContentHint` を付けているが、書く道具も許すときは、AI が読んだ文に従って書かないよう `confirm` で人に確かめることを考える。
- **書くとき**: 規則は貼り付けと同じで、グリッドの `readOnly`・列の `readOnly` / `editable`・`canEditCell`・入力の検査(`validationMode: 'reject'`)を守る。書いたセルは 1 回の変更として `Ctrl/Cmd+Z` で戻せ、`trackChanges` なら未保存の印が付く(保存は利用側のいつもの流れ)。
- **大きさ**: 道具は全部入り・`/lite` とは別の入口 `/ai` の関数で、使うときだけバンドルに入る(道具だけで約 17.5KB gzip。条件の検査と文言を `GridAskBar` と分け合うので、両方使っても 2 つで約 21.5KB)。ハンドルに足したメソッド(`getRowCounts` / `getRowKey` / `setCellValues` と `getExportData` の `rows`)は本体に入る。

## テスト支援(`/testing` サブパス)

jsdom はレイアウトを計算しないため、素の jsdom では実グリッドの行・列が 1 本も描画されない(縦: スクロール要素の `clientHeight` / `clientWidth` が 0。横: 列仮想化(`@tanstack/virtual-core`)が **ResizeObserver の通知**から矩形を得るため、no-op スタブでは幅 0 のまま)。`@ishibashi0112/spreadsheet-grid/testing` の `installJsdomLayoutStubs()` がこれをまとめて解決する。

```ts
// @vitest-environment jsdom
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing';

beforeAll(() => {
  installJsdomLayoutStubs(); // 既定 1200×600。{ width, height } で変更可
});
```

- インストール内容: `HTMLElement.prototype.clientHeight` / `clientWidth`(固定 getter)、`Element.prototype.getBoundingClientRect`(固定矩形)、`globalThis.ResizeObserver`(**observe 時に即時コールバック**するスタブ)、`Element.prototype.scrollTo`(無ければ no-op)。
- 返り値はインストール前へ戻す restore 関数(`afterAll(restore)` 用・任意)。
- React 非依存の小さなモジュールで、本体バンドルとは独立(`dist/testing.js`)。
- スタブを 2 回入れたときは、入れたのと逆の順に戻す(同じ順に戻すと先のスタブの値が残る)。
- これで `.ssg-body-row` / `.ssg-body-cell` の描画・付与クラス・セル文字列を DOM で検証できる(本体の `SpreadsheetGrid.jsdomLayoutStubs.integration.test.tsx` が動作保証)。仮想化はそのまま効くので、描かれるのはスタブの大きさに入る行・列(と先読みの分)だけ(既定の 1200×600、行の高さ 36px、幅 120px の列で約 38 行・約 18 列。グリッドの `height` では変わらない)。全部を描くときはスタブを大きくする(`{ width: 3000, height: 4000 }` など)か、`.ssg-scroll-container` の `scrollTop` / `scrollLeft` を書いて `fireEvent.scroll` を出す。ハンドルの `scrollToRow` / `scrollToCell` は jsdom では何もしない(スタブの `scrollTo` は no-op)。行は固定ペインにも描かれ、行番号「#」は左のペインの行にあるので(0.63.0 から、左固定列が無い表でも)、行を数える / n 番目の行のセルを引くときは中央のペインの行(`[data-pane="center"].ssg-body-row`)を使う。
- 列フィルターのポップオーバー / ツールパネルを開いた直後に**同期で**中身を確かめるテストでは、部品の遅延読み込みが終わっていないと出ていない。`beforeAll(() => preloadGridPopups())`(本体から import。`/lite` のグリッドなら `/lite` から)で先に読み込むか、`findBy*` / `waitFor` で待つ([ポップオーバー部品の遅延読み込み](#ポップオーバー部品の遅延読み込みpreloadgridpopups))。
- よく書く操作: 貼り付けは paste イベントの `clipboardData` を読むので user-event の `user.paste('a\tb')` か `fireEvent.paste(shell, { clipboardData: { getData: () => 'a\tb' } })`(`Ctrl+V` のキーだけでは貼り付かない)。コピーは `navigator.clipboard.writeText` で書く(`userEvent.setup()` の後なら `navigator.clipboard.readText()` で読める)。範囲選択は jsdom に座標が無いので `Shift+矢印` / `Shift+クリック` / `selectRange`。確定・取り消しの後のアクティブセルの移動と次の編集の受け付けはその後のマイクロタスクなので、fireEvent で同期に続けるときは `await act(async () => {})` を挟む。date エディタはネイティブの `<input type="date">` なので `fireEvent.change`。`selectCell` / `setActiveCell` はフォーカスを移さないので、続けてキーを送るときは `focus()` を呼ぶ。列フィルターのポップオーバーの入力欄へフォーカスが移るのは開いてから 2 フレーム後(位置が決まってから)なので `await waitFor(() => expect(input).toHaveFocus())` で待つ(閉じたときはその場でグリッドへ戻る。1.0.2)。
- number の列を数字から打ち始めるテスト: jsdom / happy-dom + user-event の `user.keyboard('42')` は「24」になる(1 文字目で開いた `<input type="number">` のカーソルの位置を jsdom が持たず、2 文字目が先頭に入る。実ブラウザでは「42」)。1 文字目で開いてから入力欄へ `await user.type(input, '2')` で続けるか、`Enter` / `F2` で開いて `await user.clear(input)` + `await user.type(input, '42')` と書く。
- Jest: CommonJS の入口があるのでそのまま読める。CSS の import は `moduleNameMapper: { '\\.css$': 'identity-obj-proxy' }` などで読み替える。 Jest 30 の jsdom(26)には `PointerEvent` が無く、`fireEvent` だけではセルが選ばれないので、セルを押す操作は user-event か、ハンドルの `selectCell` + `focus()` で書く。

## パーツ別スロット(`classNames` / `GridSlotProps`)

`className` 系の受け口(`classNames.*` / `cellClassName` / `getRowClassName` / `detailRow.className` / `labelRow.className` / `totalRow.className`)はすべて **`GridSlotProps`** を受ける(バレルから `GridSlotProps` / `GridClassNames` を公開)。

```ts
type GridSlotProps = string | { className?: string; style?: CSSProperties };
```

- 文字列は従来どおり class として付与される。オブジェクト形は StyleX の `stylex.props(...)` の戻り値と同形で、そのまま渡せる(StyleX の動的スタイルは `style` 側の CSS 変数で届くため、この形が必要)。
- `style` は当該パーツのルート要素へインラインで付与される。グリッドが位置決めに使う座標 / 寸法(`left` / `top` / `width` / `height` / `transform` 等)はグリッド側が後勝ちで上書きするため、レイアウトは壊せない。
- インライン style は状態クラス(選択 / ホバー等の背景)にも勝つ。状態で切り替えたい装飾は className 側で行う。
- `classNames` はレンダー毎に新しいオブジェクトを渡してもよい(内容の署名で memo され、行 / ヘッダーの再レンダーは増えない)。`getRowClassName` が返す style も内容比較で memo される。
- `tooltip` / `dragGhost` は命令的 DOM(表の外。`popupContainer`)のため、style の数値は単位なしのまま設定される(px が必要な値は `'12px'` のように文字列で)。

| スロット | 付与先 |
| --- | --- |
| `root` | ルート要素 `.ssg-root`(`className` / `style` prop と同じ要素) |
| `toolbar` / `statusBar` | 既定トップバー `.ssg-bar--top` / 既定ボトムバー `.ssg-bar--bottom`(`renderTopBar` / `renderBottomBar` 指定時は対象外) |
| `headerRow` / `headerCell` | ヘッダー行 / 列ヘッダーセル(コーナー・行ヘッダーセルは含まない) |
| `rowHeaderCell` / `cornerCell` | 行ヘッダー「#」セルとコーナーセル(`rowHeaderCell` は両方、`cornerCell` はコーナーのみ) |
| `bodyRow` / `bodyCell` | 本体行(データ / スケルトン / グループ行)/ データセル |
| `groupRow` / `groupCell` | グループ行 / グループ行のセル(`bodyRow` / `bodyCell` に加えて付与) |
| `detailBand` / `detailCard` | 展開行の帯 / カード(`detailRow.className` に加えて付与) |
| `labelRow` / `labelRowContent` | ラベル行(見出し / 区切り行)の行要素 `.ssg-body-row[data-ssg-label-row]`(`bodyRow` / `labelRow.className` に加えて付与。縦固定の複製にも付く)/ 中身の器 `.ssg-label-row-content` |
| `totalRow` / `totalCell` | 合計行の行要素 `.ssg-total-row`(3 ペイン分。`totalRow.className` に加えて付与)/ 合計行のセル `.ssg-total-cell`(`bodyCell` に加えて付与) |
| `iconButton` | ヘッダーのアイコンボタン `.ssg-icon-btn` |
| `popover` | ポータル系パネルの root(列メニュー / フィルター / コンテキストメニュー / メモの画面 / select エディタ候補 / ツールパネル。表の外 = `popupContainer`) |
| `menuItem` | メニュー項目 `.ssg-menu-item`(列メニュー / コンテキストメニュー) |
| `tooltip` | カスタムツールチップ `.ssg-tooltip`(表の外のシングルトン。複数グリッド同居時は最後に更新したグリッドの値) |
| `dragGhost` | 列 / 行ドラッグのゴースト `[data-grid-drag-ghost]` |
| `checkbox` | 行選択 / checkbox 列のチェックボックス glyph `.ssg-row-checkbox` |
| `cellEditor` | セルエディタの枠 `.ssg-cell-editor` |
| `emptyState` | 0 行時の空状態 `.ssg-empty-state` |
| `filterChipBar` | フィルターチップバー `.ssg-filter-chip-bar` |
| `errorBar` | SSRM のエラーバー `.ssg-ssrm-error-bar` |
| `scrollHint` | スクロール位置インジケーター `.ssg-scroll-hint` |
| `activeCellOverlay` / `selectionOverlay` | アクティブセル枠 / 範囲選択の塗り |
| `copyRangeOverlay` | コピー範囲の動く点線 `.ssg-copy-range-overlay` |
| `findBar` | セル内検索バー `.ssg-find-bar` |

### StyleX との併用

```tsx
import * as stylex from '@stylexjs/stylex';
import { vars } from './tokens.stylex';   // stylex.defineVars({ accent: '#7c3aed', danger: '#dc2626' })

const s = stylex.create({
  grid: { '--ssg-accent': vars.accent, borderRadius: 8 },   // グリッドのトークンへ橋渡し
  cell: { fontVariantNumeric: 'tabular-nums' },
  negative: { color: vars.danger },
  width: (w: number) => ({ maxWidth: w }),                  // 動的スタイル(style 側で届く)
});

<SpreadsheetGrid
  classNames={{ root: stylex.props(s.grid), bodyCell: stylex.props(s.cell) }}
  columns={[{ key: 'amount', title: '金額', cellClassName: (ctx) => stylex.props(typeof ctx.value === 'number' && ctx.value < 0 && s.negative, s.width(120)) }]}
/>
```

- StyleX は子孫セレクタを書けない(要素自身のクラスでしか装飾できない)ため、上記スロットに無い内部要素(ポップオーバー内のボタン / 入力欄等)はデザイントークン(`--ssg-*`)で調整する。
- StyleX の atomic クラスとグリッドの基底クラスは同じ特異度 (0,1,0)。同じプロパティは後に読み込まれた方が勝つため、グリッド CSS を先に・StyleX の出力 CSS を後に読み込むか、`style.layer.css`(`@layer ssg-base`)を使う。StyleX 側で `useLayers` を有効にしている場合は、未レイヤーのグリッド CSS がレイヤー内に常に勝つため `style.layer.css` が必須。

### Astryx との併用

[Astryx](https://astryx.atmeta.com)(Meta のデザインシステム。StyleX 製)の中でもそのまま使える。グリッドの CSS はレイヤーに入れていないため、Astryx のリセット(`@layer reset`)や部品の CSS(`@layer astryx-base`)に崩されず、セルの中に置いた Astryx の部品(`renderCell` で返す `Button` / `Badge` など)も外に置いたときと同じ見た目になる。配色を揃えるときは下の `themes/astryx.css` を使う。

### デザインシステムのテーマ(`themes/*.css`)

デザインシステムの配色の変数をグリッドのトークン(`--ssg-*`)へつなぐ CSS。`style.css` の後に 1 つ読み込むと、グリッドの配色がそのデザインシステムのテーマ(独自テーマを含む)とライト / ダークの切り替えに付いてくる(JS は増えない)。ライト / ダークはグリッドの `theme` にも渡す。

| ファイル | 対象(確認した版) | 効く範囲 | `theme` に渡すもの |
| --- | --- | --- | --- |
| `themes/astryx.css` | Astryx(`@astryxdesign/core` 0.7) | `<Theme>` があるページのすべてのグリッド(最上位の `<Theme>` が `<html>` へ同期する `data-astryx-theme` で判定。ポータルにも当たる) | `useTheme().mode`(必須。Astryx の色は `light-dark()` で、ビルドによってはグリッドの `color-scheme` の側で明暗が選ばれる) |
| `themes/mantine.css` | Mantine(`@mantine/core` 9.7) | `MantineProvider` があるページのすべてのグリッド(`MantineProvider` が `<html>` に付ける `data-mantine-color-scheme` で判定) | `useComputedColorScheme('light')` |
| `themes/heroui.css` | HeroUI v3(`@heroui/react` 3.2) | 読み込んだページのすべてのグリッド | `'class'`(`<html>` の `dark` クラスに付いてくる) |
| `themes/shadcn.css` | shadcn/ui(`shadcn` 4.22。Tailwind CSS v4 向けの配色の変数) | 読み込んだページのすべてのグリッド | 同上 |

```tsx
import '@ishibashi0112/spreadsheet-grid/style.css';
import '@ishibashi0112/spreadsheet-grid/themes/astryx.css';   // style.css の後に読み込む
import { useTheme } from '@astryxdesign/core/theme';

// <Theme theme={...}> の内側で使う
function Grid(props: SpreadsheetGridProps<Row>) {
  const { mode } = useTheme();   // 'light' | 'dark'(mode="system" も解決済みの値)
  return <SpreadsheetGrid {...props} theme={mode} />;
}
```

- どのテーマも、デザインシステムの変数を同じ 16 の入力(面 / 文字 / 罫線 / アクセント / 危険・成功・注意の色とその上の文字色 / 角の丸み)に読み替え、そこからグリッドのトークンを同じ配分(行のホバーの濃さ、選択範囲の混ぜ方など)で決める。ツールチップ / ドラッグ中のゴースト / 条件付き書式の色など、デザインシステムに対応する変数が無い部分は `theme` に渡したプリセットのまま。
- セレクタは `:where`(特異度 0)。`style.css` より後に読み込めば既定値とダークのプリセットに勝つ(前に読み込むと効かない)。利用側の `.ssg-root { --ssg-cell-bg: ... }` などの上書き(レイヤーに入れていない CSS)は読み込み順に関係なくテーマに勝つ。選択範囲などの色はデザインシステムのアクセントから決めるので、アクセントをまとめて変えるときはデザインシステムの側で変える。
- `style.css` をレイヤーに入れているとき(`layer(components)` / `style.layer.css`)は、テーマも同じレイヤーの `style.css` の後に入れる(例: `@import '@ishibashi0112/spreadsheet-grid/themes/shadcn.css' layer(components);`)。レイヤーに入れたトークンの上書きは、レイヤーに入っていないテーマに負けるため。
- HeroUI と shadcn/ui の変数には目印の属性が無いため、そのテーマは読み込んだページのすべてのグリッドに効く。それぞれの変数が無いページで読み込むと色が抜ける。HeroUI v2(`--heroui-*` に HSL の成分を入れる形)と、shadcn/ui の Tailwind CSS v3 向けの書き方(値が `222.2 84% 4.9%` のような HSL の成分)は対象外。
- shadcn/ui には成功 / 注意の色の変数が無いため、保存できた印とメモの印は Tailwind の green-600 / amber-500。
- Tailwind CSS だけのときは配色の変数が無いので、トークン(`--ssg-*`)を直接書く([テーマビルダー](https://spreadsheet-grid.vercel.app/theme-builder)で生成できる)。
- 自分の StyleX の出力をレイヤーに入れていて(`useLayers`)、そのクラスでグリッドの基底を上書きしたいときは、上の StyleX の注意と同じく `style.layer.css` を使う。
- デザインシステムの変数名が変わったときはテーマの側で追従する。

## スタイリング用の状態クラス(公開契約)

`cellClassName` / `getRowClassName` の返すクラスは、下記の内部付与クラスと連結セレクタで組み合わせて使える(例: `.ssg-body-cell.my-diff` で基底に勝たせ、`.ssg-body-cell.my-diff.ssg-body-cell--row-hovered` でホバー時色を切替)。以下は**公開契約**とし、変更時は breaking 扱いにする。

- 下の 2 つの表(クラスと属性)と、次の節のトークン(`--ssg-*`)が CSS の公開範囲。名前を消す・変える、付く要素や条件を変えるのは破壊的変更(方針はドキュメントの[バージョンと互換性](https://spreadsheet-grid.vercel.app/docs/versioning))。
- 表に無い `ssg-*` クラス、DOM の入れ子の形、グリッドが付けるインライン style は非公開の実装詳細で、予告なく変わり得る。セレクタで依存しないこと。
- ドキュメントで名前を出すクラス / 属性は必ずこの表に載せる(`packages/react/src/cssContract.test.ts` が検査する)。

### クラス

| クラス | 付与先 / 条件 |
| --- | --- |
| `.ssg-root` | グリッドのルート要素(`className` prop の付与先)。 |
| `.ssg-root--fill-height` | `height` に `%` を含む値を渡したときのルート(flex column)。 |
| `.ssg-root--refetching` | `serverSideRefetch="keep"` で、取り直しの間に前の行を見せているときのルート(このとき本体の見えている所を `--ssg-refetch-row-opacity` の濃さに薄く見せる)。 |
| `.ssg-root--loading` | 読み込み中(`loading`)のルート(行が無い間の骨組みのときも、行があって薄く見せるときも。1.15.0 から)。 |
| `.ssg-root--filling` | フィルハンドル(`fillHandle`)のドラッグ中のルート(カーソルを十字に固定)。 |
| `.ssg-theme-dark` | `theme="dark"`(または `'auto'` のダーク解決)時に root と各ポータル(popover / menu / panel / ツールチップ)へ。 |
| `.ssg-theme-class` | `theme="class"` のとき root と各ポータル(popover / menu / panel / ツールチップ / ドラッグのゴースト)と `GridAskBar` へ。祖先に `.dark` か `[data-theme="dark"]` があるとダークのプリセットになる(`:where` で定義)。 |
| `.ssg-motion-off` | `motion` が `'off'`(または `'auto'` + 視差効果を減らす)のとき、root と各ポータル・ドラッグのゴースト・ツールチップへ。モーションのトークンが 0 になる(`:where` で定義)。 |
| `.ssg-shell` | フォーカスを受ける要素(`role="group"`)。 |
| `.ssg-scroll-container` | 表本体のスクロール要素(`role="grid"`)。 |
| `.ssg-bar--top` / `.ssg-bar--bottom` | 既定トップバー / 既定ボトムバー(`renderTopBar` / `renderBottomBar` 指定時は付かない)。 |
| `.ssg-filter-chip-bar` | フィルターチップバー。 |
| `.ssg-empty-state` | 0 行時の空状態。 |
| `.ssg-ssrm-error-bar` | SSRM の読み込みエラーバー。 |
| `.ssg-refetch-bar` | `serverSideRefetch="keep"` で前の行を見せている間と、読み込み中(`loading`)で行があるとき、列見出しの下に出る動く線(色は `--ssg-refetch-bar` / `--ssg-refetch-bar-track`)。 |
| `.ssg-scroll-hint` | スクロール位置インジケーター(`scrollHint`)。 |
| `.ssg-find-bar` | セル内検索(`find`)の検索バー。 |
| `.ssg-find-mark` / `.ssg-find-mark--current` | セル内検索のヒット / 今のヒット(`<mark>`)。 |
| `.ssg-find-scope-overlay` | 検索と置換の「選んだ範囲だけ」の範囲の薄い色(`find={{ replace: true }}`。1.12.0 から)。 |
| `.ssg-icon-btn` | ヘッダーのアイコンボタン。 |
| `.ssg-col-hover-overlay` | `hoverHighlight="cross"` の列の帯。 |
| `.ssg-col-drop-indicator` | 列ドラッグの挿入位置の縦線。 |
| `.ssg-col-drag-float` / `.ssg-col-drag-pin` | `columnDragMotion="live"` で固定ペインをまたぐときの浮かぶ列 / 見出しのピン・矢印。 |
| `.ssg-body-row` | 行コンテナ(`getRowClassName` の付与先のひとつ)。 |
| `.ssg-body-cell` | データセルの基底(未レイヤー・特異度 (0,1,0))。 |
| `.ssg-row-header-cell` | 行ヘッダー「#」セル。 |
| `.ssg-body-cell--readonly` | 読み取り専用セル(範囲選択に入っていないとき。`dimReadOnlyCells` と独立して常時付与)。 |
| `.ssg-body-cell--invalid` | validation mark 表示中のセル。 |
| `.ssg-body-cell--has-note` | セルのメモ(`cellNote`)があるセル(右上の印は `::before`。色は `--ssg-note-indicator`)。 |
| `.ssg-body-cell--changed` | `highlightChanges` で値が変わったセル(光っている間)。 |
| `.ssg-body-cell--unsaved` | 変更の追跡(`trackChanges`)で未保存のセル(左上の三角は子要素 `.ssg-unsaved-mark`。色は `--ssg-unsaved-indicator`)。 |
| `.ssg-unsaved-mark` | 未保存のセルの左上の三角(`.ssg-body-cell--unsaved` の最後の子要素)。 |
| `.ssg-body-row--unsaved` | 未保存のセルがある行(ペインごとの行コンテナ)。 |
| `.ssg-row-header-cell--unsaved` | 未保存のセルがある行の行番号(左の点は `::before`)。 |
| `.ssg-body-row--added` | `trackChanges={{ rows: true }}` でグリッドで足した行(ペインごとの行コンテナ。1.10.0 から)。 |
| `.ssg-row-header-cell--added` | 同上の行番号(左の縦の線は `::after`。1.10.0 から)。 |
| `.ssg-bar-chip--unsaved` | 既定の下部バーの「未保存 2 行・3 セル」(左の点は `::before`)。 |
| `.ssg-root--diff` | 差分の表示(`trackChanges` の `baseline`)が効いているときのルート(未保存の印と塗りを差分の色にする。1.13.0 から)。 |
| `.ssg-body-row--removed` | 差分の表示の `showRemoved` で表の中に出した削除の行(ペインごとの行コンテナ。1.13.0 から)。 |
| `.ssg-row-header-cell--removed` | 同上の行番号(「−」。1.13.0 から)。 |
| `.ssg-body-row--change-target` | `goToNextChange()` / `goToPrevChange()` で着いた削除の行(アクティブセルを動かすと外れる。1.13.0 から)。 |
| `.ssg-diff-original` | 差分の表示の `showOriginal` で変更のセルに並べる baseline の値(取り消し線。1.13.0 から)。 |
| `.ssg-bar-chip--diff` | 既定の下部バーの差分の件数「追加 1 行・削除 2 行・変更 3 セル(2 行)」(1.13.0 から)。 |
| `.ssg-bar-diff-nav-btn` | 同上の横の、変更を回る ▲ ▼ のボタン(1.13.0 から)。 |
| `.ssg-pager` | ページ送り(`pagination`)の部品(`<nav>`)。既定の下部バーの右は `.ssg-pager--bar`、下部バーを出さない表の下の帯(`.ssg-pager-band`)の中は `.ssg-pager--band`(1.15.0 から)。 |
| `.ssg-pager-button` | ページ送りのボタン(‹ は `.ssg-pager-button--prev`、› は `.ssg-pager-button--next`、番号は `.ssg-pager-button--page` で今のページは `[aria-current="page"]`)。 |
| `.ssg-pager-range` / `.ssg-pager-size` | ページ送りの行の範囲の文字 / 「表示件数」の選ぶ欄(`<label>`。中の `<select>` は `.ssg-pager-size-select`)。 |
| `.ssg-range-decoration` | 範囲の飾り(`rangeDecorations`)の枠(ペインごと。塗りは `.ssg-range-decoration--fill`、点線は `.ssg-range-decoration--dashed`。1.13.0 から)。 |
| `.ssg-range-decoration-label` | 範囲の飾りの名札(1.13.0 から)。 |
| `.ssg-body-cell--cf-bar` | 条件付き書式のデータバーがあるセル(帯は子要素 `.ssg-cf-bar`。負の値は `.ssg-cf-bar--negative`)。 |
| `.ssg-body-cell--cf-scale` | 条件付き書式のカラースケールで背景を染めたセル。 |
| `.ssg-multi-select-chips` / `.ssg-multi-select-chip` | 複数選択(select エディタの `multiple`)の列のセルのチップの並び / 1 つのチップ(エディタの中のチップにも `.ssg-multi-select-chip`。1.11.0 から)。 |
| `.ssg-chip` | 条件付き書式の状態チップ(色味は `.ssg-chip--neutral` / `.ssg-chip--info` / `.ssg-chip--good` / `.ssg-chip--warning` / `.ssg-chip--critical`、任意色は `.ssg-chip--custom`。中身は `.ssg-chip-icon` / `.ssg-chip-label`)。 |
| `.ssg-body-cell--row-hovered` | 行ホバー中のセル(`enableRowHover` 有効時)。 |
| `.ssg-body-cell--autoheight` | auto-height 列のセル(箱は行の高さ。中身は子要素 `.ssg-autoheight-content` に入り、その高さで行の高さを測る)。 |
| `.ssg-body-cell--valign-top` | auto-height で伸びた行で、中身を上にそろえたセル(`verticalAlign`。`autoHeight` の列は既定でこれ)。 |
| `.ssg-body-cell--align-center` / `.ssg-body-cell--align-right` | `column.align` の水平寄せ。 |
| `.ssg-header-cell--align-center` / `.ssg-header-cell--align-right` | 列見出しの水平寄せ(`column.headerAlign`。書かなければ `column.align`)。右寄せは並びが鏡写し(状態とホバーの操作が左)。 |
| `.ssg-body-cell--row-drag-handle` | 行ドラッグ(`enableRowDrag`)のハンドル列のセル。 |
| `.ssg-row-drag-handle` / `.ssg-row-drag-handle--disabled` | 行ドラッグのハンドル / 操作できないとき(ソート / フィルター中)。 |
| `.ssg-row-drop-indicator` | 行ドラッグの挿入位置の線。 |
| `.ssg-row-checkbox` | 行選択 / checkbox 列のチェックボックス。 |
| `.ssg-cell-editor` | セルエディタの枠。 |
| `.ssg-copy-range-overlay` | コピー範囲の動く点線(`showCopyRange`)。 |
| `.ssg-selection-overlay--extra` | 複数の範囲(`multiRangeSelection`)で、最後の範囲より前に足した範囲の枠(1px。塗りは最後の範囲と同じなので、重なった所は濃くなる。最後の範囲には付かない。1.19.0 から)。 |
| `.ssg-save-indicator` | SSRM の書き戻しの保存状態の印(状態はセルの `data-ssg-save`)。 |
| `.ssg-detail-card` | 展開行(`detailRow`)のカード。 |
| `.ssg-label-row-content` | ラベル行(`labelRow`)の中身の器(行は `.ssg-body-row[data-ssg-label-row]`)。 |
| `.ssg-tree-cell` | ツリーデータ(`treeData`)の木の列のセル(深さぶん字下げし、開閉の印 `.ssg-tree-toggle` を入れる。1.9.0 から)。 |
| `.ssg-tree-toggle` | ツリーデータの開閉の印(見えている子がある行のボタン。開いているときは `aria-expanded="true"`)。 |
| `.ssg-body-row--tree-unmatched` | ツリーデータの絞り込みで当たっていない親の行(当たった行までの親。文字は `--ssg-tree-unmatched-text`)。 |
| `.ssg-body-cell--tree-aggregate` | ツリーデータの子を持つ行の集計のセル(集計のある列 = `aggFunc`。値は下の行の集計で、編集できない。見た目は変えない目印)。 |
| `.ssg-body-cell--spanned` / `.ssg-cell-span-content` | セルの結合(列の `spanRows` / `colSpan`)の結合したセル(`.ssg-body-cell` にも付き、`aria-rowspan` / `aria-colspan` を持つ)/ その中の文字の器(縦にスクロールしても結合の見えている所の一番上に留まる。1.16.0 から)。 |
| `.ssg-body-row--new` | 入力行(`newRow`)の行要素(`.ssg-body-row`。状態は属性 `data-ssg-new-row`。中のセルはアクセント色を薄く混ぜた背景。1.10.0 から)。 |
| `.ssg-row-header-cell--new` | 入力行の行番号(空は「＊」、下書きは「✎」。印はアクセント色。1.10.0 から)。 |
| `.ssg-new-row-placeholder` | 空の入力行のセルの文字(「ここに入力して行を追加」。色は `--ssg-readonly-text`。1.10.0 から)。 |
| `.ssg-total-row` / `.ssg-total-cell` | 合計行(`totalRow`)の行 / セル(セルは `.ssg-body-cell` にも付く。種類の見出しは `.ssg-total-caption`、その文字は `.ssg-total-label`)。 |
| `.ssg-pinned-rows` / `.ssg-pinned-row` / `.ssg-pinned-cell` | 固定行(`pinnedTopRows` / `pinnedBottomRows`)の上下の器(`.ssg-pinned-rows--top` / `.ssg-pinned-rows--bottom`)/ 行 / セル(セルは `.ssg-body-cell` にも付く)。 |
| `.ssg-col-group-cell` | 列のグループ(`columnGroups`)の見出しのセル(`.ssg-header-cell` にも付く。グループの `key` は属性 `data-ssg-col-group`)。閉じているグループは `.ssg-col-group-cell--closed`、名前の寄せ(`headerAlign`)は `.ssg-col-group-cell--align-center` / `.ssg-col-group-cell--align-right`(1.6.0 から)。 |
| `.ssg-header-filter-row` | 見出しのフィルター欄(`headerFilters`)の段(ペインごと。`role="row"`。1.17.0 から)。 |
| `.ssg-header-filter-cell` | 同上の欄のセル(`.ssg-header-cell` にも付く。列のキーは属性 `data-ssg-header-filter-key`、条件が掛かっていれば `data-ssg-filter-active`。欄の無い列のセルは `.ssg-header-filter-cell--empty`、条件のボタンのある欄は `.ssg-header-filter-cell--operators`、フォーカスのある欄は `.ssg-header-filter-cell--focused`。1.17.0 から)。 |
| `.ssg-header-filter-input` | 見出しのフィルター欄の入力欄(読めない式のときは `.ssg-header-filter-input--invalid` と `aria-invalid="true"`。1.17.0 から)。 |
| `.ssg-header-filter-summary` | 見出しのフィルター欄で表せない条件の要約 / 選ぶ型(select / set)の列のボタン(ボタンは `.ssg-header-filter-summary--choice`)。押すとその列のフィルター画面を開く(1.17.0 から)。 |
| `.ssg-header-filter-operator` / `.ssg-header-filter-clear` | 見出しのフィルター欄の条件のボタン(`operators: true`)/ 条件を消す ×(1.17.0 から)。 |
| `.ssg-fill-handle` / `.ssg-fill-preview` / `.ssg-fill-options` / `.ssg-fill-menu` / `.ssg-fill-tooltip` | フィルハンドル(`fillHandle`)のハンドル / ドラッグ中の点線 / 埋めたあとのボタン / メニュー / 値のツールチップ。 |
| `.ssg-menu-panel` / `.ssg-menu-item` | 列メニュー / コンテキストメニュー / フィルハンドルのメニューのパネル / 項目。 |
| `.ssg-tooltip` | カスタムツールチップ(表の外のシングルトン。`popupContainer`)。 |
| `.ssg-ask` | `GridAskBar`(入口 `/ai`)のルート。中は `.ssg-ask-form`(入力の行)/ `.ssg-ask-input`(入力欄)/ `.ssg-ask-examples`(例の文)/ `.ssg-ask-chips` / `.ssg-ask-chip`(入れた条件のチップ)/ `.ssg-ask-note`(注意やエラーの文)。 |

### 属性

| 属性 | 付く要素 / 意味 |
| --- | --- |
| `[data-grid-drag-ghost]` | 列 / 行ドラッグのゴースト(表の外。`popupContainer`。`classNames.dragGhost`)。 |
| `[data-ssg-col-dragging="live"]` | `columnDragMotion="live"` で掴んでいる列のセル。 |
| `[data-ssg-row-dragging]` | ドラッグ中の行(`.ssg-body-row`)。 |
| `[data-ssg-label-row]` | ラベル行の行要素(`.ssg-body-row`)。 |
| `[data-ssg-new-row="empty" \| "draft"]` | 入力行(`newRow`)の行要素(`.ssg-body-row--new`)。値を書いていない / 下書き(1.10.0 から)。 |
| `[data-ssg-tree-level]` | ツリーデータ(`treeData`)の行要素(`.ssg-body-row`)。値は深さ(一番上 = 0。1.9.0 から)。 |
| `[data-ssg-row-span]` / `[data-ssg-col-span]` | 結合したセル(`.ssg-body-cell--spanned`)。値は使う行 / 列の数(縦の結合は `data-ssg-row-span`、横の結合は `data-ssg-col-span`。1.16.0 から)。 |
| `[data-ssg-pinned="top" \| "bottom"]` | 固定行の行要素(`.ssg-pinned-row`)。上 / 下。 |
| `[data-ssg-col-group]` | 列のグループの見出しのセル(`.ssg-col-group-cell`)。値はグループの `key`(1.6.0 から)。 |
| `[data-ssg-header-filter-key]` | 見出しのフィルター欄のセル(`.ssg-header-filter-cell`)。値は列の `key`(1.17.0 から)。 |
| `[data-ssg-filter-active]` | 条件が掛かっている見出しのフィルター欄のセル(1.17.0 から)。 |
| `[data-ssg-range-decoration]` | 範囲の飾りの枠(`.ssg-range-decoration`)。値は飾りの `id`(1.13.0 から)。 |
| `[data-pane="left" \| "center" \| "right"]` | 行(`.ssg-body-row`)と見出しの行が属するペイン(左固定 / 中央 / 右固定)。行は左右の固定ペインにも同じ行が描かれ、行番号「#」は左のペインの行にある(0.63.0 から、左固定列が無い表でも)。テストで行を数えるときは `[data-pane="center"].ssg-body-row`。 |
| `[data-ssg-save="pending" \| "ok" \| "failed"]` | SSRM の書き戻しで保存中 / 保存できた / 保存できなかったセル。 |
| `[data-ssg-detail]` | 展開行のカード(`.ssg-detail-card`)。この中のキーボード / クリップボード / コンテキストメニュー / ドラッグ開始のイベントはグリッドへ伝わらない。 |
| `input[data-ssg-ime-input]` | `imeDirectInput` の入力受け(有効中のフォーカス先)。 |
| `[data-ssg-tooltip-overflow]` | `showCellOverflowTooltip` で、省略されたときに全文を出すセル。 |
| `data-ssg-tooltip="文言"` | 利用側が自分の要素に付けると、グリッドのツールチップで文言を出す(「ツールチップ」節)。 |
| `data-ssg-filter-keep-open` | 利用側が自分の要素(またはその祖先)に付けると、その内側の pointerdown では列フィルターのポップオーバーを閉じない。 |

## CSS トークン(`--ssg-*`)(公開契約)

見た目を変える主な手段。`style.css` が `.ssg-root` と各ポータル(ポップオーバー / メニュー / ドラッグのゴースト / ツールチップ)と `GridAskBar` の `.ssg-ask` に `:where`(特異度 0)で定義しているため、利用側の上書きは読み込み順に関係なく既定値・ダークのプリセット(`.ssg-theme-dark`)・`themes/*.css` に勝つ。

表の外(既定は `document.body` の直下、グリッドを囲むダイアログがあればその中。`popupContainer`)に出す部品(列メニュー / 列フィルター / 右クリックメニュー / メモの画面 / select エディタの候補 / ツールパネル / フィルハンドルのメニューと値のツールチップ / ツールチップ / ドラッグのゴースト)は表の中に無いので、表やその祖先に書いたトークンは継承では届かない。グリッドは部品を出すときに、表の root で決まったトークンの値をその部品の root へインラインで写す。

- `.ssg-root { … }` / `className` のクラス / `.card .ssg-root { … }` のような祖先のセレクタ / 祖先の変数を使った値(`--ssg-panel-bg: var(--card-head)`)も、部品に同じ値で出る。
- 部品の側で決めた値は写さない(`classNames.popover` / `classNames.tooltip` / `classNames.dragGhost` の style や、`.ssg-menu-panel { … }` / `.ssg-tooltip { … }` のように部品だけに当てた指定がそのまま効く)。ただし部品だけに当てた CSS の値が既定値と同じだと区別できず、表の値が写る(部品を既定の色のままにしたいときは `classNames.popover` などの style で書く。style は既定値と同じ値でも残る)。
- 密度の寸法(`--ssg-cell-pad-x` / `--ssg-bar-pad-x` / `--ssg-bar-pad-y` / `--ssg-icon-btn-size`)は写さない(部品は `density` の対象外。表に書いた値も写さない)。
- 写すのは部品を出したとき(メニューやパネルを開いたとき、ツールチップを出すとき、ドラッグを始めたとき)と、`theme` / `motion` が変わったとき。メニューやパネルを開いている間は、`<html>` / `<body>` の属性(ダークモードのクラスなど)、表の root の class / style、OS の配色(`prefers-color-scheme`)が変わったときにも写し直す。それ以外の方法で利用側の CSS を差し替えたときは、次に出すときに合う。
- 前の版で案内していた回避策(同じクラスを `classNames` の `popover` / `tooltip` / `dragGhost` にも渡す、`:root` に書く)もそのまま動く(部品の値が表と同じになるので写さない)。

- 下の表の名前が公開契約で、消す・改名する・意味を変えるのは破壊的変更。既定値(色・寸法)の調整は minor で行うことがある(CHANGELOG に書く)。
- 表に無い `--ssg-*`(要素ごとに内部で使う変数や、`themes/*.css` の中継の `--ssg-ds-*`)は内部。
- 既定の色のうち、パネルの補足の文字(`--ssg-panel-text-faint` / `--ssg-panel-text-muted`)は WCAG AA の 4.5:1 に届かない。基準に合わせるときはライトで `--ssg-panel-text-muted: #475569` / `--ssg-panel-text-faint: #64748b`、ダーク(`.ssg-theme-dark`)で `--ssg-panel-text-faint: #909296` に上書きする(既定の色は見た目が変わるので変えていない)。条件付き書式のチップの文字(`--ssg-cf-*`)は 1.3.0 から 5 色とも背景との対比が 5:1 以上(1.2 までの `--ssg-cf-good` / `--ssg-cf-warning` / `--ssg-cf-critical` は `#15803d` / `#b45309` / `#dc2626`)。
- `style.css` にトークンを足したらこの表にも足す(`packages/react/src/cssContract.test.ts` が検査する)。

| 部分 | トークン |
| --- | --- |
| 基本の色 | `--ssg-accent` / `--ssg-accent-strong`(アクセント)、`--ssg-line` / `--ssg-line-strong` / `--ssg-divider`(罫線と区切り)、`--ssg-glyph` / `--ssg-glyph-hover` / `--ssg-glyph-faint`(アイコン)、`--ssg-danger` / `--ssg-danger-bg`(削除などの操作) |
| 本体のセル | `--ssg-cell-bg` / `--ssg-cell-text`、`--ssg-readonly-bg` / `--ssg-readonly-text` / `--ssg-readonly-hover-bg`(読み取り専用)、`--ssg-row-hover-bg`(行ホバー)、`--ssg-row-selected-bg`(行選択)、`--ssg-selection-fill`(範囲選択の塗り)、`--ssg-col-hover-bg`(`hoverHighlight="cross"` の列の帯) |
| ヘッダー | `--ssg-header-bg` / `--ssg-header-text` / `--ssg-header-hover-bg`、`--ssg-select-bg` / `--ssg-select-bg-hover`(選択範囲に入った見出し)、`--ssg-icon-hover-bg` / `--ssg-icon-active-bg` / `--ssg-icon-active-bg-hover` / `--ssg-icon-active-border`(アイコンボタン) |
| 行の種類 | `--ssg-group-row-bg` / `--ssg-group-row-hover-bg`(グループ行)、`--ssg-label-row-bg` / `--ssg-label-row-text` / `--ssg-label-row-accent`(ラベル行)、`--ssg-total-row-bg` / `--ssg-total-row-text` / `--ssg-total-row-border`(合計行)、`--ssg-pinned-row-bg` / `--ssg-pinned-row-border`(固定行の背景 / 本体との境の線) |
| チェックボックス | `--ssg-checkbox-border` / `--ssg-checkbox-bg` / `--ssg-checkbox-checked-bg` / `--ssg-checkbox-checked-mark` / `--ssg-checkbox-hover-border` |
| 寸法 | `--ssg-radius`、`--ssg-tree-indent`(ツリーデータの深さ 1 つぶんの字下げ。既定 `16px`)、`--ssg-icon-btn-size` / `--ssg-cell-pad-x` / `--ssg-bar-pad-x` / `--ssg-bar-pad-y`(`density` で切り替わる) |
| パネル(ポップオーバー / メニュー / ツールパネル) | `--ssg-panel-bg` / `--ssg-panel-border` / `--ssg-panel-separator`、`--ssg-panel-text-strong` / `--ssg-panel-text` / `--ssg-panel-text-sub` / `--ssg-panel-text-muted` / `--ssg-panel-text-faint` / `--ssg-panel-text-disabled`(文字。強い順)、`--ssg-panel-hover-bg` / `--ssg-panel-hover-bg-subtle`、`--ssg-panel-accent` / `--ssg-panel-accent-bg` / `--ssg-panel-accent-text` / `--ssg-panel-accent-contrast`、`--ssg-seg-track-bg` / `--ssg-seg-indicator-bg` / `--ssg-seg-indicator-shadow`(ツールパネルのタブの切り替え) |
| 影と固定ペイン | `--ssg-root-shadow` / `--ssg-panel-shadow` / `--ssg-popover-shadow` / `--ssg-overlay-chip-shadow`、`--ssg-pane-border` / `--ssg-pane-shadow-left` / `--ssg-pane-shadow-right`(固定列のペインの境目) |
| 暗いチップとドラッグ | `--ssg-pill-bg` / `--ssg-pill-text` / `--ssg-pill-shadow`(列幅の計測中の表示 / スクロール位置の吹き出し / SSRM のエラーバーなど)、`--ssg-ghost-bg` / `--ssg-ghost-text` / `--ssg-ghost-border` / `--ssg-ghost-shadow`(ドラッグのゴースト)、`--ssg-tooltip-bg` / `--ssg-tooltip-text` / `--ssg-tooltip-shadow`(ツールチップ)、`--ssg-drop-indicator`(ドラッグの挿入位置の線) |
| 入力の検査とメモ | `--ssg-invalid` / `--ssg-invalid-bg` / `--ssg-invalid-contrast`(エラーの色 / セルの背景 / 吹き出しの文字)、`--ssg-note-indicator`(メモの印)、`--ssg-unsaved-indicator`(変更の追跡の未保存の印)、`--ssg-tree-unmatched-text`(ツリーデータの絞り込みで当たっていない親の文字) |
| 複数選択 | `--ssg-multi-select-chip-bg` / `--ssg-multi-select-chip-text`(複数選択の列のセルとエディタのチップの背景 / 文字) |
| 保存の印(SSRM の書き戻し) | `--ssg-save-pending` / `--ssg-save-ok` / `--ssg-save-ok-contrast` / `--ssg-save-failed` |
| 検索とフィルハンドル | `--ssg-find-mark-bg` / `--ssg-find-mark-current-bg`、`--ssg-fill-line` / `--ssg-fill-handle-ring` |
| 差分の表示と範囲の飾り | `--ssg-diff-added` / `--ssg-diff-removed` / `--ssg-diff-changed`(差分の表示の追加の行 / 削除の行 / 変更のセルの色。塗りはこの色を薄く混ぜる)、`--ssg-range-decoration` / `--ssg-range-decoration-contrast`(範囲の飾りの既定の色 / 名札の文字。1.13.0 から) |
| 条件付き書式 | `--ssg-cf-bar` / `--ssg-cf-bar-negative`(データバー)、`--ssg-cf-seq-min` / `--ssg-cf-seq-max` / `--ssg-cf-div-negative` / `--ssg-cf-div-mid` / `--ssg-cf-div-positive`(カラースケール)、`--ssg-cf-neutral` / `--ssg-cf-neutral-bg` / `--ssg-cf-info` / `--ssg-cf-info-bg` / `--ssg-cf-good` / `--ssg-cf-good-bg` / `--ssg-cf-warning` / `--ssg-cf-warning-bg` / `--ssg-cf-critical` / `--ssg-cf-critical-bg`(チップ) |
| 読み込み中とスクロール位置 | `--ssg-skeleton-bar` / `--ssg-skeleton-bar-hi`(SSRM のスケルトン)、`--ssg-refetch-row-opacity` / `--ssg-refetch-bar` / `--ssg-refetch-bar-track`(`serverSideRefetch="keep"` と読み込み中(`loading`)の前の行の濃さ / 動く線 / 線の下地)、`--ssg-scrollhint-track-bg` / `--ssg-scrollhint-thumb` / `--ssg-scrollhint-thumb-active`(`scrollHint`) |
| モーション | `--ssg-motion-fast` / `--ssg-motion-base` / `--ssg-motion-slow` / `--ssg-motion-ease` |

## 補助型(props で参照される shape)

- `GridRowKey = string | number`
- `GridColumnPinned = 'left' | 'right'`
- `GridSelectFilterOption = { label: string; value: string }`
- `GridSelectEditorOption = GridSelectFilterOption & { description?: string; searchText?: string; data?: unknown }`(select エディタの候補。`description` は一覧で右に薄く出す補足(検索できる選択エディタの一覧だけ。`search` の無い select の一覧には出さない)、`searchText` は探すときだけ使う文字、`data` は `fillRow` で使う好きな値。どれも 1.7.0 から)
- `GridFindOpenOptions = { query?: string; replace?: boolean }`(ハンドルの `openFind` のオプション)/ `GridFindReplaceResult = { replaced: number; skipped: number }`(`replaceNext` / `replaceAll` の結果。どちらも当たりの数)。どちらも 1.12.0 から(「検索と置換(`find.replace`)」節)
- `GridNewRowOptions<T> = { placeholder?: string | ((column: GridColumn<T>) => string | null | undefined) }`(入力行 `newRow` のオプション。1.10.0 から。「入力行(`newRow`)」節)
- `GridTrackChangesOptions = { rows?: boolean }`(`trackChanges` のオブジェクトの形。`rows: true` で行の追加と削除も追う。1.10.0 から)、`GridAddedRow<T> = { rowKey, row }` / `GridRemovedRow<T> = { rowKey, row }`(`getChanges()` の `added` / `removed` の 1 行。「行の追加と削除の追跡」節)
- `GridSelectLoadOptionsParams<T> = { query, row, rowKey, column, signal }`(select エディタの `loadOptions` の引数)/ `GridSelectFillRowContext<T> = { row, rowKey }`(`fillRow` の第 2 引数)。どちらも 1.7.0 から。バレルから公開(「検索できる選択エディタ」節)
- `CellRenderContext<T> = { row, rowIndex, sourceRowIndex, rowKey, colIndex, value, column, isActive, isSelected, isEditing, readOnly, setValue, detail?, pinned?, tree? }`
  - `pinned?: GridPinnedRowPosition`(`'top' | 'bottom'`)は固定行(`pinnedTopRows` / `pinnedBottomRows`)のセルのときだけ入る(「固定行」節)。
  - `tree?: CellTreeContext = { level, hasChildren, open, aggregate, setOpen }` はツリーデータ(`treeData`)の行のときだけ入る(深さ・見えている子があるか・開いているか・子を持つ行の集計のセルか・開閉。1.9.0 から。「ツリーデータ」節)。子を持つ行の集計のある列(`aggFunc`)のセルでは `value` が集計値。
  - `setValue` は `readOnly` / `canEditCell` を見ずに書き込む(検証 `validate` は通る)。読み取り専用時に無効化したい場合は `readOnly` を見て呼び分ける。`readOnly` 中は undo が無効なため、この書き込みは取り消せない。
  - `detail?: CellDetailContext = { expanded, expandable, toggle, setExpanded }` は `detailRow` prop 有効時のみ定義(「展開行(Master/Detail)」節)。
- `DetailRowOptions<T>` / `DetailRowRenderContext<T> = { row, rowKey, rowIndex, sourceRowIndex, collapse }` / `CellDetailContext`(展開行。バレルから公開)
- `LabelRowOptions<T>` / `LabelRowRenderContext<T> = { row, rowKey, rowIndex, sourceRowIndex, label, sectionRowCount }` / `GridLabelRow<T> = { kind: 'label', row, sourceIndex, label, sectionRowCount }` / `LabelRowSortMode = 'section' | 'follow' | 'hide'`(ラベル行。バレルから公開。「ラベル行(見出し / 区切り行)」節)
- `FillHandleOptions<T> = { getFillValue? }` / `GridFillValueParams<T> = { column, row, rowIndex, sourceValues, index, direction, kind, defaultValue }` / `GridFillDirection = 'down' | 'up' | 'right' | 'left'` / `GridFillKind = 'series' | 'copy'`(フィルハンドル。バレルから公開。「フィルハンドル」節)
- `RowDragContext = { rowKey, sourceRowIndex }`(`isRowDraggable` の第 2 引数)/ `RowMoveParams<T> = { rowKey, fromIndex, toIndex, rows }`(`onRowMove` の引数)/ `RowDropParams<T> = { row, rowKey, fromIndex, toIndex, rowAbove, rowBelow, rows }`(`canDropRow` の引数。1.2.0 から。いずれもバレルから公開)
- `GridCellRef<T> = { row, rowKey, rowIndex, sourceRowIndex, column, columnKey, colIndex, value }`(`onActiveCellChange` の引数)/ `GridCellEventParams<T> = GridCellRef<T> & { event: MouseEvent }`(`onCellClick` の引数。`event` は DOM 標準の `MouseEvent`)/ `GridCellDoubleClickParams<T> = GridCellEventParams<T> & { preventDefault(): void }`(`onCellDoubleClick` の引数。タッチのダブルタップでは `event` は離したときの `PointerEvent`)。いずれもバレルから公開。index の基準は `CellStyleContext` と同じ(「セル操作の通知」節)。
- `CellStyleContext<T>` = 上記から `setValue` を除いた読み取り専用版(`cellClassName` 関数へ渡る)。`detail` は無く、`tree` は `setOpen` の無い `CellTreeState = { level, hasChildren, open, aggregate }`(1.9.0 から)。バレル(`index.ts`)から公開(`import type { CellStyleContext } from '@ishibashi0112/spreadsheet-grid'`)
  - `rowIndex` は**ビュー行 index**(ソート / フィルター適用後の表示位置)、`sourceRowIndex` は**元 `rows` の index**、`rowKey` は行キー(`rowKeyGetter` 由来、既定は source index)。ソート / フィルター ON の画面で「エラー行 index の集合」など source 基準のデータと突き合わせるときは `sourceRowIndex` / `rowKey` を使う(`getInvalidCells()` の返す `sourceRowIndex` / `rowKey` と同一基準)。serverSide では view 順が正準のため `sourceRowIndex` は view index と同値。
- `CanEditCellContext = { sourceRowIndex, rowKey }`(`canEditCell` の第 5 引数。基準は `CellStyleContext` と同一。バレルから公開)
- `RowStyleContext<T> = { row, rowIndex, sourceRowIndex, rowKey, isSelected, pinned? }`(`getRowClassName` の第 3 引数。`pinned` は固定行のときだけ。バレルから公開)
- `GridPinnedRowPosition = 'top' | 'bottom'`(固定行の位置。バレルから公開)
- `GridSlotProps = string | { className?: string; style?: CSSProperties }`(`classNames.*` / `cellClassName` / `getRowClassName` / `detailRow.className` の値。`GridClassNames` と共にバレルから公開)
- `GridFrameworkTypes = { node: unknown; style: object }` / `ReactGridTypes = { node: ReactNode; style: CSSProperties }`(バレルから公開)。公開型の本体は React 非依存の core(描画ノード / style の型を束ね型 `F` で受ける)で、利用者が普段使う `GridColumn<T>` 等は core を `ReactGridTypes` で固定したエイリアス。型引数の数・名前は従来どおりで、通常は意識不要。
  - `rowIndex` / `sourceRowIndex` / `rowKey` の基準は `CellStyleContext` と同一。`isSelected` はチェックボックス行選択(`enableRowSelection`)の選択状態(範囲選択とは別)。グループ行(grouping 有効時)は専用描画のため `getRowClassName` の対象外。
- `GridScrollPosition = { top: number; left: number }`(`getScrollPosition` の返り値 / `setScrollPosition` の基準)
- `GridScrollEventParams = { top: number; left: number; source: 'user' | 'api'; atBottom?: boolean }`(`onScroll` の引数。`source` の意味は props 表の `onScroll` 行を参照。`atBottom` は末尾にいるか = グリッドはいつも入れる。1.2.0 から)
- `HeaderRenderContext<T> = { colIndex, width, column, filterValue?, isFiltered? }`
- `SpreadsheetGridSlotContext<T> = { rows, filteredRows, columns, visibleColumns, globalFilterText, columnFilterValues, sortState, setGlobalFilterText, activeCell, selection, selectionRanges, derivedSummary, globalFilterStatus, globalFilterProgress, selectionAggregates, unsavedChanges, pagination, loading }`
  - `derivedSummary` は `SpreadsheetGridDerivedSummary`(行/列/フィルター/ソートの summary 文字列・選択統計などを内包)。helper を import せずトップ/ボトムバーで使える。
  - 開発ビルドでの注意: `ctx` や `rows` / `filteredRows` を子コンポーネントの props にそのまま渡す(`<MyBar ctx={ctx} />` / `<MyBar {...ctx} />` / `<MyBar rows={ctx.filteredRows} />`)と、React 19.2 以降の開発ビルドは Performance Track 向けに props の差分を取るため大きな配列を走査し、100 万行規模ではソート 1 回に数十秒かかることがある。子へは使う値だけを渡す(件数なら `ctx.filteredRows.length` や `derivedSummary`)。本番ビルドには影響しない。内蔵のトップ / ボトムバーも必要な値だけを受け取る。
  - `globalFilterStatus: GlobalFilterStatus`(`'idle' | 'filtering' | 'ready'`)/ `globalFilterProgress: number`(0..1)。グローバルテキストフィルタは行数が大きい(しきい値 50,000 行・条件は `rows.length > 50000`)とき、入力を主スレッドを塞がず時間分割で適用する。適用中は `status='filtering'`・`progress` が進捗(0..1)になる。空/無効は `'idle'`、確定は `'ready'`(progress=1)。50,000 行以下は同期適用のため即 `'ready'`(`'filtering'` を経由しない)。**ローディング表示はグリッドが本体に重ねる組み込み overlay(autosize の計測中 overlay と同じ作法)で行うため、トップバーやカスタム UI 側で扱う必要は通常ない。** この 2 値は、入力の無効化や独自インジケータなどカスタム UI を出したい場合の参照用に公開している。serverSide では基本 `'idle'` / `'ready'`(取得中表示は行スケルトンが担当)。
  - `selectionAggregates?: GridSelectionAggregates | null`(グリッドは常に入れる)。2 セル以上を選んでいるときの選択範囲の集計 `{ status: 'computing' | 'ready'; progress; cellCount; count; numericCount; sum; average; min; max; partial }`(`count` = 空でないセル数、`numericCount` = 数値として数えたセル数、数値が無ければ `sum` / `average` / `min` / `max` は `undefined`、`partial` = SSRM で未読み込みの行を飛ばした)。1 セル以下の選択 / `showSelectionAggregates={false}` / 出す先が無い(ボトムバー非表示で、`renderTopBar` も無い)ときは `null`。走査セル数が 50,000 を超える選択は時間分割で計算し、その間は `status: 'computing'`(値は未確定、`progress` は 0..1 を 5% 刻み)。同じ選択のまま値だけ変わったときは、計算し直すあいだも前の結果(`status: 'ready'`)のままで、終われば差し替わる。既定ボトムバーは平均 / データの個数 / 合計を出す(最小 / 最大はこの値でだけ参照できる)。
  - `unsavedChanges?: GridChangesSummary | null`(グリッドは常に入れる。1.8.0 から)。変更の追跡(`trackChanges`)の未保存の行とセルの数 `{ rowCount, cellCount }`(`trackChanges={{ rows: true }}` のときは `addedCount` / `removedCount` も。1.10.0 から)。`trackChanges` が効いていなければ `null`。
  - `pagination?: GridPaginationContext | null`(グリッドは常に入れる。1.15.0 から)。ページ送り(`pagination`)の今のページと操作(`GridPageInfo` と `pageSizeOptions` / `setPage` / `setPageSize`)。ページ送りが効いていなければ `null`。`renderBottomBar` で差し替えた表はグリッドがページ送りを描かないので、これで描く(「ページ送り(`pagination`)」節)。
  - `selectionRanges?: readonly NonNullable<GridSelection>[]`(グリッドは常に入れる。1.19.0 から)。すべての範囲(足した順。最後が `selection`)。範囲を足していなければ `[selection]`、選択が無ければ `[]`。自分で下部バーを描く表(`renderBottomBar`)は、これですべての範囲を出せる。
  - `loading?: boolean`(グリッドは常に入れる。1.15.0 から)。`loading` prop の値。
- `GridPaginationOptions = { pageSize?: number; pageSizeOptions?: readonly number[] | false; autoPageSize?: boolean }`(`pagination` のオブジェクトの形)/ `GridPageInfo = { page, pageCount, pageSize, rowCount, firstRow }`(`onPageChange` の引数・`getPageInfo()` の値)/ `GridPaginationContext = GridPageInfo & { pageSizeOptions, setPage, setPageSize }`(`renderBottomBar` の `ctx.pagination`)。どれも 1.15.0 から、バレルから公開。
- `GridHeaderFiltersOptions = { operators?: boolean }`(`headerFilters` のオブジェクトの形と列の `headerFilter`。`operators: true` で条件のボタン)/ `ColumnFilterJoin = 'and' | 'or'` / `ColumnFilterSecond<C> = { join: ColumnFilterJoin; condition: C }`(列フィルターの記述子の 2 つ目の条件)。どれも 1.17.0 から、バレルから公開(「見出しのフィルター欄(`headerFilters`)」節・「2 つの条件(`filterConditions`)」節)。