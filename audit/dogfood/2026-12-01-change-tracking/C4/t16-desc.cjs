const { open, checkMarks, clickCell, cellBox, typeInCell } = require('./helpers.cjs')
;(async () => {
  const { browser, page, logs } = await open({ query: '?fail=0' })
  const desc = (k, c) => page.evaluate(([k, c]) => document.querySelector(`main .ssg-body-row[data-row-key="${k}"] .ssg-body-cell[data-ssg-col-key="${c}"]`)?.getAttribute('aria-description'), [k, c])
  // result select (valueFormatter) INS-0002 warn -> ok
  await clickCell(page, 'INS-0002', 'result')
  await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  console.log('result', await desc('INS-0002', 'result'), JSON.stringify(await page.evaluate(() => window.__rows().find((r) => r.id === 'INS-0002').result)))
  // empty original
  await typeInCell(page, 'INS-0001', 'finding', 'abc')
  await page.keyboard.press('Escape')
  console.log('empty orig', await desc('INS-0001', 'finding'))
  // number cleared to null
  await clickCell(page, 'INS-0003', 'pressure'); await page.keyboard.press('Delete'); await page.waitForTimeout(200)
  console.log('cleared number', await desc('INS-0003', 'pressure'), JSON.stringify(await page.evaluate(() => window.__rows().find((r) => r.id === 'INS-0003').pressure)))
  // date
  await typeInCell(page, 'INS-0004', 'date', '2026-12-01')
  console.log('date', await desc('INS-0004', 'date'), JSON.stringify(await page.evaluate(() => window.__rows().find((r) => r.id === 'INS-0004').date)))
  // date retype same as original but typed differently '2026/11/22'
  await typeInCell(page, 'INS-0004', 'date', '2026/11/22')
  console.log('date retyped 2026/11/22', await desc('INS-0004', 'date'), JSON.stringify(await page.evaluate(() => window.__rows().find((r) => r.id === 'INS-0004').date)))
  console.log(JSON.stringify(await checkMarks(page)))
  await browser.close()
})()
