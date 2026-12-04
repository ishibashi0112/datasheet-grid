// repro/follow.html: どの親を選ぶと入力行へ移るか(a / b / c / 子を開いた後の c)
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://127.0.0.1:5683/repro/follow.html'
;(async () => {
  const browser = await chromium.launch()
  const out = {}
  for (const name of ['部 a', '部 b', '部 c']) {
    const page = await browser.newPage()
    await page.goto(BASE)
    await page.waitForSelector('.ssg-body-cell')
    await page.locator('.ssg-body-cell').filter({ hasText: name }).first().click()
    await page.waitForTimeout(150)
    const before = await page.evaluate(() => window.follow.grid().getActiveCell())
    await page.getByRole('button', { name: 'すべて開く' }).click()
    await page.waitForTimeout(400)
    const after = await page.evaluate(() => { const a = window.follow.grid().getActiveCell(); return a && { ...a, isNewRow: a.row >= window.follow.rows().length } })
    out[name] = { before, after }
    await page.close()
  }
  console.log(process.env.TAG, JSON.stringify(out))
  await browser.close()
})()
