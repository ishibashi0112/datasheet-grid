const { open, shot, clickCell, rowOf, popupHtml, editorHtml } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '', { dsf: 1 })
  const which = process.argv[3] || 'date'
  const targets = { date: ['b1', 'date'], start: ['b1', 'start'], attendees: ['b1', 'attendees'], equipment: ['b1', 'equipment'], createdAt: ['b1', 'createdAt'], detailDt: ['b1', 'detail'], detailGuest: ['b19', 'detail'], detailDate: ['b5', 'detail'], detailTime: ['b2', 'detail'] }
  const [rk, ck] = targets[which]
  await clickCell(page, rk, ck)
  await page.keyboard.press('F2')
  await page.waitForTimeout(500)
  await shot(page, 'explore-' + which)
  console.log('ACTIVE', await editorHtml(page))
  console.log('POPUPS', await popupHtml(page))
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
