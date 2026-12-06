const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  for (const w of (process.argv[2] || "1000").split(",").map(Number)) {
    const page = await (await browser.newContext({ viewport: { width: w, height: 600 } })).newPage()
    await page.goto('http://localhost:5683/min.html?rows=1000&auto=0&ps=20')
    await page.waitForFunction(() => window.__mgrid)
    await page.waitForTimeout(400)
    const r = await page.evaluate(() => { const n = document.querySelector('.ssg-pager'); const s = document.querySelector('.ssg-pager-size'); const bar = n.parentElement; return { cls: n.className, nav: Math.round(n.getBoundingClientRect().width), sizeVisible: !!s && s.getBoundingClientRect().width > 0, sizeDisplay: s && getComputedStyle(s).display, bar: Math.round(bar.getBoundingClientRect().width), barH: Math.round(bar.getBoundingClientRect().height) } })
    console.log(w, JSON.stringify(r))
    if (w === 1000) await page.screenshot({ path: `${__dirname}/../shots/compact-1000.png`, clip: { x: 0, y: 520, width: 1000, height: 80 } })
    await page.context().close()
  }
  await browser.close()
})()
