const { open, frames } = require('./lib.cjs')
;(async () => {
  const variant = process.argv[2]
  const { browser, page, logs } = await open(process.argv[3] || 'depth=all&persist=0')
  await page.waitForTimeout(300)
  const diag = (l) => console.log(variant, l, logs.filter((x) => /HUGE_FAN_OUT/.test(x)).map((x) => x.split('\n')[0].slice(0, 90)).join(' || '))
  const dbl = async () => { const rb = await page.evaluate(() => { const r = document.querySelector('[role="columnheader"][data-ssg-col-key="name"] .ssg-header-resize').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }); await page.mouse.move(rb.x, rb.y); await page.mouse.dblclick(rb.x, rb.y); await frames(page, 3); await page.waitForTimeout(300) }
  if (variant === 'collapse') { await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 3); await page.waitForTimeout(300); diag('collapse') }
  if (variant === 'collapse+dbl') { await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 3); diag('collapse'); await dbl(); diag('dbl') }
  if (variant === 'dbl') { await dbl(); diag('dbl') }
  if (variant === 'width+dbl+collapse+dbl') { await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80 } })); await frames(page, 2); await dbl(); diag('dbl1'); await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 3); await page.waitForTimeout(300); diag('collapse'); await dbl(); diag('dbl2') }
  if (variant === 'dbl+collapse') { await dbl(); diag('dbl'); await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 3); await page.waitForTimeout(300); diag('collapse') }
  if (variant.startsWith('dblN')) {
    const n = Number(variant.slice(4))
    for (let i = 0; i < n; i++) { await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80 } })); await frames(page, 2); await dbl() }
    await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 3); await page.waitForTimeout(300); diag('collapse')
    const t = await page.evaluate(async () => { const t0 = performance.now(); window.grid.expandAllTreeRows(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const t1 = performance.now(); window.grid.collapseAllTreeRows(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return [Math.round(t1 - t0), Math.round(performance.now() - t1)] })
    console.log('expand/collapse ms', t, 'heap', await page.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)))
  }
  if (variant === 'menu-all') {
    const hb = await page.evaluate(() => { const h = document.querySelector('[role="columnheader"][data-ssg-col-key="qty"]').getBoundingClientRect(); return { x: h.x + h.width / 2, y: h.y + h.height / 2 } })
    await page.mouse.move(hb.x, hb.y); await page.waitForTimeout(150)
    const bb = await page.evaluate(() => { const b = document.querySelector('[role="columnheader"][data-ssg-col-key="qty"] button[aria-haspopup="menu"]').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } })
    await page.mouse.click(bb.x, bb.y); await page.waitForSelector('[role="menu"]')
    const it = await page.$('[role="menu"] [role^="menuitem"]:has-text("すべての列の幅を自動調整")'); const ib = await it.boundingBox(); await page.mouse.click(ib.x + 20, ib.y + ib.height / 2); await page.waitForTimeout(800); diag('menu all')
  }
  await browser.close()
})()
