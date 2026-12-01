const { open, clickCell, sleep, stats, resetStats } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  await page.evaluate(() => { window.__s2.config.optionDelayFor = () => 300 })
  for (const d of [0, 80, 150, 250]) {
    await resetStats(page)
    await clickCell(page, 3, 'supplierId')
    await page.keyboard.type('S-0123', { delay: d })
    await sleep(900)
    const s = await stats(page)
    console.log('delay', d, 'calls', s.supplier.calls, JSON.stringify(s.optionLog.map((e) => [e.query, e.result])))
    await page.keyboard.press('Escape')
    await sleep(200)
  }
  await browser.close()
})()
