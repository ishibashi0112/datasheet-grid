// セル内検索の段だけを繰り返して、アクティブセルの通知の並びを見る
const { chromium } = require('playwright')
const { clickCell } = require('./lib.cjs')
;(async () => {
  const port = process.argv[2]
  const n = Number(process.argv[3] || 5)
  const prep = process.argv[4] || 'reorder' // 'plain' は列の入れ替えなし
  const browser = await chromium.launch()
  const res = []
  for (let i = 0; i < n; i++) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
    await page.goto(`http://localhost:${port}/?scene=client`)
    await page.evaluate(() => localStorage.clear())
    await page.waitForSelector('.ssg-body-row[data-row-key]')
    await page.waitForTimeout(800)
    await clickCell(page, 'name')
    await page.waitForTimeout(100)
    await page.evaluate(() => window.__log.splice(0))
    await page.keyboard.press('Control+f')
    await page.keyboard.type('ねじ')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(900)
    const log = await page.evaluate(() => window.__log.splice(0).filter((e) => e.type === 'active').map((e) => e.value.row))
    const bar = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.textContent)
    res.push(JSON.stringify(log) + ' ' + bar)
    await page.close()
  }
  console.log(res.join('\n'))
  await browser.close()
})()
