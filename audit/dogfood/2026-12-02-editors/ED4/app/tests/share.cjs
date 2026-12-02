const { open, selectCell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/' })
  const k = page.keyboard
  // 複数選択の行だけに絞って(種類 = 複数選択)Ctrl+D
  await page.evaluate(() => window.__grid.current.applyState({ filters: { globalText: '', columnFilters: { kind: { kind: 'set', values: ['multi'] } } } }))
  await page.waitForTimeout(400)
  const first = await page.evaluate(() => { const g = window.__grid.current; return g.getState().filters })
  console.log('filters', JSON.stringify(first), await page.evaluate(() => document.querySelector('.ssg-bar-chip').textContent))
  await page.evaluate(() => { const g = window.__grid.current; g.selectCell(0, g.getColIndex('value')); g.focus() })
  for (let i = 0; i < 4; i++) await k.press('Shift+ArrowDown')
  await k.press('Control+d'); await page.waitForTimeout(200)
  console.log(await page.evaluate(() => { const rs = window.__rows().filter(r => r.kind === 'multi').slice(0, 5); return { vals: rs.map(r => JSON.stringify(r.value)), shared: rs.slice(1).map(r => r.value === rs[0].value) } }))
  await browser.close()
})()
