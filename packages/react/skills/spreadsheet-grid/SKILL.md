---
name: spreadsheet-grid
description: Builds and changes data grids with @ishibashi0112/spreadsheet-grid (SpreadsheetGrid, React 18.3 / 19) - columns, cell editors and validation, filters and sorting, the server-side row model (dataSource), grouping, export, the /lite entry, themes and jsdom tests. Use when code imports @ishibashi0112/spreadsheet-grid, or when the user wants an editable table or spreadsheet-like grid built with it. 表・データグリッド・Excel のように編集できる表を SpreadsheetGrid で作る / 直すときに使う。
license: MIT
---

# SpreadsheetGrid(`@ishibashi0112/spreadsheet-grid`)

React 18.3 / 19 向けの仮想化データグリッドです。新しいライブラリで、AI の学習データにほとんど入っていません。**AG Grid / MUI DataGrid / TanStack Table などの書き方を推測で当てはめないでください。** props とメソッドは、必ず下の資料で名前と型を確かめてから書きます。

## 1. まず資料を開く

- **正本**: `node_modules/@ishibashi0112/spreadsheet-grid/API_REFERENCE.md`(インストールした版の公開 API すべて。日本語)。約 2,600 行あるので全部は読まず、見出しを一覧してから要る節だけ読みます。

  ```sh
  grep -nE "^#{2,3} " node_modules/@ishibashi0112/spreadsheet-grid/API_REFERENCE.md
  ```

- **型の説明**: 主な型(`SpreadsheetGridProps` / `GridColumn` / `SpreadsheetGridHandle` など)のフィールドの説明は、型定義の JSDoc にもあります(API_REFERENCE.md の表と同じ内容。エディタのホバーや定義へ移動で読めます)。
- **ガイドとデモ**: https://spreadsheet-grid.vercel.app 。AI 向けの目次は https://spreadsheet-grid.vercel.app/llms.txt です。各ページの URL の末尾に `.md` を付けると、そのページを Markdown で読めます(例: https://spreadsheet-grid.vercel.app/docs/react/installation.md )。

## 2. 最小の形

```tsx
import { useState } from 'react'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; name: string; qty: number }

const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 200 },
  { key: 'qty', title: '数量', width: 100, editor: { type: 'number', min: 0, integer: true } },
]

export function Inventory() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, name: 'ボールペン', qty: 12 }])
  return (
    <div style={{ height: 600 }}>
      <SpreadsheetGrid
        rows={rows}
        columns={columns}
        onRowsChange={setRows}
        rowKeyGetter={(row) => row.id}
        height="100%"
      />
    </div>
  )
}
```

## 3. 間違えやすいこと

- **CSS を読み込む。** `import '@ishibashi0112/spreadsheet-grid/style.css'`。無いとスタイルが当たらず、スクロールもしません。Tailwind v4 でも `style.css` のままで動きます。ただし `classNames` などに Tailwind のユーティリティを渡してグリッドの既定の見た目(罫線・角丸・文字色など)を変えるときは、`style.css` のままでは効きません(レイヤーの中のユーティリティは、未レイヤーのグリッドの CSS に必ず負ける)。`style.layer.css` + 下のレイヤー順の宣言にするか、`!rounded-none` のように `!` を付けます。レイヤー版の `style.layer.css`(全体が `@layer ssg-base`)を使うときは、CSS で Tailwind より前に `@layer theme, base, ssg-base, components, utilities;` とレイヤー順を宣言します(宣言しないと `ssg-base` が一番弱いレイヤーになり、Preflight に罫線・ボタン・ポップオーバーが崩されます)。宣言は `style.layer.css` より先に読ませます(宣言した CSS の中で `@import` するか、JS ならその CSS の後に `import`)。
- **状態は controlled。** 編集結果は `onRowsChange` が新しい配列で返します。その配列をそのまま `rows` へ戻します(`map` などで作り直すと undo の履歴が消えます)。
- **行キー。** `rowKeyGetter` で安定したキーを返します(既定は行 index)。
- **列の `width` は型の上で必須。** 伸縮させる列は `flex` も足します(`flex` の列では `width` は使われず、最小の幅にもなりません。縮ませたくない幅は `minWidth`)。列は既定で編集できます。止めるときは列の `editable: false` か `readOnly`、セルごとなら `canEditCell`、全体ならグリッドの `readOnly`。
- **`rows` か `dataSource`。** `rows` はクライアントサイド、`dataSource` を渡すとサーバーサイド行モデルです。両方は渡しません。
- **高さは `height` prop。** `'100%'` は上下のバーを含む全体の高さで、親に確定した高さが要ります。数値はスクロール領域だけの高さです。`height` も `maxHeight` も指定しないと、スクロール領域は 480px が上限です。ルートの `style.height` では決めません。
- **命令的 API。** `ref` を渡すと `SpreadsheetGridHandle<T>` が入ります(利用側で `forwardRef` は要りません。React 18.3 / 19 のどちらでも同じ)。グリッドを自分のコンポーネントで包んでその部品へ `ref` を渡すときは、React 18 では包む部品を `forwardRef` にします(型は通るのに、React 18 は `ref` を props として渡さないのでハンドルが `null` のまま)。
- **位置は表示の位置。** `selectCell` などの `viewRowIndex` / `colIndex` は並べ替え・絞り込みの後の表示の位置で、`colIndex` はライブラリが足す列(行ドラッグのハンドル列など)も数えます。`rows.findIndex` ではなく `getViewRowIndex(rowKey)` / `getColIndex(columnKey)` で引きます。ページ送り(`pagination`)の表でも行の位置は全ページの通し番号です。行を足してすぐ編集するときは `startEditing(viewRowIndex, colIndex)`、モーダルを閉じた後にキーを戻すときは `focus()`。
- **Next.js App Router。** グリッドは `'use client'` のファイルから描画します。
- **改行を含む値の列は `editor: { type: 'text', multiline: true }`。** 既定の 1 行の入力欄はブラウザが改行を消すので、直して確定すると改行が無くなります。改行どおりに表示するのは `autoHeight` の列だけです。
- **UI の言語。** グリッドが出す文言(バー・メニュー・フィルター・読み上げの名前・メッセージ)の既定は日本語です。英語にするときは `@ishibashi0112/spreadsheet-grid/locales/en` の `localeTextEn` を `localeText` に渡します(1 つずつ変えるなら `{ ...localeTextEn, rowCount: '…' }`。値に関数を入れる表はコンポーネントの外で作るか `useMemo` で包む)。`GridAskBar` には同じ入口の `gridAskLocaleTextEn` を渡します。どちらも関数を含むので、Next.js ではサーバーコンポーネントから props で渡さず、`'use client'` のファイルで import します。
- **行のクラスは行と各セルの両方に付く。** `getRowClassName` の class と style は行・「#」セル・各セルに付きます。行を薄くするなら class を返して `.ssg-body-row.<class> { opacity: 0.5 }` と書きます(style や素のクラスで `opacity` を書くと 2 回掛かります)。

## 4. 入口の選び方

- `@ishibashi0112/spreadsheet-grid` の `SpreadsheetGrid`: 全部入り(初期 JS 約 266KB gzip)。迷ったらこれ。
- `@ishibashi0112/spreadsheet-grid/lite` の `createSpreadsheetGrid`: 使う機能だけを入れる(機能なしで約 126KB、`standardFeatures` で約 155KB)。モジュールの先頭で 1 回だけ作ります。部品の名前は「キー + `Feature`」です(例: `{ ...standardFeatures, serverSide: serverSideFeature }`)。`standardFeatures` は `filtering` / `columnMenu` / `toolPanel` / `columnAutosize` / `export`。足りない機能は開発時に `console.warn` が名指しします。全部入りと同じアプリで混ぜると共通部分が二重に入るので、どちらかの入口に揃えます。
- `@ishibashi0112/spreadsheet-grid/ai`: `GridAskBar`(ことばで絞り込み。利用者の文から AI がフィルター・並び・検索を入れる)。グリッドの上に置いて `grid` に ref を渡します。AI は利用側の `ask`(自分のサーバー経由。API キーをブラウザに置かない)で呼び、行のデータは送りません。
  同じ入口の `useGridAgentTools`(フック。コンポーネントの外では `createGridAgentTools`。描画中に ref を渡して `createGridAgentTools` を呼ぶと `react-hooks/refs` の lint になる)は、AI エージェントがグリッドを操作する道具(見え方を読む / 変える・行へ移る、許せば行を読む・セルに書く)を作ります。`definitions` を自分のチャットのツールにして `execute(name, input)` を画面で動かすか、`registerGridAgentTools` でブラウザのエージェント(WebMCP)へ登録します。読む道具と書く道具は opt-in(`readRows` / `readSelection` / `editCells`)で、書いたセルは `Ctrl/Cmd+Z` 1 回で戻ります。Vercel の UI SDK などのエージェントの仕組みにも、この道具を渡します(グリッドはそれらの部品の一覧に出ません)。
- `@ishibashi0112/spreadsheet-grid/locales/en`: 英語の文言 `localeTextEn`(グリッドの `localeText` へ)と `gridAskLocaleTextEn`(`GridAskBar` の `localeText` へ)。
- `@ishibashi0112/spreadsheet-grid/testing`: jsdom のテストで行と列を描画させる `installJsdomLayoutStubs()`。仮想化は効いたままで、描かれるのはスタブの大きさ(既定 1200×600)に入る行・列だけ。貼り付けは `Ctrl+V` のキーではなく paste イベント(`user.paste`)。
- 型は React 版から import します(`GridColumn` / `SpreadsheetGridHandle` など)。コアの `@ishibashi0112/spreadsheet-grid-core` を React のアプリで直接使う必要はありません。コアのサブパス(`@ishibashi0112/spreadsheet-grid-core/internal/…` と旧 `…-core/<dir>/<module>`)は内部の部品で、どの版でも変わるので import しません。

## 5. やりたいこと → API_REFERENCE.md の見出し

| やりたいこと | 見出し |
| --- | --- |
| グリッド全体の設定(高さ・読み取り専用・選択・フィルターの有効化など) | 「SpreadsheetGrid props」 |
| 列の定義(幅・固定・表示・値の読み書き・フィルターの種類) | 「GridColumn props」 |
| セルのエディタ(数値 / 選択肢 / 日付 / チェック / 自作) | 「セルエディタ(editor)」 |
| 同じ列で行ごとにエディタを変える(`editorForRow`) | 「行ごとのエディタ(`editorForRow`)」 |
| 候補の多い選択肢を打って絞る・サーバーから候補を取る・選んだ候補でほかの列も埋める(`search` / `loadOptions` / `fillRow`) | 「検索できる選択エディタ(`search` / `loadOptions` / `fillRow`)」 |
| 時刻・日時のエディタ、日付をカレンダーで選ぶ(`type: 'time'` / `'datetime'` / date の `picker: 'calendar'`) | 「時刻・日時・カレンダーの日付のエディタ(`time` / `datetime` / `picker: 'calendar'`)」 |
| 1 つのセルに候補をいくつも選ぶ(担当者・タグ。select の `multiple: true`、値は `string[]`) | 「複数選択(`multiple`)」 |
| 入力の検査 | 「バリデーション(validate / validationMode)」 |
| 表の最後の入力行に打って行を足す(`newRow` / `focusNewRow`) | 「入力行(`newRow`)」 |
| 直したセルに未保存の印を付け、保存に送る内容を取り出す・保存済みにする・取り消す・サーバーの値を取り込む(`trackChanges` / `getChanges` / `markChangesSaved` / `revertChanges` / `applyRows` の `asSaved`) | 「変更の追跡(`trackChanges`)」 |
| 足した行と消した行も保存に送る内容に入れる(`trackChanges={{ rows: true }}` の `added` / `removed`) | 「変更の追跡(`trackChanges`)」の中の小見出し(行の追加と削除の追跡) |
| 前の版の行と今の行を比べて変更・追加・削除を色で見せる・変更を順に回る(`trackChanges={{ baseline }}` / `goToNextChange`) | 「変更の追跡(`trackChanges`)」の中の小見出し(差分の表示) |
| 行と列のキーで決めた範囲に枠と名札を描く(`rangeDecorations`) | 「範囲の飾り(`rangeDecorations`)」 |
| 行を読み込んでいる間に骨組みの行や動く線を出す(`loading`) | 「読み込み中の表示(`loading`)」 |
| 行をページに分けて見せる・ページを替える(`pagination` / `setPage` / `getPageInfo`) | 「ページ送り(`pagination`)」 |
| 表示の整形(桁区切りなど) | 「値フォーマッタ(UI 表示)」 |
| 値はコード、画面は表示名の列(グループの見出し・全体フィルター・貼り付け) | 「値と表示名が別の列」 |
| 通貨記号や単位の付いた数を貼り付けで読む / 貼り付けで書かなかったセルを知らせる(`numberParser` / `onPasteSkipped`) | 「貼り付けで読めない値(`numberParser` / `onPasteSkipped`)」 |
| フィルターとソートの保存・復元 | 「状態の保存 / 復元」 |
| サーバーから少しずつ読む(SSRM) | 「serverSide モード」「dataSource とパラメータ」「セル編集の書き戻し」 |
| グループと集計、合計行 | 「行グルーピング + 集計」「合計行」 |
| 親子のある行を開閉できる階層の表にする(`treeData` / `setTreeRowOpen` / `revealRow`) | 「ツリーデータ(`treeData`)」 |
| 同じ値の続く行を縦に 1 つのセルにする・セルを右の列まで広げる(`spanRows` / `colSpan`) | 「セルの結合(`spanRows` / `colSpan`)」 |
| 列見出しの下にフィルターの欄を置く(`headerFilters`) | 「見出しのフィルター欄(`headerFilters`)」 |
| 1 つの列に 2 つの条件(かつ / または)を置く(`filterConditions`) | 「2 つの条件(`filterConditions`)」 |
| 目標値・前年の行を表の上下に固定する(`pinnedTopRows` / `pinnedBottomRows`) | 「固定行」 |
| 列見出しの上に、倉庫ごと・期ごとのようなまとめの見出しを足す(多段の列見出し。`columnGroups`) | 「列のグループ(多段の列見出し)」 |
| 展開行、見出し行、行のドラッグ | 「展開行(Master/Detail)」「ラベル行」「行ドラッグ並び替え」 |
| CSV / Excel への出力 | 「CSV エクスポート」「Excel / スプレッドシート エクスポート」 |
| スクロール・選択・undo をコードから | 「命令的 API」 |
| 検索バーで置換する・すべて置換する(`find={{ replace: true }}` / `replaceAll`) | 「検索と置換(`find.replace`)」 |
| Excel やメールに罫線・色の付いた表で貼れるコピーにする・列の名前の行も入れる(`copyFormat` / `copyHeaders`) | 「書式つきのコピー(`copyFormat` / `copyHeaders`)」 |
| Excel と同じキー(`Ctrl+X` の切り取り・`Ctrl+D` / `Ctrl+R` / `Ctrl+Enter` / `Ctrl+;` / `Shift+Space` / `Ctrl+Space`)を効かせる・止める(`excelShortcuts`) | 「Excel のキー(`excelShortcuts`)」 |
| `Ctrl`(Mac は `⌘`)を押しながら離れた範囲をいくつも選ぶ・すべての範囲を読む / まとめて選ぶ(`multiRangeSelection` / `getSelectionRanges` / `selectRanges`) | 「複数の範囲(`multiRangeSelection`)」 |
| 右クリックメニュー、セルのクリックの通知 | 「コンテキストメニュー」「セル操作の通知」 |
| 表計算ソフトと同じ右クリックの項目(切り取り・コピー・貼り付け・行の挿入と削除・この値で絞り込む)を出す・自分の項目と混ぜる(`enableContextMenu="standard"` / `params.defaultItems`) | 「コンテキストメニュー」の中の小見出し(標準の項目) |
| 利用者がセルにメモを書く・書いたメモを Excel へ出す(`cellNotes` / `onCellNotesChange` / `Shift+F2` / `includeNotes`) | 「画面で書けるメモ(`cellNotes`)」 |
| 見た目(クラス・色・デザインシステム) | 「パーツ別スロット」「デザインシステムのテーマ」「スタイリング用の状態クラス」 |
| 英語の UI・文言を変える | 「文言(`localeText`)と英語」「AI バーの文言(`localeText`)」 |
| 文から絞り込み・並べ替え(AI) | 「ことばで絞り込み」 |
| AI エージェント(自分のチャット・ブラウザのエージェント)に表を読ませる・操作させる(`useGridAgentTools` / `createGridAgentTools` / `registerGridAgentTools`) | 「AI エージェントの道具」 |
| 機能を絞って小さくする | 「機能を選んで組み込む」 |
| jsdom でのテスト | 「テスト支援」 |

## 6. 書き終えたら

- 型チェック(`tsc`)を通します。無い prop は型エラーになるので、`as any` で消さずに資料を確かめます。
- 画面に何も出ないときは、親に高さがあるか、`style.css` を読み込んだかを先に見ます。
- よくあるつまずき(編集が残らない・元に戻せない・Next.js で 500 など)と、今の版でできないことは https://spreadsheet-grid.vercel.app/docs/guides/troubleshooting にあります。