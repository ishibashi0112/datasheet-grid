const { open, shot } = require('./lib.cjs')
;(async () => {
  for (const mode of ['fmt', 'render']) {
    const { browser, page, logs } = await open({ url: `http://localhost:5654/?labels=${mode}` })
    const info = await page.evaluate(() => ({ chips: document.querySelectorAll('.ssg-body-cell .ssg-multi-select-chip').length, checkboxes: document.querySelectorAll('[role=gridcell] [role=checkbox]').length }))
    console.log(mode, JSON.stringify(info))
    await shot(page, `20-labels-${mode}`, { clip: { x: 0, y: 90, width: 1210, height: 480 } })
    console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
