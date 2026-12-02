const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const check = () => page.evaluate(() => {
    const LBL = {}; for (const el of []) {}
    const rows = new Map(window.__app.rows().map(r => [String(r.id), r]))
    let bad = [], n = 0
    for (const rowEl of document.querySelectorAll('[data-pane=center][data-row-key]')) {
      const r = rows.get(rowEl.getAttribute('data-row-key')); if (!r) continue
      const chips = [...rowEl.querySelectorAll('[data-ssg-col-key="labels"] .ssg-multi-select-chip')].length
      const dt = rowEl.querySelector('[data-ssg-col-key="updatedAt"]')?.innerText
      n++
      if (chips !== r.labels.length) bad.push([r.id, 'chips', chips, r.labels.length])
      if (r.updatedAt && dt !== r.updatedAt.replace('T', ' ')) bad.push([r.id, 'dt', dt, r.updatedAt])
    }
    return { n, bad: bad.slice(0, 5) }
  })
  await page.mouse.move(700, 500)
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, 1200 * (i + 1)); await page.waitForTimeout(200); console.log('wheel', i, JSON.stringify(await check())) }
  for (const top of [500000, 1200000, 1799000, 0]) { await page.evaluate((top) => window.__app.grid().setScrollPosition({ top }), top); await page.waitForTimeout(300); console.log('jump', top, JSON.stringify(await check())) }
  await page.mouse.wheel(600, 0); await page.waitForTimeout(300); console.log('h', JSON.stringify(await check()))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
