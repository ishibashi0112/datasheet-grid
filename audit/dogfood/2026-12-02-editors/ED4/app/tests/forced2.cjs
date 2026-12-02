const { open, selectCell } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/', forcedColors: 'active' })
  await selectCell(page, 'S0005', 'value'); await page.keyboard.type('1205'); await page.waitForTimeout(400)
  console.log(JSON.stringify(await page.evaluate(() => {
    const pick = (sel) => { const e = document.querySelector(sel); const s = getComputedStyle(e); return { sel, bg: s.backgroundColor, color: s.color, border: s.border, outline: s.outline, fw: s.fontWeight, boxShadow: s.boxShadow } }
    return [pick('.ssg-dp-day--selected'), pick('.ssg-dp-day--today'), pick('.ssg-dp-day:not(.ssg-dp-day--today):not(.ssg-dp-day--selected):not(.ssg-dp-day--out)'), pick('.ssg-dp-day--out')]
  }), null, 1))
  await browser.close()
})()
