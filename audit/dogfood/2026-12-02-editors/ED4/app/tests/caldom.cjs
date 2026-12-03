const { open, selectCell, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  await selectCell(page, 'S0007', 'value'); await k.press('Enter'); await page.waitForTimeout(400)
  const html = await page.evaluate(() => document.querySelector('[role=dialog].ssg-date-editor-popover').outerHTML)
  console.log(html.replace(/></g, '>\n<').split('\n').filter(l => /today|selected|pressed="true"|current|time|nav|weekday|head|input|今日|クリア|role/.test(l)).slice(0, 60).join('\n'))
  await k.press('Escape')
  await selectCell(page, 'S0015', 'value'); await k.press('Enter'); await page.waitForTimeout(300)
  await k.press('ArrowDown')
  const lb = await page.evaluate(() => { const l = document.querySelector('[role=listbox]'); return l.outerHTML.slice(0, 1500) })
  console.log(lb.replace(/></g, '>\n<'))
  await browser.close()
})()
