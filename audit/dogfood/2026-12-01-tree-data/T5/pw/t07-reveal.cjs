const { open, frames, checkTree } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=1&persist=0')
  await page.waitForTimeout(300)
  const flushName = process.argv[3] || 'none'
  for (const key of ['L000008', 'L012345', 'L019990', 'L005000']) {
    const r = await page.evaluate(({ key, flushName }) => {
      const g = window.grid
      if (flushName === 'react') window.reactFlushSync(() => g.revealRow(key))
      else { g.revealRow(key); if (flushName === 'solid') window.solidFlush() }
      return g.getViewRowIndex(key)
    }, { key, flushName })
    await frames(page, 4)
    await page.waitForTimeout(300)
    const vis = await page.evaluate((key) => {
      const e = document.querySelector(`[role="row"][data-pane="center"][data-row-key="${key}"]`)
      if (!e) return 'DOM に無い'
      const b = e.getBoundingClientRect()
      const body = document.querySelector('.ssg-root').getBoundingClientRect()
      return `top ${Math.round(b.top)} (表 ${Math.round(body.top)}-${Math.round(body.bottom)})`
    }, key)
    console.log(key, '同期の index', r, '後の index', await page.evaluate((k) => window.grid.getViewRowIndex(k), key), vis)
    await checkTree(page, 'reveal ' + key)
  }
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
