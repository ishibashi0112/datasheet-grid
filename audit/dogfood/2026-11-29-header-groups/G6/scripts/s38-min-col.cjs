const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await L.open('http://localhost:5606/min.html', { wait: 1200 })
  const g = await L.rectOf(page, L.groupSel('B')); await page.mouse.click(g.x + g.w - 30, g.cy); await page.waitForTimeout(200)
  console.log('click group B ->', JSON.stringify(await page.evaluate(() => window.min.grid().getSelection())))
  const t = await L.rectOf(page, L.groupSel('A') + ' .ssg-col-group-toggle'); await page.mouse.click(t.cx, t.cy); await page.waitForTimeout(300)
  const selKeys = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-cell[aria-selected="true"]')].map((c) => c.getAttribute('data-ssg-col-key')))])
  console.log('after closing A, selected columns:', selKeys)
  await shot('38-min-col-after-close', { clip: { x: 0, y: 0, width: 800, height: 300 } })
  await page.keyboard.press('Delete'); await page.waitForTimeout(300)
  console.log('after Delete:', JSON.stringify(await page.evaluate(() => window.min.rows().map((r) => ['b1','b2','b3','c1','c2','c3'].map((k) => r[k] || '_').join(',')).join(' | '))))
  await browser.close()
})()
function keyCols() {}
