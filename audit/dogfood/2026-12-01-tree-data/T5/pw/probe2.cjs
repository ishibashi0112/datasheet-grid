const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('depth=1&persist=0')
  console.log(await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].map(e => e.outerHTML.slice(0, 600)).slice(3, 5).join('\n\n')))
  await browser.close()
})()
