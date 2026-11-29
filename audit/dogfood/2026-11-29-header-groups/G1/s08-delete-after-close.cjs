const { open, gstate, cellCenter } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const brief = async (label) => { const s = await gstate(page); console.log(label, JSON.stringify({ active: s.active, sel: s.sel, text: s.activeText, closed: s.closed, scroll: s.scroll })) }
  // user: click on 第4四半期 1月 cell row 5, shift-click 年計... Use osaka quarter: click tokyo 年計? Simple: click osaka_m04 then shift-click osaka_m06 after scrolling so both and the tokyo toggle are visible.
  await page.evaluate(() => window.__grid.setScrollPosition({ left: 600 }))
  await page.waitForTimeout(300)
  const a = await cellCenter(page, 8, 'osaka_m04'); const b = await cellCenter(page, 8, 'osaka_m06')
  await page.mouse.click(a.x, a.y)
  await page.keyboard.down('Shift'); await page.mouse.click(b.x, b.y); await page.keyboard.up('Shift')
  await page.waitForTimeout(200)
  await brief('selected osaka 4-6月 row5')
  const before = await page.evaluate(() => { const g = window.__grid; return g.getExportData({ scope: 'view' }) })
  // find tokyo toggle visible?
  const tb = await page.evaluate(() => { const e = document.querySelector('[data-ssg-col-group="tokyo"] .ssg-col-group-toggle'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  console.log('tokyo toggle at', tb)
  await page.mouse.click(tb.x, tb.y)
  await page.waitForTimeout(400)
  await brief('after closing tokyo by button')
  await shot('08-after-close')
  await page.keyboard.press('Delete')
  await page.waitForTimeout(400)
  await shot('08-after-delete')
  const changed = await page.evaluate(() => {
    // compare with deterministic regeneration not available; read row id 5 values
    return null
  })
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
