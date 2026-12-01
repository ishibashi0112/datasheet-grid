const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.launch()
  await L.open(page, `?fail=none`)
  const step = async (name, fn) => { const n = logs.length; await fn(); await page.waitForTimeout(300); console.log(name, logs.slice(n).map(s => s.slice(0, 60))) }
  await step('pick d2', () => L.pickShift(page, 1, 'd2', '夜'))
  await step('pick d5', () => L.pickShift(page, 4, 'd5', '有'))
  await step('type note', () => L.typeText(page, 3, 'note', '研修'))
  console.log(await page.evaluate(() => JSON.stringify(window.__app.grid.getActiveCell())), await L.cellText(page, 3, 'note'))
  console.log(JSON.stringify(await L.changes(page)))
  console.log(await page.evaluate(() => JSON.stringify(window.__app.rows()[2])))
  await page.screenshot({ path: L.SHOTS + '/warn2.png' })
  await browser.close()
})()
