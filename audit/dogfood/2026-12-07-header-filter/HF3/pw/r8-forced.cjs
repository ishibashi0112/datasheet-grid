// forcedColors: 'active' で欄の枠・フォーカス・読めない式・要約が見えるか
const { open, filterInput } = require('./common.cjs')
const q = process.argv[2] || '?operators'
const tag = process.argv[3] || 'forced'
;(async () => {
  const { browser, page, logs } = await open(q, { dsf: 2, context: { forcedColors: process.argv[4] === 'none' ? 'none' : 'active', colorScheme: process.argv[5] || 'light' } })
  await page.evaluate(() => window.__app.grid().applyState({ filters: { globalText: '', columnFilters: { amount: { kind: 'number', raw: '1000 未満', parsed: { mode: 'comparison', operator: '<', value: 1000 }, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 500000 } } }, dept: { kind: 'set', values: ['営業部'] } } } }))
  await page.waitForTimeout(400)
  const clip = { x: 0, y: 95, width: 1150, height: 140 }
  await page.mouse.move(1390, 890)
  await page.screenshot({ path: `../shots/r8-${tag}-1-static.png`, clip })
  // キーボードで欄へ(マウスを使わない)
  await page.locator('.ssg-body-cell[data-ssg-col-key=memo]').first().click()
  await page.mouse.move(1390, 890)
  await page.keyboard.press('ArrowUp')
  await page.waitForTimeout(200)
  await page.screenshot({ path: `../shots/r8-${tag}-2-focus-input.png`, clip })
  await page.keyboard.press('ArrowRight') // in-field caret
  await page.keyboard.press('Tab') // amount summary
  await page.waitForTimeout(200)
  await page.screenshot({ path: `../shots/r8-${tag}-3-focus-summary.png`, clip })
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab') // dept choice? id/date/dept
  await page.waitForTimeout(200)
  await page.screenshot({ path: `../shots/r8-${tag}-4-focus-choice.png`, clip })
  // 読めない式
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab') // memo
  await page.keyboard.press('Tab') // amount summary
  await page.keyboard.press('Tab') // owner
  await page.keyboard.type('x')
  const owner = await filterInput(page, 'owner')
  await page.keyboard.press('Escape')
  // amount に数の式を打つには × で外す必要 → owner でなく date に
  await page.locator('.ssg-body-cell[data-ssg-col-key=date]').first().click()
  await page.mouse.move(1390, 890)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.type('>12/1')
  await page.waitForTimeout(400)
  await page.screenshot({ path: `../shots/r8-${tag}-5-invalid.png`, clip })
  console.log(await page.evaluate(() => { const i = document.querySelector('[data-ssg-header-filter-key=date] input'); const cs = getComputedStyle(i); return { outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, border: cs.borderStyle + ' ' + cs.borderWidth + ' ' + cs.borderColor, boxShadow: cs.boxShadow } }))
  console.log('console:', logs.join(' | ') || '(なし)')
  await browser.close()
})()
