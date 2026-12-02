const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'http://localhost:5653/')
  await shot(page, 'smoke')
  const html = await page.evaluate(() => {
    const c = document.querySelector('.ssg-body-cell')
    const row = c.closest('[data-row-key]')
    return { cell: c.outerHTML.slice(0, 600), rowAttrs: row ? [...row.attributes].map(a => a.name + '=' + a.value).join(' ') : null }
  })
  console.log(JSON.stringify(html, null, 1))
  console.log(logs.join('\n'))
  await browser.close()
})()
