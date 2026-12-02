// 打ちかけで外を押したとき(グリッドの外 / 中の別のセル)
const { open, selectCell, rowById } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/' })
  const k = page.keyboard
  const cases = [['S0006', '1130', 'time'], ['S0005', '1231', 'date calendar'], ['S0007', '12/31 23:00', 'datetime'], ['S0001', 'xyz', 'text'], ['S0002', '77', 'number']]
  for (const target of ['outside', 'other-cell']) {
    for (const [id, text, label] of cases) {
      await selectCell(page, id, 'value'); const before = (await rowById(page, id)).value
      await k.type(text); await page.waitForTimeout(150)
      if (target === 'outside') await page.click('.ssg-bar-input') // グローバルフィルターの入力欄
      else await page.locator('[role=row][aria-rowindex="25"] [role=gridcell]').nth(1).click()
      await page.waitForTimeout(250)
      console.log(`${target} ${label}: ${JSON.stringify(before)} → ${JSON.stringify((await rowById(page, id)).value)}`)
      await page.evaluate(() => window.__grid.current.focus()); await k.press('Escape')
    }
  }
  // multi: 印を付けて外を押す
  await selectCell(page, 'S0004', 'value'); await k.press('Enter'); await page.waitForTimeout(200); await k.press('ArrowDown'); await k.press('Space')
  await page.click('.ssg-bar-input'); await page.waitForTimeout(250)
  console.log('outside multi →', JSON.stringify((await rowById(page, 'S0004')).value))
  await browser.close()
})()
