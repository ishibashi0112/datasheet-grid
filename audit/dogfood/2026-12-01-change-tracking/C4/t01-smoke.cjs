const { open, checkMarks } = require('./helpers.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await page.screenshot({ path: 'shots/01-initial.png' })
  const info = await page.evaluate(() => ({
    rowKeys: [...document.querySelectorAll('main .ssg-body-row')].slice(0, 8).map((r) => r.getAttribute('data-row-key') + ':' + r.className),
    cols: [...document.querySelectorAll('main .ssg-body-row')][2]?.querySelectorAll('.ssg-body-cell').length,
    colKeys: [...new Set([...document.querySelectorAll('main .ssg-body-cell')].map((c) => c.getAttribute('data-ssg-col-key')))],
  }))
  console.log(JSON.stringify(info, null, 1))
  console.log(await checkMarks(page))
  console.log(logs.join('\n'))
  await browser.close()
})()
