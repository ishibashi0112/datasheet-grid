const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await shot(page, '01-initial')
  console.log(await page.evaluate(() => ({
    rows: document.querySelectorAll('[role=row]').length,
    chips: document.querySelectorAll('.ssg-multi-select-chip').length,
    checkboxes: document.querySelectorAll('[role=checkbox]').length,
  })))
  console.log(logs.join('\n'))
  await browser.close()
})()
