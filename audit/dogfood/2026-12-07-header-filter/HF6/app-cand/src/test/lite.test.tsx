// /lite + standardFeatures の表(欄なし)の DOM と通知が変わらないか
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSpreadsheetGrid, standardFeatures, preloadGridPopups } from '@ishibashi0112/spreadsheet-grid/lite'
import type { GridFilterState } from '@ishibashi0112/spreadsheet-grid'
import { createColumns } from '../columns'
import { createItems } from '../data'

const Grid = createSpreadsheetGrid({ features: standardFeatures })
const norm = (html: string) => html.replace(/_r_[0-9a-z]+_|«r[0-9a-z]+»|:r[0-9a-z]+:/g, 'ID')

function LiteInventory({ record }: { record: unknown[] }) {
  const [rows, setRows] = useState(() => createItems(200))
  return (
    <Grid
      rows={rows}
      onRowsChange={setRows}
      columns={createColumns()}
      rowKeyGetter={(r) => r.id}
      showFilterChipBar
      onFiltersChange={(f: GridFilterState) => record.push(structuredClone(f))}
      onStateChange={(s) => record.push({ state: structuredClone(s) })}
    />
  )
}

describe('/lite の standardFeatures(欄なし)', () => {
  it('見出しとフィルター画面の DOM・通知', async () => {
    await preloadGridPopups()
    const user = userEvent.setup()
    const record: unknown[] = []
    const { container } = render(<LiteInventory record={record} />)
    const rows = [...container.querySelectorAll('[role="row"]')].slice(0, 3).map((r) => norm(r.outerHTML))
    expect(rows).toMatchSnapshot()
    const cell = container.querySelector<HTMLElement>('.ssg-body-row[data-row-key="1"] [data-ssg-col-key="stock"]')!
    await user.click(cell)
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await user.click(screen.getByRole('menuitem', { name: 'フィルター…' }))
    const dialog = await screen.findByRole('dialog', { name: /列フィルター/ })
    expect(norm(dialog.outerHTML).replace(/style="[^"]*"/g, '')).toMatchSnapshot()
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '条件の演算子' }), '以上')
    await user.type(within(dialog).getByLabelText('条件の値'), '100{Enter}')
    await waitFor(() => expect(record.length).toBeGreaterThan(0))
    expect(record).toMatchSnapshot()
  })
})
