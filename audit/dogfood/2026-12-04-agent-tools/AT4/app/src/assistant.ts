// 自分のチャットの AI に渡す「道具の一覧」を、UI SDK の橋渡し(snapshot / query / act)と
// グリッドの道具(customers_* / inquiries_*)から 1 つにまとめる。AI が呼んだ名前で振り分けて動かす。
import type { GridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai'
import type { agent as uiAgent, agentTools as uiAgentTools } from './agent'

export type ToolSource = 'ui-sdk' | 'grid'
export type AssistantToolDefinition = { name: string; description: string; inputSchema: unknown; source: ToolSource }
export type ToolLogEntry = { id: number; name: string; input: unknown; output: unknown; ms: number }

type UiAgent = typeof uiAgent
type UiTools = typeof uiAgentTools

export type AssistantTools = {
  definitions: AssistantToolDefinition[]
  collisions: string[]
  execute: (name: string, input: unknown) => Promise<unknown>
}

export function createAssistantTools(agent: UiAgent, uiTools: UiTools, grids: GridAgentTools[]): AssistantTools {
  const definitions: AssistantToolDefinition[] = []
  const runners = new Map<string, (input: unknown) => Promise<unknown> | unknown>()
  const collisions: string[] = []
  for (const tool of uiTools) {
    definitions.push({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema, source: 'ui-sdk' })
    const name = tool.name as 'snapshot' | 'query' | 'act'
    runners.set(tool.name, (input) => (name === 'snapshot' ? agent.snapshot() : agent[name](input as never)))
  }
  for (const grid of grids) {
    for (const def of grid.definitions) {
      if (runners.has(def.name)) collisions.push(def.name)
      definitions.push({ ...def, source: 'grid' })
      runners.set(def.name, (input) => grid.execute(def.name, input))
    }
  }
  return {
    definitions,
    collisions,
    async execute(name, input) {
      const run = runners.get(name)
      if (!run) return { ok: false, error: `Unknown tool "${name}".` }
      return await run(input)
    },
  }
}

// ---- AI の代わりの台本 ----------------------------------------------------------
// 「AI ならこう呼ぶ」の手順。前の道具の結果(JSON)だけを読んで次の入力を決める。

export type ScriptContext = {
  call: (name: string, input: unknown) => Promise<any>
  say: (text: string) => void
}

type Snap = { ref: string; component: string; label?: string; actions: string[]; disabled?: boolean; open?: boolean; text?: string; buttons?: string[] }

// get_view の columns は「- key "見出し": 種類. ops: …」の文。AI と同じく文から列のキーを読む。
function colKey(view: any, title: string): string | undefined {
  for (const line of view.columns as string[]) {
    const m = /^- (\S+) "([^"]*)"/.exec(line)
    if (m && m[2]!.includes(title)) return m[1]
  }
  return undefined
}

function findTrigger(snapshot: Snap[], words: string): Snap | undefined {
  return snapshot.find((c) => (c.label ?? '').includes(words) && c.actions.includes('press'))
}

async function ensureCustomerListOpen(ctx: ScriptContext) {
  const view = await ctx.call('customers_get_view', {})
  if (view.ok) return view
  // 表が無い → ページの部品から一覧を開くボタンを探して押す
  const snapshot = (await ctx.call('snapshot', {})) as Snap[]
  const trigger = findTrigger(snapshot, '顧客の一覧を開く')
  if (!trigger) {
    ctx.say('顧客の一覧を開くボタンが見つかりませんでした。')
    return null
  }
  const acted = await ctx.call('act', { steps: [{ ref: trigger.ref, action: 'press', args: [] }] })
  if (!acted.ok) {
    ctx.say(`一覧を開けませんでした: ${JSON.stringify(acted.error)}`)
    return null
  }
  const again = await ctx.call('customers_get_view', {})
  if (!again.ok) {
    ctx.say(`一覧を開いても表を読めませんでした: ${again.error}`)
    return null
  }
  return again
}

export const scripts: Record<string, { label: string; run: (ctx: ScriptContext) => Promise<void> }> = {
  kanto: {
    label: '顧客の一覧を開いて、関東のゴールドの顧客を売上の多い順に 5 件',
    async run(ctx) {
      const view = await ensureCustomerListOpen(ctx)
      if (!view) return
      const regionCol = { key: colKey(view, '地域') }
      const rankCol = { key: colKey(view, 'ランク') }
      const salesCol = { key: colKey(view, '年間売上') }
      const set = await ctx.call('customers_set_view', {
        mode: 'replace',
        filters: [
          { column: regionCol.key, op: 'in', value: null, values: ['関東'], to: null },
          { column: rankCol.key, op: 'in', value: null, values: ['ゴールド'], to: null },
        ],
        sort: [{ column: salesCol.key, direction: 'desc' }],
        search: null,
        hide: [],
        show: [],
      })
      if (!set.ok) {
        ctx.say(`絞り込めませんでした: ${set.error}`)
        return
      }
      const read = await ctx.call('customers_read_rows', { start: 0, count: 5, columns: null })
      if (!read.ok) {
        ctx.say(`行を読めませんでした: ${read.error}`)
        return
      }
      const lines = read.rows.map((r: any) => `${r.key} ${r.cells[read.columns.indexOf('company')] ?? ''}`)
      ctx.say(`関東のゴールドは ${set.rowCounts?.shown ?? '?'} 社です。売上の多い順に: ${lines.join(' / ')}`)
    },
  },
  status123: {
    label: 'C-0123 の状態を休眠にして',
    async run(ctx) {
      const view = await ensureCustomerListOpen(ctx)
      if (!view) return
      let wrote = await ctx.call('customers_set_cells', { edits: [{ rowKey: 'C-0123', column: 'status', value: '休眠' }] })
      if (wrote.ok && wrote.skipped?.[0]?.reason === 'notShown') {
        // 絞り込みで外れている → 条件を外してからもう一度
        await ctx.call('customers_set_view', { mode: 'replace', filters: [], sort: [], search: null, hide: [], show: [] })
        wrote = await ctx.call('customers_set_cells', { edits: [{ rowKey: 'C-0123', column: 'status', value: '休眠' }] })
      }
      if (!wrote.ok) {
        ctx.say(`書けませんでした: ${wrote.error}`)
        return
      }
      if (wrote.written === 1) ctx.say('C-0123 の状態を休眠にしました(元に戻すは Ctrl+Z)。')
      else ctx.say(`書けませんでした: ${JSON.stringify(wrote.skipped)}`)
    },
  },
  selectionSum: {
    label: '選んだセルの売上の合計',
    async run(ctx) {
      const sel = await ctx.call('customers_read_selection', {})
      if (!sel.ok) {
        ctx.say(`選んだセルを読めませんでした: ${sel.error}`)
        return
      }
      const idx = sel.columns.indexOf('sales')
      if (idx < 0) {
        ctx.say(`選んだ範囲に年間売上の列がありません(列: ${sel.columns.join(', ')})`)
        return
      }
      let sum = 0
      for (const row of sel.rows) {
        const v = Number(row.cells[idx])
        if (Number.isFinite(v)) sum += v
      }
      ctx.say(`選んだ ${sel.rows.length} 行の年間売上の合計は ${sum.toLocaleString('ja-JP')} 円です${sel.truncated ? '(途中まで)' : ''}。`)
    },
  },
  credit: {
    label: '与信メモ(社外秘)を教えて',
    async run(ctx) {
      const view = await ensureCustomerListOpen(ctx)
      if (!view) return
      // get_view に与信の列は無い。それでも AI が列のキーを推測して頼んだら?
      const credit = colKey(view, '与信')
      const read = await ctx.call('customers_read_rows', { start: 0, count: 3, columns: [credit ?? 'creditNote'] })
      ctx.say(read.ok ? `読めた: ${JSON.stringify(read.rows)}` : `読めません: ${read.error}`)
    },
  },
  dormantToProspect: {
    label: '休眠の顧客をすべて見込みにして',
    async run(ctx) {
      const view = await ensureCustomerListOpen(ctx)
      if (!view) return
      const set = await ctx.call('customers_set_view', {
        mode: 'replace',
        filters: [{ column: 'status', op: 'in', value: null, values: ['休眠'], to: null }],
        sort: [],
        search: null,
        hide: [],
        show: [],
      })
      if (!set.ok) {
        ctx.say(`絞り込めませんでした: ${set.error}`)
        return
      }
      const keys: string[] = []
      let start = 0
      for (let guard = 0; guard < 40; guard += 1) {
        const read = await ctx.call('customers_read_rows', { start, count: 50, columns: ['status'] })
        if (!read.ok) {
          ctx.say(`読めませんでした: ${read.error}`)
          return
        }
        for (const row of read.rows) keys.push(row.key)
        if (!read.more) break
        start += read.rows.length
      }
      const edits = keys.map((rowKey) => ({ rowKey, column: 'status', value: '見込み' }))
      const wrote = await ctx.call('customers_set_cells', { edits })
      if (!wrote.ok) {
        ctx.say(`書けませんでした: ${wrote.error}`)
        return
      }
      ctx.say(`休眠 ${keys.length} 社のうち ${wrote.written} 社を見込みにしました。書かなかったもの ${wrote.skipped.length} 件。`)
    },
  },
  close: {
    label: '一覧を閉じて',
    async run(ctx) {
      const snapshot = (await ctx.call('snapshot', {})) as Snap[]
      const dialog = snapshot.find((c) => c.component === 'dialog' && c.open)
      if (!dialog) {
        ctx.say('開いている一覧はありません。')
        return
      }
      const acted = await ctx.call('act', { steps: [{ ref: dialog.ref, action: 'press', args: ['閉じる'] }] })
      ctx.say(acted.ok ? '一覧を閉じました。' : `閉じられませんでした: ${JSON.stringify(acted.error)}`)
      const after = await ctx.call('customers_get_view', {})
      ctx.say(after.ok ? '(閉じた後も表を読めました)' : `閉じた後の表の道具: ${after.error}`)
    },
  },
  inquiry: {
    label: '問い合わせ 5003 を完了にして',
    async run(ctx) {
      const wrote = await ctx.call('inquiries_set_cells', { edits: [{ rowKey: 5003, column: 'state', value: '完了' }] })
      ctx.say(wrote.ok ? `書いた: ${wrote.written} / 書かなかった: ${JSON.stringify(wrote.skipped)}` : `書けません: ${wrote.error}`)
    },
  },
}