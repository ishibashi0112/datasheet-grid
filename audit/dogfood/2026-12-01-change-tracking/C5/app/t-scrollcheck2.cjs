const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.launch()
  await L.open(page, `?fail=none`)
  await page.evaluate(() => {
    const g = window.__app.grid
    g.applyRows((prev) => prev.map((r) => (r.id % 37 === 0 ? { ...r, d20: r.d20 === 'N' ? 'D' : 'N', d2: 'P' } : r)))
  })
  await page.waitForTimeout(300)
  const body = await page.locator('.ssg-body-row[data-pane="center"]').first().boundingBox()
  await page.mouse.move(body.x + 300, body.y + 200)
  for (const [dx, dy] of [[0, 0], [0, 3000], [0, 2000], [600, 0]]) {
    await page.mouse.wheel(dx, dy)
    await page.waitForTimeout(250)
    const info = await page.evaluate(() => ({ pos: window.__app.grid.getScrollPosition(), marked: [...document.querySelectorAll('.ssg-body-cell--unsaved')].map(c => c.closest('.ssg-body-row').dataset.rowKey + '/' + c.dataset.ssgColKey), cols: [...new Set([...document.querySelectorAll('.ssg-body-row[data-pane=center] [data-ssg-col-key]')].map(c=>c.dataset.ssgColKey))].join(',') }))
    console.log(JSON.stringify(info))
    await L.checkMarks(page, `${dx},${dy}`)
  }
  await browser.close()
})()
