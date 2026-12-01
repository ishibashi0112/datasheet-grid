const { open, clickCell, cellText, sleep, listboxState, stats, resetStats } = require('./lib.cjs')
const serverRow = (page, id) => page.evaluate((id) => ({ ...window.__s2.orders[id - 1] }), id)
const activeCell = (page) => page.evaluate(() => document.querySelector('.ssg-root')?.querySelector('[data-ssg-active-cell], .ssg-active-cell-overlay') ? document.querySelector('.ssg-bottom-bar')?.textContent : document.querySelector('[class*="bottom"]')?.textContent)
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => { window.__s2.config.optionDelayFor = null; window.__s2.config.optionDelay = [200, 600] })
  await resetStats(page)
  // 行 7 をキーボードだけで速く入れる
  await clickCell(page, 7, 'supplierId')
  const t0 = Date.now()
  await page.keyboard.type('S-0020', { delay: 0 })
  await page.keyboard.press('Tab')       // 仕入先を確定 → 支払条件
  await page.keyboard.press('Tab')       // → 通貨
  await page.keyboard.press('Tab')       // → 品目
  await page.keyboard.type('BT', { delay: 0 })
  await page.keyboard.press('Tab')       // 品目を確定 → 品名
  await page.keyboard.press('Tab')       // → 倉庫
  await page.keyboard.type('WH-1', { delay: 0 })
  await page.keyboard.press('Tab')       // 倉庫を確定 → 状態
  await page.keyboard.press('Tab')       // → 承認日
  await page.keyboard.press('Tab')       // → 数量
  await page.keyboard.type('25', { delay: 0 })
  await page.keyboard.press('Enter')
  console.log('typed in', Date.now() - t0, 'ms')
  await sleep(3000)
  const s = await stats(page)
  console.log('optionLog', JSON.stringify(s.optionLog.map((e) => [e.api, e.query, e.supplierId, e.result, e.count])))
  console.log('updates', s.updateRows.length, JSON.stringify(s.updateRows.map((u) => [u.updates, u.result])))
  const r = await serverRow(page, 7)
  console.log('server', JSON.stringify(r))
  const items = await page.evaluate((sid) => null, r.supplierId)
  for (const k of ['supplierId', 'itemCode', 'itemName', 'warehouse', 'qty', 'unitPrice']) console.log(' cell', k, (await cellText(page, 7, k)).replace(/\n/g, ''))
  await page.screenshot({ path: 'shots/07-flow.png' })
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
