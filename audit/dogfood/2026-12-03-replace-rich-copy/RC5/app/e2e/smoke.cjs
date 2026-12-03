const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5665/?mode=' + (process.argv[2] || 'signal'))
  await shot(page, 'smoke-' + (process.argv[2] || 'signal'))
  const info = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row')
    const cell = document.querySelector('.ssg-body-cell')
    return { rowAttrs: row && [...row.attributes].map((a) => a.name + '=' + a.value), cellAttrs: cell && [...cell.attributes].map((a) => a.name + '=' + a.value), rows: document.querySelectorAll('.ssg-body-row').length }
  })
  console.log(JSON.stringify(info, null, 1))
  console.log(logs.join('\n'))
  await browser.close()
})()
