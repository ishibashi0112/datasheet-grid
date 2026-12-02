// 最小の再現: 入力行だけの表(?tr=none|true|rows / ?xl=0|1 / ?nr=0|1 / ?fh=1 / ?ro=1)
import { useEffect, useRef, useState } from 'react'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { exposeGrid, log } from '../debugLog'

type Item = { id: string; name: string; qty: number | null; day: string | null }

const params = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
const tr = params.get('tr') ?? 'none'
const xl = params.get('xl') === '1'
const nr = params.get('nr') !== '0'
const fh = params.get('fh') === '1'

const columns: GridColumn<Item>[] = [
  { key: 'name', title: '品名', width: 140, editable: true },
  { key: 'qty', title: '数量', width: 90, editable: true, editor: { type: 'number' } },
  { key: 'day', title: '日付', width: 120, editable: true, editor: { type: 'date' } },
]
const initial: Item[] = [
  { id: 'a', name: 'りんご', qty: 1, day: null },
  { id: 'b', name: 'みかん', qty: 2, day: null },
  { id: 'c', name: 'ぶどう', qty: 3, day: null },
]
let seq = 0

export function MinPage() {
  const [rows, setRows] = useState(initial)
  const [readOnly, setReadOnly] = useState(params.get('ro') === '1')
  const gridRef = useRef<SpreadsheetGridHandle<Item>>(null)
  useEffect(() => {
    exposeGrid('min', gridRef.current)
    window.__e6.app.minRows = () => rows
    window.__e6.app.minSetReadOnly = setReadOnly
  })
  return (
    <>
      <div className="toolbar">
        <label>
          <input type="checkbox" data-testid="min-ro" checked={readOnly} onChange={(e) => setReadOnly(e.target.checked)} /> 読み取り専用
        </label>
        <button type="button" data-testid="min-noop" onClick={() => log('min.noop', null)}>何もしない</button>
        <button
          type="button"
          data-testid="min-save"
          onClick={() => {
            log('min.save.rows', rows.length)
            setReadOnly(true)
            window.setTimeout(() => setReadOnly(false), 500)
          }}
        >
          保存(保存中は読み取り専用)
        </button>
      </div>
      <div className="grid-area">
        <SpreadsheetGrid
          ref={gridRef}
          ariaLabel="最小"
          rows={rows}
          onRowsChange={(next) => {
            log('min.onRowsChange', next.length)
            setRows(next)
          }}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          createRow={() => {
            const row = { id: `n-${++seq}`, name: '', qty: null, day: null }
            log('min.createRow', row.id)
            return row
          }}
          newRow={nr}
          readOnly={readOnly}
          fillHandle={fh}
          excelShortcuts={xl ? true : undefined}
          trackChanges={tr === 'none' ? undefined : tr === 'rows' ? { rows: true } : true}
          height={300}
        />
      </div>
    </>
  )
}
