// ブラウザ内の擬似サーバー。遅延 300〜800ms、10 回に 1 回失敗する。
import type { GridCellNote, GridCellNoteChange } from '@ishibashi0112/spreadsheet-grid-solid'
import { createHandovers, type Handover } from './data'

const wait = () => {
  const ms = control.nextDelay ?? 300 + Math.random() * 500
  control.nextDelay = null
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// 点検のために失敗をわざと起こせるようにしておく(window.__mn5.failNext = true など)
type Control = { failNext: boolean; failRate: number; calls: string[]; nextDelay: number | null }
const control: Control = { failNext: false, failRate: 0.1, calls: [], nextDelay: null }
;(window as unknown as { __mn5server: Control }).__mn5server = control

function shouldFail() {
  if (control.failNext) {
    control.failNext = false
    return true
  }
  return Math.random() < control.failRate
}

let serverRows: Handover[] | null = null
let serverNotes: GridCellNote[] = [
  { rowKey: 'H-000001', columnKey: 'content', text: '本部の田中さんに確認済み\n返事は来週' },
  { rowKey: 'H-000002', columnKey: 'staff', text: '佐藤さんは今週お休み', readOnly: false },
  { rowKey: 'H-000003', columnKey: 'status', text: 'システムが付けたメモ(見るだけ)', readOnly: true },
  { rowKey: 'H-000010', columnKey: 'remarks', text: '右端の列のメモ' },
]

export async function fetchRows(): Promise<Handover[]> {
  control.calls.push('fetchRows')
  await wait()
  if (!serverRows) serverRows = createHandovers(20_000)
  return serverRows.slice()
}

export async function fetchNotes(): Promise<GridCellNote[]> {
  control.calls.push('fetchNotes')
  await wait()
  return serverNotes.map((note) => ({ ...note }))
}

export async function saveNote(change: GridCellNoteChange): Promise<void> {
  control.calls.push(`saveNote:${change.type}:${String(change.rowKey)}:${change.columnKey}`)
  const fail = shouldFail() // 失敗するかは受け付けた時点で決める
  await wait()
  if (fail) throw new Error('メモを保存できませんでした(サーバーの応答がありません)')
  const rest = serverNotes.filter((n) => !(n.rowKey === change.rowKey && n.columnKey === change.columnKey))
  serverNotes = change.note ? [...rest, { ...change.note }] : rest
}

export async function saveRows(rows: Handover[]): Promise<void> {
  control.calls.push(`saveRows:${rows.length}`)
  const fail = shouldFail()
  await wait()
  if (fail) throw new Error('保存できませんでした')
  if (!serverRows) return
  const byId = new Map(rows.map((r) => [r.id, r]))
  serverRows = serverRows.map((r) => byId.get(r.id) ?? r)
}