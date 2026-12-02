const { open, frames } = require('./lib.cjs')
;(async () => {
  const n = Number(process.argv[2] || 0)
  const q = process.argv[3] || 'depth=all&persist=0'
  const { browser, page } = await open(q)
  await page.waitForTimeout(300)
  const dbl = async (col) => { const rb = await page.evaluate((col) => { const r = document.querySelector(`[role="columnheader"][data-ssg-col-key="${col}"] .ssg-header-resize`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, col); await page.mouse.move(rb.x, rb.y); await page.mouse.dblclick(rb.x, rb.y); await frames(page, 2); await page.waitForTimeout(50) }
  for (let i = 0; i < n; i++) { await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80 } })); await frames(page, 1); await dbl('name') }
  const res = []
  for (let k = 0; k < 3; k++) {
    const t = await page.evaluate(async (tree) => {
      const f2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      if (tree) { const t0 = performance.now(); window.grid.collapseAllTreeRows(); await f2(); const t1 = performance.now(); window.grid.expandAllTreeRows(); await f2(); return [Math.round(t1 - t0), Math.round(performance.now() - t1)] }
      const t0 = performance.now(); window.grid.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }); await f2(); const t1 = performance.now(); window.grid.applyState({ sort: [] }); await f2(); return [Math.round(t1 - t0), Math.round(performance.now() - t1)]
    }, !q.includes('tree=0'))
    res.push(t.join('/'))
  }
  // 1 行の開閉
  const one = await page.evaluate(async () => { const f2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (!window.grid.getState().closedTreeRows) return null; const t0 = performance.now(); window.grid.setTreeRowOpen('L000002', false); await f2(); const t1 = performance.now(); window.grid.setTreeRowOpen('L000002', true); await f2(); return [Math.round(t1 - t0), Math.round(performance.now() - t1)] })
  console.log(q, 'autosize ×' + n, 'collapse/expand(または sort)', res.join(' '), '1 行の開閉', JSON.stringify(one))
  await browser.close()
})()
