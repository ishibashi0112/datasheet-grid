import { createGridAgentTools, type GridAgentToolCall, type GridAgentConfirmRequest, type GridAgentToolOutput } from '@ishibashi0112/spreadsheet-grid-solid/ai'
type Row = { id: string; name: string }
declare const call: GridAgentToolCall
declare const req: GridAgentConfirmRequest
declare const out: GridAgentToolOutput
export const a: { probe: 1 } = call.input
export const b: { probe: 1 } = req.edits
export const c: { probe: 1 } = out
export const d: { probe: 1 } = req.tool
const t = createGridAgentTools<Row>({ grid: () => null, columns: [] })
export const e: { probe: 1 } = t.execute
export const f: { probe: 1 } = t.definitions
