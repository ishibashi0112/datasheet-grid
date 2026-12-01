const { open, clickCell, cellText, sleep, listboxState, stats, resetStats } = require('./lib.cjs')
const state = (page) => page.evaluate(() => {
  const input = document.querySelector('[role="combobox"], .ssg-cell-editor-input')
  return { editor: input ? input.value : null, skeleton: document.querySelectorAll('[class*="skeleton"]').length, getRows: window.__s2.stats.getRows.map((g) => [Math.round(g.at), g.startIndex, g.result]) }
})
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => { window.__s2.config.optionDelayFor = () => 300; window.__s2.config.readDelay = [1200, 1200] })
  await resetStats(page)
  await clickCell(page, 6, 'supplierId')
  await page.keyboard.type('S-04', { delay: 0 })
  await sleep(50)
  await page.evaluate(() => window.__grid.refreshServerSide())
  await sleep(100)
  console.log('1 refresh while loading', JSON.stringify(await state(page)))
  await sleep(1500)
  console.log('2 after refetch', JSON.stringify(await state(page)))
  await page.evaluate(() => { window.__s2.stats.getRows.length = 0 })
  await page.evaluate(() => window.__grid.refreshServerSide())
  for (let i = 0; i < 6; i++) { await sleep(250); console.log('3.' + i, JSON.stringify(await state(page))) }
  // 比較: 編集を開かずに 2 回目
  await page.evaluate(() => { window.__s2.stats.getRows.length = 0 })
  await page.evaluate(() => window.__grid.refreshServerSide())
  await sleep(250)
  console.log('4 plain refresh', JSON.stringify(await state(page)))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
