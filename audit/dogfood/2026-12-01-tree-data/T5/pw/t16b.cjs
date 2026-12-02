const { open, frames, cellBox, clickToggle } = require('./lib.cjs')
;(async () => {
  const q = process.argv[2] || 'tree=0&persist=0'
  const mode = process.argv[3]
  const { browser, page } = await open(q)
  await page.waitForTimeout(300)
  const ac = () => page.evaluate(() => { const a = window.grid.getActiveCell(); const e = a && document.querySelector(`[role="row"][data-pane="center"][data-row-index="${a.row}"]`); return a && `${a.row},${a.col} ${e?.getAttribute('data-row-key')}` })
  let b = await cellBox(page, 'L000008', 'unitPrice')
  await page.mouse.click(b.x, b.y); await page.keyboard.type('5000'); await page.keyboard.press('Enter'); await frames(page, 2)
  console.log('編集後', await ac(), 'L000008 の位置', await page.evaluate(() => window.grid.getViewRowIndex('L000008')))
  if (mode === 'filter') { await page.evaluate(() => window.grid.applyState({ filters: { columnFilters: { kind: { kind: 'set', values: ['材料'] } } } })); await frames(page, 3) }
  if (mode === 'sort') { await page.evaluate(() => window.grid.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] })); await frames(page, 3) }
  if (mode === 'close') { await clickToggle(page, 'L000005'); await frames(page, 2) }
  if (mode === 'addabove') { await page.evaluate(() => {}); }
  console.log(mode, '後 L000008 の位置', await page.evaluate(() => window.grid.getViewRowIndex('L000008')), 'active', await ac())
  await page.keyboard.press('Control+Z'); await frames(page, 3)
  console.log('Ctrl+Z', await ac(), 'L000008 の位置', await page.evaluate(() => window.grid.getViewRowIndex('L000008')), '値', await page.evaluate(() => window.bomRows().find((r) => r.id === 'L000008').unitPrice))
  await browser.close()
})()
