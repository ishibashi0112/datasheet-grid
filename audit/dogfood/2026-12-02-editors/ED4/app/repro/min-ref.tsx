// React 18: 包んだコンポーネントに ref を渡す(forwardRef あり / なし)
import { StrictMode, forwardRef, useEffect, useRef, type Ref } from 'react'
import { createRoot } from 'react-dom/client'
import { SpreadsheetGrid, type SpreadsheetGridHandle, type SpreadsheetGridProps } from '@ishibashi0112/spreadsheet-grid'
import '@ishibashi0112/spreadsheet-grid/style.css'

type Row = { id: number; at: string | null }
const rows: Row[] = [{ id: 1, at: '09:00' }]
const columns = [{ key: 'at' as const, title: '時刻', width: 120, editable: true, editor: { type: 'time' as const } }]

function Plain(props: SpreadsheetGridProps<Row>) { return <SpreadsheetGrid {...props} /> }
const Forwarded = forwardRef(function Forwarded(props: SpreadsheetGridProps<Row>, ref: Ref<SpreadsheetGridHandle<Row>>) { return <SpreadsheetGrid {...props} ref={ref} /> })

function App() {
  const a = useRef<SpreadsheetGridHandle<Row>>(null)
  const b = useRef<SpreadsheetGridHandle<Row>>(null)
  const c = useRef<SpreadsheetGridHandle<Row>>(null)
  useEffect(() => {
    ;(window as unknown as { __refs: unknown }).__refs = { direct: !!a.current, plain: !!b.current, forwarded: !!c.current }
  })
  return (
    <>
      <SpreadsheetGrid ref={a} rows={rows} columns={columns} height={80} ariaLabel="直接" />
      <Plain ref={b} rows={rows} columns={columns} height={80} ariaLabel="包むだけ" />
      <Forwarded ref={c} rows={rows} columns={columns} height={80} ariaLabel="forwardRef" />
    </>
  )
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
