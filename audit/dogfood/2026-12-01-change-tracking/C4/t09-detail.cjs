const { open, checkMarks, clickCell, cellBox, typeInCell } = require('./helpers.cjs')
;(async () => {
  for (const mode of ['setRows', 'applyRows']) {
    const { browser, page, logs } = await open({ query: `?fail=0&detail=${mode}&delay=300` })
    // open detail of INS-0002
    const toggle = page.locator('main .ssg-body-row[data-row-key="INS-0002"] [aria-label="行 2 の詳細を開く"]').first()
    await toggle.click()
    await page.waitForTimeout(400)
    const form = page.locator('.detail-form[data-row-id="INS-0002"]')
    await form.getByLabel('対応状況').selectOption('完了')
    await page.waitForTimeout(200)
    await form.getByLabel('所見').fill('フォームから入力した所見')
    await form.getByLabel('異常あり').click() // blur textarea & toggle
    await page.waitForTimeout(300)
    const row = await page.evaluate(() => window.__rows().find((r) => r.id === 'INS-0002'))
    console.log(mode, 'row', JSON.stringify({ status: row.status, finding: row.finding, abnormal: row.abnormal }))
    console.log(mode, 'marks', JSON.stringify(await checkMarks(page)), 'undo?', await page.evaluate(() => window.__grid.canUndo()))
    console.log(mode, 'changes', JSON.stringify((await page.evaluate(() => window.__grid.getChanges())).rows.map((r) => [r.rowKey, r.columnKeys])))
    await page.screenshot({ path: `shots/09-detail-${mode}.png` })
    // undo in grid
    await clickCell(page, 'INS-0003', 'pressure')
    await page.keyboard.press('Control+z')
    await page.waitForTimeout(300)
    const row2 = await page.evaluate(() => window.__rows().find((r) => r.id === 'INS-0002'))
    console.log(mode, 'after one undo', JSON.stringify({ status: row2.status, finding: row2.finding, abnormal: row2.abnormal }), JSON.stringify(await checkMarks(page)))
    // form value visible after undo? 
    console.log(mode, 'form select value', await form.getByLabel('対応状況').inputValue(), 'textarea', await form.getByLabel('所見').inputValue())
    // save and check server
    await page.keyboard.press('Control+y'); await page.keyboard.press('Control+y'); await page.keyboard.press('Control+y')
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: /^保存/ }).click().catch((e) => console.log('save button', e.message.split('\n')[0]))
    await page.waitForTimeout(800)
    console.log(mode, 'server log', JSON.stringify(await page.evaluate(() => window.__server.log.map((l) => l.payload))))
    console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
