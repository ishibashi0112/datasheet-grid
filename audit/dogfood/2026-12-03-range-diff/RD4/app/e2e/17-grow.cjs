const { open, shot, activeCell, focusInfo } = require('./lib.cjs')
const { decoCheck } = require('./decocheck.cjs')
const DECOS = [
  { id: 'r-legal-1', rowKeys: ['cl-005', 'cl-006'], columnKeys: ['body'] },
  { id: 'r-buy-1', rowKeys: ['cl-new-01'], columnKeys: ['body'] },
]
;(async () => {
  const { browser, page, logs } = await open()
  console.log((await decoCheck(page, DECOS)).join('\n'))
  await page.evaluate(() => { const g = window.__rd4.main(); g.selectCell(4, 2); g.focus() })
  await page.waitForTimeout(200)
  console.log(await focusInfo(page), JSON.stringify(await activeCell(page, '.app > .ssg-root')))
  await page.keyboard.press('F2')
  await page.waitForTimeout(100)
  await page.keyboard.press('Control+End')
  await page.keyboard.type('さらに長い追記をここに書きます。'.repeat(6))
  await page.waitForTimeout(200)
  await shot(page, '17-editing-long')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(800)
  const ch = await page.evaluate(() => window.__rd4.main().getChanges().rows.find((r) => r.rowKey === 'cl-005')); console.log('cl-005 change', JSON.stringify(ch?.columnKeys)); console.log('rowsChange', await page.evaluate(() => window.__rd4.rowsChangeLog.length), (await page.evaluate(() => window.__rd4.rows().find((r) => r.id === 'cl-005').body)).length)
  console.log((await decoCheck(page, DECOS)).join('\n'))
  await shot(page, '17-after-grow')
  // 元に戻すで縮む
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(800)
  console.log('after undo', (await decoCheck(page, DECOS)).join('\n'))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
