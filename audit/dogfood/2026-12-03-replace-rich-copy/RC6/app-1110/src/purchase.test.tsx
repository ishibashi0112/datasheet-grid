// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { PurchaseGrid } from './PurchaseGrid'

beforeAll(() => {
  installJsdomLayoutStubs()
})

afterEach(() => {
  cleanup()
})

const cellOf = (container: HTMLElement, rowKey: string, colKey: string) =>
  container.querySelector<HTMLElement>(`[data-pane="center"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)!

describe('発注明細のコピーと貼り付け', () => {
  it('範囲を Ctrl+C で TSV にする(writeText だけ)', async () => {
    const user = userEvent.setup()
    const { container } = render(<PurchaseGrid />)
    const write = vi.spyOn(navigator.clipboard, 'write')
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(cellOf(container, 'L0002', 'item'))
    await user.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}')
    await user.keyboard('{Control>}c{/Control}')
    expect(await navigator.clipboard.readText()).toBe('システム保守\t月額\tD04')
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(write).not.toHaveBeenCalled()
  })

  it('2 行 × 2 列のコピー(数値と金額の計算列)', async () => {
    const user = userEvent.setup()
    const { container } = render(<PurchaseGrid />)
    await user.click(cellOf(container, 'L0002', 'qty'))
    await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{ArrowRight}{/Shift}')
    await user.keyboard('{Control>}c{/Control}')
    expect(await navigator.clipboard.readText()).toBe('16\t1600\t25600\n6\t6600\t39600')
  })

  it('貼り付けで値が変わり、未保存に数える', async () => {
    const user = userEvent.setup()
    const { container } = render(<PurchaseGrid />)
    await user.click(cellOf(container, 'L0002', 'note'))
    await user.paste('東京本社へ納品\n至急')
    expect(cellOf(container, 'L0002', 'note').textContent).toBe('東京本社へ納品')
    expect(cellOf(container, 'L0003', 'note').textContent).toBe('至急')
    await waitFor(() => expect(screen.getByTestId('unsaved').textContent).toContain('未保存 2 行・2 セル'))
  })

  it('発注済の行(L0001)には貼り付けない', async () => {
    const user = userEvent.setup()
    const { container } = render(<PurchaseGrid />)
    await user.click(cellOf(container, 'L0001', 'note'))
    await user.paste('書き換え')
    expect(cellOf(container, 'L0001', 'note').textContent).toBe('大阪支店へ納品')
  })
})

describe('発注明細の検索', () => {
  it('Ctrl+F で開いて当たりに印', async () => {
    const user = userEvent.setup()
    const { container } = render(<PurchaseGrid />)
    await user.click(cellOf(container, 'L0002', 'item'))
    await user.keyboard('{Control>}f{/Control}')
    const input = screen.getByRole('textbox', { name: '検索文字列' })
    expect(input).toHaveProperty('ownerDocument', document)
    expect(document.activeElement).toBe(input)
    await user.type(input, '大阪支店')
    await waitFor(() => expect(container.querySelectorAll('.ssg-find-mark').length).toBeGreaterThan(0))
    await waitFor(() => expect(container.querySelector('.ssg-find-bar-count')?.textContent).toMatch(/\d+ \/ \d+/))
    await user.keyboard('{Escape}')
    expect(container.querySelector('.ssg-find-bar')).toBeNull()
  })

  it('置換を書いていない表では Ctrl+H を横取りしない', async () => {
    const user = userEvent.setup()
    const { container } = render(<PurchaseGrid />)
    let prevented: boolean | null = null
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'h' && event.ctrlKey) prevented = event.defaultPrevented
    }
    window.addEventListener('keydown', onKey)
    await user.click(cellOf(container, 'L0002', 'item'))
    await user.keyboard('{Control>}h{/Control}')
    window.removeEventListener('keydown', onKey)
    expect(prevented).toBe(false)
    expect(container.querySelector('.ssg-find-bar')).toBeNull()
  })
})
