// @vitest-environment jsdom
// 幅を書かない 1 列の表を jsdom で描いたときの React の警告(1.17.0 と比べる)。
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { SpreadsheetGrid, preloadGridPopups, type GridColumn } from '@ishibashi0112/spreadsheet-grid'

type Row = { id: number; name: string }
const columns: GridColumn<Row>[] = [{ key: 'name', title: '品名', width: 160, editable: true }]
const rows: Row[] = [{ id: 1, name: 'ボールペン' }, { id: 2, name: 'ノート' }]
beforeAll(async () => { installJsdomLayoutStubs(); await preloadGridPopups() })
afterEach(() => cleanup())

for (const variant of ['plain', 'menu-true', 'click']) {
  it(`幅の警告 ${variant}`, async () => {
    const errors: string[] = []
    const spy = vi.spyOn(console, 'error').mockImplementation((...args) => { errors.push(args.map(String).join(' ')) })
    render(
      <SpreadsheetGrid<Row>
        rows={rows}
        columns={columns}
        rowKeyGetter={(r) => r.id}
        enableContextMenu={variant !== 'plain'}
        getContextMenuItems={() => [{ label: 'コピー', onSelect: () => undefined }]}
      />,
    )
    if (variant === 'menu-true') fireEvent.contextMenu(screen.getByText('ノート'), { clientX: 10, clientY: 10 })
    if (variant === 'click') { const user = userEvent.setup(); await user.click(screen.getByText('ノート')); await user.keyboard('{Shift>}{F2}{/Shift}') }
    await new Promise((r) => setTimeout(r, 50))
    spy.mockRestore()
    console.log(variant, JSON.stringify(errors.map((e) => e.slice(0, 120))))
    expect(true).toBe(true)
  })
}
