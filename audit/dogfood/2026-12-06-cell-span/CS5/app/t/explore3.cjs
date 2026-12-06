const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  console.log(await page.evaluate(() => document.querySelector('.ssg-body-cell[data-ssg-col-key="confirmed"]').outerHTML))
  // 休業日の行
  const closed = await page.evaluate(() => window.__app.rows().filter((r) => r.closed).slice(0, 5).map((r) => r.id))
  console.log(closed)
  await browser.close()
})()
