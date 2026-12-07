const { open } = require('./common.cjs')
;(async () => {
  const { browser, page } = await open('?operators')
  console.log(await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-operator-select')].map((s) => s.getAttribute('aria-label') + ': ' + [...s.options].map((o) => o.value + ':' + o.textContent).join(' | ')).join('\n')))
  console.log(await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-operator')].map((s) => s.outerHTML.slice(0, 300)).slice(0, 2).join('\n')))
  await browser.close()
})()
