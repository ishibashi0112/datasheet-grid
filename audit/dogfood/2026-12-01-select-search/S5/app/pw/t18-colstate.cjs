// 列を作り直す(部署の切り替え)ときに、列幅・並び替え・フィルター・選択・スクロールが残るか
const { open, clickCell, listState } = require('./lib.cjs')
const mode = process.argv[2] ?? 'memo'
;(async () => {
  const { browser, page, logs } = await open(`http://localhost:5615/?opts=${mode}`)
  // d1 の列幅を広げる(見出しの右端を引く)
  const h = page.locator('.ssg-header-cell[data-ssg-col-key="d1"]').first()
  const hb = await h.boundingBox()
  await page.mouse.move(hb.x + hb.width - 2, hb.y + hb.height / 2)
  await page.mouse.down()
  await page.mouse.move(hb.x + hb.width + 60, hb.y + hb.height / 2, { steps: 5 })
  await page.mouse.up()
  await page.waitForTimeout(200)
  const w1 = (await h.boundingBox()).width
  // 選択とスクロール
  await clickCell(page, 40, 'd5')
  const before = await page.evaluate(() => ({ active: window.__app.grid().getActiveCell(), scroll: window.__app.grid().getScrollPosition(), state: window.__app.grid().getState().columnWidths }))
  await page.evaluate(() => window.__app.setDept('pharm'))
  await page.waitForTimeout(300)
  const w2 = (await page.locator('.ssg-header-cell[data-ssg-col-key="d1"]').first().boundingBox()).width
  const after = await page.evaluate(() => ({ active: window.__app.grid().getActiveCell(), scroll: window.__app.grid().getScrollPosition(), state: window.__app.grid().getState().columnWidths }))
  console.log(mode, 'width', w1, '->', w2, 'before', JSON.stringify(before), 'after', JSON.stringify(after))
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 300)).join('\n'))
  await browser.close()
})()
