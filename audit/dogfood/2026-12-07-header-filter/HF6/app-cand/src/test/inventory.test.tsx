import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { GridFilterState, SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { createItems, type Item } from '../data'
import { matchFilter } from '../matchFilter'
import { InventoryGrid, ServerGrid, type Recorded } from './Harness'

const centerRowKeys = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-pane="center"].ssg-body-row[data-row-key]')].map((r) => r.getAttribute('data-row-key'))
const cellOf = (container: HTMLElement, rowKey: string, colKey: string) =>
  container.querySelector<HTMLElement>(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)!

const expected = (rows: Item[], filters: GridFilterState) =>
  rows.filter((row) => Object.entries(filters.columnFilters).every(([k, f]) => matchFilter((row as Record<string, unknown>)[k], f, row))).length

const ALL_KINDS: GridFilterState = {
  globalText: '',
  columnFilters: {
    code: { kind: 'text', value: '1' },
    name: { kind: 'textSet', condition: { mode: 'startsWith', value: 'ボール' }, set: null },
    category: { kind: 'set', values: ['文具', '工具'] },
    price: { kind: 'number', raw: '>=1000', parsed: { mode: 'comparison', operator: '>=', value: 1000 } },
    stock: { kind: 'numberSet', condition: { mode: 'range', min: 10, max: 200 }, set: { mode: 'exclude', values: ['100'] } },
    arrival: { kind: 'dateSet', condition: { mode: 'onOrAfter', value: '2026-03-01' }, set: null },
  },
}

async function openFilterFor(user: ReturnType<typeof userEvent.setup>, container: HTMLElement, colKey: string) {
  const rowKey = centerRowKeys(container)[0]!
  await user.click(cellOf(container, rowKey, colKey))
  await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
  await user.click(screen.getByRole('menuitem', { name: 'フィルター…' }))
  return screen.findByRole('dialog', { name: /列フィルター/ })
}

describe('在庫表(欄なし。1.16 までの書き方)', () => {
  it('列メニューからフィルター画面を開いて品番で絞る', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    const gridRef = createRef<SpreadsheetGridHandle<Item>>()
    const { container } = render(<InventoryGrid record={record} gridRef={gridRef} />)
    const dialog = await openFilterFor(user, container, 'code')
    const input = within(dialog).getByRole('textbox', { name: '部分一致で絞り込み' })
    await waitFor(() => expect(document.activeElement).toBe(input))
    await user.type(input, '12')
    await user.click(within(dialog).getByRole('button', { name: '適用' }))
    const filters = record.filter((r) => r.type === 'filters').at(-1)!.value as GridFilterState
    expect(filters.columnFilters).toEqual({ code: { kind: 'text', value: '12' } })
    expect(gridRef.current!.getRowCounts().shown).toBe(expected(createItems(300), filters))
    expect(record.map((r) => r.type)).toMatchSnapshot()
  })

  it('applyState の 1.16 の記述子で絞り、getState で同じ形が返る', async () => {
    const record: Recorded[] = []
    const gridRef = createRef<SpreadsheetGridHandle<Item>>()
    const { container } = render(<InventoryGrid record={record} gridRef={gridRef} />)
    act(() => gridRef.current!.applyState({ filters: ALL_KINDS }))
    expect(gridRef.current!.getState().filters).toEqual(ALL_KINDS)
    expect(gridRef.current!.getRowCounts().shown).toBe(expected(createItems(300), ALL_KINDS))
    expect(record).toMatchSnapshot()
    // チップの文
    const chips = [...container.querySelectorAll('.ssg-filter-chip, .ssg-chip')].map((c) => c.textContent)
    expect(chips).toMatchSnapshot()
  })

  it('numberSet の画面で「未満 150」を入れ、1 を外す', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    const gridRef = createRef<SpreadsheetGridHandle<Item>>()
    const { container } = render(<InventoryGrid record={record} gridRef={gridRef} />)
    const dialog = await openFilterFor(user, container, 'stock')
    await user.click((await within(dialog).findByText('1', { selector: '.ssg-filter-option-label' })).closest('label')!)
    await user.selectOptions(within(dialog).getByRole('combobox', { name: '条件の演算子' }), '未満')
    await user.type(within(dialog).getByLabelText('条件の値'), '150')
    await user.click(within(dialog).getByRole('button', { name: '閉じる' }))
    const filters = gridRef.current!.getState().filters
    expect(filters.columnFilters.stock).toMatchSnapshot()
    expect(gridRef.current!.getRowCounts().shown).toBe(expected(createItems(300), filters))
  })

  it('表の 1 行目の ↑ では動かず、Tab 1 回でグリッドの外へ出る', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    const { container } = render(<InventoryGrid record={record} />)
    await user.click(cellOf(container, '1', 'price'))
    await user.keyboard('{ArrowUp}')
    const actives = record.filter((r) => r.type === 'active').map((r) => r.value)
    expect(actives).toEqual([[0, 'price']])
    expect(document.activeElement?.closest('.ssg-root')).toBeTruthy()
    screen.getByRole('textbox', { name: '前の入力欄' }).focus()
    await user.tab()
    expect(document.activeElement?.closest('.ssg-root')).toBeTruthy()
    const inGrid = document.activeElement
    await user.tab()
    // 上部バーのボタン・グローバルフィルターを通ってから外へ
    const trail = [inGrid?.className, document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.className]
    expect(trail).toMatchSnapshot()
  })

  it('セルを直すと onRowsChange の後に値が出る', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    const { container } = render(<InventoryGrid record={record} />)
    await user.dblClick(cellOf(container, '2', 'name'))
    const input = screen.getByRole('textbox', { name: '品名 を編集' })
    await user.clear(input)
    await user.type(input, 'テスト品{Enter}')
    expect(cellOf(container, '2', 'name').textContent).toBe('テスト品')
  })

  it('グローバルフィルターに打つと onFiltersChange', async () => {
    const user = userEvent.setup()
    const record: Recorded[] = []
    const gridRef = createRef<SpreadsheetGridHandle<Item>>()
    render(<InventoryGrid record={record} gridRef={gridRef} />)
    await user.type(screen.getByRole('textbox', { name: 'グローバルフィルター' }), 'ねじ')
    await waitFor(() => expect(gridRef.current!.getState().filters.globalText).toBe('ねじ'))
    expect(record.filter((r) => r.type === 'filters').map((r) => (r.value as GridFilterState).globalText)).toMatchSnapshot()
  })

  it('見出しの DOM(列のグループなし)が変わらない', () => {
    const record: Recorded[] = []
    const { container } = render(<InventoryGrid record={record} />)
    const header = container.querySelector('[role="grid"]')!.querySelectorAll('[role="row"]')
    expect([...header].slice(0, 2).map((r) => r.outerHTML.replace(/_r_[0-9a-z]+_|«r[0-9a-z]+»|:r[0-9a-z]+:/g, 'ID'))).toMatchSnapshot()
    expect(container.querySelector('[role="grid"]')!.getAttribute('aria-rowcount')).toMatchSnapshot()
  })

  it('serverSide の query(1.16 の形)', async () => {
    const user = userEvent.setup()
    const queries: unknown[] = []
    const gridRef = createRef<SpreadsheetGridHandle<Item>>()
    const { container } = render(<ServerGrid queries={queries} gridRef={gridRef} />)
    await waitFor(() => expect(centerRowKeys(container).length).toBeGreaterThan(0))
    act(() => gridRef.current!.applyState({ filters: ALL_KINDS, sort: [{ columnKey: 'price', direction: 'desc' }] }))
    await waitFor(() => expect(queries.length).toBeGreaterThan(1))
    const dialog = await openFilterFor(user, container, 'code')
    const input = within(dialog).getByRole('textbox', { name: '部分一致で絞り込み' })
    await user.clear(input)
    await user.type(input, 'P-001{Enter}')
    await waitFor(() => expect(JSON.stringify(queries.at(-1))).toContain('P-001'), { timeout: 3000 })
    expect(queries).toMatchSnapshot()
  })
})
