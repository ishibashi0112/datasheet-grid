// 追加(ことばで絞り込み): 入口 `@ishibashi0112/spreadsheet-grid/ai` です。利用者の文(「東京の在庫が 10 個以下を高い順に」)を
//   AI に頼んで、グリッドのフィルター / 並び / 検索 / 列の表示へ反映します。グリッドは AI を呼ばず、利用側の ask
//   (自分のサーバー → 好きな AI。API キーはサーバーだけ)で聞きます。行のデータは送りません。
//   全部入り(index)・/lite とは別の入口で、使うときだけ読み込まれます(全部入りの大きさは変わらない)。
export { GridAskBar } from './ai/GridAskBar';
export type { GridAskBarProps } from './ai/GridAskBar';
export { useGridAsk } from './ai/useGridAsk';
export type {
  GridAsk,
  GridAskApplyEvent,
  GridAskSession,
  GridAskTarget,
  UseGridAskOptions,
  UseGridAskResult,
} from './ai/useGridAsk';
// 頼みの組み立てと答えの検査(core)。サーバー側で頼みを確かめたり、自前の UI を作るときに使います。
export {
  createGridAskRequest,
  describeGridAskView,
  gridAskSystemPrompt,
  // 追加(dogfood DD-07): 自前の UI で反映するとき(隠した列が変わらなければ columns を外す)と、表が手で変わったかの判定に。
  isGridAskColumnsChanged,
  isSameGridAskView,
  readGridAskAnswer,
  removeGridAskItem,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridAsk';
export type {
  GridAskAnswer,
  GridAskFilter,
  GridAskItem,
  GridAskOp,
  GridAskOptions,
  GridAskRequest,
  GridAskResult,
  GridAskSort,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridAsk';
// 追加(1.14.0 / エージェントの道具): AI エージェントがグリッドを操作する道具(定義・実行・WebMCP への登録)。
//   React では useGridAgentTools(ref を受け取れるフック。createGridAgentTools を描画中に呼ぶと react-hooks/refs の lint になる)。
export { useGridAgentTools } from './ai/useGridAgentTools';
export type { UseGridAgentToolsOptions } from './ai/useGridAgentTools';
export { createGridAgentTools, registerGridAgentTools } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridAgentTools';
export type {
  GridAgentConfirmRequest,
  GridAgentExecuteOptions,
  GridAgentTarget,
  GridAgentTool,
  GridAgentToolAnnotations,
  GridAgentToolCall,
  GridAgentToolDefinition,
  GridAgentToolOutput,
  GridAgentTools,
  GridAgentToolsOptions,
} from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridAgentTools';
// 追加(英語対応): バーの文言(GridAskBar / useGridAsk の localeText)の型。英語は入口 /locales/en の gridAskLocaleTextEn。
export type { GridAskLocaleText } from '@ishibashi0112/spreadsheet-grid-core/internal/logic/gridAskLocaleText';