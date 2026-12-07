// 1.17 の見出しのフィルター欄と 2 つの条件のテスト(ガイド guides/testing と guides/header-filters を読んで書いた)
import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { GridFilterState, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import type { Item } from '../data'
import { InventoryGrid, ServerGrid, type Recorded } from './Harness'

const HF = { headerFilters: true, filterConditions: 2 }
const lastFilters = (record: Recorded[]) => record.filter((r) => r.type === 'filters').at(-1)?.value as GridFilterState | undefined
const cellOf = (container: HTMLElement, rowKey: string, colKey: string) =>
  container.querySelector<HTMLElement>(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)!

afterEach(() => {
  vi.useRealTimers()
})

describe('見出しのフィルター欄', () => {
  it('欄を名前で探して打つと、300ms 後に絞る', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    const gridRef = createRef<SpreadsheetGridHandle<Item>>()
    render(<InventoryGrid record={record} gridRef={gridRef} extra={HF} />)
    const input = screen.getByRole('textbox', { name: '品番 のフィルター' })
    await user.click(input)
    await user.type(input, '12')
    expect(lastFilters(record)).toBeUndefined() // まだ
    await waitFor(() => expect(lastFilters(record)?.columnFilters).toEqual({ code: { kind: 'text', value: '12' } }))
    expect(gridRef.current!.getRowCounts().shown).toBeGreaterThan(0)
  })

  it('フェイクタイマー(shouldAdvanceTime): 打ち終えて 300ms で絞る', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const record: Recorded[] = []
    render(<InventoryGrid record={record} extra={HF} />)
    const input = screen.getByRole('textbox', { name: '単価 のフィルター' })
    await user.click(input)
    await user.type(input, '>1000')
    expect(lastFilters(record)).toBeUndefined()
    act(() => vi.advanceTimersByTime(300))
    expect(lastFilters(record)?.columnFilters.price).toMatchObject({ kind: 'number', parsed: { mode: 'comparison', operator: '>', value: 1000 } })
  })

  it('フェイクタイマー + fireEvent: 299ms では絞らず、300ms で絞る', async () => {
    vi.useFakeTimers()
    const record: Recorded[] = []
    render(<InventoryGrid record={record} extra={HF} />)
    const input = screen.getByRole('textbox', { name: '単価 のフィルター' })
    act(() => input.focus())
    fireEvent.change(input, { target: { value: '>1000' } })
    act(() => vi.advanceTimersByTime(299))
    expect(lastFilters(record)).toBeUndefined()
    act(() => vi.advanceTimersByTime(1))
    expect(lastFilters(record)?.columnFilters.price).toMatchObject({ kind: 'number', parsed: { mode: 'comparison', operator: '>', value: 1000 } })
    // 打ち終える前にもう 1 文字(待ちが延びる)
    fireEvent.change(input, { target: { value: '>10000' } })
    act(() => vi.advanceTimersByTime(200))
    fireEvent.change(input, { target: { value: '>100000' } })
    act(() => vi.advanceTimersByTime(299))
    expect(lastFilters(record)?.columnFilters.price).toMatchObject({ parsed: { value: 1000 } })
    act(() => vi.advanceTimersByTime(1))
    expect(lastFilters(record)?.columnFilters.price).toMatchObject({ parsed: { value: 100000 } })
    expect(record.filter((r) => r.type === 'filters')).toHaveLength(2)
  })

  it('Enter ですぐ絞り、欄に留まる', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    render(<InventoryGrid record={record} extra={HF} />)
    const input = screen.getByRole('textbox', { name: '在庫 のフィルター' })
    await user.click(input)
    await user.type(input, '10..50{Enter}')
    expect(lastFilters(record)?.columnFilters.stock).toEqual({ kind: 'numberSet', condition: { mode: 'range', min: 10, max: 50 }, set: null })
    expect(document.activeElement).toBe(input)
  })

  it('読めない式は赤い枠(aria-invalid)で、条件は変えない', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    render(<InventoryGrid record={record} extra={HF} />)
    const input = screen.getByRole('textbox', { name: '単価 のフィルター' })
    await user.click(input)
    await user.type(input, '>>5{Enter}')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(lastFilters(record)).toBeUndefined()
  })

  it('2 つ目の条件のある列は要約になり、押すとフィルター画面が開く', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    const gridRef = createRef<SpreadsheetGridHandle<Item>>()
    const { container } = render(<InventoryGrid record={record} gridRef={gridRef} extra={HF} />)
    act(() =>
      gridRef.current!.applyState({
        filters: {
          globalText: '',
          columnFilters: {
            price: {
              kind: 'number',
              raw: '1000 未満',
              parsed: { mode: 'comparison', operator: '<', value: 1000 },
              second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 9000 } },
            },
          },
        },
      }),
    )
    expect(screen.queryByRole('textbox', { name: '単価 のフィルター' })).toBeNull()
    const cell = container.querySelector<HTMLElement>('[data-ssg-header-filter-key="price"]')!
    const summary = within(cell).getAllByRole('button')[0]!
    expect(summary.textContent).toContain('または')
    await user.click(summary)
    const dialog = await screen.findByRole('dialog', { name: /列フィルター: 単価/ })
    expect(within(dialog).getAllByLabelText('条件の値')).toHaveLength(2)
  })

  it('select の列はボタンで、押すとフィルター画面が開く', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    render(<InventoryGrid record={record} extra={HF} />)
    await user.click(screen.getByRole('button', { name: /倉庫 のフィルター/ }))
    expect(await screen.findByRole('dialog', { name: /列フィルター: 倉庫/ })).toBeTruthy()
  })

  it('表の 1 行目の ↑ で欄へ、Esc で表へ戻る。欄は Tab の順に入らない', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    const { container } = render(<InventoryGrid record={record} extra={HF} />)
    await user.click(cellOf(container, '1', 'price'))
    await user.keyboard('{ArrowUp}')
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: '単価 のフィルター' }))
    await user.keyboard('{Escape}')
    expect(document.activeElement?.closest('.ssg-root')).toBeTruthy()
    expect(document.activeElement?.classList.contains('ssg-header-filter-input')).toBe(false)
    screen.getByRole('textbox', { name: '前の入力欄' }).focus()
    const stops: string[] = []
    for (let i = 0; i < 4; i++) {
      await user.tab()
      const a = document.activeElement as HTMLElement
      stops.push(a.getAttribute('aria-label') ?? a.className.split(' ')[0] ?? a.tagName)
    }
    expect(stops.some((s) => s.includes('のフィルター'))).toBe(false)
    expect(stops).toMatchSnapshot()
  })

  it('serverSide: 欄で打った条件が query に届く', async () => {
    const user = userEvent.setup()
    const queries: unknown[] = []
    const { container } = render(<ServerGrid queries={queries} extra={HF} />)
    await waitFor(() => expect(container.querySelectorAll('[data-pane="center"].ssg-body-row[data-row-key]').length).toBeGreaterThan(0))
    const before = queries.length
    const input = screen.getByRole('textbox', { name: '品番 のフィルター' })
    await user.click(input)
    await user.type(input, 'P-001')
    await waitFor(() => expect(JSON.stringify(queries.at(-1))).toContain('P-001'), { timeout: 3000 })
    expect(queries.at(-1)).toEqual({ columnFilters: { code: { kind: 'text', value: 'P-001' } } })
    expect(queries.length - before).toMatchSnapshot()
  })
})
