const L = require('./lib.cjs')
const q = process.argv[2] || ''
;(async () => {
  const { browser, page, logs } = await L.launch({ dsf: 2 })
  await L.open(page, `?fail=none${q}`)
  await L.clickCell(page, 4, 'name')
  await page.keyboard.press('Delete')
  await page.waitForTimeout(150)
  await page.evaluate(() => window.__app.grid.setScrollPosition({ left: 0 }))
  await page.waitForTimeout(200)
  const box = await page.locator('.ssg-root').boundingBox()
  await page.mouse.move(700, 700)
  await page.screenshot({ path: `${L.SHOTS}/bleed0${q.replace(/[^a-z0-9]/g, '')}.png`, clip: { x: box.x, y: box.y + 100, width: 600, height: 140 } })
  await page.evaluate(() => window.__app.grid.setScrollPosition({ left: 120 }))
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${L.SHOTS}/bleed120${q.replace(/[^a-z0-9]/g, '')}.png`, clip: { x: box.x, y: box.y + 100, width: 600, height: 140 } })
  const bg = await page.evaluate(() => {
    const c = document.querySelector('.ssg-body-row[data-row-key="4"] [data-ssg-col-key="name"]')
    return { cls: c.className, bg: getComputedStyle(c).backgroundColor, bgImage: getComputedStyle(c).backgroundImage }
  })
  console.log(JSON.stringify(bg))
  await browser.close()
})()
