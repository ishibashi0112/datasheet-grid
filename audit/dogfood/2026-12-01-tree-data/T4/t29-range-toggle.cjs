const { open, focusInfo, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  const k = page.keyboard
  for (let i = 0; i < 9; i++) await k.press('Tab')
  await page.waitForTimeout(200)
  await shot(page, '29-tab-in-focus', { clip: { x: 0, y: 40, width: 700, height: 200 } })
  await k.press('ArrowRight'); await k.press('ArrowRight')
  await k.press('ArrowDown'); await k.press('ArrowDown') // 111
  await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown') // 111..113
  console.log('範囲', JSON.stringify(await page.evaluate(() => window.__grid.getSelection())), JSON.stringify(await focusInfo(page)))
  await k.press('Alt+Shift+ArrowDown'); await page.waitForTimeout(300)
  const st = await page.evaluate(() => ({ closed: ['111', '112', '113'].map((k) => k + ':' + !(window.__grid.getState().closedTreeRows.includes(k) === false)), sel: window.__grid.getSelection() }))
  console.log('範囲で Alt+Shift+↓', JSON.stringify(st), JSON.stringify(await focusInfo(page)), JSON.stringify(await page.evaluate(() => window.__treeLog)))
  await shot(page, '29-range-toggle', { clip: { x: 0, y: 88, width: 700, height: 400 } })
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
