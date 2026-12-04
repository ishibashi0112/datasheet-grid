const { open, activeCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const r = await page.evaluate(() => {
    const g = window.__rd4.main()
    return { v003: g.getViewRowIndex('cl-003'), v004: g.getViewRowIndex('cl-004'), v005: g.getViewRowIndex('cl-005'), rowNo005: g.getRowNumber?.('cl-005'), rowNo004: g.getRowNumber?.('cl-004') }
  })
  console.log(JSON.stringify(r))
  await page.evaluate(() => { const g = window.__rd4.main(); g.selectCell(3, 1); g.focus() })
  await page.waitForTimeout(200)
  console.log('selectCell(3,1) →', JSON.stringify(await activeCell(page, '.app > .ssg-root')), await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-bar-chip')].slice(-4).map((e) => e.textContent)))
  // そこで文字を打つと?
  await page.keyboard.type('Z')
  await page.waitForTimeout(200)
  const editing = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value)
  console.log('typing Z → editor', editing)
  await page.keyboard.press('Escape')
  // getState / getSelection
  const st = await page.evaluate(() => { const g = window.__rd4.main(); return JSON.stringify(g.getSelection?.() ?? null) })
  console.log('selection', st)
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
