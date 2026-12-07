const L = require('./lib.cjs')
async function fields(page) {
  return page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]')].map((e) => {
    const s = e.querySelector('.ssg-header-filter-summary')
    const i = e.querySelector('input.ssg-header-filter-input')
    const face = e.querySelector('.ssg-header-filter-operator-face')?.textContent
    const v = s ? '[' + s.textContent + ']' : (face ? face + ' ' : '') + (i ? i.value : '')
    const empty = !i?.value && (!s || s.textContent === 'すべて') && !['空白', '空白でない'].includes(face)
    return empty ? null : e.getAttribute('data-ssg-header-filter-key') + ':' + v
  }).filter(Boolean).join(' | '))
}
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await page.evaluate(() => localStorage.clear())
  await L.settle(page)
  // 普段の流れ: 名前に「山田」、都道府県を東京都に、売上の降順、メールは空白、表示を保存
  await L.cellInput(page, 'name').click(); await page.keyboard.type('山田'); await page.keyboard.press('Enter')
  await L.hfCell(page, 'prefecture').locator('.ssg-header-filter-summary').click()
  const pop = page.locator('.ssg-filter-popover'); await pop.waitFor()
  await pop.getByText('（すべて選択）').click()
  await pop.getByText('東京都', { exact: true }).click()
  await pop.getByRole('button', { name: '閉じる' }).click()
  await L.hfCell(page, 'email').locator('select').selectOption('blank')
  await page.evaluate(() => window.__hf4.gridRef.current.applyState({ sort: [{ columnKey: 'sales', direction: 'desc' }] }))
  await L.settle(page, 1200)
  const before = { fields: await fields(page), sql: (await L.lastOk(page)).sql, total: (await L.lastOk(page)).total, state: JSON.stringify((await L.state(page)).filters) }
  console.log('1. before save:', before.fields, '|', before.sql.split('\n').slice(1).join(' '), before.total)
  await page.locator('[data-testid="save-view"]').click()
  // 再読み込み → 呼び出す
  await page.reload()
  await page.waitForSelector('.ssg-header-filter-row')
  await L.settle(page, 1200)
  const r0 = await L.reqCount(page)
  await page.locator('[data-testid="load-view"]').click()
  await L.settle(page, 1500)
  const after = { fields: await fields(page), sql: (await L.lastOk(page)).sql, total: (await L.lastOk(page)).total, state: JSON.stringify((await L.state(page)).filters) }
  console.log('   after reload+load:', after.fields, '| same SQL', after.sql === before.sql, 'same total', after.total === before.total, 'same filters', after.state === before.state, 'requests', (await L.reqCount(page)) - r0)
  // 6. 欄にフォーカスがあるが打ちかけが無いときに applyState
  await L.cellInput(page, 'kana').click()
  await page.evaluate(() => window.__hf4.gridRef.current.applyState({ filters: { globalText: '', columnFilters: { kana: { kind: 'text', value: 'サトウ' } } } }))
  await L.sleep(300)
  console.log('6. focused (no typing) + applyState kana=サトウ: field', JSON.stringify(await L.cellInput(page, 'kana').inputValue()), 'focus', await L.focusDesc(page))
  // 7. 打ちかけ → applyState 同じ列 → Esc
  await page.keyboard.type('ヤ')
  await page.evaluate(() => window.__hf4.gridRef.current.applyState({ filters: { globalText: '', columnFilters: { kana: { kind: 'text', value: 'スズキ' } } } }))
  await L.sleep(50)
  console.log('7. typing "サトウヤ" then applyState kana=スズキ: field', JSON.stringify(await L.cellInput(page, 'kana').inputValue()), 'state', JSON.stringify((await L.state(page)).filters.columnFilters.kana))
  await page.keyboard.press('Escape')
  await L.settle(page, 1200)
  console.log('   Esc: field', JSON.stringify(await L.cellInput(page, 'kana').inputValue()), 'state', JSON.stringify((await L.state(page)).filters.columnFilters.kana), 'SQL', (await L.lastOk(page)).sql.split('\n').slice(1).join(' '))
  // 8. 打ちかけ → applyState 同じ列 → 待つ(300ms)
  await L.cellInput(page, 'kana').click()
  await page.keyboard.press('End')
  await page.keyboard.type('X')
  await page.evaluate(() => window.__hf4.gridRef.current.applyState({ filters: { globalText: '', columnFilters: { kana: { kind: 'text', value: 'タナカ' } } } }))
  await L.settle(page, 1200)
  console.log('8. typing "スズキX" then applyState kana=タナカ, wait: field', JSON.stringify(await L.cellInput(page, 'kana').inputValue()), 'state', JSON.stringify((await L.state(page)).filters.columnFilters.kana), 'SQL', (await L.lastOk(page)).sql.split('\n').slice(1).join(' '))
  // 11. 狭い幅で Tab で右の欄へ → 見えるところへ流れるか
  await page.setViewportSize({ width: 900, height: 800 })
  await L.sleep(500)
  await L.cellInput(page, 'code').click()
  for (const k of ['name', 'kana', 'prefecture', 'city', 'rank', 'sales', 'orderCount', 'lastOrder', 'registeredAt', 'email', 'owner']) {
    await page.keyboard.press('Tab')
    await L.sleep(120)
    const vis = await page.evaluate((k) => {
      const cell = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`)
      const grid = document.querySelector('.ssg-root').getBoundingClientRect()
      const r = cell.getBoundingClientRect()
      const hdr = document.querySelector(`[role="columnheader"][data-ssg-col-key="${k}"]`)?.getBoundingClientRect()
      return { left: Math.round(r.left), right: Math.round(r.right), gridRight: Math.round(grid.right), hdrLeft: hdr ? Math.round(hdr.left) : null, focused: cell.contains(document.activeElement) }
    }, k)
    console.log(`11. Tab → ${k}: focused ${vis.focused} cell [${vis.left},${vis.right}] gridRight ${vis.gridRight} header.left ${vis.hdrLeft} ${vis.right > vis.gridRight + 1 || vis.left < 0 ? 'OUT OF VIEW' : ''} ${vis.hdrLeft !== null && vis.hdrLeft !== vis.left ? 'MISALIGNED' : ''}`)
  }
  await page.screenshot({ path: '../shots/t09-narrow-tab.png' })
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
