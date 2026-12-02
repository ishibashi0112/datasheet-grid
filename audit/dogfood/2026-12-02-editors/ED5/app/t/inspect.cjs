const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '')
  const rows = await page.evaluate(() => window.__rows().slice(0, 40).map((r) => [r.id, r.kind, JSON.stringify(r.detail)]))
  console.log(rows.map((r) => r.join(' ')).join('\n'))
  // scroll to detail column
  const info = await page.evaluate(() => {
    const out = []
    document.querySelectorAll('.ssg-body-row[data-pane="center"]').forEach((row) => {
      const c = row.querySelector('[data-ssg-col-key="detail"]')
      if (c) out.push(row.getAttribute('data-row-key') + ' | ' + c.innerHTML.slice(0, 300))
    })
    return out.slice(0, 12)
  })
  console.log(info.join('\n'))
  await browser.close()
})()
