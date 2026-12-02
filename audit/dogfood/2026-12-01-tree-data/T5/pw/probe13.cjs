const { open, frames } = require('./lib.cjs')
;(async () => {
  let n = Number(process.argv[2] || 3)
  const q = process.argv[3] || 'tree=0&persist=0'
  const { browser, page, logs } = await open(q)
  await page.waitForTimeout(300)
  const diag = (l) => console.log(l, logs.filter((x) => /HUGE_FAN_OUT|EFFECT_/.test(x) && !/what it means|repair|deeper/.test(x)).map((x) => x.split('\n')[0].slice(0, 100)).join(' || '))
  const dbl = async (col) => { const rb = await page.evaluate((col) => { const r = document.querySelector(`[role="columnheader"][data-ssg-col-key="${col}"] .ssg-header-resize`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, col); await page.mouse.move(rb.x, rb.y); await page.mouse.dblclick(rb.x, rb.y); await frames(page, 3); await page.waitForTimeout(200) }
  if (process.env.NOAUTO) n = 0
  for (let i = 0; i < n; i++) { await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80, supplier: 60 } })); await frames(page, 2); await dbl('name'); await dbl('supplier') }
  diag('autosize ×' + n)
  await page.evaluate(() => window.grid.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] })); await frames(page, 3); await page.waitForTimeout(200); diag('sort')
  await page.evaluate(() => window.grid.applyState({ filters: { globalText: 'SUS' } })); await frames(page, 3); await page.waitForTimeout(400); diag('filter')
  await page.evaluate(() => window.grid.applyState({ filters: { globalText: '' }, sort: [] })); await frames(page, 3); await page.waitForTimeout(400); diag('clear')
  // 編集
  await page.evaluate(() => window.grid.startEditing(2, 3)); await page.keyboard.type('5'); await page.keyboard.press('Enter'); await frames(page, 3); diag('edit')
  if (!q.includes('tree=0')) { await page.evaluate(() => window.grid.setTreeRowOpen('L000002', false)); await frames(page, 3); diag('setTreeRowOpen'); await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 3); await page.waitForTimeout(300); diag('collapseAll'); await page.evaluate(() => window.grid.expandAllTreeRows()); await frames(page, 3); await page.waitForTimeout(300); diag('expandAll') }
  await browser.close()
})()
