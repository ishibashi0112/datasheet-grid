const { chromium } = require('playwright')
const { serveDist } = require('./routeserve.cjs')
;(async () => {
  for (const ime of ['0', '1']) {
    const browser = await chromium.launch()
    const context = await browser.newContext()
    await serveDist(context, 'http://base112.test', process.argv[2])
    const page = await context.newPage()
    await page.goto('http://base112.test/min/insert.html?ime=' + ime)
    await page.waitForSelector('.ssg-root'); await page.waitForTimeout(500)
    await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().click()
    await page.keyboard.type('定義X')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    console.log('1.12.0 ime', ime, JSON.stringify(await page.evaluate(() => window.rows[0].name)))
    await browser.close()
  }
})()
