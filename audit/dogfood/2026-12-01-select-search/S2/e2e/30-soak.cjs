const { open, clickCell, cellText, sleep, stats } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ deterministic: false })
  let seed = 42
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
  const pick = (a) => a[Math.floor(rnd() * a.length)]
  for (let i = 0; i < 60; i++) {
    const row = 1 + Math.floor(rnd() * 15)
    const action = pick(['sup-enter', 'sup-tab', 'sup-esc', 'item', 'wh', 'status', 'delete', 'refresh', 'sup-click-away'])
    try {
      if (action === 'refresh') { await page.evaluate(() => window.__grid.refreshServerSide()); await sleep(900); continue }
      const col = action.startsWith('sup') ? 'supplierId' : action === 'item' ? 'itemCode' : action === 'wh' ? 'warehouse' : action === 'status' ? 'status' : 'supplierId'
      await clickCell(page, row, col)
      if (action === 'sup-enter' || action === 'sup-tab' || action === 'sup-esc' || action === 'sup-click-away') {
        await page.keyboard.type('S-0' + String(Math.floor(rnd() * 63)).padStart(2, '0'), { delay: Math.floor(rnd() * 120) })
        await sleep(Math.floor(rnd() * 700))
        if (action === 'sup-enter') await page.keyboard.press('Enter')
        else if (action === 'sup-tab') await page.keyboard.press('Tab')
        else if (action === 'sup-esc') await page.keyboard.press('Escape')
        else await clickCell(page, 1 + Math.floor(rnd() * 15), 'itemName')
      } else if (action === 'item' || action === 'status') {
        await page.keyboard.press('F2'); await sleep(Math.floor(rnd() * 700)); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter')
      } else if (action === 'wh') {
        await page.keyboard.type('WH-' + Math.floor(rnd() * 3), { delay: 30 }); await page.keyboard.press('Enter')
      } else if (action === 'delete') {
        await page.keyboard.press('Delete')
      }
      await sleep(150 + Math.floor(rnd() * 400))
      await page.keyboard.press('Escape')
    } catch (e) { console.log('step error', i, action, e.message.split('\n')[0]) }
  }
  await sleep(3000)
  const s = await stats(page)
  console.log('writes', s.updateRows.length, 'failed', s.updateRows.filter((u) => u.result === 'failed').length, 'optionCalls', s.supplier.calls + s.item.calls, 'optionFailed', s.supplier.failed + s.item.failed)
  // 表示と正本の比較(取り直した後)
  await page.evaluate(() => window.__grid.refreshServerSide())
  await sleep(1500)
  const mism = []
  for (let id = 1; id <= 15; id++) {
    const server = await page.evaluate((id) => window.__s2.orders[id - 1], id)
    const shown = (await cellText(page, id, 'supplierId')).replace(/\n.*/, '')
    if (server.supplierId && shown !== server.supplierName) mism.push([id, shown, server.supplierName, server.supplierId])
  }
  console.log('supplier name mismatches (display vs server name)', JSON.stringify(mism))
  console.log('errors/warnings:', JSON.stringify(logs.filter((l) => /\[(error|warning|pageerror)\]/.test(l))))
  await browser.close()
})()
