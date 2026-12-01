const { open, checkMarks, clickCell, dblCell, cellBox, typeInCell } = require('./helpers.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const step = async (name) => {
    await page.waitForTimeout(250)
    const m = await checkMarks(page)
    console.log(name, JSON.stringify(m))
  }
  // 1. text: 設備名
  await typeInCell(page, 'INS-0002', 'equipment', '給水ポンプ P-9')
  await step('text equipment')
  // 2. number: 温度
  await clickCell(page, 'INS-0003', 'temperature')
  await page.keyboard.type('58.5')
  await page.keyboard.press('Enter')
  await step('number temperature')
  // 3. select: 点検者 dblclick -> choose option
  await dblCell(page, 'INS-0004', 'inspector')
  await page.waitForTimeout(300)
  const opt = page.locator('[role="option"]', { hasText: '高橋 翔' }).first()
  await opt.click()
  await step('select inspector')
  // 4. checkbox: 異常 click
  const cbl = page.locator('main .ssg-body-row[data-row-key="INS-0004"] .ssg-body-cell[data-ssg-col-key="abnormal"] [role="checkbox"]')
  await cellBox(page, 'INS-0004', 'abnormal')
  const cb = await cbl.boundingBox()
  await page.mouse.click(cb.x + cb.width / 2, cb.y + cb.height / 2)
  await step('checkbox abnormal')
  // 5. renderCell setValue button
  const btn = page.locator('main .ssg-body-row[data-row-key="INS-0005"] button.status-done').first()
  await btn.click()
  await step('renderCell setValue')
  // 6. custom editor: type then Enter
  await clickCell(page, 'INS-0006', 'finding')
  await page.keyboard.type('x')
  await page.waitForTimeout(200)
  const ed = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  console.log('custom editor focus', ed)
  await page.keyboard.type('ベルト交換')
  await page.keyboard.press('Enter')
  await step('custom editor typed')
  // 7. custom editor: template via portal
  await dblCell(page, 'INS-0007', 'finding')
  await page.waitForTimeout(200)
  await page.locator('button[aria-label="定型文を選ぶ"]').click()
  await page.waitForTimeout(200)
  await page.locator('.finding-templates li', { hasText: '要部品手配' }).click()
  await step('custom editor template')
  // 8. Delete clear
  await clickCell(page, 'INS-0008', 'location')
  await page.keyboard.press('Delete')
  await step('delete clear')
  // 9. retype original -> mark should go
  await clickCell(page, 'INS-0003', 'temperature')
  await page.keyboard.type('34.1')
  await page.keyboard.press('Enter')
  await step('retype original temperature')

  const cellInfo = await page.evaluate(() => {
    const out = {}
    for (const [k, c] of [['INS-0002', 'equipment'], ['INS-0004', 'inspector'], ['INS-0004', 'abnormal'], ['INS-0005', 'status'], ['INS-0006', 'finding'], ['INS-0008', 'location'], ['INS-0001', 'equipment']]) {
      const cell = document.querySelector(`main .ssg-body-row[data-row-key="${k}"] .ssg-body-cell[data-ssg-col-key="${c}"]`)
      out[`${k}|${c}`] = { desc: cell?.getAttribute('aria-description'), cls: cell?.className, mark: !!cell?.querySelector('.ssg-unsaved-mark') }
    }
    const rh = document.querySelector('main .ssg-body-row[data-row-key="INS-0002"] .ssg-row-header-cell')
    out.rowHeader = { desc: rh?.getAttribute('aria-description'), label: rh?.getAttribute('aria-label'), cls: rh?.className, text: rh?.textContent }
    out.bar = document.querySelector('.app-bottom-bar')?.textContent
    out.saveBtn = document.querySelector('.toolbar button')?.textContent
    return out
  })
  console.log(JSON.stringify(cellInfo, null, 1))
  const ch = await page.evaluate(() => window.__grid.getChanges())
  console.log(JSON.stringify(ch.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, orig: Object.fromEntries(r.columnKeys.map((c) => [c, r.original[c]])), now: Object.fromEntries(r.columnKeys.map((c) => [c, r.row[c]])) }))))
  await page.screenshot({ path: 'shots/02-edited.png' })
  // hover tooltip on unsaved cell
  const b = await cellBox(page, 'INS-0002', 'equipment')
  await page.mouse.move(b.x + 20, b.y + b.height / 2)
  await page.waitForTimeout(900)
  const tip = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent))
  console.log('tooltip', tip)
  await page.screenshot({ path: 'shots/02-tooltip.png', clip: { x: b.x - 150, y: b.y - 80, width: 500, height: 200 } })
  console.log('summaries', JSON.stringify(await page.evaluate(() => window.__summaries)))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
