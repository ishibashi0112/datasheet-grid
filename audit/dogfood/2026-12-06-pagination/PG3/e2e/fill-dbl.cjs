const { open, waitLoaded, pageInfo, cellBox } = require('./lib.cjs')
const nopage = process.argv.includes('nopage')
;(async () => {
  const { browser, page, logs } = await open('?fail=0&delay=300' + (nopage ? '&nopage=1' : ''), { viewport: { width: 1600, height: 900 } })
  await waitLoaded(page)
  if (!nopage) { await page.evaluate(() => window.__grid.setPage(1)); await page.waitForTimeout(300) }
  await page.evaluate(() => window.__grid.applyRows((prev) => prev.map((r) => (r.id >= 20 && r.id <= 60 ? { ...r, cost: r.id === 22 ? 100 : null } : r))))
  await page.waitForTimeout(300)
  const k = 22
  if (nopage) { await page.evaluate(() => window.__grid.scrollToRow(19, { align: 'start' })); await page.waitForTimeout(300) }
  let b = await cellBox(page, k, 'cost'); await page.mouse.click(b.x, b.y)
  await page.waitForTimeout(150)
  const fhs = await page.evaluate(() => [...document.querySelectorAll('.ssg-fill-handle')].map((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height } }))
  console.log('handles', JSON.stringify(fhs))
  const fh = fhs[0]
  console.log('at point', await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [fh.x, fh.y]))
  const rc = await page.evaluate(() => window.__app.rowsChanges)
  await page.mouse.dblclick(fh.x, fh.y)
  await page.waitForTimeout(500)
  const ids = await page.evaluate(() => window.__app.lastRowsChange?.changedIds || [])
  console.log(nopage ? 'NOPAGE' : 'PAGE', 'rowsChanges +', (await page.evaluate(() => window.__app.rowsChanges)) - rc, 'changed', ids.length, 'min', Math.min(...ids), 'max', Math.max(...ids))
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
