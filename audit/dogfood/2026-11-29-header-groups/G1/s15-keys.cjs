const { open, gstate, cellCenter } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('tokyo', false); window.__grid.setColumnGroupOpen('osaka_q2', false); window.__grid.setColumnGroupOpen('fukuoka', false) })
  await page.waitForTimeout(300)
  const c = await cellCenter(page, 6, 'safety')
  await page.mouse.click(c.x, c.y)
  await page.waitForTimeout(200)
  const seq = []
  const rec = async (k) => {
    await page.keyboard.press(k); await page.waitForTimeout(120)
    const r = await page.evaluate(() => { const a = window.__active; const g = window.__grid; const ac = g.getActiveCell(); const el = document.querySelector('.ssg-active-cell, [class*="active-cell"]'); return { key: a ? a.columnKey : null, ac, sl: g.getScrollPosition().left } })
    // is the active cell's DOM cell visible in center (not under pinned)?
    const vis = await page.evaluate((key) => { if (!key) return null; const cs = [...document.querySelectorAll(`[role="gridcell"][data-ssg-col-key="${key}"]`)].filter(e => e.getBoundingClientRect().width > 0); if (!cs.length) return 'no-dom'; const r = cs[0].getBoundingClientRect(); return `${Math.round(r.x)}-${Math.round(r.right)}` }, r.key)
    seq.push(`${k} -> ${r.key} ${JSON.stringify(r.ac)} sl=${r.sl} dom=${vis}`)
  }
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight']) await rec(k)
  for (const k of ['Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab']) await rec(k)
  await rec('Control+ArrowLeft'); await rec('End'); await rec('Home'); await rec('Control+ArrowRight'); await rec('Shift+Tab'); await rec('Shift+Tab'); await rec('Shift+Tab')
  await rec('Control+ArrowLeft'); await rec('ArrowRight'); await rec('ArrowRight'); await rec('ArrowRight'); await rec('ArrowRight'); await rec('ArrowLeft'); await rec('ArrowLeft')
  console.log(seq.join('\n'))
  await shot('15-keys')
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
