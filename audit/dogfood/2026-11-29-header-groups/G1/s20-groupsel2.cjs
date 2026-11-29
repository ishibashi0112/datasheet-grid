const { open, gstate, visPart } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const brief = async (label) => { const s = await gstate(page); console.log(label, JSON.stringify({ active: s.active, sel: s.sel, scroll: s.scroll })) }
  const keyOf = (i) => page.evaluate((i) => { const cs = [...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')]; const m = new Map(); for (const c of cs) m.set(Number(c.getAttribute('aria-colindex')), c.getAttribute('data-ssg-col-key')); return m.get(i + 2) }, i)
  // Scenario 1: click osaka_q1 group (visible), shift+click osaka_q3 group
  await page.evaluate(() => window.__grid.setScrollPosition({ left: 950 }))
  await page.waitForTimeout(300)
  let a = await visPart(page, '[data-ssg-col-group="osaka_q1"]'); console.log('q1 vis', a)
  await page.mouse.click(a.cx, a.cy); await page.waitForTimeout(300); await brief('click osaka_q1')
  let b = await visPart(page, '[data-ssg-col-group="osaka_q3"]'); console.log('q3 vis', b)
  await page.keyboard.down('Shift'); await page.mouse.click(b.cx, b.cy); await page.keyboard.up('Shift'); await page.waitForTimeout(300)
  await brief('shift+click osaka_q3')
  let s = await gstate(page); console.log('range keys', await keyOf(s.sel.startCol), await keyOf(s.sel.endCol))
  // shift+click leftwards on tokyo_q4
  b = await visPart(page, '[data-ssg-col-group="tokyo_q4"]'); console.log('tokyo_q4 vis', b)
  if (b && b.visible > 10) { await page.keyboard.down('Shift'); await page.mouse.click(b.cx, b.cy); await page.keyboard.up('Shift'); await page.waitForTimeout(300); s = await gstate(page); console.log('shift+click tokyo_q4', JSON.stringify(s.sel), await keyOf(s.sel.startCol), await keyOf(s.sel.endCol)) }
  // shift+click on a leaf header
  b = await visPart(page, '.ssg-header-cell[data-ssg-col-key="osaka_m11"] .ssg-header-label')
  await page.keyboard.down('Shift'); await page.mouse.click(b.cx, b.cy); await page.keyboard.up('Shift'); await page.waitForTimeout(300); s = await gstate(page); console.log('shift+click leaf osaka_m11', JSON.stringify(s.sel), await keyOf(s.sel.startCol), await keyOf(s.sel.endCol))
  // Scenario 2: drag from osaka_q2 group header to osaka_m11 leaf header to the right
  a = await visPart(page, '[data-ssg-col-group="osaka_q2"]'); b = await visPart(page, '.ssg-header-cell[data-ssg-col-key="osaka_m11"]')
  await page.mouse.move(a.cx, a.cy); await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(a.cx + (b.cx - a.cx) * i / 8, a.cy + (b.cy - a.cy) * i / 8)
  await page.mouse.up(); await page.waitForTimeout(300)
  s = await gstate(page); console.log('drag osaka_q2 -> osaka_m11 header', JSON.stringify(s.sel), await keyOf(s.sel.startCol), await keyOf(s.sel.endCol))
  // drag from osaka_q2 to the left onto osaka_m05 (inside q1) 
  a = await visPart(page, '[data-ssg-col-group="osaka_q2"]'); b = await visPart(page, '.ssg-header-cell[data-ssg-col-key="osaka_m05"]')
  console.log('m05 vis', b)
  await page.mouse.move(a.cx, a.cy); await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(a.cx + (b.cx - a.cx) * i / 8, a.cy)
  await page.mouse.up(); await page.waitForTimeout(300)
  s = await gstate(page); console.log('drag osaka_q2 -> left (m05)', JSON.stringify(s.sel), await keyOf(s.sel.startCol), await keyOf(s.sel.endCol))
  await shot('20-drag-left')
  // drag into body rows from group header? 
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
