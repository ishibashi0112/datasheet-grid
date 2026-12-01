const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  await page.click('text=全部閉じる'); await page.waitForTimeout(300)
  console.log(await page.evaluate(() => {
    const g = window.__grid
    const out = {}
    g.setTreeRowOpen('1', true)
    out.afterSetOpen_closedHas1 = (g.getState().closedTreeRows ?? []).includes('1')
    out.afterSetOpen_viewIdx11 = g.getViewRowIndex('11')
    g.revealRow('54104')
    out.afterReveal_closedHas541 = (g.getState().closedTreeRows ?? []).includes('541')
    out.afterReveal_viewIdx = g.getViewRowIndex('54104')
    return JSON.stringify(out)
  }))
  await page.click('text=全部閉じる'); await page.waitForTimeout(300)
  console.log('flushSync', await page.evaluate(() => {
    const g = window.__grid
    window.__flushSync(() => g.revealRow('54104'))
    return g.getViewRowIndex('54104')
  }))
  await page.click('text=全部閉じる'); await page.waitForTimeout(300)
  console.log('expandAll 直後', await page.evaluate(() => {
    const g = window.__grid
    g.expandAllTreeRows()
    return [g.getViewRowIndex('54104'), (g.getState().closedTreeRows ?? []).length]
  }))
  await browser.close()
})()
