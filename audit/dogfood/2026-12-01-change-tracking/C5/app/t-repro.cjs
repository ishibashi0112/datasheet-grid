const { chromium } = require('playwright')
const BASE = 'http://127.0.0.1:5625/repro.html'
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 800, height: 500 }, deviceScaleFactor: 2 })
  const page = await ctx.newPage()
  const logs = []
  page.on('console', (m) => { if (!m.text().startsWith('[vite]')) logs.push(m.text().split('\n')[0]) })
  page.on('pageerror', (e) => logs.push('pageerror ' + e.message))
  const cell = async (k, c) => page.locator(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="${c}"]`).first().boundingBox()
  const click = async (k, c) => { const b = await cell(k, c); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(100) }
  const changes = () => page.evaluate(() => JSON.stringify(window.__r.grid.getChanges().rows.map((r) => ({ key: r.rowKey, cols: r.columnKeys }))))
  const pick = async (k, label) => { await click(k, 'shift'); await page.keyboard.press('Enter'); await page.locator('[role=listbox] [role=option]', { hasText: label }).first().click(); await page.waitForTimeout(150) }

  // newrow
  await page.goto(BASE + '?case=newrow'); await page.waitForSelector('.ssg-body-cell')
  await page.click('#add'); await page.waitForTimeout(200)
  console.log('[newrow] 外から足した直後:', await changes())
  await pick(99, '夜')
  console.log('[newrow] 足した行の勤務を直した後:', await changes(), await page.locator('.ssg-body-row[data-row-key="99"] .ssg-body-cell--unsaved').count(), '個の印')

  // remount
  await page.goto(BASE + '?case=remount'); await page.waitForSelector('.ssg-body-cell')
  await pick(1, '夜')
  console.log('[remount] 直した後:', await page.textContent('p'), await changes())
  await page.click('#toggle'); await page.waitForTimeout(150); await page.click('#toggle'); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(200)
  console.log('[remount] 出し直した後:', await page.textContent('p'), await changes(), ' 値:', await page.evaluate(() => window.__r.rows()[0].shift), ' 印:', await page.locator('.ssg-body-cell--unsaved').count())

  // nulldelete
  await page.goto(BASE + '?case=nulldelete'); await page.waitForSelector('.ssg-body-cell')
  await click(2, 'shift'); await page.keyboard.press('Delete'); await page.waitForTimeout(200)
  console.log('[nulldelete] null の勤務を Delete:', await changes(), JSON.stringify(await page.evaluate(() => window.__r.rows()[1].shift)), await page.locator('.ssg-body-row[data-row-key="2"] [data-ssg-col-key="shift"]').first().getAttribute('aria-description'))

  // bleed
  await page.goto(BASE + '?case=bleed'); await page.waitForSelector('.ssg-body-cell')
  await click(1, 'name'); await page.keyboard.press('Delete'); await page.waitForTimeout(150)
  await page.evaluate(() => window.__r.grid.setScrollPosition({ left: 150 })); await page.waitForTimeout(300)
  await page.mouse.move(5, 5)
  const box = await page.locator('.ssg-root').boundingBox()
  await page.screenshot({ path: '../shots/repro-bleed.png', clip: { x: box.x, y: box.y, width: 560, height: 160 } })
  console.log('[bleed] 写真 ../shots/repro-bleed.png')
  console.log(logs.join('\n'))
  await browser.close()
})()
