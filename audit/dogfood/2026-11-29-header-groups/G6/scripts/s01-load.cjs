const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await open('http://localhost:5606/', { wait: 1500 })
  await shot('01-load')
  await shot('01-load-header', { clip: { x: 0, y: 40, width: 1400, height: 180 } })
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[role="row"]')].slice(0, 6).map((r) => ({ idx: r.getAttribute('aria-rowindex'), cls: r.className, cells: [...r.querySelectorAll('[role="columnheader"]')].slice(0, 8).map((c) => `${c.textContent.trim().slice(0, 30)}|cs=${c.getAttribute('aria-colspan')}|ci=${c.getAttribute('aria-colindex')}`) }))
    return { rows, calls: window.__g6.renderHeaderCalls, groupCells: document.querySelectorAll('.ssg-col-group-cell').length }
  })
  console.log(JSON.stringify(info, null, 1))
  console.log(logs.join('\n'))
  await browser.close()
})()
