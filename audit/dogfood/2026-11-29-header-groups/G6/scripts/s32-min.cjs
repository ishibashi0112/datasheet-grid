// 最小再現の操作: b1..b2(行 1..2)を選ぶ → A の閉じるボタン → Delete
const L = require('./lib.cjs')
const url = process.argv[2] || 'http://localhost:5606/min.html'
;(async () => {
  const { browser, page, logs, shot } = await L.open(url, { wait: 1200 })
  await L.clickCell(page, 1, 'b1'); await page.keyboard.down('Shift'); await L.clickCell(page, 2, 'b2'); await page.keyboard.up('Shift')
  await shot('32-min-before', { clip: { x: 0, y: 0, width: 800, height: 300 } })
  const t = await L.rectOf(page, L.groupSel('A') + ' .ssg-col-group-toggle'); await page.mouse.click(t.cx, t.cy); await page.waitForTimeout(300)
  const selKeys = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-cell[aria-selected="true"]')].map((c) => c.getAttribute('data-ssg-col-key')))])
  console.log('selected columns after closing A:', selKeys, JSON.stringify(await page.evaluate(() => window.min.grid().getSelection())))
  await shot('32-min-after-close', { clip: { x: 0, y: 0, width: 800, height: 300 } })
  await page.keyboard.press('Delete'); await page.waitForTimeout(300)
  console.log('rows 1..2 after Delete:', JSON.stringify(await page.evaluate(() => window.min.rows().slice(1, 3).map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'id'))))))
  console.log(logs.filter((l) => !l.includes('[debug]')).join('\n'))
  await browser.close()
})()
