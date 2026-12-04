const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  console.log(await shot(page, '00-load'))
  const info = await page.evaluate(() => ({ counts: window.__at3.grid().getRowCounts(), state: window.__at3.grid().getState().closedTreeRows?.length, defs: window.__at3.agentTools.definitions.map((d) => d.name) }))
  console.log(JSON.stringify(info))
  console.log(consoleLog.join('\n'))
  await browser.close()
})()
