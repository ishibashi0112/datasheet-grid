const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ query: '?theme=dark', dsf: 2 })
  await page.evaluate(() => window.__rd4.main().revealRow('cl-020'))
  await page.waitForTimeout(400)
  await shot(page, '35-dark', { clip: { x: 16, y: 160, width: 1050, height: 580 } })
  await browser.close()
})()
