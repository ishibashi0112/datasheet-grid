// @vitest-environment jsdom
// 1.17.0 までの書き方のアプリ(App)のテスト。1.17.0 と 1.18.0 の候補の両方で同じ結果になるか比べる。
import { afterEach, beforeAll, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { installJsdomLayoutStubs } from '@ishibashi0112/spreadsheet-grid/testing'
import { preloadGridPopups } from '@ishibashi0112/spreadsheet-grid'
import { App } from '../App'

const out: Record<string, unknown> = {}
beforeAll(async () => { installJsdomLayoutStubs({ width: 1400, height: 700 }); await preloadGridPopups() })
afterEach(() => cleanup())
const cellOf = (rowKey: number, col: string) =>
  document.querySelector<HTMLElement>(`[data-pane][data-row-key="${rowKey}"] [data-ssg-col-key="${col}"]`)!
const menuShape = (menu: HTMLElement) =>
  [...menu.querySelectorAll('[role^="menuitem"], [role="separator"], .ssg-menu-section-label')].map((el) => el.outerHTML.replace(/ id="[^"]*"/g, ''))

it('セルの右クリック・キー・行番号・取り消しの項目', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(cellOf(3, 'applicant'))
  await user.pointer({ keys: '[MouseRight]', target: cellOf(3, 'dept') })
  const menu = await screen.findByRole('menu', { name: 'セルのメニュー' })
  out.cellMenu = menuShape(menu)
  await user.click(within(menu).getByRole('menuitem', { name: /値をコピー/ }))
  out.clip1 = await navigator.clipboard.readText()
  await user.click(cellOf(4, 'category'))
  await user.keyboard('{Shift>}{F10}{/Shift}')
  out.shiftF10Active = document.activeElement?.textContent
  await user.keyboard('{ArrowDown}{ArrowDown}{End}{Escape}')
  out.afterEsc = document.activeElement?.className
  await user.pointer({ keys: '[MouseRight]', target: document.querySelector<HTMLElement>('[data-pane="left"][data-row-key="5"] [role="rowheader"]')! })
  const rowMenu = await screen.findByRole('menu', { name: '行のメニュー' })
  out.rowMenu = menuShape(rowMenu)
  await user.keyboard('{Escape}')
  await user.click(cellOf(6, 'applicant'))
  await user.keyboard('X{Enter}')
  await user.pointer({ keys: '[MouseRight]', target: cellOf(6, 'applicant') })
  const m2 = await screen.findByRole('menu')
  out.revertMenu = menuShape(m2)
  await user.keyboard('{Escape}')
  await user.click(cellOf(7, 'dept'))
  await user.keyboard('{Shift>}{ArrowDown}{/Shift}{Control>}c{/Control}')
  out.clip2 = await navigator.clipboard.readText()
  await user.keyboard('{Shift>}{F2}{/Shift}')
  out.shiftF2Active = (document.activeElement as HTMLElement | null)?.getAttribute('aria-label')
  await user.keyboard('{Escape}')
  await user.pointer({ keys: '[MouseRight]', target: cellOf(2, 'memo') })
  out.memoMenu = screen.queryByRole('menu') ? 'menu' : 'none'
  console.log('LEGACY_OUT ' + JSON.stringify(out))
  expect(out.memoMenu).toBe('none')
})
