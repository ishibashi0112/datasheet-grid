// @vitest-environment jsdom
import { useState } from 'react'
import { afterEach, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'

type Row = { id: number; site: string }
const columns: GridColumn<Row>[] = [
  { key: 'site', title: '拠点', width: 120, editor: { type: 'select', options: [{ value: '東京', label: '東京' }, { value: '大阪', label: '大阪' }] } },
]
function Harness() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, site: '東京' }])
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} />
}
afterEach(cleanup)
const variants: [string, () => () => void][] = [
  ['default', () => installJsdomLayoutStubs()],
  ['h300', () => installJsdomLayoutStubs({ width: 800, height: 300 })],
  ['innerHeight2000', () => { const r = installJsdomLayoutStubs(); const old = window.innerHeight; Object.defineProperty(window, 'innerHeight', { configurable: true, value: 2000 }); return () => { Object.defineProperty(window, 'innerHeight', { configurable: true, value: old }); r() } }],
]
for (const [name, install] of variants) {
  it(name, async () => {
    const restore = install()
    const user = userEvent.setup()
    const { container } = render(<Harness />)
    await user.click(container.querySelector<HTMLElement>('[data-row-key="1"] [data-ssg-col-key="site"]')!)
    await user.keyboard('{Enter}')
    await new Promise((r) => setTimeout(r, 200))
    const lb = document.querySelector<HTMLElement>('[role=listbox]')
    console.log('V', name, 'innerHeight', window.innerHeight, lb?.getAttribute('style'), 'accessible', screen.queryAllByRole('listbox').length)
    restore()
  })
}
