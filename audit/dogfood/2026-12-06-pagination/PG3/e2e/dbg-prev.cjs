const { chromium } = require('playwright')
const BASE = 'http://localhost:5683'
;(async () => {
  const browser = await chromium.launch()
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage()
  await page.goto(BASE + '/?fail=0&delay=300')
  await page.waitForFunction(() => window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'))
  await page.click('button:has-text("価格表を取り込む")')
  await page.waitForFunction(() => (window.__app.changes?.cellCount ?? 0) > 1000, null, { timeout: 30000 })
  for (const n of [3, 0]) {
    await page.evaluate(() => window.__grid.goToNextChange())
  }
  console.log('after next', JSON.stringify(await page.evaluate(() => [window.__grid.getActiveCell(), window.__grid.getPageInfo()])))
  console.log('setPage0', await page.evaluate(() => { window.__grid.setPage(0); return JSON.stringify(window.__grid.getActiveCell()) }))
  await page.waitForTimeout(200)
  console.log('after setPage', JSON.stringify(await page.evaluate(() => [window.__grid.getActiveCell(), window.__grid.getPageInfo()])))
  console.log('selectCell', await page.evaluate(() => { window.__grid.selectCell(0, 1); return 1 }))
  await page.waitForTimeout(200)
  console.log('after selectCell', JSON.stringify(await page.evaluate(() => [window.__grid.getActiveCell(), window.__grid.getPageInfo()])))
  const r = await page.evaluate(() => window.__grid.goToPrevChange())
  await page.waitForTimeout(300)
  console.log('prev returned', r, JSON.stringify(await page.evaluate(() => [window.__grid.getActiveCell(), window.__grid.getPageInfo()])))
  await browser.close()
})()
