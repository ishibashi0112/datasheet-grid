const { open, shot, cell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/')
  const b = await cell(page, 1, 'labels').boundingBox()
  await page.mouse.move(b.x + 50, b.y + 18); await page.waitForTimeout(300)
  await page.mouse.move(b.x + 60, b.y + 18); await page.waitForTimeout(1500)
  console.log('tooltip', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map(t => t.innerText + ' @' + JSON.stringify(t.getBoundingClientRect()))))
  await page.screenshot({ path: __dirname + '/shots/tooltip.png', clip: { x: b.x - 50, y: b.y - 80, width: 500, height: 160 } })
  // 候補に無い値・切れていない担当
  const b2 = await cell(page, 2, 'assignees').boundingBox()
  await page.mouse.move(b2.x + 30, b2.y + 18); await page.waitForTimeout(1500)
  console.log('tooltip2', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map(t => t.innerText)))
  await browser.close()
})()
