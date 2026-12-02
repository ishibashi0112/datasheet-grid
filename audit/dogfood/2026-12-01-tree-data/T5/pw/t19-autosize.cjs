const { open, frames } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=all&persist=0')
  await page.waitForTimeout(300)
  const trunc = () => page.evaluate(() => {
    const out = []
    for (const cell of document.querySelectorAll('[role="row"][data-pane="center"] .ssg-tree-cell')) {
      const n = cell.querySelector('.bom-name'); const cb = cell.getBoundingClientRect(); const nb = n.getBoundingClientRect()
      if (nb.right > cb.right + 0.5) out.push(`${cell.closest('[role=row]').getAttribute('data-row-key')} L${cell.closest('[role=row]').getAttribute('aria-level')} ${n.textContent} ${Math.round(nb.right - cb.right)}px`)
    }
    return out
  })
  const dbl = async () => { const rb = await page.evaluate(() => { const r = document.querySelector('[role="columnheader"][data-ssg-col-key="name"] .ssg-header-resize').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }); await page.mouse.move(rb.x, rb.y); await page.mouse.dblclick(rb.x, rb.y); await frames(page, 3); await page.waitForTimeout(200) }
  const width = () => page.evaluate(() => Math.round(document.querySelector('[role="columnheader"][data-ssg-col-key="name"]').getBoundingClientRect().width))
  // 最初は 260 なので切れない。いったん狭くする(80px)
  await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80 } })); await frames(page, 2)
  console.log('80px で切れた行', (await trunc()).length)
  await dbl()
  console.log('自動調整後の幅', await width(), '切れた', JSON.stringify((await trunc()).slice(0, 5)), 'diag', logs.filter((x) => /HUGE_FAN_OUT/.test(x)).length)
  // 深い行がある所へスクロール
  for (const top of [7000, 50000, 200000, 500000]) {
    await page.evaluate((t) => window.grid.setScrollPosition({ top: t }), top); await frames(page, 3)
    const t = await trunc()
    console.log('scroll', top, '切れた', t.length, JSON.stringify(t.slice(0, 3)), 'diag', logs.filter((x) => /HUGE_FAN_OUT/.test(x)).length)
  }
  // 見出しの境目のダブルクリック
  await page.evaluate(() => window.grid.applyState({ columnWidths: { name: 80 } })); await frames(page, 2)
  await page.evaluate(() => window.grid.setScrollPosition({ top: 0 })); await frames(page, 2)
  const rb = await page.evaluate(() => { const r = document.querySelector('[role="columnheader"][data-ssg-col-key="name"] .ssg-header-resize').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  await page.mouse.move(rb.x, rb.y); await page.mouse.dblclick(rb.x, rb.y); await frames(page, 3)
  console.log('境目ダブルクリック後の幅', await width(), '切れた', (await trunc()).length, 'diag', logs.filter((x) => /HUGE_FAN_OUT/.test(x)).length)
  // 閉じてから自動調整 → 開く
  await page.evaluate(() => window.grid.collapseAllTreeRows()); await frames(page, 2)
  await dbl()
  console.log('全部閉じて自動調整の幅', await width(), 'diag', logs.filter((x) => /HUGE_FAN_OUT/.test(x)).length)
  await page.evaluate(() => window.grid.expandAllTreeRows()); await frames(page, 3)
  console.log('開いた後 切れた', (await trunc()).length, 'diag', logs.filter((x) => /HUGE_FAN_OUT/.test(x)).length)
  console.log(logs.filter(l => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 200)).join('\n'))
  await browser.close()
})()
