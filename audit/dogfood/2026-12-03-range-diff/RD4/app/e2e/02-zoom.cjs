const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ dsf: 2 })
  await shot(page, '02-removed-zoom', { clip: { x: 16, y: 380, width: 1050, height: 360 } })
  const info = await page.evaluate(() => {
    const row = document.querySelector('.app > .ssg-root .ssg-body-row--removed, .ssg-body-row--removed')
    const rows = [...document.querySelectorAll('.ssg-body-row--removed')].filter((r) => r.closest('dialog') == null)
    return rows.slice(0, 3).map((r) => ({
      key: r.getAttribute('data-row-key'),
      pane: r.getAttribute('data-pane'),
      role: r.getAttribute('role'),
      ariaRowIndex: r.getAttribute('aria-rowindex'),
      label: r.getAttribute('aria-label'),
      cells: [...r.children].map((c) => `${c.getAttribute('role')}|${c.className}|${getComputedStyle(c).textDecorationLine}|${c.getAttribute('aria-label') ?? ''}|${c.getAttribute('aria-description') ?? ''}|${(c.textContent || '').slice(0, 12)}`),
    }))
  })
  console.log(JSON.stringify(info, null, 2))
  await browser.close()
})()
