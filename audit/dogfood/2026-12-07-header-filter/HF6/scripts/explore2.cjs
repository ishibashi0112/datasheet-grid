const { chromium } = require('playwright')
;(async () => {
  const port = process.argv[2] || '5776'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  await page.goto(`http://localhost:${port}/?scene=client`)
  await page.waitForSelector('.ssg-body-row')
  await page.waitForTimeout(800)
  const openFilter = async (key) => {
    await page.locator(`.ssg-body-row[data-row-key="1"] [data-ssg-col-key="${key}"]`).first().click()
    await page.keyboard.press('Alt+ArrowDown')
    await page.getByRole('menuitem', { name: 'フィルター…' }).click()
    await page.waitForTimeout(500)
  }
  await openFilter('arrival')
  const pop = page.locator('.ssg-filter-popover').first()
  console.log(await pop.count())
  const html = await page.evaluate(() => {
    const el = document.querySelector('[class*="filter-popover"]') || document.querySelector('[role="dialog"]')
    return el ? el.outerHTML : 'none'
  })
  console.log(html.replace(/></g, '>\n<').split('\n').filter((l) => /input|select|button|class="ssg-filter/.test(l)).slice(0, 60).join('\n'))
  await browser.close()
})()
