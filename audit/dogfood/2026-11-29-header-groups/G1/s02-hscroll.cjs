const { open, groupCells } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const sc = await page.$('.ssg-scroll-container')
  const box = await sc.boundingBox()
  await page.mouse.move(box.x + 600, box.y + 300)
  const positions = [150, 400, 700, 1000, 1300, 2000, 3000, 3800]
  let prev = 0
  for (const p of positions) {
    await page.mouse.wheel(p - prev, 0)
    prev = p
    await page.waitForTimeout(300)
    const sl = await page.$eval('.ssg-scroll-container', (e) => e.scrollLeft)
    await shot(`02-hscroll-${p}`, { clip: { x: 0, y: 150, width: 1400, height: 140 } })
    // label positions
    const labels = await page.$$eval('.ssg-col-group-cell', (els) => els.map((e) => {
      const r = e.getBoundingClientRect()
      const label = e.querySelector('[class*="label"], span') 
      const lr = label ? label.getBoundingClientRect() : null
      return { key: e.getAttribute('data-ssg-col-group'), cx: Math.round(r.x), cw: Math.round(r.width), lx: lr ? Math.round(lr.x) : null, lw: lr ? Math.round(lr.width) : null, lcls: label ? label.className : null }
    }))
    console.log('scrollLeft', sl, JSON.stringify(labels.filter((l) => l.cx < 1400 && l.cx + l.cw > 0)))
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
