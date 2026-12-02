const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const h = await page.evaluate(() => [...document.querySelectorAll('[role=columnheader]')].find(e => e.textContent.includes('ラベル')).outerHTML.slice(0, 2000))
  console.log(h)
  await browser.close()
})()
