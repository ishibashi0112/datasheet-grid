const L = require('./lib.cjs')
;(async () => {
  for (const q of ['', '?plain=1']) {
    const { browser, page, logs, shot } = await L.open('http://localhost:5606/' + q, { wait: 1500 })
    await page.evaluate(() => { for (const k of ['w2', 'w3', 'w5']) window.__g6.grid().setColumnGroupOpen(k, false) }); await page.waitForTimeout(400)
    await shot('16R-closed' + (q ? '-plain' : ''), { clip: { x: 0, y: 85, width: 900, height: 110 } })
    // hover w3 (closed)
    const r = await L.rectOf(page, L.groupSel('w3')); await page.mouse.move(r.cx, r.cy); await page.waitForTimeout(300)
    await shot('16R-closed-hover' + (q ? '-plain' : ''), { clip: { x: 0, y: 85, width: 900, height: 110 } })
    console.log(q, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell--closed')].map((c) => { const t = c.querySelector('.ssg-col-group-title').getBoundingClientRect(); const b = c.querySelector('.ssg-col-group-toggle').getBoundingClientRect(); const cr = c.getBoundingClientRect(); return { key: c.dataset.ssgColGroup, cell: [cr.x, cr.width], title: [t.x, t.width], toggle: [b.x, b.width], tooltip: c.querySelector('.ssg-col-group-title').getAttribute('data-ssg-tooltip') } }))))
    console.log(logs.filter((l) => !l.includes('[debug]')).join('\n'))
    await browser.close()
  }
})()
