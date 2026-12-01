const { open, checkMarks, clickCell, typeInCell, cellBox } = require('./helpers.cjs')
;(async () => {
  const { browser, page, logs } = await open({ query: '?fail=0&detail=applyRows' })
  for (const k of ['INS-0002', 'INS-0003', 'INS-0004', 'INS-0005', 'INS-0006']) await typeInCell(page, k, 'pressure', '123')
  await page.evaluate(() => { window.__grid.setDetailRowExpanded('INS-0002', true); window.__grid.setDetailRowExpanded('INS-0004', true) })
  await page.waitForTimeout(500)
  await page.evaluate(() => { window.__grid.scrollToTop(); document.querySelector('main .ssg-scroll-container').scrollLeft = 0 })
  await page.waitForTimeout(300)
  console.log('detail expanded', JSON.stringify(await checkMarks(page)))
  // verify mark element aligned within its cell (visual rect check)
  const misalign = await page.evaluate(() => {
    const out = []
    document.querySelectorAll('main .ssg-body-cell--unsaved').forEach((c) => {
      const m = c.querySelector('.ssg-unsaved-mark').getBoundingClientRect(), r = c.getBoundingClientRect()
      if (Math.abs(m.left - r.left) > 2 || Math.abs(m.top - r.top) > 2) out.push(c.closest('.ssg-body-row').getAttribute('data-row-key'))
    })
    return out
  })
  console.log('misaligned marks', misalign)
  await page.screenshot({ path: 'shots/18-detail-expanded.png' })
  // scroll a little so the sticky label row overlaps first rows
  const sc = await page.locator('main .ssg-scroll-container').boundingBox()
  await page.mouse.move(sc.x + 400, sc.y + 300)
  await page.mouse.wheel(0, 70)
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'shots/18-sticky.png', clip: { x: 0, y: 140, width: 1000, height: 260 } })
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
