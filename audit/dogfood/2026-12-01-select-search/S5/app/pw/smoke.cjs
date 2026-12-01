const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5615/')
  const info = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row')
    const cell = row?.querySelector('.ssg-body-cell')
    return { rowAttrs: row && [...row.attributes].map((a) => `${a.name}=${a.value}`), cellAttrs: cell && [...cell.attributes].map((a) => `${a.name}=${a.value}`), html: row?.outerHTML.slice(0, 1500) }
  })
  console.log(JSON.stringify(info, null, 1))
  console.log(await shot(page, '00-initial'))
  console.log(logs.join('\n'))
  await browser.close()
})()
