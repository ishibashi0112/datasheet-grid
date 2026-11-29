const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/'
;(async () => {
  const { browser, page, logs } = await L.open(url, { wait: 1500 })
  await L.scrollTo(page, 150, 800)
  console.log('mounted scroll', JSON.stringify(await page.evaluate(() => window.__g6.grid().getScrollPosition())), 'atBottom', await page.evaluate(() => window.__g6.grid().isAtBottom()))
  await page.click('[data-testid=show]'); await page.waitForTimeout(500)
  console.log('unmounted scroll', JSON.stringify(await page.evaluate(() => window.__g6.grid().getScrollPosition())), 'atBottom', await page.evaluate(() => window.__g6.grid().isAtBottom()), 'state widths', JSON.stringify(await page.evaluate(() => window.__g6.grid().getState().columnWidths)))
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
