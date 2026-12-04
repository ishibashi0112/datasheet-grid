const { chromium } = require('playwright')
;(async () => {
  const base = process.env.BASE || 'http://127.0.0.1:5674/'
  for (const ime of ['0', '1']) {
    const browser = await chromium.launch()
    const page = await browser.newPage()
    await page.goto(base + 'min/insert.html?ime=' + ime)
    await page.waitForSelector('.ssg-root'); await page.waitForTimeout(500)
    const cell = page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first()
    await cell.click()
    await page.keyboard.type('定義X')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    console.log('ime', ime, JSON.stringify(await page.evaluate(() => window.rows[0].name)))
    await browser.close()
  }
})()
