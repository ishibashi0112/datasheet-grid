// @vitest-environment jsdom
import { useState } from 'react'
import { beforeAll, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SpreadsheetGrid, preloadGridPopups, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'

beforeAll(async () => {
  installJsdomLayoutStubs()
  await preloadGridPopups()
})
type Row = { id: number; d: string; t: string; tags: string[] }
const columns: GridColumn<Row>[] = [
  { key: 'd', title: '作業日', width: 120, editor: { type: 'date', picker: 'calendar' } },
  { key: 't', title: '時刻', width: 120, editor: { type: 'time', picker: 'list', step: 30 } },
  { key: 'tags', title: 'タグ', width: 160, editor: { type: 'select', multiple: true, options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] } },
]
function Harness() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, d: '2026-12-01', t: '09:00', tags: [] }])
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} />
}
const dump = (label: string) => {
  const els = [...document.querySelectorAll('[role="dialog"],[role="listbox"],[role="combobox"],[role="textbox"],input')]
  console.log('D', label, JSON.stringify(els.map((e) => `${e.tagName}:${e.getAttribute('role')}:${e.getAttribute('aria-label')}:${(e as HTMLElement).style?.visibility ?? ''}`)))
  console.log('B', label, [...document.body.children].map((c) => (c as HTMLElement).className || c.tagName).join(' | '))
}
it('calendar', async () => {
  const user = userEvent.setup()
  const { container } = render(<Harness />)
  const cell = (k: string) => container.querySelector<HTMLElement>(`[data-row-key="1"] [data-ssg-col-key="${k}"]`)!
  await user.dblClick(cell('d'))
  await new Promise((r) => setTimeout(r, 300))
  dump('dbl-date')
  await user.keyboard('{Escape}')
  await user.click(cell('d'))
  await user.keyboard('{Enter}')
  await new Promise((r) => setTimeout(r, 300))
  dump('enter-date')
  await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
  await new Promise((r) => setTimeout(r, 300))
  dump('alt-date')
  console.log('Q', screen.queryAllByRole('dialog', { hidden: true }).map((d) => d.getAttribute('aria-label')))
  await user.keyboard('{Escape}{Escape}')
  await user.click(cell('t'))
  await user.keyboard('{Enter}')
  await new Promise((r) => setTimeout(r, 300))
  dump('enter-time')
})
