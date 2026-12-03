// @vitest-environment jsdom
import { afterEach, beforeAll, expect, it } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { GroupGrid, LabelGrid, TreeGrid } from './OtherGrids'

beforeAll(() => {
  installJsdomLayoutStubs()
})
afterEach(() => cleanup())

const cellOf = (container: HTMLElement, rowKey: string, colKey: string) =>
  container.querySelector<HTMLElement>(`[data-pane="center"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)!

it('ツリー: 親の行の予算は子の合計でコピーされる', async () => {
  const user = userEvent.setup()
  const { container } = render(<TreeGrid />)
  await user.click(cellOf(container, 'hq-1', 'budget'))
  await user.keyboard('{Control>}c{/Control}')
  // hq-1 の子は 1..3 = 1,012,345 + 1,024,690 + 1,037,035
  expect(await navigator.clipboard.readText()).toBe(String(1_012_345 + 1_024_690 + 1_037_035))
})

it('ツリー: 閉じた中の行にも当たり、移ると親を開く', async () => {
  const user = userEvent.setup()
  const { container } = render(<TreeGrid />)
  await user.click(cellOf(container, 'hq', 'name'))
  await user.keyboard('{Control>}f{/Control}')
  await user.type(screen.getByRole('textbox', { name: '検索文字列' }), 'チームA')
  // defaultOpenDepth: 1 なので 3 段目(チーム)は閉じているが、検索は当たる
  await waitFor(() => expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('1 / 12'))
  await waitFor(() => expect(container.querySelector('[data-pane="center"][data-row-key="hq-1-1"]')).not.toBeNull())
})

it('ラベル行: ラベルの文字は検索しない・コピーはデータ行だけ', async () => {
  const user = userEvent.setup()
  const { container } = render(<LabelGrid />)
  await user.click(cellOf(container, 'q1', 'name'))
  await user.keyboard('{Control>}f{/Control}')
  await user.type(screen.getByRole('textbox', { name: '検索文字列' }), '第1章')
  await waitFor(() => expect(container.querySelector('.ssg-find-bar-count')?.textContent).toBe('0 件'))
  await user.keyboard('{Escape}')
  await user.click(cellOf(container, 'q3', 'name'))
  await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')
  await user.keyboard('{Control>}c{/Control}')
  // 矢印はラベル行を飛ばすので 3 つのデータ行
  expect(await navigator.clipboard.readText()).toBe('東京本社 空調\n大阪支店 内装\n大阪支店 配線')
})

it('行グループ: グループ行はコピーしない', async () => {
  const user = userEvent.setup()
  const { container } = render(<GroupGrid />)
  const first = container.querySelector<HTMLElement>('[data-pane="center"].ssg-body-row:not(.ssg-group-row) [data-ssg-col-key="product"]')
  expect(first).not.toBeNull()
  await user.click(first!)
  await user.keyboard('{Control>}c{/Control}')
  expect((await navigator.clipboard.readText()).length).toBeGreaterThan(0)
})
