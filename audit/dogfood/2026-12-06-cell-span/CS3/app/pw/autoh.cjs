const { open, shot } = require('./lib.cjs')
;(async () => {
  for (const q of ['?span=0', '?span=1']) {
    const { browser, page, logs } = await open(q)
    await page.evaluate(() => window.__grid.scrollToRow(105, { align: 'start' }))
    await page.waitForTimeout(500)
    const info = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.ssg-body-row[data-pane="center"], .ssg-body-row')].filter(r => ['ORD-000005-087', 'ORD-000005-092', 'ORD-000005-086'].includes(r.getAttribute('data-row-key')))
      return rows.map(r => ({ key: r.getAttribute('data-row-key'), pane: r.getAttribute('data-pane'), h: r.style.height, memo: r.querySelector('[data-ssg-col-key="memo"]')?.textContent, memoH: r.querySelector('[data-ssg-col-key="memo"]')?.getBoundingClientRect().height }))
    })
    console.log(q, JSON.stringify(info))
    const memos = await page.evaluate(() => window.__rows().slice(100, 130).map((r, i) => [i + 100, r.id, JSON.stringify(r.memo)]).filter(x => x[2].includes('\\n')))
    console.log(memos)
    await shot(page, 'autoh' + q.replace(/\W/g, ''))
    console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
