const { chromium } = require('playwright')
const { cellBox, SHOTS } = require('./lib.cjs')
const BASE = process.env.BASE || 'http://localhost:5683'
;(async () => {
  const browser = await chromium.launch()
  const widths = (process.argv[2] || '1440,1280,1100,1024,900,800').split(',').map(Number)
  for (const w of widths) {
    const context = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 })
    const page = await context.newPage()
    const logs = []
    page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(m.text()) })
    page.on('pageerror', (e) => logs.push('pageerror ' + e.message))
    await page.goto(BASE + '/?fail=0&delay=200')
    await page.waitForFunction(() => window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'))
    await page.waitForTimeout(500)
    const info = () => page.evaluate(() => {
      const bar = document.querySelector('.ssg-pager')?.closest('[class*="bottom"]') || document.querySelector('.ssg-pager').parentElement
      const p = window.__grid.getPageInfo()
      return { pageSize: p.pageSize, page: p.page, pageCount: p.pageCount, barH: Math.round(bar.getBoundingClientRect().height), pagerCls: document.querySelector('.ssg-pager').className.replace('ssg-pager ', ''), calls: window.__app.pageChanges.length }
    })
    const r1 = await info()
    // 1 行目のセルを押す
    const b = await cellBox(page, 1, 'price'); await page.mouse.click(b.x, b.y)
    await page.waitForTimeout(300)
    const r2 = await info()
    // 最後のページへ(ハンドル)→ 最後の行のセルを押す
    await page.evaluate(() => window.__grid.setPage(1e9))
    await page.waitForTimeout(500)
    const r3 = await info()
    const last = await page.evaluate(() => { const rows = [...document.querySelectorAll('[data-row-key]')]; return rows[rows.length - 1]?.getAttribute('data-row-key') })
    const b2 = await cellBox(page, last, 'price'); if (b2) await page.mouse.click(b2.x, b2.y)
    await page.waitForTimeout(500)
    const r4 = await info()
    await page.waitForTimeout(1500)
    const r5 = await info()
    console.log(w, 'init', JSON.stringify(r1), '\n   clickRow1', JSON.stringify(r2), '\n   lastPage', JSON.stringify(r3), '\n   clickLast', JSON.stringify(r4), '\n   +1.5s', JSON.stringify(r5), logs.length ? '\n   LOGS ' + logs.join(' | ') : '')
    await page.screenshot({ path: SHOTS + `barwrap-${w}.png` })
    await context.close()
  }
  await browser.close()
})()
