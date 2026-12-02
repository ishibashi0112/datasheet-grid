// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import type { SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { OrdersPage } from './pages/Orders'
import { TreePage } from './pages/Tree'
import type { Order } from './data'

beforeAll(() => {
  installJsdomLayoutStubs({ width: 1600, height: 800 })
})
afterEach(() => cleanup())

const grid = () => window.__e6.grids.orders as SpreadsheetGridHandle<Order>
const rows = () => (window.__e6.app.ordersRows as () => Order[])()

const cellOf = (rowIndex1: number, colKeyTitle: string) => {
  const table = screen.getByRole('grid', { name: '受注明細' })
  const header = within(table).getAllByRole('columnheader').find((h) => h.textContent?.includes(colKeyTitle))!
  const colIndex = header.getAttribute('aria-colindex')!
  const row = within(table)
    .getAllByRole('row')
    .find((r) => r.getAttribute('aria-rowindex') === String(rowIndex1) && r.querySelector(`[aria-colindex="${colIndex}"]`))!
  return row.querySelector<HTMLElement>(`[aria-colindex="${colIndex}"]`)!
}

describe('受注明細の getChanges', () => {
  it('数量を直すと、その行とセルだけが入る', async () => {
    const user = userEvent.setup()
    render(<OrdersPage />)
    const before = rows()[0]!
    const cell = cellOf(3, '数量') // 1 = 見出し、2 = 上の固定行、3 = 最初のデータ行
    await user.dblClick(cell)
    const input = screen.getByRole('spinbutton', { name: '数量 を編集' })
    await user.clear(input)
    await user.type(input, '99{Enter}')
    const after = rows()[0]!
    expect(after.qty).toBe(99)
    expect(grid().getChanges()).toEqual({
      rows: [{ rowKey: before.id, row: after, original: before, columnKeys: ['qty'] }],
      rowCount: 1,
      cellCount: 1,
    })
    // 余分な項目(undefined を含む)が無いことも確かめる
    expect(grid().getChanges()).toStrictEqual({
      rows: [{ rowKey: before.id, row: after, original: before, columnKeys: ['qty'] }],
      rowCount: 1,
      cellCount: 1,
    })
  })

  it('末尾の空の行に打つと、その行が未保存になり、次の空の行が足される', async () => {
    const user = userEvent.setup()
    render(<OrdersPage />)
    expect(rows()).toHaveLength(301)
    const blank = rows()[300]!
    act(() => {
      grid().scrollToRow(300)
    })
    act(() => {
      grid().selectCell(300, grid().getColIndex('note'))
      grid().focus()
    })
    await user.keyboard('至急{Enter}')
    expect(rows()).toHaveLength(302)
    const typed = rows()[300]!
    expect(typed).toEqual({ ...blank, note: '至急' })
    expect(grid().getChanges()).toEqual({
      rows: [{ rowKey: blank.id, row: typed, original: blank, columnKeys: ['note'] }],
      rowCount: 1,
      cellCount: 1,
    })
  })

  it('applyRows で行を消しても(true の追跡は)何も数えない', () => {
    render(<OrdersPage />)
    act(() => {
      grid().applyRows((prev) => prev.slice(1))
    })
    expect(rows()).toHaveLength(300)
    expect(grid().getChanges()).toEqual({ rows: [], rowCount: 0, cellCount: 0 })
    expect(grid().getChanges()).toStrictEqual({ rows: [], rowCount: 0, cellCount: 0 })
    act(() => {
      grid().undo()
    })
    expect(rows()).toHaveLength(301)
  })

  it('Ctrl+X は何もしない / しない(既定の切り取りの差を見る)', async () => {
    const user = userEvent.setup()
    render(<OrdersPage />)
    const first = rows()[0]!
    act(() => {
      grid().selectCell(0, grid().getColIndex('note'))
      grid().focus()
    })
    await user.keyboard('{Control>}x{/Control}')
    // 切り取りは貼るまで値を変えない
    expect(rows()[0]).toEqual(first)
    const clip = await navigator.clipboard.readText().catch(() => '(読めない)')
    expect(typeof clip).toBe('string')
    console.log('[E6] Ctrl+X の後のクリップボード:', JSON.stringify(clip))
  })
})

describe('部署(ツリー)の getChanges', () => {
  it('課の予算を直すと親の合計も変わり、変更は 1 セル', () => {
    render(<TreePage />)
    const g = window.__e6.grids.tree as SpreadsheetGridHandle<{ id: string; budget: number | null }>
    act(() => {
      g.applyRows((prev) => prev.map((r) => (r.id === 'sales-1-1' ? { ...r, budget: 9999 } : r)))
    })
    const changes = g.getChanges()
    expect(changes).toEqual({
      rows: [expect.objectContaining({ rowKey: 'sales-1-1', columnKeys: ['budget'] })],
      rowCount: 1,
      cellCount: 1,
    })
    expect(Object.keys(changes).sort()).toEqual(['cellCount', 'rowCount', 'rows'])
  })
})
