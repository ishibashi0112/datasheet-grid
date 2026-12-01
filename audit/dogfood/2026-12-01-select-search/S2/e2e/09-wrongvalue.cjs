const { open, clickCell, cellText, sleep, listboxState, stats, resetStats } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => { window.__s2.config.optionDelayFor = () => 400 })
  await resetStats(page)
  // 仕入先に「S-002」と打って Tab(1 件目 = S-0020 を確定するつもり)→ 次のセルのつもりで「1」→ Tab
  await clickCell(page, 13, 'supplierId')
  await page.keyboard.type('S-002', { delay: 60 })
  await page.keyboard.press('Tab')
  await sleep(100)
  await page.keyboard.type('1', { delay: 0 })
  await sleep(60)
  await page.keyboard.press('Tab')
  await sleep(1500)
  const s = await stats(page)
  console.log('row13 supplier', await cellText(page, 13, 'supplierId'))
  console.log('log', JSON.stringify(s.optionLog.map((e) => [e.query, e.result])))
  console.log('updates', JSON.stringify(s.updateRows.map((u) => u.updates)))
  // 「S-002」の 1 件目は?
  const first = await page.evaluate(async () => {
    return null
  })
  await page.screenshot({ path: 'shots/09-wrong.png' })
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
