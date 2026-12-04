const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ dsf: 2, query: '?deco=extra' })
  // cl-003 の本文(変更 + 飾り「法務(論点)」)と見出し(メモ + 飾り)
  const r = await page.evaluate(() => { const c = document.querySelector('.app > .ssg-root .ssg-body-row[data-row-key="cl-003"] [data-ssg-col-key="heading"]').getBoundingClientRect(); return { x: c.x, y: c.y } })
  await shot(page, '18-mark-under-deco', { clip: { x: r.x - 10, y: r.y - 20, width: 700, height: 160 } })
  const z = await page.evaluate(() => {
    const cell = document.querySelector('.app > .ssg-root .ssg-body-row[data-row-key="cl-003"] [data-ssg-col-key="body"]')
    const mark = cell.querySelector('.ssg-unsaved-mark')
    const mb = mark.getBoundingClientRect()
    const top = document.elementFromPoint(mb.x + 2, mb.y + 2)
    const deco = document.querySelector('[data-ssg-range-decoration="x-1"]')
    return { mark: `${mb.x},${mb.y} ${mb.width}x${mb.height}`, topEl: top?.className, decoZ: getComputedStyle(deco).zIndex, decoBorder: getComputedStyle(deco).borderTopWidth, decoBg: getComputedStyle(deco).backgroundColor }
  })
  console.log(z)
  await browser.close()
})()
