// フィルハンドルと Ctrl+R を種類の違う行に
const { open, selectCell, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/?failEvery=0&fill=1' })
  const k = page.keyboard
  const vals = (ids) => page.evaluate((ids) => ids.map(id => { const r = window.__rows().find(x => x.id === id); return `${id}(${r.kind})=${JSON.stringify(r.value)}` }), ids)
  const ids = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `S${String(a + i).padStart(4, '0')}`)
  const cellBox = (id, col) => page.evaluate(({ id, col }) => {
    const g = window.__grid.current
    const r = g.getViewRowIndex(id); const ci = g.getColIndex(col) + 2
    const cell = [...document.querySelectorAll(`[role=row][aria-rowindex="${r + 2}"] [role=gridcell]`)].find(c => c.getAttribute('aria-colindex') === String(ci))
    const b = cell.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }
  }, { id, col })
  const dragFill = async (fromId, toId) => {
    await selectCell(page, fromId, 'value')
    const h = await page.$('.ssg-fill-handle')
    const hb = await h.boundingBox()
    const tb = await cellBox(toId, 'value')
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2)
    await page.mouse.down()
    await page.mouse.move(hb.x + hb.width / 2, tb.y + tb.h / 2, { steps: 8 })
    await page.waitForTimeout(150)
    await page.mouse.up()
    await page.waitForTimeout(250)
  }
  let b = await vals(ids(6, 10)); await dragFill('S0006', 'S0010')
  console.log('fill from time S0006:\n  ' + b.join(' | ') + '\n→ ' + (await vals(ids(6, 10))).join(' | '))
  await shot(page, '14-fill-time')
  b = await vals(ids(24, 28)); await dragFill('S0024', 'S0028')
  console.log('fill from multi S0024:\n  ' + b.join(' | ') + '\n→ ' + (await vals(ids(24, 28))).join(' | '))
  b = await vals(ids(45, 47)); await dragFill('S0045', 'S0047')
  console.log('fill from date S0045:\n  ' + b.join(' | ') + '\n→ ' + (await vals(ids(45, 47))).join(' | '))
  // Ctrl+R: 種類 → 値
  await selectCell(page, 'S0068', 'kind'); await k.press('Shift+ArrowRight'); await k.press('Control+r'); await page.waitForTimeout(200)
  console.log('Ctrl+R kind→value (checkbox row):', (await vals(['S0068'])).join())
  await selectCell(page, 'S0064', 'kind'); await k.press('Shift+ArrowRight'); await k.press('Control+r'); await page.waitForTimeout(200)
  console.log('Ctrl+R kind→value (multi row):', (await vals(['S0064'])).join())
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
