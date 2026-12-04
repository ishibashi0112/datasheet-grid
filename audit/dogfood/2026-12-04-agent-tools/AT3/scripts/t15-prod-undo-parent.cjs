// 本番ビルド: 親へ書く → セルを押してから Ctrl+Z / Ctrl+Y
const { open, askWithConfirm, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const row = (k) => page.evaluate((key) => JSON.parse(JSON.stringify(window.__at3.rows().find((r) => r.id === key) ?? null)), k)
  const changes = () => page.evaluate(() => { const c = window.__at3.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount } })
  await askWithConfirm(page, 'claude', 'PJ02 の名前と工数と進みを直して', true)
  out.afterWrite = { pj02: await row('PJ02'), focus: await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className) }
  await page.locator('.ssg-body-cell').filter({ hasText: '新基幹システム導入' }).first().click()
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(300)
  out.undo = { name: (await row('PJ02')).name, progress: (await row('PJ02')).progress, changes: await changes() }
  await page.keyboard.press('Control+y')
  await page.waitForTimeout(300)
  out.redo = { name: (await row('PJ02')).name, progress: (await row('PJ02')).progress, changes: await changes() }
  out.console = consoleLog.filter((l) => !l.includes('[vite]'))
  save('t15-prod-undo-parent', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
