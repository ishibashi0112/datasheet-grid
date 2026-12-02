const { open, selectCell, rowById } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/' })
  const k = page.keyboard
  const log = () => page.evaluate(() => window.__rowsLog.length)
  const ch = () => page.evaluate(() => window.__grid.current.getChanges().rows.map(r => r.rowKey + ':' + JSON.stringify(r.row.value)))
  await selectCell(page, 'S0004', 'value')
  const n0 = await log()
  await k.press('Enter'); await page.waitForTimeout(200); await k.press('ArrowDown'); await k.press('Space'); await k.press('Space'); await k.press('Enter'); await page.waitForTimeout(150)
  console.log('toggle on/off → onRowsChange calls:', (await log()) - n0, 'changes', await ch())
  await selectCell(page, 'S0004', 'value'); await k.press('Enter'); await page.waitForTimeout(200); await k.press('Home'); await k.press('Space'); await k.press('Enter'); await page.waitForTimeout(150)
  console.log('remove mail →', JSON.stringify((await rowById(page, 'S0004')).value), await ch())
  await selectCell(page, 'S0004', 'value'); await k.press('Enter'); await page.waitForTimeout(200); await k.press('Home'); await k.press('Space'); await k.press('Enter'); await page.waitForTimeout(150)
  console.log('add mail back →', JSON.stringify((await rowById(page, 'S0004')).value), await ch(), await page.textContent('[data-testid=unsaved]'))
  // 貼り付けで順番違い "push、mail"
  await page.evaluate(() => navigator.clipboard.writeText('プッシュ通知、メール'))
  await selectCell(page, 'S0004', 'value'); const n1 = await log(); await k.press('Control+v'); await page.waitForTimeout(200)
  console.log('paste reversed labels → calls', (await log()) - n1, JSON.stringify((await rowById(page, 'S0004')).value), await ch())
  // 名前に「、」を含む?区切り混在 "Slack, SMS，メール"
  await page.evaluate(() => navigator.clipboard.writeText('Slack, SMS，メール'))
  await selectCell(page, 'S0004', 'value'); await k.press('Control+v'); await page.waitForTimeout(200)
  console.log('paste mixed separators →', JSON.stringify((await rowById(page, 'S0004')).value))
  // 元に戻す ×2
  await k.press('Control+z'); await page.waitForTimeout(150); console.log('undo →', JSON.stringify((await rowById(page, 'S0004')).value), await ch())
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
