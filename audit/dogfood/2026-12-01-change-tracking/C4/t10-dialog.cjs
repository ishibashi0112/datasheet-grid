const fs = require('fs')
const { open, checkMarks, clickCell, cellBox, typeInCell, dblCell } = require('./helpers.cjs')
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
;(async () => {
  const { browser, page, logs } = await open({ query: '?fail=0&delay=300' })
  const S = 'dialog'
  const dMarks = () => page.evaluate(() => {
    const g = window.__dialogGrid
    const ch = g.getChanges()
    const exp = new Set(ch.rows.flatMap((r) => r.columnKeys.map((c) => r.rowKey + '|' + c)))
    const drawn = [...document.querySelectorAll('dialog .ssg-body-cell--unsaved')].map((c) => c.closest('.ssg-body-row').getAttribute('data-row-key') + '|' + c.getAttribute('data-ssg-col-key'))
    return { cells: ch.cellCount, drawn: drawn.length, extra: drawn.filter((d) => !exp.has(d)), bar: document.querySelector('dialog .app-bottom-bar')?.textContent }
  })
  // main: edit one cell first
  await typeInCell(page, 'INS-0002', 'pressure', '300')
  await page.getByRole('button', { name: 'ダイアログで一括入力' }).click()
  await page.waitForTimeout(600)
  console.log('dialog open', await page.evaluate(() => document.querySelector('dialog').open), JSON.stringify(await dMarks()))
  await typeInCell(page, 'INS-0003', 'pressure', '222', S)
  await typeInCell(page, 'INS-0004', 'equipment', '空調機 AHU-9', S)
  console.log('after edits in dialog', JSON.stringify(await dMarks()))
  // custom editor with portal in dialog
  await dblCell(page, 'INS-0005', 'finding', S)
  await page.waitForTimeout(200)
  await page.locator('dialog button[aria-label="定型文を選ぶ"]').click()
  await page.waitForTimeout(200)
  const inDialog = await page.evaluate(() => !!document.querySelector('dialog .finding-templates'))
  console.log('template list inside dialog', inDialog)
  await page.locator('.finding-templates li', { hasText: '異常なし' }).click()
  await page.waitForTimeout(300)
  console.log('after template in dialog', JSON.stringify(await dMarks()))
  // tooltip in dialog
  const b = await cellBox(page, 'INS-0003', 'pressure', S)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
  await page.waitForTimeout(900)
  console.log('tooltip in dialog', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => (t.closest('dialog') ? 'in-dialog:' : 'outside:') + t.textContent)))
  // context menu in dialog
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' })
  await page.waitForTimeout(300)
  console.log('ctx in dialog', await page.evaluate(() => [...document.querySelectorAll('[role="menu"]')].map((m) => (m.closest('dialog') ? 'in-dialog:' : 'outside:') + [...m.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent).join(','))))
  await page.screenshot({ path: 'shots/10-dialog-ctx.png' })
  await page.getByRole('menuitem', { name: 'このセルの変更を取り消す' }).click()
  await page.waitForTimeout(300)
  console.log('after revert in dialog', JSON.stringify(await dMarks()))
  // Escape with active cell: should not close dialog on first Escape
  await clickCell(page, 'INS-0006', 'pressure', {}, S)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  console.log('after 1 Escape open?', await page.evaluate(() => document.querySelector('dialog').open))
  // axe in dialog
  await page.evaluate(axeSource)
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document.querySelector('dialog'), { resultTypes: ['violations'] })
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 2).map((n) => n.target.join(' ')) }))
  })
  console.log('axe dialog', JSON.stringify(res))
  // main grid sees dialog edits?
  console.log('main marks while dialog open', JSON.stringify(await checkMarks(page)))
  // save in dialog
  await page.locator('dialog').getByRole('button', { name: /^保存/ }).click()
  await page.waitForTimeout(800)
  console.log('after dialog save', JSON.stringify(await dMarks()), await page.locator('dialog [role="status"]').first().textContent())
  console.log('server', JSON.stringify(await page.evaluate(() => window.__server.log.map((l) => l.payload))))
  await page.screenshot({ path: 'shots/10-dialog-saved.png' })
  await page.locator('dialog').getByRole('button', { name: '閉じる', exact: true }).click()
  await page.waitForTimeout(300)
  console.log('main marks after dialog close', JSON.stringify(await checkMarks(page)), JSON.stringify((await page.evaluate(() => window.__grid.getChanges())).rows.map((r) => [r.rowKey, r.columnKeys])))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
