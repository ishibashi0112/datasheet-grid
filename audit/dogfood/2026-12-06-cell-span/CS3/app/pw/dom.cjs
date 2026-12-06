const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('')
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 3).map(r => r.outerHTML.slice(0, 1500))
    return { rows, n: document.querySelectorAll('.ssg-body-row').length }
  })
  console.log(info.n); for (const r of info.rows) console.log(r, '\n----')
  await browser.close()
})()
