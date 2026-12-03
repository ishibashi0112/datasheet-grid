// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { useRef, useState } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SpreadsheetGrid, type GridColumn, type SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'

type Row = { id: number; name: string; city: string; qty: number }
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '取引先', width: 160 },
  { key: 'city', title: '都市', width: 120, editor: { type: 'select', options: [{ value: 'tokyo', label: '東京' }, { value: 'osaka', label: '大阪' }] }, valueFormatter: ({ value }) => (value === 'tokyo' ? '東京' : value === 'osaka' ? '大阪' : String(value ?? '')) },
  { key: 'qty', title: '数量', width: 80, editor: { type: 'number' } },
]
const initial: Row[] = [
  { id: 1, name: '(株)東京商事', city: 'tokyo', qty: 1 },
  { id: 2, name: '大阪物産(株)', city: 'osaka', qty: 2 },
  { id: 3, name: '(株)名古屋工業', city: 'tokyo', qty: 3 },
]

let handle: SpreadsheetGridHandle<Row> | null = null
const onRows = vi.fn()

function Fixture(props: { copyFormat?: 'rich' | 'text'; copyHeaders?: boolean }) {
  const ref = useRef<SpreadsheetGridHandle<Row>>(null)
  const [rows, setRows] = useState(initial)
  return (
    <>
      <button onClick={() => (handle = ref.current)}>ハンドル</button>
      <SpreadsheetGrid
        ref={ref}
        rows={rows}
        onRowsChange={(next) => {
          onRows(next)
          setRows(next)
        }}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        find={{ replace: true }}
        copyFormat={props.copyFormat}
        copyHeaders={props.copyHeaders}
      />
    </>
  )
}

beforeAll(() => {
  installJsdomLayoutStubs()
})
afterEach(() => {
  cleanup()
  onRows.mockClear()
  handle = null
})

const cellOf = (container: HTMLElement, rowKey: number, colKey: string) =>
  container.querySelector<HTMLElement>(`[data-pane="center"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)!

describe('置換', () => {
  it('Ctrl+H → 打つ → すべて置換', async () => {
    const user = userEvent.setup()
    const { container } = render(<Fixture />)
    await user.click(cellOf(container, 1, 'name'))
    await user.keyboard('{Control>}h{/Control}')
    const query = screen.getByRole('textbox', { name: '検索文字列' })
    expect(document.activeElement).toBe(query)
    await user.type(query, '(株)')
    await user.type(screen.getByRole('textbox', { name: '置換後の文字' }), '株式会社')
    await user.click(screen.getByRole('button', { name: 'すべて置換' }))
    await waitFor(() => expect(onRows).toHaveBeenCalledTimes(1))
    expect(onRows.mock.calls[0][0].map((r: Row) => r.name)).toEqual(['株式会社東京商事', '大阪物産株式会社', '株式会社名古屋工業'])
    await waitFor(() => expect(screen.getByText('3 件を置換しました')).toBeTruthy())
  })

  it('置換後の欄の Enter で 1 件ずつ', async () => {
    const user = userEvent.setup()
    const { container } = render(<Fixture />)
    await user.click(cellOf(container, 1, 'name'))
    await user.keyboard('{Control>}h{/Control}')
    await user.type(screen.getByRole('textbox', { name: '検索文字列' }), '(株)')
    await user.type(screen.getByRole('textbox', { name: '置換後の文字' }), '株式会社{Enter}')
    await waitFor(() => expect(onRows).toHaveBeenCalledTimes(1))
    expect(onRows.mock.calls[0][0][0].name).toBe('株式会社東京商事')
    expect(onRows.mock.calls[0][0][1].name).toBe('大阪物産(株)')
  })

  it('select の列は名前で置換して値を書く', async () => {
    const user = userEvent.setup()
    render(<Fixture />)
    await user.click(screen.getByRole('button', { name: 'ハンドル' }))
    act(() => handle!.openFind({ query: '東京', replace: true }))
    const result = await act(() => handle!.replaceAll('大阪'))
    expect(result).toEqual({ replaced: 1 + 2, skipped: 0 })
    const last = onRows.mock.calls.at(-1)![0] as Row[]
    expect(last.map((r) => r.city)).toEqual(['osaka', 'osaka', 'osaka'])
    expect(last[0].name).toBe('(株)大阪商事')
  })

  it('数値の列は飛ばす', async () => {
    const user = userEvent.setup()
    render(<Fixture />)
    await user.click(screen.getByRole('button', { name: 'ハンドル' }))
    act(() => handle!.openFind({ query: '2', replace: true }))
    const result = await act(() => handle!.replaceAll('9'))
    expect(result).toEqual({ replaced: 0, skipped: 1 })
  })
})

describe('書式つきのコピー', () => {
  it('copyFormat="rich" の Ctrl+C(jsdom)', async () => {
    const user = userEvent.setup()
    const { container } = render(<Fixture copyFormat="rich" copyHeaders />)
    const write = vi.spyOn(navigator.clipboard, 'write')
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(cellOf(container, 1, 'name'))
    await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}')
    await user.keyboard('{Control>}c{/Control}')
    await waitFor(() => expect(write.mock.calls.length + writeText.mock.calls.length).toBeGreaterThan(0))
    console.log('write', write.mock.calls.length, 'writeText', writeText.mock.calls.length, 'ClipboardItem' in globalThis)
    expect(await navigator.clipboard.readText()).toBe('取引先\t都市\n(株)東京商事\ttokyo\n大阪物産(株)\tosaka')
    const items = await navigator.clipboard.read()
    const types = items.flatMap((i) => [...i.types])
    console.log('types', types)
    if (types.includes('text/html')) {
      const html = await (await items[0].getType('text/html')).text()
      expect(html).toContain('<table')
      expect(html).toContain('東京')
    }
  })
})

describe('書式つきのコピー(ClipboardItem を足す)', () => {
  it('ClipboardItem があれば text/html も書く', async () => {
    class FakeClipboardItem {
      types: string[]
      constructor(private data: Record<string, Blob | string | Promise<Blob | string>>) {
        this.types = Object.keys(data)
      }
      async getType(type: string) {
        const v = await this.data[type]
        return typeof v === 'string' ? new Blob([v], { type }) : v
      }
    }
    vi.stubGlobal('ClipboardItem', FakeClipboardItem)
    try {
      const user = userEvent.setup()
      const { container } = render(<Fixture copyFormat="rich" copyHeaders />)
      const write = vi.spyOn(navigator.clipboard, 'write')
      await user.click(cellOf(container, 1, 'name'))
      await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}')
      await user.keyboard('{Control>}c{/Control}')
      await waitFor(() => expect(write).toHaveBeenCalled())
      const items = write.mock.calls[0][0] as unknown as FakeClipboardItem[]
      console.log('types', items[0].types)
      const html = await (await items[0].getType('text/html')).text()
      console.log(html.slice(0, 300))
      expect(html).toContain('<table')
      expect(html).toContain('東京')
      // user-event の stub から読めるか
      const read = await navigator.clipboard.read().catch((e) => String(e))
      console.log('read', Array.isArray(read) ? read.flatMap((i) => [...i.types]) : read)
      console.log('readText', JSON.stringify(await navigator.clipboard.readText().catch((e) => String(e))))
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
