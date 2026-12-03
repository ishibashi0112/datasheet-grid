// 保存の流れ: 送る中身・失敗・待つ間の変更
const { open, selectCell, rowById, shot } = require('./lib.cjs')
;(async () => {
  const url = process.argv[2] ?? 'http://localhost:5654/?failEvery=0&delay=600'
  const { browser, page, logs } = await open({ url })
  const k = page.keyboard
  const changes = () => page.evaluate(() => window.__grid.current.getChanges().rows.map(r => `${r.rowKey}:${JSON.stringify(r.row.value)}`))
  await selectCell(page, 'S0006', 'value'); await k.type('930'); await k.press('Enter')
  await selectCell(page, 'S0004', 'value'); await k.press('Enter'); await page.waitForTimeout(200); await k.press('End'); await k.press('Space'); await k.press('Home'); await k.press('Space'); await k.press('Enter')
  await selectCell(page, 'S0007', 'value'); await k.type('12/24 18:00'); await k.press('Enter')
  await selectCell(page, 'S0008', 'value'); await k.press('Space')
  await page.waitForTimeout(150)
  console.log('changes before save:', await changes())
  // 1 回目: 失敗させる
  await page.evaluate(() => { window.__failNext = true })
  await page.click('[data-testid=save]'); await page.waitForTimeout(900)
  console.log('status:', await page.textContent('[data-testid=status]'), '| unsaved:', await page.textContent('[data-testid=unsaved]'))
  // 2 回目: 成功。待つ間に S0006 を打ち直す
  await page.click('[data-testid=save]'); await page.waitForTimeout(100)
  await selectCell(page, 'S0006', 'value'); await k.type('1000'); await k.press('Enter')
  await page.waitForTimeout(900)
  console.log('status:', await page.textContent('[data-testid=status]'), '| unsaved:', await page.textContent('[data-testid=unsaved]'))
  console.log('sent:', JSON.stringify(await page.evaluate(() => window.__sent)))
  console.log('changes after save:', await changes())
  console.log('S0007 updatedAt:', (await rowById(page, 'S0007')).updatedAt)
  // 元に戻す(保存済みの後)
  await k.press('Control+z'); await page.waitForTimeout(150)
  console.log('after undo S0006:', JSON.stringify((await rowById(page, 'S0006')).value), 'changes:', await changes())
  await shot(page, '19-after-save')
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
