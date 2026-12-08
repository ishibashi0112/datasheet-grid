// @vitest-environment jsdom
// Shift+F2 の直後に続けて打つと、どこへ入るか(テストの書き方の確認)。
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { SpreadsheetGrid, preloadGridPopups, type GridCellNote, type GridColumn } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; name: string }
const columns: GridColumn<Row>[] = [{ key: 'name', title: '品名', width: 160, editable: true }]
function Grid(props: { onRows: (r: Row[]) => void; onNotes: (n: GridCellNote[]) => void }) {
  const [rows, setRows] = useState<Row[]>([{ id: 1, name: 'ボールペン' }, { id: 2, name: 'ノート' }])
  const [notes, setNotes] = useState<GridCellNote[]>([])
  return <SpreadsheetGrid<Row> rows={rows} onRowsChange={(r) => { props.onRows(r); setRows(r) }} columns={columns} rowKeyGetter={(r) => r.id}
    enableContextMenu="standard" cellNotes={notes} onCellNotesChange={(n) => { props.onNotes(n); setNotes(n) }} />
}
beforeAll(async () => { installJsdomLayoutStubs(); await preloadGridPopups() })
afterEach(() => cleanup())

it('Shift+F2 の直後に打つ', async () => {
  const user = userEvent.setup()
  const onRows = vi.fn(); const onNotes = vi.fn()
  render(<Grid onRows={onRows} onNotes={onNotes} />)
  await user.click(screen.getByText('ノート'))
  await user.keyboard('{Shift>}{F2}{/Shift}abc{Control>}{Enter}{/Control}')
  await new Promise((r) => setTimeout(r, 100))
  console.log('RACE rows:', JSON.stringify(onRows.mock.calls.map((c) => c[0])), 'notes:', JSON.stringify(onNotes.mock.calls.map((c) => c[0])), 'active:', document.activeElement?.getAttribute('aria-label'), 'dialog:', !!screen.queryByRole('dialog'))
  expect(true).toBe(true)
})
