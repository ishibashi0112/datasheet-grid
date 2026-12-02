// @vitest-environment jsdom
import { useState } from 'react'
import { beforeAll, it } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SpreadsheetGrid, type GridColumn } from '@ishibashi0112/spreadsheet-grid'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'

beforeAll(() => {
  installJsdomLayoutStubs()
})
type Row = { id: number; site: string }
const columns: GridColumn<Row>[] = [
  { key: 'site', title: '拠点', width: 120, editor: { type: 'select', options: [{ value: '東京', label: '東京' }, { value: '大阪', label: '大阪' }] } },
]
function Harness() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, site: '東京' }])
  return <SpreadsheetGrid rows={rows} onRowsChange={setRows} columns={columns} rowKeyGetter={(r) => r.id} />
}
it('dump', async () => {
  const user = userEvent.setup()
  const { container } = render(<Harness />)
  const cell = container.querySelector<HTMLElement>('[data-row-key="1"] [data-ssg-col-key="site"]')!
  await user.click(cell)
  await user.keyboard('{Enter}')
  await new Promise((r) => setTimeout(r, 300))
  const roles = [...document.querySelectorAll('[role]')].map((e) => `${e.tagName}:${e.getAttribute('role')}:${e.getAttribute('aria-label') ?? ''}:${e.getAttribute('aria-expanded') ?? ''}`)
  console.log('ROLES', JSON.stringify(roles.filter((r) => !/gridcell|row:|columnheader/.test(r))))
  console.log('ACTIVE', document.activeElement?.outerHTML.slice(0, 300))
  const combo = screen.queryByRole('combobox')
  console.log('COMBO', combo?.outerHTML.slice(0, 400))
  if (combo) { await user.keyboard('{Alt>}{ArrowDown}{/Alt}'); await new Promise((r) => setTimeout(r, 300)); console.log('AFTER ALT', document.querySelectorAll('[role="listbox"]').length, combo.getAttribute('aria-expanded')) }
  await user.click(combo!)
  await new Promise((r) => setTimeout(r, 300))
  console.log('AFTER CLICK', document.querySelectorAll('[role="listbox"]').length, combo!.getAttribute('aria-expanded'))
  const pop=document.querySelector('.ssg-select-editor-popover') as HTMLElement; console.log('POPSTYLE', pop.getAttribute('style'), pop.className, getComputedStyle(pop).visibility, getComputedStyle(pop).display, pop.hidden, pop.getAttribute('aria-hidden')); const lb=document.querySelector('[role=listbox]') as HTMLElement; console.log('LB', lb.outerHTML.slice(0,300), getComputedStyle(lb).visibility); console.log('QUERY', screen.queryAllByRole('listbox').length, screen.queryAllByRole('listbox',{hidden:true}).length); console.log('POPUPS', [...document.body.children].map((c) => c.className || c.tagName).join(' | '))
  void waitFor
})
