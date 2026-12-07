// 打ちかけのまま欄を離れる(↓ / Tab / ほかの欄を押す / 表を押す / グリッドの外を押す / ページの入力欄へ)
const L = require('./lib.cjs')
async function fieldText(page, key) {
  return page.evaluate((key) => {
    const e = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"]`)
    const s = e.querySelector('.ssg-header-filter-summary')
    const i = e.querySelector('input.ssg-header-filter-input')
    const face = e.querySelector('.ssg-header-filter-operator-face')?.textContent
    return s ? '[' + s.textContent + ']' : (face ? face + ' ' : '') + '「' + (i ? i.value : '') + '」' + (i?.getAttribute('aria-invalid') ? ' INVALID' : '')
  }, key)
}
async function reset(page) {
  await page.evaluate(() => window.__hf4.gridRef.current.applyState({ filters: { globalText: '', columnFilters: {} } }))
  await L.settle(page, 900)
}
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  const cases = [
    ['↓ を押す', async () => page.keyboard.press('ArrowDown')],
    ['Tab を押す', async () => page.keyboard.press('Tab')],
    ['Shift+Tab を押す', async () => page.keyboard.press('Shift+Tab')],
    ['ほかの欄を押す', async () => L.cellInput(page, 'email').click()],
    ['表のセルを押す', async () => page.locator('[role="gridcell"]').nth(30).click()],
    ['グリッドの外(サイドの余白)を押す', async () => page.mouse.click(1400, 700)],
    ['ページの入力欄を押す', async () => page.locator('[data-testid="outside-input"]').click()],
    ['列見出しを押す(並べ替え)', async () => page.locator('[role="columnheader"]', { hasText: '注文回数' }).first().click()],
  ]
  for (const [label, act] of cases) {
    await reset(page)
    const f0 = await page.evaluate(() => window.__hf4.filterLog.length)
    const r0 = await L.reqCount(page)
    await L.cellInput(page, 'name').click()
    await page.keyboard.type('山本')
    const t = await page.evaluate(() => performance.now())
    await act()
    await L.settle(page, 1200)
    const res = await page.evaluate(([f0, r0, t]) => ({
      f: window.__hf4.filterLog.slice(f0).map((x) => Math.round(x.at - t) + 'ms ' + JSON.stringify(x.filters.columnFilters.name ?? null) + (x.filters.sort ? '' : '')),
      r: window.__hf4.requestLog.slice(r0).map((x) => x.status + ' ' + JSON.stringify(x.query)),
    }), [f0, r0, t])
    console.log(`${label}: field ${await fieldText(page, 'name')} focus ${await L.focusDesc(page)} bar ${await L.barCell(page)}`)
    console.log('   filters', res.f.join(' | '))
    console.log('   reqs', res.r.join(' | '))
  }
  // 数の欄: 条件のボタンが「=」のまま >3000000 を打つ → Enter → 見た目 → 離れる
  await reset(page)
  await L.cellInput(page, 'sales').click()
  await page.keyboard.type('>3000000')
  await page.keyboard.press('Enter')
  await L.settle(page, 900)
  console.log('sales 「>3000000」 Enter (focus): ', await fieldText(page, 'sales'), JSON.stringify((await L.state(page)).filters.columnFilters.sales))
  await page.screenshot({ path: '../shots/t01-sales-typed-op.png', clip: { x: 0, y: 190, width: 1240, height: 100 } })
  await page.mouse.click(1400, 700)
  await L.sleep(300)
  console.log('  after leaving: ', await fieldText(page, 'sales'))
  // 範囲に切り替えて 12/1 → 読めない → 離れる
  await reset(page)
  await L.hfCell(page, 'lastOrder').locator('select.ssg-header-filter-operator-select').selectOption('onOrAfter')
  await L.cellInput(page, 'lastOrder').click()
  await page.keyboard.type('12/1')
  await page.keyboard.press('Enter')
  await L.settle(page, 900)
  await L.hfCell(page, 'lastOrder').locator('select.ssg-header-filter-operator-select').selectOption('range')
  await L.sleep(300)
  const tipInfo = await page.evaluate(() => {
    const i = document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="lastOrder"] input')
    return { invalid: i.getAttribute('aria-invalid'), cls: i.className, tip: i.getAttribute('data-ssg-tooltip'), title: i.title, desc: i.getAttribute('aria-describedby'), errmsg: i.getAttribute('aria-errormessage') }
  })
  console.log('range + 12/1:', await fieldText(page, 'lastOrder'), JSON.stringify(tipInfo), JSON.stringify((await L.state(page)).filters.columnFilters.lastOrder))
  const box = await L.cellInput(page, 'lastOrder').boundingBox()
  await page.mouse.move(box.x + 20, box.y + 8)
  await L.sleep(1000)
  const tips = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip--visible')].map((e) => e.textContent))
  console.log('  tooltip on hover:', tips)
  await page.screenshot({ path: '../shots/t01-invalid-range.png', clip: { x: 0, y: 120, width: 1240, height: 200 } })
  await page.mouse.click(1400, 700)
  await L.sleep(300)
  console.log('  after leaving:', await fieldText(page, 'lastOrder'), JSON.stringify((await L.state(page)).filters.columnFilters.lastOrder))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
