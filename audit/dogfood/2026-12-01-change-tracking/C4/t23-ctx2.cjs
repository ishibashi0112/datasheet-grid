const { open, clickCell, cellBox, typeInCell } = require('./helpers.cjs')
;(async () => {
  const { browser, page } = await open({ query: '?fail=0' })
  const items = () => page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((e) => e.textContent).filter((t) => t.includes('取り消す')))
  const rc = async (k, c) => { const b = await cellBox(page, k, c); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' }); await page.waitForTimeout(300); const r = await items(); await page.keyboard.press('Escape'); return r }
  await typeInCell(page, 'INS-0003', 'pressure', '301')
  // range INS-0002..INS-0004 pressure; only INS-0003 unsaved
  await clickCell(page, 'INS-0002', 'pressure'); await clickCell(page, 'INS-0004', 'pressure', { modifiers: ['Shift'] })
  console.log('range has only clicked cell unsaved:', await rc('INS-0003', 'pressure'))
  console.log('range, click saved cell in range:', await rc('INS-0002', 'pressure'))
  // range including 2 unsaved in same row
  await typeInCell(page, 'INS-0003', 'vibration', '1')
  await clickCell(page, 'INS-0003', 'pressure'); await clickCell(page, 'INS-0003', 'vibration', { modifiers: ['Shift'] })
  console.log('range = the 2 unsaved cells of one row:', await rc('INS-0003', 'pressure'))
  // row header right-click with rows selected
  const h2 = await page.locator('main .ssg-body-row[data-row-key="INS-0002"] .ssg-row-header-cell').boundingBox()
  const h4 = await page.locator('main .ssg-body-row[data-row-key="INS-0004"] .ssg-row-header-cell').boundingBox()
  await page.mouse.click(h2.x + 10, h2.y + 10); await page.keyboard.down('Shift'); await page.mouse.click(h4.x + 10, h4.y + 10); await page.keyboard.up('Shift')
  const h3 = await page.locator('main .ssg-body-row[data-row-key="INS-0003"] .ssg-row-header-cell').boundingBox()
  await page.mouse.click(h3.x + 10, h3.y + 10, { button: 'right' }); await page.waitForTimeout(300)
  console.log('row header rc with rows 2-4 selected:', await items())
  await browser.close()
})()
