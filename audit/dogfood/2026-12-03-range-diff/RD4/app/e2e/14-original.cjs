const { open, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ dsf: 1 })
  await page.getByLabel('前の文も並べる').check()
  await page.waitForTimeout(800)
  const info = await page.evaluate(() => {
    const root = document.querySelector('.app > .ssg-root')
    const rows = [...root.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 6).map((r) => `${r.getAttribute('data-row-key')} h=${r.style.height}`)
    const cell = root.querySelector('.ssg-body-row[data-pane="center"][data-row-key="cl-003"] [data-ssg-col-key="body"]')
    const val = cell.querySelector('.ssg-cell-value')
    const orig = cell.querySelector('.ssg-diff-original')
    const rect = (e) => { const b = e.getBoundingClientRect(); return `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.width)}x${Math.round(b.height)}` }
    const art = root.querySelector('.ssg-body-row[data-row-key="cl-003"] [data-ssg-col-key="article"]')
    return { rows, cellHtml: cell.outerHTML.slice(0, 1500), cellRect: rect(cell), valRect: val && rect(val), origRect: orig && rect(orig), origStyle: orig && `${getComputedStyle(orig).whiteSpace} ${getComputedStyle(orig).display}`, artRect: art && rect(art), artText: art?.textContent }
  })
  console.log(JSON.stringify(info, null, 1))
  await shot(page, '14-showOriginal')
  await browser.close()
})()
