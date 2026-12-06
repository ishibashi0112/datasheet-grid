const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('?mode=tree', { dsf: 2 })
  await shot(page, 'tree-clip-zoom', { clip: { x: 13, y: 134, width: 480, height: 300 } })
  const info = await page.evaluate(() => {
    const sp = document.querySelector('.ssg-body-cell--spanned[data-ssg-col-key="orderNo"]')
    const content = sp.querySelector('.ssg-cell-span-content'); const val = sp.querySelector('.ssg-cell-value')
    const plain = [...document.querySelectorAll('.ssg-body-cell[data-ssg-col-key="orderNo"]')].find(c => !c.classList.contains('ssg-body-cell--spanned'))
    const cs = (e) => { const s = getComputedStyle(e); return { pad: s.padding, ov: s.overflow, to: s.textOverflow, ws: s.whiteSpace, w: e.getBoundingClientRect().width, sw: e.scrollWidth, pos: s.position, left: s.left, right: s.right } }
    return { span: cs(sp), content: cs(content), val: cs(val), plain: cs(plain), plainVal: cs(plain.querySelector('.ssg-cell-value') || plain) }
  })
  console.log(JSON.stringify(info, null, 1))
  await browser.close()
})()
