const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('fail=0')
  const cnt = () => logs.filter((l) => l.includes('RUN_WITH_ANCESTOR_OWNER] runWith')).length
  const colX = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-cell[data-ssg-col-key]')].map((h) => { const r = h.getBoundingClientRect(); return [h.getAttribute('data-ssg-col-key'), r.x + r.width / 2] })))
  const rowY = async (k) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); const r = e.getBoundingClientRect(); return r.y + r.height / 2 }, k)
  console.log('load', cnt())
  await page.mouse.click(colX.staff, await rowY('S2'))
  await page.keyboard.press('Control+f'); await page.waitForTimeout(300); console.log('ctrl+f', cnt())
  await page.keyboard.type('渋谷店'); await page.waitForTimeout(800); console.log('type 渋谷店', cnt())
  await page.keyboard.press('Enter'); await page.waitForTimeout(300); console.log('enter', cnt())
  await page.keyboard.press('Control+a'); await page.keyboard.type('中番'); await page.waitForTimeout(1000); console.log('type 中番', cnt())
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(250) }
  console.log('enter x3', cnt())
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); console.log('escape', cnt())
  // ふつうの編集
  await page.mouse.click(colX.staff, await rowY('S2')); await page.keyboard.press('F2'); await page.keyboard.type('X'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); console.log('edit', cnt())
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 50000 }); await page.waitForTimeout(400); console.log('scroll', cnt())
  console.log(logs.filter((l) => l.includes('RUN_WITH_ANCESTOR_OWNER] runWith')).length ? logs.find((l) => l.includes('in <App>')) : '')
  await browser.close()
})()
