const { chromium } = require('playwright')
;(async () => {
  for (const fc of ['active', 'none']) {
    const browser = await chromium.launch()
    const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2, forcedColors: fc, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' })
    await page.goto('http://localhost:5654/'); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(400)
    // 日付の列の列フィルターを開く(列見出しのフィルターボタン)
    const h = page.locator('[role=columnheader]', { hasText: '日付' }).first(); await h.hover(); await page.waitForTimeout(300)
    const btns = await page.evaluate(() => [...document.querySelectorAll('[role=columnheader] button')].map(b => b.getAttribute('aria-label')))
    console.log('buttons', btns, await page.evaluate(() => [...document.querySelectorAll('[role=columnheader] *')].filter(e => /filter/.test(e.className)).map(e => e.className)))
    await page.locator('[role=columnheader] [class*=filter]').first().click()
    await page.waitForTimeout(600)
    const pop = page.locator('[role=dialog][aria-label^="列フィルター"]')
    console.log('popover text:', (await pop.textContent()).slice(0, 200))
    // 条件の日付入力のカレンダーボタン
    const calBtn = pop.locator('button[aria-label*="カレンダー"]').first()
    console.log('cal buttons:', await pop.locator('button').evaluateAll(bs => bs.map(b => b.getAttribute('aria-label') || b.textContent).slice(0, 30)))
    if (await calBtn.count()) { await calBtn.click(); await page.waitForTimeout(300) }
    const info = await page.evaluate(() => { const pick = (sel) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); return { sel, bg: s.backgroundColor, border: s.borderTopWidth + ' ' + s.borderTopStyle, boxShadow: s.boxShadow, fw: s.fontWeight, color: s.color } }; return [pick('.ssg-dp-day--today'), pick('.ssg-dp-day--selected'), pick('.ssg-dp-day--out')] })
    console.log(fc, JSON.stringify(info))
    const cal = await page.$('.ssg-dp-days')
    if (cal) { const b = await cal.boundingBox(); await page.screenshot({ path: `v110-forced-${fc}.png`, clip: { x: b.x - 20, y: b.y - 60, width: b.width + 40, height: b.height + 120 } }) }
    await browser.close()
  }
})()
