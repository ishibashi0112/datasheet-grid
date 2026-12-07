const { open } = require('./common.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  await page.screenshot({ path: '../shots/01-initial.png' })
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-header-filter-row')]
    return {
      hfRows: rows.length,
      roles: rows.map((r) => r.getAttribute('role') + ' ri=' + r.getAttribute('aria-rowindex')),
      cells: [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => ({ key: c.getAttribute('data-ssg-header-filter-key'), html: c.innerHTML.slice(0, 200) })),
      rowcount: document.querySelector('[role=grid],[role=treegrid]')?.getAttribute('aria-rowcount'),
    }
  })
  console.log(JSON.stringify(info, null, 1))
  console.log(logs.join('\n'))
  await browser.close()
})()
