// @vitest-environment jsdom
// ドキュメントに無い書き方を試す(fireEvent の右クリック・名前でメモの画面を取る・クリップボードが無い環境)。
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { SpreadsheetGrid, preloadGridPopups, type GridCellNote, type GridColumn } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; name: string }
const columns: GridColumn<Row>[] = [{ key: 'name', title: '品名', width: 160, editable: true }]
function Grid(props: { onNotes?: (n: GridCellNote[]) => void }) {
  const [rows, setRows] = useState<Row[]>([{ id: 1, name: 'ボールペン' }, { id: 2, name: 'ノート' }])
  const [notes, setNotes] = useState<GridCellNote[]>([])
  return (
    <SpreadsheetGrid<Row>
      rows={rows}
      onRowsChange={setRows}
      columns={columns}
      rowKeyGetter={(r) => r.id}
      enableContextMenu="standard"
      cellNotes={notes}
      onCellNotesChange={(n) => { props.onNotes?.(n); setNotes(n) }}
    />
  )
}
const cellOf = (t: string) => screen.getByText(t).closest<HTMLElement>('[role="gridcell"]')!
beforeAll(async () => { installJsdomLayoutStubs(); await preloadGridPopups() })
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('fireEvent.contextMenu でもメニューが開く', async () => {
  render(<Grid />)
  fireEvent.contextMenu(cellOf('ノート'), { clientX: 50, clientY: 80 })
  expect(await screen.findByRole('menu', { name: 'セルのメニュー' })).toBeTruthy()
})

it('メモの画面を名前で取る', async () => {
  const user = userEvent.setup()
  const onNotes = vi.fn()
  render(<Grid onNotes={onNotes} />)
  await user.click(cellOf('ノート'))
  await user.keyboard('{Shift>}{F2}{/Shift}')
  const dialog = await screen.findByRole('dialog')
  console.log('dialog label:', dialog.getAttribute('aria-label'), 'labelledby', dialog.getAttribute('aria-labelledby'))
  const input = within(dialog).getByRole('textbox', { name: 'メモの文' })
  await user.type(input, 'テスト')
  await user.click(within(dialog).getByRole('button', { name: '保存' }))
  expect(onNotes).toHaveBeenCalledWith([{ rowKey: 2, columnKey: 'name', text: 'テスト' }])
})

it('外を押すと保存する(jsdom)', async () => {
  const user = userEvent.setup()
  const onNotes = vi.fn()
  render(<><button type="button">外</button><Grid onNotes={onNotes} /></>)
  await user.click(cellOf('ボールペン'))
  await user.keyboard('{Shift>}{F2}{/Shift}')
  const input = await screen.findByRole('textbox', { name: 'メモの文' })
  await user.type(input, '外で保存')
  await user.click(screen.getByRole('button', { name: '外' }))
  await waitFor(() => expect(onNotes).toHaveBeenCalledTimes(1))
})

it('userEvent を使わず fireEvent の keyDown で Ctrl+Enter', async () => {
  const onNotes = vi.fn()
  render(<Grid onNotes={onNotes} />)
  fireEvent.contextMenu(cellOf('ノート'), { clientX: 50, clientY: 80 })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'メモを追加' }))
  const input = await screen.findByRole('textbox', { name: 'メモの文' })
  fireEvent.change(input, { target: { value: 'fireEvent で書いた' } })
  fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true })
  await act(async () => {})
  expect(onNotes).toHaveBeenCalledWith([{ rowKey: 2, columnKey: 'name', text: 'fireEvent で書いた' }])
})

it('クリップボードを読めない環境(userEvent なし)では貼り付けが押せない形', async () => {
  vi.stubGlobal('navigator', { ...navigator, clipboard: undefined })
  render(<Grid />)
  fireEvent.contextMenu(cellOf('ノート'), { clientX: 50, clientY: 80 })
  const paste = await screen.findByRole('menuitem', { name: /貼り付け/ })
  console.log('paste item:', paste.outerHTML)
  expect(paste.hasAttribute('disabled') || paste.getAttribute('aria-disabled') === 'true').toBe(true)
})

it('クリップボードのモック: コピーは writeText、読むのを断られた貼り付けは案内', async () => {
  const writeText = vi.fn(async () => undefined)
  const readText = vi.fn(async () => { throw new DOMException('denied', 'NotAllowedError') })
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText, readText } })
  const onRows = vi.fn()
  function G() {
    const [rows, setRows] = useState<Row[]>([{ id: 1, name: 'ボールペン' }, { id: 2, name: 'ノート' }])
    return <SpreadsheetGrid<Row> rows={rows} onRowsChange={(r) => { onRows(r); setRows(r) }} columns={columns} rowKeyGetter={(r) => r.id} enableContextMenu="standard" />
  }
  render(<G />)
  fireEvent.contextMenu(cellOf('ノート'), { clientX: 50, clientY: 80 })
  fireEvent.click(await screen.findByRole('menuitem', { name: 'コピー' }))
  await waitFor(() => expect(writeText).toHaveBeenCalledWith('ノート'))
  fireEvent.contextMenu(cellOf('ボールペン'), { clientX: 50, clientY: 40 })
  fireEvent.click(await screen.findByRole('menuitem', { name: '貼り付け' }))
  await waitFor(() => expect(readText).toHaveBeenCalled())
  const notice = await screen.findByText(/クリップボードを読めませんでした/)
  console.log('notice:', notice.textContent, notice.getAttribute('role'), notice.closest('[role]')?.getAttribute('role'))
  expect(onRows).not.toHaveBeenCalled()
})
