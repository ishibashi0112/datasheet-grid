const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const info = await page.evaluate(() => {
    const hdr = [...document.querySelectorAll('[role="columnheader"]')].map((h) => ({ attrs: [...h.attributes].map((a) => `${a.name}=${a.value.slice(0, 60)}`).join(' '), text: h.textContent.trim().slice(0, 20) }))
    const scroller = document.querySelector('.ssg-root [style*="overflow"]')
    const sc = [...document.querySelectorAll('.ssg-root *')].filter((e) => { const s = getComputedStyle(e); return (s.overflowY === 'auto' || s.overflowY === 'scroll') && e.scrollHeight > e.clientHeight }).map((e) => e.className)
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 3).map((r) => [...r.attributes].map((a) => `${a.name}=${a.value.slice(0, 60)}`).join(' '))
    const panes = [...new Set([...document.querySelectorAll('.ssg-body-row')].map((r) => r.getAttribute('data-pane')))]
    return { hdr, sc, rows, panes, rowsCount: document.querySelectorAll('.ssg-body-row').length }
  })
  console.log(JSON.stringify(info, null, 1))
  await browser.close()
})()
