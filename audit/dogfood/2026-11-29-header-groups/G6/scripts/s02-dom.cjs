const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5606/', { wait: 1500 })
  const html = await page.evaluate(() => {
    const out = []
    for (const c of document.querySelectorAll('.ssg-col-group-cell')) {
      const r = c.getBoundingClientRect()
      out.push({ key: c.getAttribute('data-ssg-col-group'), rect: [r.x, r.y, r.width, r.height].map(Math.round), html: c.outerHTML.slice(0, 1500) })
    }
    const rows = [...document.querySelectorAll('[role="row"]')].filter((r) => !r.classList.contains('ssg-body-row')).map((r) => ({ idx: r.getAttribute('aria-rowindex'), cls: r.className, n: r.querySelectorAll('[role="columnheader"]').length, parent: r.parentElement.className }))
    return { out, rows, grid: document.querySelector('[role="grid"]')?.getAttribute('aria-rowcount') + ' / ' + document.querySelector('[role="grid"]')?.getAttribute('aria-colcount') }
  })
  console.log(JSON.stringify(html, null, 1))
  console.log(logs.filter((l) => !l.includes('[debug]')).join('\n'))
  await browser.close()
})()
