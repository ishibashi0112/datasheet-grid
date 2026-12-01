const { open, clickCell, sleep, listboxState, stats } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await page.screenshot({ path: 'shots/01-initial.png' })
  const html = await page.evaluate(() => {
    const row = document.querySelector('[data-row-key="1"]')
    return row ? row.outerHTML.slice(0, 1500) : null
  })
  console.log(html)
  // 仕入先セルをクリックして F2
  await clickCell(page, 1, 'supplierId')
  await page.keyboard.press('F2')
  await sleep(100)
  console.log('after F2 (loading)', JSON.stringify(await listboxState(page), null, 1))
  await page.screenshot({ path: 'shots/01-f2-loading.png' })
  await sleep(900)
  console.log('after load', JSON.stringify(await listboxState(page), null, 1))
  await page.screenshot({ path: 'shots/01-f2-loaded.png' })
  console.log(JSON.stringify((await stats(page)).optionLog))
  console.log(logs.join('\n'))
  await browser.close()
})()
