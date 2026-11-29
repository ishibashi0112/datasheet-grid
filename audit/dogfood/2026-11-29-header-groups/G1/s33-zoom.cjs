const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open({ context: { deviceScaleFactor: 1 } })
  await page.evaluate(() => window.__grid.setScrollPosition({ left: 333 })); await page.waitForTimeout(300)
  await shot('33-left-boundary', { clip: { x: 250, y: 155, width: 300, height: 110 } })
  await shot('33-right-boundary', { clip: { x: 1100, y: 155, width: 300, height: 110 } })
  // lines y positions in each pane
  const lines = await page.evaluate(() => ['left', 'center', 'right'].map(p => { const rows = [...document.querySelectorAll(`[data-pane="${p}"].ssg-col-group-block .ssg-col-group-row, [data-pane="${p}"] .ssg-col-group-row`)]; return p + ':' + rows.map(r => { const b = r.getBoundingClientRect(); return `${b.y.toFixed(2)}+${b.height.toFixed(2)}` }).join('|') }))
  console.log(lines)
  const bb = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell')].slice(0, 6).map(e => { const cs = getComputedStyle(e); return `${e.getAttribute('data-ssg-col-group')} bt=${cs.borderTopWidth} bb=${cs.borderBottomWidth} br=${cs.borderRightWidth} bl=${cs.borderLeftWidth}` }))
  console.log(bb)
  await browser.close()
})()
