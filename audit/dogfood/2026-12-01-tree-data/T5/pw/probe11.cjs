const { open, frames } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=all&persist=0')
  await page.waitForTimeout(300)
  const diag = (l) => console.log(l, logs.filter((x) => /HUGE_FAN_OUT|EFFECT_|STRICT/.test(x) && !/what it means|repair|deeper/.test(x)).map((x) => x.split('\n')[0].slice(0, 120)).join(' || '))
  const dbl = async () => { const rb = await page.evaluate(() => { const r = document.querySelector('[role="columnheader"][data-ssg-col-key="name"] .ssg-header-resize').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }); await page.mouse.move(rb.x, rb.y); await page.mouse.dblclick(rb.x, rb.y); await frames(page, 3); await page.waitForTimeout(300) }
  await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80 } })); await frames(page, 2); diag('applyState 幅')
  await dbl(); diag('自動調整 1')
  await page.evaluate(() => window.grid.setScrollPosition({ top: 50000 })); await frames(page, 3); diag('scroll')
  await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 3); await page.waitForTimeout(200); diag('collapseAll')
  await dbl(); diag('自動調整 2')
  await page.evaluate(() => window.grid.expandAllTreeRows()); await frames(page, 3); await page.waitForTimeout(200); diag('expandAll')
  await browser.close()
})()
