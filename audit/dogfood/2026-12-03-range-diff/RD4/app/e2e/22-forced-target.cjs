const { open, shot } = require('./lib.cjs')
;(async () => {
  for (const forced of ['none', 'active']) {
    const { browser, page } = await open({ forcedColors: forced, dsf: 2 })
    await page.evaluate(() => window.__rd4.main().goToNextChange()); await page.waitForTimeout(100)
    await page.evaluate(() => window.__rd4.main().goToNextChange()); await page.waitForTimeout(500)
    const t = await page.evaluate(() => { const e = document.querySelector('.app > .ssg-root .ssg-body-row--change-target[data-pane="center"]'); const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); const s = (p) => { const x = getComputedStyle(e, p); return `content=${x.content} pos=${x.position} bt=${x.borderTopStyle}/${x.borderTopWidth}/${x.borderTopColor} bb=${x.borderBottomStyle}/${x.borderBottomColor} bs=${x.boxShadow} bg=${x.backgroundColor} fca=${x.forcedColorAdjust}` }; return { y: b.y, h: b.height, row: `bs=${cs.boxShadow} outline=${cs.outlineStyle}`, before: s('::before'), after: s('::after') } })
    console.log(forced, JSON.stringify(t, null, 1))
    await shot(page, `22-target-${forced}`, { clip: { x: 16, y: t.y - 15, width: 1050, height: t.h + 30 } })
    await browser.close()
  }
})()
