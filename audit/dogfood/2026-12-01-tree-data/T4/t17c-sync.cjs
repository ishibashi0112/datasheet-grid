const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('/?depth=all')
  console.log(await page.evaluate(() => {
    const g = window.__grid
    const before = g.getViewRowIndex('54104')
    g.applyState({ filters: { globalText: '災害' } })
    const after = g.getViewRowIndex('54104')
    return JSON.stringify({ before, afterFilter: after })
  }))
  await browser.close()
})()
