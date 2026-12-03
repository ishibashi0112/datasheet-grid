// ブラウザ内の擬似サーバー(遅延と失敗あり)。
import type { GridSelectEditorOption } from '@ishibashi0112/spreadsheet-grid'
import { STAFF, type Issue } from './data'

export type SavePayload = { id: number; changes: Partial<Issue> }

type ServerLog = { saves: SavePayload[][]; reviewerQueries: string[]; failNextSave: boolean; failReviewers: boolean; saveCount: number }

export const serverLog: ServerLog = { saves: [], reviewerQueries: [], failNextSave: false, failReviewers: false, saveCount: 0 }
;(window as unknown as { __server: ServerLog }).__server = serverLog

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('aborted', 'AbortError'))
    })
  })

export async function saveIssues(payload: SavePayload[]): Promise<void> {
  // 送った中身をそのまま控える(JSON で写す)
  const copy = JSON.parse(JSON.stringify(payload)) as SavePayload[]
  serverLog.saveCount += 1
  await sleep(600)
  // 5 回に 1 回失敗する(または手で失敗させる)
  if (serverLog.failNextSave || serverLog.saveCount % 5 === 0) {
    serverLog.failNextSave = false
    throw new Error('サーバーエラー(503)')
  }
  serverLog.saves.push(copy)
}

// レビュアーの候補(レビュー権限のある人だけ = 偶数番の人)
const REVIEWERS = STAFF.filter((_, i) => i % 2 === 0)

function norm(s: string) {
  return s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
}

export async function searchReviewers(query: string, signal: AbortSignal): Promise<GridSelectEditorOption[]> {
  serverLog.reviewerQueries.push(query)
  await sleep(300, signal)
  if (serverLog.failReviewers) throw new Error('レビュアーの取得に失敗(500)')
  const q = norm(query.trim())
  const hits = q === '' ? REVIEWERS : REVIEWERS.filter((o) => norm(`${o.label} ${o.searchText ?? ''} ${o.value}`).includes(q))
  return hits.slice(0, 50).map((o) => ({ value: o.value, label: o.label, description: o.value }))
}
