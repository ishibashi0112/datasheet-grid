const { open } = require('./lib.cjs')
;(async () => {
  for (const ctx of [{ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, {}]) {
    const { browser, page } = await open('/', { context: ctx })
    const res = await page.evaluate(() => {
      const coarse = matchMedia('(pointer: coarse)').matches
      const t = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="111"] .ssg-tree-toggle')
      const r = t.getBoundingClientRect()
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2
      const hits = []
      for (const d of [9, 11, 13, 16, 20]) {
        for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d]]) {
          const el = document.elementFromPoint(cx + dx, cy + dy)
          hits.push(`${dx},${dy}:${el?.closest('.ssg-tree-toggle') ? 'TOGGLE' : el?.className?.toString().slice(0, 20)}`)
        }
      }
      const before = getComputedStyle(t, '::before')
      const after = getComputedStyle(t, '::after')
      return { coarse, size: [r.width, r.height], hits, before: [before.content, before.inset, before.width], after: [after.content, after.inset, after.width] }
    })
    console.log(JSON.stringify(res))
    await browser.close()
  }
})()
