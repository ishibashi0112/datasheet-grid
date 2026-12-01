const { open, clickCell, listState, rowData } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('http://localhost:5615/')
  const info = await page.evaluate(() => { const rows = window.__app.getRows(); return null })
  const cdp = await page.context().newCDPSession(page)
  for (let run = 0; run < 6; run++) {
    await clickCell(page, 160, 'staffId')
    await cdp.send('Input.imeSetComposition', { text: 'いとう', selectionStart: 3, selectionEnd: 3 }); await cdp.send('Input.insertText', { text: 'いとう' })
    const s = await listState(page)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(200)
    console.log(run, 'immediately:', s.activeText, '| first:', s.first.slice(0, 3).join(' / '), '| written:', (await rowData(page, 159)).staffId)
  }
  await browser.close()
})()
