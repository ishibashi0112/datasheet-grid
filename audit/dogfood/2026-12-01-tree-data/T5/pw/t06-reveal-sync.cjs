const { open, frames } = require('./lib.cjs')
const q = process.argv[2] || 'depth=1&persist=0'
;(async () => {
  const { browser, page, logs } = await open(q)
  await page.waitForTimeout(300)
  const r = await page.evaluate(() => {
    const g = window.grid
    const out = {}
    out.before = g.getViewRowIndex('L000008')
    g.revealRow('L000008')
    out.afterReveal = g.getViewRowIndex('L000008')
    out.closedHasParent = g.getState().closedTreeRows.includes('L000007')
    window.solidFlush()
    out.afterFlush = g.getViewRowIndex('L000008')
    // setTreeRowOpen も同じ?
    out.b2 = g.getViewRowIndex('L000030')
    g.setTreeRowOpen('L000029', true)
    out.afterSetOpen = g.getViewRowIndex('L000030')
    return out
  })
  console.log(JSON.stringify(r))
  await frames(page, 2)
  console.log('after frames', await page.evaluate(() => [window.grid.getViewRowIndex('L000008'), window.grid.getViewRowIndex('L000030')]))
  console.log(logs.filter(l => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
