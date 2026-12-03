// Enter を間隔をあけて続けて押す(キーのリピート相当)
const { open } = require('./lib.cjs')
const base = process.argv[2] || 'http://localhost:5665'
const mode = process.argv[3] || 'signal'
;(async () => {
  const { browser, page } = await open(`${base}/?mode=${mode}`)
  const app = (fn, arg) => page.evaluate(fn, arg)
  for (const gap of (process.argv[4] || "0,16,33,60").split(",").map(Number)) {
    await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300)
    await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
    await page.keyboard.press('Control+h'); await page.keyboard.type('旧本社'); await page.waitForTimeout(400)
    await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('新本社')
    const n0 = await app(() => window.__app.rowsChangeCount())
    for (let i = 0; i < 20; i++) { await page.keyboard.press('Enter'); if (gap) await page.waitForTimeout(gap) }
    await page.waitForTimeout(500)
    console.log(`間隔 ${gap}ms で 20 回: onRowsChange ${(await app(() => window.__app.rowsChangeCount())) - n0} 回 件数 ${await page.textContent('.ssg-find-bar-count')}`)
  }
  await browser.close()
})()
