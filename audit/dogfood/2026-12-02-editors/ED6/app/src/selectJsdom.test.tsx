// @vitest-environment jsdom
// 1 つ選ぶ select の一覧が jsdom で出るか(1.10.0 と候補で比べる)
import { useState } from 'react'
import { beforeAll, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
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

function Harness({ onRowsChange }: { onRowsChange: (rows: Row[]) => void }) {
  const [rows, setRows] = useState<Row[]>([{ id: 1, site: '東京' }])
  return <SpreadsheetGrid rows={rows} onRowsChange={(n) => { onRowsChange(n); setRows(n) }} columns={columns} rowKeyGetter={(r) => r.id} />
}

it('select の一覧が出て ↓ Enter で選べる', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  const cell = container.querySelector<HTMLElement>('[data-row-key="1"] [data-ssg-col-key="site"]')!
  await user.click(cell)
  await user.keyboard('{Enter}')
  const listbox = await screen.findByRole('listbox')
  expect(within(listbox).getAllByRole('option')).toHaveLength(2)
  await user.keyboard('{ArrowDown}{Enter}')
  expect(spy.mock.calls.at(-1)![0][0].site).toBe('大阪')
})
