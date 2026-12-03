const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/?failEvery=0', forcedColors: 'active', dpr: 3 })
  const chip = await page.$('.ssg-multi-select-chip')
  const b = await chip.boundingBox()
  await shot(page, '17-forced-chip-zoom', { clip: { x: b.x - 6, y: b.y - 6, width: 200, height: b.height + 12 } })
  console.log(await page.evaluate(() => { const c = document.querySelector('.ssg-multi-select-chip'); const s = getComputedStyle(c); return { border: s.border, borderTop: s.borderTopWidth + ' ' + s.borderTopStyle, outline: s.outline, h: c.getBoundingClientRect().height, parentH: c.parentElement.getBoundingClientRect().height, overflow: getComputedStyle(c.parentElement).overflow } }))
  await browser.close()
})()
