// 本番ビルド: 担当を足す → Ctrl+Z、親へ書く → Ctrl+Z(OpenAI と Claude)
const { open, shot, askWithConfirm, save } = require('./lib.cjs')
;(async () => {
  const { browser, page, consoleLog } = await open()
  const out = {}
  const row = (k) => page.evaluate((key) => JSON.parse(JSON.stringify(window.__at3.rows().find((r) => r.id === key) ?? null)), k)
  const changes = () => page.evaluate(() => { const c = window.__at3.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount } })
  const rc = () => page.evaluate(() => window.__at3.rowsChanges.length)
  await page.getByRole('button', { name: 'すべて開く' }).click()
  await page.waitForTimeout(300)
  out.before12 = (await row('TK0012')).assignees
  let r0 = await rc()
  const add = await askWithConfirm(page, 'openai', 'TK0012 の担当に 鈴木 一郎 を足して', true)
  out.addOut = add.calls.map((c) => c.output)
  out.addInputType = add.calls.map((c) => typeof c.input)
  out.after12 = (await row('TK0012')).assignees
  out.rowsChangesAdd = (await rc()) - r0
  out.changesAdd = await changes()
  out.chipText = await page.locator('.ssg-body-row[data-row-key="TK0012"]').first().innerText().catch(() => null)
  await page.locator('.ssg-body-cell').filter({ hasText: '課題の洗い出し 12' }).first().click()
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(300)
  out.undo12 = (await row('TK0012')).assignees
  out.changesUndo = await changes()
  r0 = await rc()
  const par = await askWithConfirm(page, 'claude', 'PJ02 の名前と工数と進みを直して', true)
  out.parOut = par.calls.map((c) => c.output)
  out.rowsChangesPar = (await rc()) - r0
  out.pj02 = await row('PJ02')
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(300)
  out.pj02Undo = await row('PJ02')
  out.changesUndo2 = await changes()
  out.shot = await shot(page, '14-prod-undo')
  out.console = consoleLog.filter((l) => !l.includes('[vite]'))
  save('t14-prod-undo', out)
  console.log(JSON.stringify(out, null, 1))
  await browser.close()
})()
