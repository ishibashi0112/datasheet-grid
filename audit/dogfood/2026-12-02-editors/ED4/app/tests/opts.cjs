const { open, selectCell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/' })
  for (const id of ['S0004', 'S0012']) {
    await selectCell(page, id, 'value'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    console.log(id, await page.evaluate(() => [...document.querySelectorAll('[role=listbox] [role=option]')].slice(0, 2).map(o => o.outerHTML.slice(0, 300))))
    await page.keyboard.press('Escape'); await page.waitForTimeout(150)
  }
  await browser.close()
})()
