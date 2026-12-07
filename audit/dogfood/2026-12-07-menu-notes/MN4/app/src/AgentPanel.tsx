// AI は呼ばず、道具の関数を自分で呼ぶテストのページ
import { useState } from 'react'
import type { GridAgentTools } from '@ishibashi0112/spreadsheet-grid/ai'

const SAMPLES: Record<string, string> = {
  get_view: '{}',
  read_rows: '{"start":0,"count":5,"columns":["code","name","creditLimit"]}',
  read_selection: '{}',
  set_cells: '{"edits":[{"rowKey":"2","column":"name","value":"山田商事(新)"}]}',
  go_to_row: '{"rowKey":null,"index":50000,"column":"name"}',
  set_view:
    '{"mode":"replace","filters":[],"sort":[{"column":"creditLimit","direction":"desc"}],"search":null,"hide":null,"show":null}',
}

export function AgentPanel({ agentTools }: { agentTools: GridAgentTools }) {
  const names = agentTools.definitions.map((d) => d.name)
  const [name, setName] = useState(names[0] ?? '')
  const short = name.replace(/^customers_/, '')
  const [input, setInput] = useState(SAMPLES[short] ?? '{}')
  const [output, setOutput] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async () => {
    setBusy(true)
    try {
      const result = await agentTools.execute(name, input)
      setOutput(JSON.stringify(result, null, 2))
    } catch (error) {
      setOutput(`例外: ${String(error)}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="agent" aria-label="AI の道具">
      <div className="agent-row">
        <select
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setInput(SAMPLES[e.target.value.replace(/^customers_/, '')] ?? '{}')
          }}
          data-testid="agent-tool"
        >
          {names.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        <button type="button" onClick={() => void run()} disabled={busy} data-testid="agent-run">
          {busy ? '実行中…' : '実行'}
        </button>
      </div>
      <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={3} data-testid="agent-input" />
      <pre data-testid="agent-output">{output}</pre>
    </section>
  )
}
