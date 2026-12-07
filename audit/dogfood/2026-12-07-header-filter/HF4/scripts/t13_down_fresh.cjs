const L = require('./lib.cjs')
;(async () => {
  for (const q of ['?nofail=1', '?nofail=1&ops=0']) {
    for (const key of ['code', 'name', 'email']) {
      const { browser, page, logs } = await L.open(q)
      await L.settle(page)
      await L.cellInput(page, key).click()
      await page.keyboard.press('ArrowDown')
      await L.sleep(150)
      console.log(q, key, 'fresh field ↓ →', await L.focusDesc(page), await L.barCell(page))
      await browser.close()
    }
  }
})()
