const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '')
  await page.evaluate(() => { const v = document.querySelector('.ssg-root [data-ssg-scroll], .ssg-scroll-container'); })
  // find scroll container
  const sc = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.ssg-root *')].filter((e) => e.scrollHeight > e.clientHeight + 100 && getComputedStyle(e).overflowY !== 'visible')
    return els.map((e) => e.className + ' ' + e.scrollHeight)
  })
  console.log(sc)
  await page.mouse.move(700, 400)
  await page.mouse.wheel(0, 36 * 16)
  await page.waitForTimeout(400)
  await page.mouse.wheel(1000, 0)
  await page.waitForTimeout(400)
  await shot(page, 'detail-col')
  const info = await page.evaluate(() => {
    const out = []
    document.querySelectorAll('.ssg-body-row[data-pane="center"]').forEach((row) => {
      const c = row.querySelector('[data-ssg-col-key="detail"]')
      if (c) out.push(row.getAttribute('data-row-key') + ' | ' + c.innerHTML.slice(0, 400))
    })
    return out
  })
  console.log(info.filter((s) => /b19 |b23 |b27 |b31 /.test(s)).join('\n'))
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
