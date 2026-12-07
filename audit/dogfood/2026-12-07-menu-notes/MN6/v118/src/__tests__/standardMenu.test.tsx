// @vitest-environment jsdom
// 標準の右クリックの項目とメモのテスト(ドキュメント guides/testing・context-menu・cell-notes のとおりに書く)。
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import {
  SpreadsheetGrid,
  preloadGridPopups,
  type GridCellNote,
  type GridCellNoteChange,
  type GridColumn,
  type GridContextMenuItemName,
} from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; name: string; qty: number | null }
const columns: GridColumn<Row>[] = [
  { key: 'name', title: '品名', width: 160, editable: true, filterType: 'text' },
  { key: 'qty', title: '数量', width: 100, editable: true, editor: { type: 'number' }, filterType: 'number' },
]
const initialRows: Row[] = [
  { id: 1, name: 'ボールペン', qty: 10 },
  { id: 2, name: 'ノート', qty: 5 },
  { id: 3, name: '消しゴム', qty: null },
]
let nextId = 100

function Inventory(props: {
  onRows?: (rows: Row[]) => void
  onNotes?: (next: GridCellNote[], change: GridCellNoteChange) => void
  initialNotes?: GridCellNote[]
  items?: 'default' | 'mixed' | 'names'
}) {
  const [rows, setRows] = useState(initialRows)
  const [notes, setNotes] = useState<GridCellNote[]>(props.initialNotes ?? [])
  return (
    <SpreadsheetGrid<Row>
      rows={rows}
      onRowsChange={(next) => {
        props.onRows?.(next)
        setRows(next)
      }}
      columns={columns}
      rowKeyGetter={(row) => row.id}
      createRow={() => ({ id: (nextId += 1), name: '', qty: null })}
      enableContextMenu="standard"
      getContextMenuItems={
        props.items === 'mixed'
          ? (params) => [...(params.defaultItems ?? []), 'separator', { label: '行を複製', shortcut: 'Ctrl+D', onSelect: () => undefined }]
          : props.items === 'names'
            ? (): GridContextMenuItemName[] => ['copy', 'paste', 'separator', 'filterByValue', 'sortAscending', 'sortDescending']
            : undefined
      }
      cellNotes={notes}
      onCellNotesChange={(next, change) => {
        props.onNotes?.(next, change)
        setNotes(next)
      }}
    />
  )
}

const cellOf = (text: string) => screen.getByText(text).closest<HTMLElement>('[role="gridcell"]')!

beforeAll(async () => {
  installJsdomLayoutStubs()
  await preloadGridPopups()
})
afterEach(() => cleanup())

describe('右クリックの標準の項目', () => {
  it('セルを右クリックすると標準の項目が出て、コピーで値がクリップボードに入る', async () => {
    const user = userEvent.setup()
    render(<Inventory />)
    const cell = cellOf('ノート')
    await user.click(cell)
    await user.pointer({ keys: '[MouseRight]', target: cell })
    const menu = await screen.findByRole('menu')
    const names = within(menu).getAllByRole('menuitem').map((el) => el.textContent)
    expect(names.length).toBeGreaterThan(5)
    await user.click(within(menu).getByRole('menuitem', { name: 'コピー' }))
    expect(await navigator.clipboard.readText()).toBe('ノート')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('キーの表示は名前に入らず aria-keyshortcuts に入る', async () => {
    const user = userEvent.setup()
    render(<Inventory />)
    const cell = cellOf('ノート')
    await user.pointer({ keys: '[MouseRight]', target: cell })
    const copy = await screen.findByRole('menuitem', { name: 'コピー' })
    expect(copy.getAttribute('aria-keyshortcuts')).toBe('Control+C')
  })

  it('行を削除で onRowsChange にその行の無い配列が届き、Ctrl+Z で戻る', async () => {
    const user = userEvent.setup()
    const onRows = vi.fn()
    render(<Inventory onRows={onRows} />)
    const cell = cellOf('ノート')
    await user.click(cell)
    await user.pointer({ keys: '[MouseRight]', target: cell })
    await user.click(await screen.findByRole('menuitem', { name: '行を削除' }))
    expect(onRows).toHaveBeenCalledTimes(1)
    expect(onRows.mock.calls[0]![0].map((r: Row) => r.id)).toEqual([1, 3])
    expect(screen.queryByText('ノート')).toBeNull()
    await user.keyboard('{Control>}z{/Control}')
    expect(onRows.mock.calls.at(-1)![0].map((r: Row) => r.id)).toEqual([1, 2, 3])
  })

  it('上に行を挿入で createRow の行が対象の上に入る', async () => {
    const user = userEvent.setup()
    const onRows = vi.fn()
    render(<Inventory onRows={onRows} />)
    const cell = cellOf('ノート')
    await user.pointer({ keys: '[MouseRight]', target: cell })
    await user.click(await screen.findByRole('menuitem', { name: '上に行を挿入' }))
    const ids = onRows.mock.calls[0]![0].map((r: Row) => r.id)
    expect(ids[0]).toBe(1)
    expect(ids[1]).toBeGreaterThan(100)
    expect(ids.slice(2)).toEqual([2, 3])
  })

  it('貼り付けは navigator.clipboard.readText の文字を貼る', async () => {
    const user = userEvent.setup()
    const onRows = vi.fn()
    render(<Inventory onRows={onRows} />)
    await navigator.clipboard.writeText('万年筆\t7')
    const cell = cellOf('消しゴム')
    await user.click(cell)
    await user.pointer({ keys: '[MouseRight]', target: cell })
    await user.click(await screen.findByRole('menuitem', { name: '貼り付け' }))
    await waitFor(() => expect(onRows).toHaveBeenCalled())
    expect(onRows.mock.calls[0]![0][2]).toEqual({ id: 3, name: '万年筆', qty: 7 })
  })

  it('「値」で絞り込む', async () => {
    const user = userEvent.setup()
    render(<Inventory />)
    const cell = cellOf('ノート')
    await user.pointer({ keys: '[MouseRight]', target: cell })
    await user.click(await screen.findByRole('menuitem', { name: '「ノート」で絞り込む' }))
    expect(screen.queryByText('ボールペン')).toBeNull()
    expect(screen.getByText('ノート')).toBeTruthy()
  })

  it('Shift+F10 でアクティブセルのメニューが開き、↓ と Enter で押せる', async () => {
    const user = userEvent.setup()
    render(<Inventory />)
    await user.click(cellOf('ボールペン'))
    await user.keyboard('{Shift>}{F10}{/Shift}')
    const menu = await screen.findByRole('menu')
    expect(document.activeElement?.getAttribute('role')).toBe('menuitem')
    await user.keyboard('{ArrowDown}{Enter}') // 2 つ目 = コピー
    expect(await navigator.clipboard.readText()).toBe('ボールペン')
    expect(menu.isConnected).toBe(false)
  })

  it('自分の項目を defaultItems と混ぜられる', async () => {
    const user = userEvent.setup()
    render(<Inventory items="mixed" />)
    await user.pointer({ keys: '[MouseRight]', target: cellOf('ノート') })
    const dup = await screen.findByRole('menuitem', { name: '行を複製' })
    expect(dup.getAttribute('aria-keyshortcuts')).toBe('Control+D')
    expect(screen.getByRole('menuitem', { name: '切り取り' })).toBeTruthy()
  })

  it('名前だけの配列', async () => {
    const user = userEvent.setup()
    render(<Inventory items="names" />)
    await user.pointer({ keys: '[MouseRight]', target: cellOf('ノート') })
    await screen.findByRole('menu')
    const names = screen.getAllByRole('menuitem').map((el) => el.textContent)
    expect(names).toHaveLength(5)
    expect(screen.queryByRole('menuitem', { name: '切り取り' })).toBeNull()
  })
})

describe('画面で書けるメモ', () => {
  it('右クリックの「メモを追加」で書いて Ctrl+Enter で保存する', async () => {
    const user = userEvent.setup()
    const onNotes = vi.fn()
    render(<Inventory onNotes={onNotes} />)
    const cell = cellOf('ノート')
    await user.pointer({ keys: '[MouseRight]', target: cell })
    await user.click(await screen.findByRole('menuitem', { name: 'メモを追加' }))
    const dialog = await screen.findByRole('dialog')
    const textbox = within(dialog).getByRole('textbox')
    await waitFor(() => expect(document.activeElement).toBe(textbox))
    await user.type(textbox, '発注済み{Enter}来週入荷')
    await user.keyboard('{Control>}{Enter}{/Control}')
    expect(onNotes).toHaveBeenCalledTimes(1)
    const [next, change] = onNotes.mock.calls[0]!
    expect(next).toEqual([{ rowKey: 2, columnKey: 'name', text: '発注済み\n来週入荷' }])
    expect(change).toMatchObject({ type: 'add', rowKey: 2, columnKey: 'name', previous: null })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(cell.classList.contains('ssg-body-cell--has-note')).toBe(true)
  })

  it('Shift+F2 で開き、Esc では書かない', async () => {
    const user = userEvent.setup()
    const onNotes = vi.fn()
    render(<Inventory onNotes={onNotes} />)
    await user.click(cellOf('ボールペン'))
    await user.keyboard('{Shift>}{F2}{/Shift}')
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByRole('textbox'), 'あとで')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onNotes).not.toHaveBeenCalled()
  })

  it('読み取り専用のメモは「メモを見る」', async () => {
    const user = userEvent.setup()
    render(<Inventory initialNotes={[{ rowKey: 1, columnKey: 'name', text: 'システムのメモ', readOnly: true }]} />)
    await user.pointer({ keys: '[MouseRight]', target: cellOf('ボールペン') })
    await user.click(await screen.findByRole('menuitem', { name: 'メモを見る' }))
    const dialog = await screen.findByRole('dialog')
    expect((within(dialog).getByRole('textbox') as HTMLTextAreaElement).readOnly).toBe(true)
  })

  it('メモを削除', async () => {
    const user = userEvent.setup()
    const onNotes = vi.fn()
    render(<Inventory onNotes={onNotes} initialNotes={[{ rowKey: 1, columnKey: 'name', text: '古いメモ' }]} />)
    await user.pointer({ keys: '[MouseRight]', target: cellOf('ボールペン') })
    await user.click(await screen.findByRole('menuitem', { name: 'メモを削除' }))
    expect(onNotes.mock.calls[0]![1]).toMatchObject({ type: 'delete', note: null, previous: { text: '古いメモ' } })
  })
})
