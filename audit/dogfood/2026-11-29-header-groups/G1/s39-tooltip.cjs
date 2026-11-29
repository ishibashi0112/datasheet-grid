const { open, visPart } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const tip = () => page.evaluate(() => { const t = [...document.querySelectorAll('.ssg-tooltip')].filter(e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0'); return t.map(e => e.textContent).join('|') })
  for (const sel of ['.ssg-header-cell[data-ssg-col-key="safety"] .ssg-header-label', '.ssg-header-cell[data-ssg-col-key="category"] .ssg-header-label', '[data-ssg-col-group="osaka"] .ssg-col-group-title', '[data-ssg-col-group="product"] .ssg-col-group-title', '[data-ssg-col-group="tokyo_q1"] .ssg-col-group-title']) {
    await page.mouse.move(5, 5); await page.waitForTimeout(300)
    const p = await visPart(page, sel)
    if (!p || p.visible <= 0) { const r = await page.evaluate((s) => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height / 2 } }, sel); await page.mouse.move(r.cx, r.cy) } else await page.mouse.move(p.cx, p.cy)
    await page.waitForTimeout(1300)
    const trunc = await page.evaluate((s) => { const e = document.querySelector(s); return e.scrollWidth > e.clientWidth }, sel)
    console.log(sel, 'truncated?', trunc, 'tooltip:', await tip())
  }
  await browser.close()
})()
