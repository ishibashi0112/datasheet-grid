const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('', { dsf: 2 })
  await shot(page, 'plain-clip-zoom', { clip: { x: 13, y: 340, width: 500, height: 120 } })
  await browser.close()
})()
