const { open, clickCell, cellText, sleep, listboxState, stats, resetStats } = require('./lib.cjs')
const state = (page) => page.evaluate(() => {
  const input = document.querySelector('[role="combobox"]')
  return { editor: input ? input.value : null, skeleton: document.querySelectorAll('[class*="skeleton"]').length, getRows: window.__s2.stats.getRows.length, row7: document.querySelector('[data-row-key="7"]') ? 'present' : 'absent' }
})
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => { window.__s2.config.readDelay = [1200, 1200] })
  await resetStats(page)
  await page.evaluate(() => window.__grid.refreshServerSide())
  for (const t of [50, 150, 300, 600, 1000, 1400]) { await sleep(t === 50 ? 50 : 100 + (t > 300 ? 200 : 0)); console.log('t', t, JSON.stringify(await state(page))) }
  await sleep(800)
  // 取り直し中にセルを押して F2
  await page.evaluate(() => window.__grid.refreshServerSide())
  await sleep(200)
  console.log('after refresh 200ms', JSON.stringify(await state(page)))
  const rowsPresent = await page.locator('[data-row-key="7"] [data-ssg-col-key="supplierId"]').count()
  console.log('row7 cell count', rowsPresent)
  const box = await page.locator('[data-row-index="6"]').first().boundingBox().catch(() => null)
  console.log('row index 6 box', JSON.stringify(box))
  // 7 行目の仕入先の位置(前に測ったもの)を押す
  await page.mouse.click(310, 361)
  await page.keyboard.press('F2')
  await sleep(100)
  console.log('F2 during skeleton', JSON.stringify(await state(page)))
  await page.screenshot({ path: 'shots/11-f2-skeleton.png' })
  await sleep(1500)
  console.log('later', JSON.stringify(await state(page)))
  await browser.close()
})()
