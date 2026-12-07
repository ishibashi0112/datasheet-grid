const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  const cell = page.locator('[role="gridcell"]').filter({ hasText: '株式会社木村電機' }).first()
  await cell.click()
  const info = await page.evaluate(() => {
    const root = document.querySelector('.ssg-root')
    const els = [...root.querySelectorAll('*')].filter((e) => e.childElementCount === 0 && /セル|範囲/.test(e.textContent))
    return els.map((e) => e.className + ' :: ' + e.textContent + ' :: parent ' + e.parentElement.className)
  })
  console.log(info.join('\n'))
  await browser.close()
})()
