const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  const info = await page.evaluate(() => {
    const root = document.querySelector('.app > .ssg-root')
    const grid = root.querySelector('[role="grid"]')
    const rows = [...root.querySelectorAll('[role="row"][data-pane="left"], [role="row"]:not([data-pane])')].slice(0, 12)
    return {
      rowcount: grid.getAttribute('aria-rowcount'),
      colcount: grid.getAttribute('aria-colcount'),
      rows: rows.map((r) => `${r.getAttribute('data-row-key')} idx=${r.getAttribute('aria-rowindex')} hdr="${r.querySelector('[role="rowheader"]')?.textContent}" hdrLabel=${r.querySelector('[role="rowheader"]')?.getAttribute('aria-label')} hdrDesc=${r.querySelector('[role="rowheader"]')?.getAttribute('aria-description')} cls=${r.className}`),
      live: [...document.querySelectorAll('[aria-live]')].map((e) => `${e.className} live=${e.getAttribute('aria-live')} text="${e.textContent}"`),
    }
  })
  console.log(JSON.stringify(info, null, 2))
  await browser.close()
})()
