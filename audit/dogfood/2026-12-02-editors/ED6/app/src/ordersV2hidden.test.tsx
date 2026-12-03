// @vitest-environment jsdom
// 新しいエディタを user-event で操作する(ガイド testing.mdx の書き方で)
import { useState } from 'react'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SpreadsheetGrid, preloadGridPopups, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { canEditOrderCellV2, createOrderColumnsV2 } from './columnsV2'
import type { WorkOrderV2 } from './dataV2'

beforeAll(async () => {
  installJsdomLayoutStubs({ width: 2200, height: 600 })
  await preloadGridPopups()
})
afterEach(cleanup)

const base = (id: number, over: Partial<WorkOrderV2> = {}): WorkOrderV2 => ({
  id,
  code: `WO-${String(id).padStart(5, '0')}`,
  title: `作業 ${id}`,
  site: '東京本社',
  assignee: '佐藤 一郎',
  category: '点検',
  workDate: '2026-12-01',
  startTime: '09:00',
  tags: ['urgent'],
  recordKind: 'measure',
  record: 10,
  completedAt: '2026-12-01T17:00',
  hours: 2,
  cost: 1000,
  ...over,
})

const ROWS: WorkOrderV2[] = [
  base(1),
  base(2, { recordKind: 'check', record: false, tags: ['night', 'outdoor'] }),
  base(3, { recordKind: 'level', record: '正常', tags: [] }),
  base(4, { recordKind: 'none', record: null }),
]

let handle: SpreadsheetGridHandle<WorkOrderV2> | null = null
const columns = createOrderColumnsV2()

function Harness({ onRowsChange }: { onRowsChange: (rows: WorkOrderV2[]) => void }) {
  const [rows, setRows] = useState(ROWS)
  return (
    <SpreadsheetGrid
      ref={(h) => {
        handle = h
      }}
      rows={rows}
      onRowsChange={(next) => {
        onRowsChange(next)
        setRows(next)
      }}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      canEditCell={canEditOrderCellV2}
      trackChanges
      excelShortcuts
    />
  )
}

const cellOf = (container: HTMLElement, rowKey: number, colKey: string) =>
  container.querySelector<HTMLElement>(`[data-pane][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)!

it('時刻: 930 と打って Enter で 09:30', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 1, 'startTime'))
  await user.keyboard('930{Enter}')
  expect(spy.mock.calls.at(-1)![0][0]).toEqual({ ...ROWS[0], startTime: '09:30' })
  expect(handle!.getChanges().rows).toEqual([{ rowKey: 1, row: { ...ROWS[0], startTime: '09:30' }, original: ROWS[0], columnKeys: ['startTime'] }])
})

it('時刻: ダブルクリックで開いて打ち直す(入力欄は combobox?textbox?)', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.dblClick(cellOf(container, 1, 'startTime'))
  // ガイドの書き方: getByRole('textbox', { name: '開始 を編集' })
  const input = screen.queryByRole('textbox', { name: '開始 を編集' }) ?? screen.getByRole('combobox', { name: '開始 を編集' })
  await user.clear(input)
  await user.type(input, '17:45{Enter}')
  expect(spy.mock.calls.at(-1)![0][0].startTime).toBe('17:45')
})

it('時刻: 読めない文字は知らせを出して開いたまま', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 1, 'startTime'))
  await user.keyboard('25:00{Enter}')
  expect(spy).not.toHaveBeenCalled()
  expect(await screen.findByText('時刻で入力してください(例: 9:30)')).toBeTruthy()
  await user.keyboard('{Escape}')
})

it('日付のカレンダー: 打って Enter・日を押す', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 1, 'workDate'))
  await user.keyboard('1224{Enter}')
  expect(spy.mock.calls.at(-1)![0][0].workDate).toBe(`${new Date().getFullYear()}-12-24`)
  await user.dblClick(cellOf(container, 2, 'workDate'))
  await new Promise((r) => setTimeout(r, 300))
  const dialog = (await screen.findAllByRole('dialog', { hidden: true })).find((d) => d.getAttribute('aria-label') === '作業日 のカレンダー')!
  await user.click(within(dialog).getAllByRole('button', { hidden: true }).find((b) => b.getAttribute('aria-label') === '2026-12-10')!)
  expect(spy.mock.calls.at(-1)![0][1].workDate).toBe('2026-12-10')
})

it('日時: 日を押して時刻の入力欄で直して Enter', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.dblClick(cellOf(container, 1, 'completedAt'))
  const dialog = (await screen.findAllByRole('dialog', { hidden: true })).find((d) => d.getAttribute('aria-label') === '完了日時 のカレンダー')!
  await user.click(within(dialog).getAllByRole('button', { hidden: true }).find((b) => b.getAttribute('aria-label') === '2026-12-03')!)
  const time = within(dialog).getAllByRole('textbox', { hidden: true })[0]!
  await user.clear(time)
  await user.type(time, '0815{Enter}')
  expect(spy.mock.calls.at(-1)![0][0].completedAt).toBe('2026-12-03T08:15')
})

it('複数選択: Enter で開いて ↓・Space・Enter', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 3, 'tags'))
  await user.keyboard('{Enter}')
  const listbox = await screen.findByRole('listbox', { hidden: true })
  expect(within(listbox).getAllByRole('option', { hidden: true }).map((o) => o.textContent)).toEqual(['緊急', '屋外', '高所', '夜間', '要立会い', '部品待ち'])
  await user.keyboard('{ArrowDown}{ }{Enter}')
  const value = spy.mock.calls.at(-1)![0][2].tags
  expect(value).toEqual(['outdoor'])
  expect(handle!.getChanges().rows[0]).toEqual({ rowKey: 3, row: { ...ROWS[2], tags: ['outdoor'] }, original: ROWS[2], columnKeys: ['tags'] })
})

it('複数選択: 候補を押して印を付け、ほかのセルを押すと確定', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.dblClick(cellOf(container, 3, 'tags'))
  const listbox = await screen.findByRole('listbox', { hidden: true })
  await user.click(within(listbox).getAllByRole('option', { hidden: true }).find((o) => o.textContent === '夜間')!)
  await user.click(within(listbox).getAllByRole('option', { hidden: true }).find((o) => o.textContent === '緊急')!)
  expect(spy).not.toHaveBeenCalled()
  await user.click(cellOf(container, 1, 'title'))
  await waitFor(() => expect(spy).toHaveBeenCalled())
  expect(spy.mock.calls.at(-1)![0][2].tags).toEqual(['urgent', 'night'])
})

it('複数選択: 何も変えずに Enter は書かない(並びが候補と違う値でも)', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 2, 'tags'))
  await user.keyboard('{Enter}')
  await screen.findByRole('listbox', { hidden: true })
  await user.keyboard('{Enter}')
  await act(async () => {})
  expect(spy).not.toHaveBeenCalled()
})

it('複数選択: 貼り付け(1.10 の「,」の文字)とコピー', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 3, 'tags'))
  await user.paste('緊急,屋外')
  expect(spy.mock.calls.at(-1)![0][2].tags).toEqual(['urgent', 'outdoor'])
  await user.click(cellOf(container, 2, 'tags'))
  await user.keyboard('{Control>}c{/Control}')
  await waitFor(async () => expect(await navigator.clipboard.readText()).toBe('屋外、夜間'))
})

it('行ごとのエディタ: チェックボックスの行は Space で切り替え、数値の行は number', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  expect(within(cellOf(container, 2, 'record')).getByRole('checkbox')).toBeTruthy()
  await user.click(cellOf(container, 2, 'record'))
  await user.keyboard(' ')
  expect(spy.mock.calls.at(-1)![0][1].record).toBe(true)
  await user.dblClick(cellOf(container, 1, 'record'))
  const input = screen.getByRole('spinbutton', { name: '記録値 を編集' })
  await user.clear(input)
  await user.type(input, '42{Enter}')
  expect(spy.mock.calls.at(-1)![0][0].record).toBe(42)
})

it('行ごとのエディタ: select の行', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 3, 'record'))
  await user.keyboard('{Enter}')
  await screen.findByRole('listbox', { hidden: true })
  await user.keyboard('{ArrowDown}{Enter}')
  expect(spy.mock.calls.at(-1)![0][2].record).toBe('注意')
})

it('Ctrl+; で今日の日付(日時は defaultTime)', async () => {
  const user = userEvent.setup()
  const spy = vi.fn()
  const { container } = render(<Harness onRowsChange={spy} />)
  await user.click(cellOf(container, 1, 'completedAt'))
  await user.keyboard('{Control>};{/Control}')
  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  expect(spy.mock.calls.at(-1)![0][0].completedAt).toBe(`${today}T17:00`)
})
