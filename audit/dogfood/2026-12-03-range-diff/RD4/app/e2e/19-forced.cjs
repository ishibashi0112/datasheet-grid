const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ forcedColors: 'active', query: '?deco=extra' })
  console.log('forced', await page.evaluate(() => matchMedia('(forced-colors: active)').matches))
  await shot(page, '19-forced')
  // ▼ で削除の行の目印
  await page.evaluate(() => { const g = window.__rd4.main(); g.goToNextChange(); g.goToNextChange() })
  await page.waitForTimeout(400)
  await shot(page, '19-forced-target')
  const st = await page.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return 'none'; const cs = getComputedStyle(e); return `border=${cs.borderTopStyle} ${cs.borderTopWidth} ${cs.borderTopColor} outline=${cs.outlineStyle} bg=${cs.backgroundColor} color=${cs.color} td=${cs.textDecorationLine} fca=${cs.forcedColorAdjust}` }
    const pseudo = (s, p) => { const e = document.querySelector(s); if (!e) return 'none'; const cs = getComputedStyle(e, p); return `content=${cs.content} border=${cs.borderTopStyle} ${cs.borderTopWidth} ${cs.borderTopColor} bg=${cs.backgroundColor} bl=${cs.borderLeftStyle} ${cs.borderLeftWidth}` }
    return {
      deco: r('.app > .ssg-root .ssg-range-decoration'),
      label: r('.app > .ssg-root .ssg-range-decoration-label'),
      changedCell: r('.app > .ssg-root .ssg-body-cell--unsaved'),
      changedCellBefore: pseudo('.app > .ssg-root .ssg-body-cell--unsaved', '::before'),
      changedCellAfter: pseudo('.app > .ssg-root .ssg-body-cell--unsaved', '::after'),
      mark: r('.app > .ssg-root .ssg-unsaved-mark'),
      removedRow: r('.app > .ssg-root .ssg-body-row--removed'),
      removedCell: r('.app > .ssg-root .ssg-body-row--removed .ssg-cell-value'),
      target: r('.app > .ssg-root .ssg-body-row--change-target'),
      targetBefore: pseudo('.app > .ssg-root .ssg-body-row--change-target', '::before'),
      targetAfter: pseudo('.app > .ssg-root .ssg-body-row--change-target', '::after'),
      addedHdr: r('.app > .ssg-root .ssg-row-header-cell--added'),
      addedHdrBefore: pseudo('.app > .ssg-root .ssg-row-header-cell--added', '::before'),
      addedRow: r('.app > .ssg-root .ssg-body-row--added'),
    }
  })
  console.log(JSON.stringify(st, null, 1))
  await browser.close()
})()
