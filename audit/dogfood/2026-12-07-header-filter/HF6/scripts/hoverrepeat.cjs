// アプリで絞る表で set の画面を閉じた後に行のホバーが付くかを繰り返し見る
const { chromium } = require('playwright')
const { openFilter } = require('./lib.cjs')
;(async () => {
  const port = process.argv[2]
  const n = Number(process.argv[3] || 4)
  const browser = await chromium.launch()
  const out = []
  for (let i = 0; i < n; i++) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://localhost:${port}/?scene=manual`)
    await page.waitForSelector('.ssg-body-row[data-row-key]')
    await page.waitForTimeout(800)
    const p = await openFilter(page, 'category')
    await p.locator('.ssg-filter-option, label', { hasText: /^梱包材$/ }).locator('input').first().click()
    await p.getByRole('button', { name: '閉じる' }).click()
    await page.waitForTimeout(600)
    out.push(await page.evaluate(() => document.querySelectorAll('[class*="hovered"]').length))
    await page.close()
  }
  console.log(out.join(' '))
  await browser.close()
})()
