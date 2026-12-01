const { open, sleep } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  const html = await page.evaluate(() => document.querySelector('[role="columnheader"][data-ssg-col-key="supplierId"], [data-ssg-col-key="supplierId"][role="columnheader"]')?.outerHTML || [...document.querySelectorAll('[role="columnheader"]')].map((h) => h.outerHTML.slice(0, 600)).slice(1, 3).join('\n'))
  console.log(html)
  await browser.close()
})()
