const { chromium } = require('playwright')
const BASE = 'http://localhost:5683'
;(async () => {
  const browser = await chromium.launch()
  for (const w of [760, 560, 420]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: 760 }, deviceScaleFactor: 1 })).newPage()
    await page.goto(BASE + '/?fail=0&delay=200')
    await page.waitForFunction(() => window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'))
    await page.waitForTimeout(500)
    await page.evaluate(() => window.__grid.setPage(2))
    await page.waitForTimeout(400)
    const r = await page.evaluate(() => {
      const nav = document.querySelector('.ssg-pager'); const bar = nav.parentElement
      const nr = nav.getBoundingClientRect(); const br = bar.getBoundingClientRect(); const root = document.querySelector('.ssg-root').getBoundingClientRect()
      return { cls: nav.className, text: nav.textContent, navRight: Math.round(nr.right), rootRight: Math.round(root.right), barH: Math.round(br.height), overflow: bar.scrollWidth > bar.clientWidth, pi: window.__grid.getPageInfo() }
    })
    console.log(w, JSON.stringify(r))
    await page.screenshot({ path: `${__dirname}/../shots/narrow-${w}.png` })
    await page.context().close()
  }
  await browser.close()
})()
