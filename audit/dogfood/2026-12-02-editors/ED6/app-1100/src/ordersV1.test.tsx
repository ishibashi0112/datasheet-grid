// @vitest-environment jsdom
// 1.10.0 までの書き方の列で、onRowsChange と getChanges() を toEqual で確かめる
import { useRef, useState } from 'react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SpreadsheetGrid, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { canEditOrderCell, createOrderColumnsV1 } from './columnsV1'
import type { WorkOrder } from './data'

beforeAll(() => {
  installJsdomLayoutStubs({ width: 2000, height: 600 })
})
afterEach(cleanup)

const base = (id: number, over: Partial<WorkOrder> = {}): WorkOrder => ({
  id,
  code: `WO-${String(id).padStart(5, '0')}`,
  title: `作業 ${id}`,
  site: '東京本社',
  assignee: '佐藤 一郎',
  category: '点検',
  workDate: '2026-12-01',
  startTime: '09:00',
  tags: '緊急',
  recordKind: 'measure',
  record: 10,
  hours: 2,
  cost: 1000,
  ...over,
})

const ROWS: WorkOrder[] = [
  base(1),
  base(2, { recordKind: 'level', record: '正常' }),
  base(3, { recordKind: 'none', record: null }),
  base(4, { tags: '' }),
]

let handle: SpreadsheetGridHandle<WorkOrder> | null = null
const columns = createOrderColumnsV1()

function Harness({ onRowsChange }: { onRowsChange: (rows: WorkOrder[]) => void }) {
  const [rows, setRows] = useState(ROWS)
  const ref = useRef<SpreadsheetGridHandle<WorkOrder>>(null)
  return (
    <SpreadsheetGrid
      ref={(h) => {
        ref.current = h
        handle = h
      }}
      rows={rows}
      onRowsChange={(next) => {
        onRowsChange(next)
        setRows(next)
      }}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      canEditCell={canEditOrderCell}
      trackChanges
    />
  )
}

const cellOf = (container: HTMLElement, rowKey: number, colKey: string) =>
  container.querySelector<HTMLElement>(`[data-pane][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)!

it('作業名を直すと onRowsChange と getChanges() に出る', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.dblClick(cellOf(container, 1, 'title'))
  const input = screen.getByRole('textbox', { name: '作業名 を編集' })
  await user.clear(input)
  await user.type(input, '配管の点検{Enter}')
  expect(spy).toHaveBeenCalledTimes(1)
  const expected = ROWS.map((r) => (r.id === 1 ? { ...r, title: '配管の点検' } : r))
  expect(spy.mock.calls[0][0]).toEqual(expected)
  expect(handle!.getChanges()).toEqual({
    rows: [{ rowKey: 1, row: expected[0], original: ROWS[0], columnKeys: ['title'] }],
    rowCount: 1,
    cellCount: 1,
  })
})

it('時刻の列(text + validate)は打った文字をそのまま入れて印を付ける', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 2, 'startTime'))
  await user.keyboard('930{Enter}')
  expect(spy.mock.calls.at(-1)![0][1]).toEqual({ ...ROWS[1], startTime: '930' })
  await waitFor(() => expect(cellOf(container, 2, 'startTime').className).toContain('ssg-body-cell--invalid'))
  expect(handle!.getInvalidCells()).toEqual([{ rowKey: 2, sourceRowIndex: 1, columnKey: 'startTime', message: '時刻は HH:mm で入力してください' }])
})

it('日付はブラウザの date の入力欄で開く', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.dblClick(cellOf(container, 1, 'workDate'))
  const input = container.querySelector<HTMLInputElement>('.ssg-cell-editor input')!
  expect(input.type).toBe('date')
  fireEvent.change(input, { target: { value: '2026-11-09' } })
  fireEvent.keyDown(input, { key: 'Enter' })
  await act(async () => {})
  expect(spy.mock.calls.at(-1)![0][0]).toEqual({ ...ROWS[0], workDate: '2026-11-09' })
})

it('記録値の custom エディタ(数値の行)', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 1, 'record'))
  await user.keyboard('{Enter}')
  const input = screen.getByRole('textbox', { name: '記録値' })
  await user.clear(input)
  await user.type(input, '42.5{Enter}')
  expect(spy.mock.calls.at(-1)![0][0]).toEqual({ ...ROWS[0], record: 42.5 })
  expect(handle!.getChanges().rows.map((r) => [r.rowKey, r.columnKeys])).toEqual([[1, ['record']]])
})

it('記録値の none の行は編集できない', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 3, 'record'))
  await user.keyboard('5')
  expect(container.querySelector('.ssg-cell-editor')).toBeNull()
  expect(spy).not.toHaveBeenCalled()
})

it('貼り付け(開始とタグ)と元に戻す', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 4, 'startTime'))
  await user.paste('8:00\t緊急,屋外')
  expect(spy.mock.calls.at(-1)![0][3]).toEqual({ ...ROWS[3], startTime: '8:00', tags: '緊急,屋外' })
  expect(handle!.getChanges()).toEqual({
    rows: [{ rowKey: 4, row: { ...ROWS[3], startTime: '8:00', tags: '緊急,屋外' }, original: ROWS[3], columnKeys: ['startTime', 'tags'] }],
    rowCount: 1,
    cellCount: 2,
  })
  await user.keyboard('{Control>}z{/Control}')
  expect(spy.mock.calls.at(-1)![0]).toEqual(ROWS)
  expect(handle!.getChanges()).toEqual({ rows: [], rowCount: 0, cellCount: 0 })
})

it('コピーは「,」のタグをそのまま写す', async () => {
  const user = userEvent.setup()
  const { container } = render(<Harness onRowsChange={() => {}} />)
  await user.click(cellOf(container, 1, 'tags'))
  await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
  await user.keyboard('{Control>}c{/Control}')
  await waitFor(async () => expect(await navigator.clipboard.readText()).toBe('緊急\n緊急'))
})
