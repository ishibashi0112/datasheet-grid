// PG3: initialState の page を渡した表で、読み込み中(行が 0)の getState() / getPageInfo() は page 0 を返す
const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 800 } })).newPage()
  await page.goto('http://localhost:5683/min.html?rows=1000&auto=0&ps=20&late=1&page=25')
  await page.waitForFunction(() => window.__mgrid)
  await page.waitForTimeout(300)
  console.log('読み込み中: getState().page =', await page.evaluate(() => window.__mgrid.getState().page), ' getPageInfo() =', JSON.stringify(await page.evaluate(() => window.__mgrid.getPageInfo())), ' onPageChange', await page.evaluate(() => window.__pc.length), ' onStateChange', JSON.stringify(await page.evaluate(() => window.__sc ?? [])))
  await page.waitForTimeout(1800)
  console.log('行がそろった後: getState().page =', await page.evaluate(() => window.__mgrid.getState().page), ' getPageInfo().page =', await page.evaluate(() => window.__mgrid.getPageInfo().page), ' onPageChange', JSON.stringify(await page.evaluate(() => window.__pc.map((c) => c.page))), ' onStateChange(page)', JSON.stringify(await page.evaluate(() => window.__sc ?? [])))
  await browser.close()
})()
