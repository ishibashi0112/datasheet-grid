const { open, gstate, cellCenter } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const brief = async (label) => { const s = await gstate(page); console.log(label, JSON.stringify({ active: s.active, sel: s.sel, closed: s.closed })) }
  const pick = (id, re) => page.evaluate(([id, re]) => { const r = window.__rows.find((x) => x.id === id); return Object.fromEntries(Object.entries(r).filter(([k]) => new RegExp(re).test(k))) }, [id, re])
  await page.evaluate(() => { window.__grid.setColumnGroupOpen('tokyo', false) })
  await page.waitForTimeout(300)
  const re = '^(safety|tokyo_m0[4-6]|osaka_m0[4-5])$'
  const v0 = [await pick(3, re), await pick(4, re), await pick(5, re)]
  const c = await cellCenter(page, 6, 'safety'); const d = await cellCenter(page, 6, 'osaka_m05')
  await page.mouse.click(c.x, c.y); await page.keyboard.down('Shift'); await page.mouse.click(d.x, d.y); await page.keyboard.up('Shift')
  await page.waitForTimeout(200)
  await brief('src')
  const hb2 = await page.$eval('.ssg-fill-handle', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y } })
  await page.mouse.move(hb2.x + 3, hb2.y + 3); await page.mouse.down()
  for (let i = 1; i <= 6; i++) await page.mouse.move(hb2.x + 3, hb2.y + 3 + 72 * i / 6)
  await shot('10b-vfill-drag')
  await page.mouse.up(); await page.waitForTimeout(400)
  await brief('after')
  const v1 = [await pick(3, re), await pick(4, re), await pick(5, re)]
  console.log('before', JSON.stringify(v0)); console.log('after ', JSON.stringify(v1))
  await shot('10b-vfill-after')
  // double-click fill handle: select tokyo_total? not editable. use osaka_m04 row1 and dblclick -> fills down until left col (tokyo_total) has values... all rows have values -> fills 3000 rows?
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
