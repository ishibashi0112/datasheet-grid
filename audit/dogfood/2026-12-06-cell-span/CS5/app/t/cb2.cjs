const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('fail=0&confirmSpan=1')
  const vals = () => page.evaluate(() => window.__app.rows().slice(0, 8).map((r) => `${r.id}:${r.confirmed ? 1 : 0}`).join(' '))
  const sel = () => page.evaluate(() => JSON.stringify(window.__app.grid().getSelection()))
  const b = await page.evaluate(() => { const c = document.querySelector('.ssg-body-row[data-row-key="S1"] .ssg-body-cell[data-ssg-col-key="phone"]').getBoundingClientRect(); return { x: c.x + 20, y: c.y + 10 } })
  await page.mouse.click(b.x, b.y); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(200)
  console.log('start', await vals(), await sel())
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(300); console.log('space', i + 1, await vals(), await sel()) }
  await browser.close()
})()
