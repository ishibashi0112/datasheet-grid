const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.launch()
  await L.open(page, `?fail=none`)
  console.log(logs.join('\n'))
  const body = await page.locator('.ssg-body-row[data-pane="center"]').first().boundingBox()
  console.log(body)
  await page.mouse.move(body.x + 300, body.y + 200)
  for (const [dx, dy] of [[0, 90], [0, 3000], [500, 0]]) {
    await page.mouse.wheel(dx, dy)
    await page.waitForTimeout(200)
    console.log(await page.evaluate(() => JSON.stringify({ pos: window.__app.grid.getScrollPosition(), range: window.__app.grid.getVisibleRowRange(), keys: [...document.querySelectorAll('.ssg-body-row[data-pane=center]')].map(r => r.dataset.rowKey).slice(0, 5) })))
  }
  await browser.close()
})()
