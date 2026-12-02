const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '')
  await shot(page, 'smoke')
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row')
    return row ? row.outerHTML.slice(0, 3000) : 'no row'
  })
  console.log(html)
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
