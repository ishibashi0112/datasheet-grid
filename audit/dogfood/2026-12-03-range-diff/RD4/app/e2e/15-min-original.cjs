const { open, shot } = require('./lib.cjs')
;(async () => {
  for (const q of ['', '?auto=0']) {
    const { browser, page, logs } = await open({ query: 'min/original.html' + q, dsf: 2 })
    const info = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row')].map((r) => `${r.getAttribute('data-row-key')} h=${r.style.height} ` + [...r.querySelectorAll('.ssg-body-cell--with-original')].map((c) => { const v = c.querySelector('.ssg-cell-value').getBoundingClientRect(); const o = c.querySelector('.ssg-diff-original').getBoundingClientRect(); return `${c.getAttribute('data-ssg-col-key')}: value ${Math.round(v.x)} w${Math.round(v.width)} / original ${Math.round(o.x)} w${Math.round(o.width)}` }).join(' | ')))
    console.log(q || '(autoHeight)', JSON.stringify(info, null, 1))
    await shot(page, '15-min-original' + (q ? '-noauto' : ''), { clip: { x: 0, y: 0, width: 700, height: 300 } })
    console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
