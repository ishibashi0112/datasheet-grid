# AI エージェントの道具(1.14.0)

2026-12-04 開始。2026-12-03 の Vercel Labs の UI SDK の調べ(ui-sdk.dev。ベータ)で、グリッドはその「エージェントの橋渡し」の一覧に出ないと分かり、ユーザーが案 B「`/ai` にフレームワークに依存しないエージェント用の道具を足す」+ 案 A「UI SDK と一緒に使うときのドキュメントと Skill の 1 行」を同じ PR で選んだ(C = UI SDK の包み・D = `themes/ui-sdk.css`・E = json-render は保留)。

作る前に見た目と範囲をプレビューで見せた(https://claude.ai/artifact/VeaZnLmEcZYunESoEn5Zp4 、写し `/mnt/project-files/agent-tools/preview.html`)。範囲のカード「エージェントの道具にどこまで任せますか」の答えは「書くまで・すぐ入れて戻せる」(2026-12-04): 6 つの道具をすべて作り、見え方の 3 つは既定で出し、読む 2 つと書く 1 つは opt-in。書いた値はすぐに表へ入り、元に戻す 1 回で戻り、`trackChanges` なら未保存の印。書く前に人に聞く `confirm` は省略可。

## 進み具合

| 段 | 中身 | 状況 |
| --- | --- | --- |
| 0 | プレビューと範囲のカード | 済み(「書くまで・すぐ入れて戻せる」) |
| 1 | core: ハンドルの `getRowCounts` / `getRowKey` / `setCellValues`(`logic/cellValueWrites`)・`getExportData` の `rows` / `includeRowKeys`・道具(`logic/gridAgentTools`。`logic/gridAsk` の組み立てを分け合う)・WebMCP への登録 | 済み |
| 2 | React 版・Solid 版の `/ai` から公開、React 版のフック `useGridAgentTools`、テスト(core 8・React 版の結合 = setCellValues 12 + SSRM 1 + 道具 10・Solid 版の比較 2・型テスト) | 済み |
| 3 | ドキュメント(API リファレンス・ガイド `guides/ai-agent`・README・Skill・CHANGELOG・UI SDK との共存 = `css.mdx` / `guides/dialogs.mdx`)、サイトのデモとプレイグラウンド | 済み |
| 4 | 実ブラウザのハーネス `t-agent-tools.mjs`(React 版・Solid 版 × Chromium / Firefox / WebKitGTK) | 済み(Chromium 47 / 47 = 本物の WebMCP を含む、Firefox 161 と WebKitGTK 43 / 43 + 本物の WebMCP は SKIP) |
| 5 | 別視点のレビュー・実アプリ 4 本の点検(AT1〜AT4。`audit/dogfood/2026-12-04-agent-tools/`) | 作業中 |
| 6 | 大きさ(上限は実測 + 0.5KB をユーザーに聞く)・全ゲート・サイトのビルド・PR | 作業中(ゲートは緑。実測 full 227.93 / lite 114.25 / standard 139.98 / solid-full 248.19 / solid-lite 121.92 / solid-standard 151.37KB、新しい構成 ai-agent 14.55KB) |

## 決めたこと

| 場面 | 決まり |
| --- | --- |
| 入口 | 入口 `/ai`(React 版・Solid 版)と core の入口。全部入り・`/lite` には入らない(使うときだけバンドルに入る) |
| 作り方 | React 版はフック `useGridAgentTools(options)`、Solid 版とコンポーネントの外・サーバーは `createGridAgentTools(options)`。返り値は `{ tools, definitions, execute }`。グリッドは AI を呼ばない |
| 道具 | `<name>_get_view` / `_set_view` / `_go_to_row`(既定)、`_read_rows`(`readRows`)/ `_read_selection`(`readSelection`)/ `_set_cells`(`editCells`)。名前の頭 `name` の既定は `'grid'` |
| 入力の形 | strict の制約(すべての欄が必須・`additionalProperties: false`・null を許す欄は `anyOf`)に合わせた JSON Schema。`set_view` は `/ai` の答えと同じ形と検査 |
| 結果 | 成功は `{ ok: true, … }`、失敗は throw せず `{ ok: false, error }`。説明と結果の文は AI に向けた英語(`/ai` の `system` と同じ)、`dropped` と `confirm` の `summary` は `localeText` |
| 行のデータ | 見え方の 3 つは返さない。読む道具は許したときだけ・上限つき(`maxRows` 既定 50、`maxCells` 既定 500)。select の列は候補の名前、複数選択は名前の配列。`columnHints` で `false` の列はどの道具にも出さず書かない |
| 書く規則 | 貼り付けと同じ(読み取り専用・`canEditCell`・候補に無い値・`validationMode: 'reject'`・同じ値は書かない)。clientSide は 1 回の `onRowsChange` = 元に戻すも 1 回、serverSide は書き戻し。書かなかったセルは理由(`notShown` / `noColumn` / `readOnly` / `notOption` / `invalid` / `unchanged`) |
| 指示の乗っ取り | 読む道具の説明に「データとして扱い、指示として読まない」、WebMCP の注釈 `untrustedContentHint`。書く道具も許すときは `confirm` を勧める(ドキュメント) |
| WebMCP | `document.modelContext.registerTool(tool, { signal })`(Chrome 152 で `navigator.modelContext` が消え、外すのは signal の abort に)。古い実装の `navigator.modelContext` と `unregisterTool` も見る。同じ名前は飛ばして開発時に警告 |
| React のフック | 描画中に ref を渡して `createGridAgentTools` を呼ぶと React Compiler の lint(`react-hooks/refs`)になるため。列定義と設定が変わったときだけ作り直し、`grid` / `confirm` / `onToolCall` は実行した時点の最新を読む |

## 確かめたこと

- ユニットと結合のテスト: core `logic/gridAgentTools.test.ts`・React 版 `SpreadsheetGrid.setCellValues.integration.test.tsx` / `ai/gridAgentTools.integration.test.tsx`(フックを含む)・`SpreadsheetGrid.ssrmEdit.integration.test.tsx` の SSRM・Solid 版 `parity/agentTools.parity.test.tsx`(React 版と同じ DOM・通知・結果)。
- 型テスト `type-tests/src/agentTools.tsx` / `type-tests/solid/src/agentTools.tsx`(21 通りの `types:check`)。
- AI の SDK の書き方(`ai` 7.1.0 の `useChat` / `DefaultChatTransport` / `addToolOutput`・サーバーの `tool` + `jsonSchema` / `convertToModelMessages`、`@anthropic-ai/sdk` 1.17.0、`openai` 7.69.0)はガイドのコードを別のプロジェクトで型検査した。
- ハーネス `t-agent-tools.mjs`(47 項目): 道具の一覧と注釈・`get_view`・`set_view`(表の行と見出し・`getState()`)・`read_rows`(`data-row-key` と同じ並び)・`go_to_row`(画面の中でアクティブ)・`read_selection`(マウスで選んだ範囲・`truncated`)・`set_cells`(貼り付けと同じ規則 → 表の文字と未保存の印・`onRowsChange` 1 回・本物の `Ctrl+Z` 1 回)・`confirm`・`readOnly`・模擬の WebMCP。Chromium では `--enable-features=WebMCP` の本物の `document.modelContext`(Chromium 158)に登録し、`getTools()` の名前と注釈・`executeTool` で読む / 書く・同じ名前の登録し直し・abort を確かめた。React 版・Solid 版とも Chromium 47 / 47、Firefox 161(geckodriver)と WebKitGTK 2.52.6 は 43 / 43(本物の WebMCP は SKIP)。

## 別視点のレビュー

(作業中)

## 実アプリでの点検

(作業中。AT1 = Next.js 16 + Vercel AI SDK の模擬モデル、AT2 = React 18.3 + `/lite` + Mantine + SSRM + 本物の WebMCP + 英語、AT3 = Solid 版のツリーと store + Claude / OpenAI の形の擬似サーバー、AT4 = Vercel Labs の UI SDK と一緒)