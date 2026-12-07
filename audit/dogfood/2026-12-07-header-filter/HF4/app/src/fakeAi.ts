// AI の代わり。決まった文に決まった答え(request.schema の形)を返す。
import type { GridAsk, GridAskRequest } from '@ishibashi0112/spreadsheet-grid/ai'

type Answer = {
  mode: 'replace' | 'refine'
  filters: { column: string; op: string; value: string | null; values: string[] | null; to: string | null }[]
  sort: { column: string; direction: 'asc' | 'desc' }[] | null
  search: string | null
  hide: string[]
  show: string[]
  unsupported: string | null
}

const f = (column: string, op: string, value: string | null = null, values: string[] | null = null, to: string | null = null) => ({ column, op, value, values, to })
const base = (mode: 'replace' | 'refine'): Answer => ({ mode, filters: [], sort: null, search: null, hide: [], show: [], unsupported: null })

export const ANSWERS: Record<string, Answer> = {
  '東京都の S ランクを売上の高い順に': { ...base('replace'), filters: [f('prefecture', 'in', null, ['東京都']), f('rank', 'equals', 'S')], sort: [{ column: 'sales', direction: 'desc' }] },
  'さらに売上 100 万円以上': { ...base('refine'), filters: [f('sales', '>=', '1000000')] },
  '売上 50 万未満に変えて': { ...base('refine'), filters: [f('sales', '<', '500000')] },
  '名前に「商事」を含む': { ...base('refine'), filters: [f('name', 'contains', '商事')] },
  '最終注文が今月': { ...base('refine'), filters: [f('lastOrder', 'preset', 'thisMonth')] },
  '注文 10 回以上の大阪の顧客': { ...base('replace'), filters: [f('orderCount', '>=', '10'), f('prefecture', 'in', null, ['大阪府'])] },
  '条件をすべて外して': { ...base('replace') },
  'メールが空白の顧客': { ...base('refine'), filters: [f('email', 'blank')] },
  'コードが C-0001 で始まる': { ...base('refine'), filters: [f('code', 'startsWith', 'C-0001')] },
}

export const askLog: { text: string; request: GridAskRequest; answer: unknown }[] = []

declare global {
  interface Window {
    __hf4AiOverride?: unknown
  }
}

export const ask: GridAsk = async (request, { signal }) => {
  await new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, 600)
    signal.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('aborted', 'AbortError'))
    })
  })
  const override = window.__hf4AiOverride
  const answer = override !== undefined ? override : (ANSWERS[request.text.trim()] ?? { ...base('refine'), unsupported: 'この文は見本に無いので答えられません(擬似の AI)' })
  askLog.push({ text: request.text, request, answer })
  return answer
}
