const { open, shot } = require('./lib.cjs')
;(async () => {
  for (const forced of ['none', 'active']) {
    const { browser, page } = await open({ forcedColors: forced, dsf: 2 })
    const get = () => page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-body-row--removed[data-row-key="cl-004"] [role=gridcell]')].map((c) => { const v = c.querySelector('.ssg-cell-value') || c; const cs = getComputedStyle(v); const cc = getComputedStyle(c); return `${c.getAttribute('data-ssg-col-key')}: value td=${cs.textDecorationLine} ${cs.textDecorationColor} / cell td=${cc.textDecorationLine}` }))
    console.log(forced, 'initial', await get())
    await page.evaluate(() => { const g = window.__rd4.main(); g.goToNextChange(); g.goToNextChange() })
    await page.waitForTimeout(400)
    console.log(forced, 'target', await get())
    const t = await page.evaluate(() => { const e = document.querySelector('.app > .ssg-root .ssg-body-row--change-target[data-pane="center"]'); const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); const bf = getComputedStyle(e, '::before'); const af = getComputedStyle(e, '::after'); return { y: b.y, h: b.height, boxShadow: cs.boxShadow, outline: cs.outline, before: `${bf.content} ${bf.borderTop} ${bf.boxShadow} ${bf.backgroundColor}`, after: `${af.content} ${af.borderTop} ${af.boxShadow} ${af.backgroundColor}` } })
    console.log(forced, JSON.stringify(t))
    await shot(page, `21-strike-${forced}`, { clip: { x: 16, y: t.y - 10, width: 1050, height: 80 } })
    await browser.close()
  }
})()
