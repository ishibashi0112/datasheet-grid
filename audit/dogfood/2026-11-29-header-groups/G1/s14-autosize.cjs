const { open, gstate, groupBox } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open()
  const widths = (keys) => page.evaluate((keys) => Object.fromEntries(keys.map((k) => { const e = [...document.querySelectorAll(`.ssg-header-cell[data-ssg-col-key="${k}"]`)][0]; return [k, e ? Math.round(e.getBoundingClientRect().width) : null] })), keys)
  const keys = ['tokyo_m04', 'tokyo_m05', 'tokyo_m06', 'tokyo_m07', 'tokyo_total']
  // leaf border double-click
  const h = await page.evaluate(() => { const e = [...document.querySelectorAll(`.ssg-header-cell[data-ssg-col-key="tokyo_m04"]`)][0]; const r = e.getBoundingClientRect(); return { x: r.right - 2, y: r.y + r.height / 2 } })
  await page.mouse.dblclick(h.x, h.y); await page.waitForTimeout(600)
  console.log('dbl leaf tokyo_m04', JSON.stringify(await widths(keys)))
  // group border double-click
  const q = await groupBox(page, 'tokyo_q2')
  await page.mouse.dblclick(q.r - 2, q.cy); await page.waitForTimeout(600)
  console.log('dbl group tokyo_q2 right edge', JSON.stringify(await widths(['tokyo_m07', 'tokyo_m08', 'tokyo_m09'])), 'state', JSON.stringify((await page.evaluate(() => window.__grid.getState())).columnWidths))
  await shot('14-autosize')
  // column menu: すべての列の幅を自動調整
  const { openColumnMenu, clickMenuItem } = require('./lib.cjs')
  await openColumnMenu(page, 'safety')
  await clickMenuItem(page, 'すべての列の幅を自動調整')
  await page.waitForTimeout(1500)
  console.log('autosize all', JSON.stringify(await widths(['code', 'name', 'safety', 'tokyo_m04', 'tokyo_total', 'allTotal'])))
  await shot('14-autosize-all')
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
