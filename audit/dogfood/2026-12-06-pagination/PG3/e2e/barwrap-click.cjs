const { chromium } = require('playwright')
const { cellBox, SHOTS } = require('./lib.cjs')
const BASE = process.env.BASE || 'http://localhost:5683'
;(async () => {
  const browser = await chromium.launch()
  const widths = (process.argv[2] || '1380,1400,1420,1440,1460,1480').split(',').map(Number)
  for (const w of widths) {
    const context = await browser.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 })
    const page = await context.newPage()
    await page.goto(BASE + '/?fail=0&delay=200')
    await page.waitForFunction(() => window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'))
    await page.waitForTimeout(500)
    const info = () => page.evaluate(() => {
      const nav = document.querySelector('.ssg-pager')
      const bar = nav.parentElement
      const p = window.__grid.getPageInfo()
      const a = window.__grid.getActiveCell()
      return { ps: p.pageSize, page: p.page, first: p.firstRow, barH: Math.round(bar.getBoundingClientRect().height), active: a && a.row, inPage: a ? a.row >= p.firstRow && a.row < p.firstRow + p.pageSize : null, calls: window.__app.pageChanges.length }
    })
    await page.evaluate(() => window.__grid.setPage(3000))
    await page.waitForTimeout(500)
    const r1 = await info()
    // 見えている最後の行のセルを押す
    const keys = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-row-key]')].map((e) => e.getAttribute('data-row-key')))])
    const target = keys[keys.length - 1]
    const b0 = await cellBox(page, keys[1], 'name'); await page.mouse.click(b0.x, b0.y)
    const b = await cellBox(page, target, 'stock'); await page.keyboard.down('Shift'); await page.mouse.click(b.x, b.y); await page.keyboard.up('Shift')
    await page.waitForTimeout(600)
    const r2 = await info()
    console.log(w, await page.evaluate(() => document.querySelector('.ssg-pager').parentElement.textContent.slice(0,120)), 'page3000', JSON.stringify(r1), '\n    click key', target, JSON.stringify(r2))
    if (r1.ps !== r2.ps) await page.screenshot({ path: SHOTS + `barwrap-click-${w}.png` })
    await context.close()
  }
  await browser.close()
})()
