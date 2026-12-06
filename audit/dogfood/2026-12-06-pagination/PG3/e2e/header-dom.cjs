const { open, waitLoaded } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('?fail=0&delay=200')
  await waitLoaded(page)
  console.log(await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].find((e) => e.textContent.includes('売価')).outerHTML.replace(/<svg.*?<\/svg>/g, '')))
  await browser.close()
})()
