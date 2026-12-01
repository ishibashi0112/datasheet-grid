const { open, frames } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=all&persist=0')
  await page.waitForTimeout(300)
  const count = () => page.evaluate(() => ({ all: document.querySelectorAll('*').length, cells: document.querySelectorAll('.ssg-body-cell').length, tree: document.querySelectorAll('.ssg-tree-cell').length }))
  const dbl = async (col) => { const rb = await page.evaluate((col) => { const r = document.querySelector(`[role="columnheader"][data-ssg-col-key="${col}"] .ssg-header-resize`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, col); await page.mouse.move(rb.x, rb.y); await page.mouse.dblclick(rb.x, rb.y); await frames(page, 3); await page.waitForTimeout(300) }
  console.log('前', JSON.stringify(await count()))
  for (let i = 0; i < 3; i++) { await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80 } })); await frames(page, 2); await dbl('name'); console.log('autosize', i + 1, JSON.stringify(await count()), 'heap', await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6))) }
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('HeapProfiler.collectGarbage')
  console.log('GC 後 heap', await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)))
  for (let i = 0; i < 10; i++) { await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80 } })); await frames(page, 2); await dbl('name') }
  await cdp.send('HeapProfiler.collectGarbage')
  console.log('さらに 10 回 GC 後 heap', await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)), JSON.stringify(await count()))
  await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 3); await page.waitForTimeout(300)
  console.log(logs.filter((x) => /HUGE_FAN_OUT/.test(x)).map((x) => x.split('\n')[0].slice(0, 100)).join(' || '))
  await cdp.send('HeapProfiler.collectGarbage')
  console.log('collapse 後 GC heap', await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)))
  await browser.close()
})()
