const { open, st, cellCenter } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('?span=0')
  const c = await cellCenter(page, 5, 'orderDate')
  await page.mouse.click(c.x, c.y)
  for (const k of ['Shift+ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowUp']) { await page.keyboard.press(k); await page.waitForTimeout(100); const s = await st(page); console.log(k, JSON.stringify(s.active), JSON.stringify(s.sel.range)) }
  await browser.close()
})()
