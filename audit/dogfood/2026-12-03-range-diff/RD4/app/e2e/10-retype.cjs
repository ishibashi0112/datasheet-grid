const { open, shot, focusInfo, activeCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const main = '.app > .ssg-root'
  const changes = () => page.evaluate(() => { const c = window.__rd4.main().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, added: c.addedCount, removed: c.removedCount, first: c.rows.slice(0, 3).map((r) => `${r.rowKey}:${r.columnKeys.join(',')}`) } })
  const bar = () => page.evaluate(() => document.querySelector('.app > .ssg-root .ssg-bar-chip--diff').textContent)
  const base = await page.evaluate(() => [window.__rd4.baseline().find((r) => r.id === 'cl-006').owner, window.__rd4.rows().find((r) => r.id === 'cl-006').owner])
  console.log('baseline/current owner', base)
  // ▼ を 2 回(cl-003 → cl-004 削除 → cl-006 担当)はボタンでなくハンドルで
  await page.evaluate(() => { const g = window.__rd4.main(); g.goToNextChange(); g.goToNextChange(); g.goToNextChange() })
  await page.waitForTimeout(300)
  console.log('active', JSON.stringify(await activeCell(page, main)))
  console.log('focus', await focusInfo(page))
  // フォーカスはどこ? ハンドルで動かしたのでボタンのまま? → 表へ Tab で入る
  await page.mouse.click(700, 20)
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if ((await focusInfo(page)).includes('セルへの入力')) break
  }
  console.log('in grid, active', JSON.stringify(await activeCell(page, main)))
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  console.log('editor focus', await focusInfo(page))
  const opts = await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((o) => `${o.textContent}${o.getAttribute('aria-selected') === 'true' ? '*' : ''}`))
  console.log('options', opts)
  await shot(page, '10-select-open')
  // baseline の値まで ↑
  const curIdx = opts.findIndex((o) => o.endsWith('*'))
  const baseIdx = opts.findIndex((o) => o.replace('*', '') === base[0])
  const key = baseIdx < curIdx ? 'ArrowUp' : 'ArrowDown'
  for (let i = 0; i < Math.abs(baseIdx - curIdx); i++) await page.keyboard.press(key)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  console.log('after', await bar(), JSON.stringify(await changes()))
  console.log('cl-006 owner now', await page.evaluate(() => window.__rd4.rows().find((r) => r.id === 'cl-006').owner))
  const rowCls = await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root [data-row-key="cl-006"]')].map((r) => r.className))
  console.log('row cls', rowCls)
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
