const { open, gstate } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const sel = (r, k) => page.evaluate(([r, k]) => { const g = window.__grid; g.selectCell(r, g.getColIndex(k)); g.focus() }, [r, k])
  const setOpen = (k, o) => page.evaluate(([k, o]) => window.__grid.setColumnGroupOpen(k, o), [k, o])
  const brief = async (label) => { const s = await gstate(page); console.log(label, JSON.stringify({ active: s.active, sel: s.sel, text: s.activeText, closed: s.closed, scroll: s.scroll })) }
  await sel(4, 'osaka_m05'); await page.waitForTimeout(200); await brief('B select osaka_m05')
  await setOpen('tokyo', false); await page.waitForTimeout(300); await brief('B after close tokyo')
  await setOpen('tokyo', true); await page.waitForTimeout(300); await brief('B after open tokyo')
  await sel(4, 'tokyo_m06'); await page.waitForTimeout(200); await brief('A select tokyo_m06')
  await setOpen('tokyo', false); await page.waitForTimeout(300); await brief('A after close tokyo')
  await setOpen('tokyo', true); await page.waitForTimeout(300); await brief('A after open tokyo')
  // quarter
  await sel(4, 'osaka_m08'); await page.waitForTimeout(200); await brief('C select osaka_m08')
  await setOpen('osaka_q1', false); await page.waitForTimeout(300); await brief('C after close osaka_q1')
  // compare: hide a column via column menu? use applyState columns visible false on tokyo_m04
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
