const { open, gstate, groupBox } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const widths = (keys) => page.evaluate((keys) => Object.fromEntries(keys.map((k) => { const e = [...document.querySelectorAll(`.ssg-header-cell[data-ssg-col-key="${k}"]`)][0]; return [k, e ? Math.round(e.getBoundingClientRect().width) : null] })), keys)
  const drag = async (x, y, dx, steps = 6) => { await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= steps; i++) await page.mouse.move(x + dx * i / steps, y); await page.mouse.up(); await page.waitForTimeout(300) }
  const q1 = await groupBox(page, 'tokyo_q1')
  console.log('q1', q1)
  const before = await widths(['tokyo_m04', 'tokyo_m05', 'tokyo_m06', 'tokyo_m07'])
  await drag(q1.r - 2, q1.cy, 108)
  console.log('q1 +108', JSON.stringify(before), '->', JSON.stringify(await widths(['tokyo_m04', 'tokyo_m05', 'tokyo_m06', 'tokyo_m07'])), 'group w', (await groupBox(page, 'tokyo_q1')).w)
  await shot('13-q1-wider', { clip: { x: 300, y: 150, width: 1000, height: 200 } })
  // shrink a lot
  const q1b = await groupBox(page, 'tokyo_q1')
  await drag(q1b.r - 2, q1b.cy, -300)
  console.log('q1 -300', JSON.stringify(await widths(['tokyo_m04', 'tokyo_m05', 'tokyo_m06'])), 'group w', (await groupBox(page, 'tokyo_q1')).w)
  // state columnWidths
  console.log('state widths', JSON.stringify((await page.evaluate(() => window.__grid.getState())).columnWidths), 'stateChanges', await page.evaluate(() => window.__stateChanges))
  // resize warehouse tokyo (13 cols) +260
  const t = await groupBox(page, 'tokyo')
  const keys = ['tokyo_m04', 'tokyo_m07', 'tokyo_m03', 'tokyo_total']
  const wb = await widths(keys)
  // tokyo group's right edge may be off-screen; scroll so it's visible
  await page.evaluate(() => window.__grid.setScrollPosition({ left: 500 }))
  await page.waitForTimeout(300)
  const t2 = await groupBox(page, 'tokyo')
  console.log('tokyo box', t2)
  await drag(t2.r - 2, t2.cy, 130)
  console.log('tokyo +130', JSON.stringify(wb), '->', JSON.stringify(await widths(keys)), 'group w', (await groupBox(page, 'tokyo')).w, '(was', t2.w, ')')
  await shot('13-tokyo-wider')
  // closed group resize
  await page.evaluate(() => window.__grid.setColumnGroupOpen('osaka', false))
  await page.waitForTimeout(300)
  const o = await groupBox(page, 'osaka')
  console.log('osaka closed box', o)
  await drag(o.r - 2, o.cy, 60)
  console.log('osaka closed +60', JSON.stringify(await widths(['osaka_total'])))
  await page.evaluate(() => window.__grid.setColumnGroupOpen('osaka', true))
  await page.waitForTimeout(300)
  console.log('osaka reopened', JSON.stringify(await widths(['osaka_m04', 'osaka_m05', 'osaka_total'])))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
