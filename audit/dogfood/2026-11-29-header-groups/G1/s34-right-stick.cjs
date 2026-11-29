const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  for (const s of [1050, 1000]) {
    await page.evaluate((s) => window.__grid.setScrollPosition({ left: s }), s); await page.waitForTimeout(300)
    const r = await page.evaluate(() => { const e = document.querySelector('[data-ssg-col-group="osaka_q4"]'); const l = e.querySelector('.ssg-col-group-label'); const a = e.getBoundingClientRect(), b = l.getBoundingClientRect(); return { cell: [Math.round(a.x), Math.round(a.right)], label: [Math.round(b.x), Math.round(b.right)], style: l.getAttribute('style') } })
    console.log(s, JSON.stringify(r))
    await shot(`34-right-${s}`, { clip: { x: 900, y: 155, width: 500, height: 90 } })
  }
  await browser.close()
})()
