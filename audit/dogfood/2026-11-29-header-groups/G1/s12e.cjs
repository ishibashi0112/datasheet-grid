const { open, gstate } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const r = await page.evaluate(() => { const e = [...document.querySelectorAll(`.ssg-header-cell[data-ssg-col-key="tokyo_m05"]`)].find(x => x.getBoundingClientRect().width > 0); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })
  await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2)
  await page.waitForTimeout(300)
  for (let dx = 4; dx < r.w; dx += 8) {
    const at = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return (e.className && e.className.baseVal !== undefined ? 'svg:' + e.closest('[class]').className : e.className) }, [r.x + dx, r.y + r.h / 2])
    console.log(dx, at)
  }
  await shot('12e-hover', { clip: { x: r.x - 80, y: r.y - 60, width: 260, height: 100 } })
  await browser.close()
})()
