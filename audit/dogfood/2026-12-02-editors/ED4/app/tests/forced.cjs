// forced-colors: active でカレンダー・時刻の一覧・チップ
const { open, selectCell, shot } = require('./lib.cjs')
;(async () => {
  const mode = process.argv[2] ?? 'active'
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0', forcedColors: mode, dpr: 2 })
  const k = page.keyboard
  console.log('forced-colors matches:', await page.evaluate(() => matchMedia('(forced-colors: active)').matches))
  const clipTo = async (sel, pad = 40) => {
    const b = await page.evaluate((sel) => { const els = [...document.querySelectorAll(sel)]; const rs = els.map(e => e.getBoundingClientRect()); const x = Math.min(...rs.map(r => r.left)), y = Math.min(...rs.map(r => r.top)), x2 = Math.max(...rs.map(r => r.right)), y2 = Math.max(...rs.map(r => r.bottom)); return { x, y, width: x2 - x, height: y2 - y } }, sel)
    return { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * 2 }
  }
  await selectCell(page, 'S0005', 'value'); await k.type('1205'); await page.waitForTimeout(400)
  console.log('today btn:', await page.evaluate(() => { const t = [...document.querySelectorAll('.ssg-dp-day')].filter(b => /today/.test(b.className) || b.getAttribute('aria-current')); return t.map(b => b.outerHTML) }))
  await shot(page, `16-forced-${mode}-calendar`, { clip: await clipTo('.ssg-date-editor-popover, .ssg-cell-editor') })
  await k.press('Escape')
  await selectCell(page, 'S0015', 'value'); await k.press('Enter'); await page.waitForTimeout(300); await k.press('ArrowDown'); await k.press('ArrowDown'); await page.waitForTimeout(150)
  await shot(page, `16-forced-${mode}-timelist`, { clip: await clipTo('[role=listbox], .ssg-cell-editor') })
  await k.press('Escape')
  await selectCell(page, 'S0004', 'value'); await k.press('Enter'); await page.waitForTimeout(300); await k.press('ArrowDown'); await k.press('ArrowDown'); await page.waitForTimeout(150)
  await shot(page, `16-forced-${mode}-multi`, { clip: await clipTo('[role=listbox], .ssg-cell-editor') })
  await k.press('Escape')
  await selectCell(page, 'S0003', 'value'); await k.press('Enter'); await page.waitForTimeout(300); await k.press('ArrowUp'); await page.waitForTimeout(150)
  await shot(page, `16-forced-${mode}-select`, { clip: await clipTo('[role=listbox], .ssg-cell-editor') })
  await k.press('Escape')
  await selectCell(page, 'S0009', 'name')
  await shot(page, `16-forced-${mode}-chips`, { clip: { x: 0, y: 120, width: 1400, height: 450 } })
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
