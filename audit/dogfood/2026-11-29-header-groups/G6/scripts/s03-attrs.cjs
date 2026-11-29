const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5606/', { wait: 1500 })
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row[data-row-index="0"]')
    const hdr = [...document.querySelectorAll('.ssg-header-row .ssg-header-cell')].slice(0, 6).map((c) => c.outerHTML.slice(0, 400))
    return { row: row?.outerHTML.slice(0, 1500), hdr, scroller: [...document.querySelectorAll('.ssg-root *')].filter((e) => { const s = getComputedStyle(e); return (s.overflowX === 'auto' || s.overflowX === 'scroll') }).map((e) => e.className) }
  })
  console.log(JSON.stringify(html, null, 1))
  await browser.close()
})()
