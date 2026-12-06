const { open, shot, spannedRect } = require('./lib.cjs')
;(async () => {
  for (const q of ['?n=20000&span=0', '?n=20000&span=1']) {
    const { browser, page, logs } = await open(q)
    await page.evaluate(() => window.__grid.scrollToRow(105, { align: 'start' }))
    await page.waitForTimeout(800)
    const info = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.ssg-body-row')].filter(r => ['ORD-000005-086', 'ORD-000005-087', 'ORD-000005-093'].includes(r.getAttribute('data-row-key')))
      return rows.map(r => ({ key: r.getAttribute('data-row-key'), pane: r.getAttribute('data-pane'), h: r.style.height }))
    })
    console.log(q, JSON.stringify(info))
    console.log(JSON.stringify(await spannedRect(page, 'orderNo')), JSON.stringify(await page.evaluate(() => window.__grid.getScrollPosition())))
    await shot(page, 'autoh2' + q.replace(/\W/g, ''))
    console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
