const { chromium } = require('playwright')
const { clickCell } = require('./lib.cjs')
;(async () => {
  const port = process.argv[2]
  const gap = Number(process.argv[3])
  const n = Number(process.argv[4] || 6)
  const browser = await chromium.launch()
  const res = []
  for (let i = 0; i < n; i++) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://localhost:${port}/?scene=client`)
    await page.waitForSelector('.ssg-body-row[data-row-key]')
    await page.waitForTimeout(700)
    await clickCell(page, 'name')
    await page.keyboard.press('Control+f')
    await page.keyboard.type('ねじ', { delay: 80 })
    await page.waitForTimeout(gap)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(900)
    res.push((await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent ?? '')).replace(/[↑↓×]/g, ''))
    await page.close()
  }
  console.log(`gap=${gap}ms: ${res.join(', ')}`)
  await browser.close()
})()
