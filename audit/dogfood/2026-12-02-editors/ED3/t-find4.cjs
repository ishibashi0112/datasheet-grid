const { open, shot, cell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/?rows=20', { dsf: 2 })
  await cell(page, 1, 'title').click()
  await page.keyboard.press('Control+f'); await page.waitForTimeout(300)
  await page.keyboard.type('UI、'); await page.waitForTimeout(1500)
  const marks = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-mark')].map(m => { const r = m.closest('[data-row-key]'); return r.getAttribute('data-row-key') + ':' + m.parentElement.outerHTML.slice(0, 300) }))
  console.log(marks)
  const box = await page.locator('[data-row-key="7"] [data-ssg-col-key="labels"]').first().boundingBox()
  await page.screenshot({ path: __dirname + '/shots/find-ui-sep-zoom.png', clip: { x: box.x - 10, y: box.y - 80, width: 300, height: 140 } })
  await page.locator('.ssg-find-bar input').fill('、'); await page.waitForTimeout(1500)
  for (let i = 0; i < 6; i++) { console.log(await page.evaluate(() => document.querySelector('.ssg-find-bar')?.innerText.split('\n')[0]), JSON.stringify(await page.evaluate(() => window.__app.grid().getActiveCell())), await page.evaluate(() => document.querySelectorAll('.ssg-find-mark--current').length)); await page.keyboard.press('Enter'); await page.waitForTimeout(200) }
  await browser.close()
})()
