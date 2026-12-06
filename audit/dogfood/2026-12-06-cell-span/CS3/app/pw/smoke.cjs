const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '')
  console.log(await shot(page, 'smoke'))
  const info = await page.evaluate(() => {
    const spanned = [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 5).map((e) => ({ cls: e.className, rs: e.getAttribute('data-ssg-row-span'), ars: e.getAttribute('aria-rowspan'), text: e.textContent, html: e.outerHTML.slice(0, 400) }))
    const firstCell = document.querySelector('.ssg-body-cell')?.outerHTML.slice(0, 500)
    const row = document.querySelector('[role="row"][aria-rowindex]')?.outerHTML.slice(0, 600)
    return { spanned, firstCell, row, grid: document.querySelector('[role="grid"], [role="treegrid"]')?.getAttribute('aria-rowcount') }
  })
  console.log(JSON.stringify(info, null, 1))
  console.log(logs.join('\n'))
  await browser.close()
})()
