// PG3: autoPageSize の表で遠いページへ移ると既定の下部バーが折り返し、1 ページの行の数が変わる
const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5683'
;(async () => {
  const browser = await chromium.launch()
  const widths = (process.argv[2] || '700,760,820,880,940').split(',').map(Number)
  for (const w of widths) {
    const page = await (await browser.newContext({ viewport: { width: w, height: 800 } })).newPage()
    await page.goto(BASE + '/min.html?rows=100000&auto=1')
    await page.waitForFunction(() => window.__mgrid && window.__mgrid.getPageInfo())
    await page.waitForTimeout(400)
    const info = () => page.evaluate(() => { const p = window.__mgrid.getPageInfo(); const bar = document.querySelector('.ssg-pager').parentElement; return `page=${p.page + 1}/${p.pageCount} size=${p.pageSize} bar=${Math.round(bar.getBoundingClientRect().height)}px calls=${window.__pc.length}` })
    const a = await info()
    await page.evaluate(() => { window.__pc = []; window.__mgrid.setPage(4999) })
    await page.waitForTimeout(500)
    const b = await info()
    const calls = await page.evaluate(() => window.__pc.map((c) => `${c.page + 1}/${c.pageCount}(${c.pageSize})`).join(' → '))
    await page.evaluate(() => { window.__pc = []; window.__mgrid.setPage(0) })
    await page.waitForTimeout(500)
    const c = await info()
    console.log(`${w}px  1 ページ目: ${a}\n        setPage(4999): ${b}  onPageChange: ${calls}\n        setPage(0): ${c}`)
    if (w === widths[0]) await page.screenshot({ path: `${__dirname}/../shots/r2-${w}.png` })
    await page.context().close()
  }
  await browser.close()
})()
