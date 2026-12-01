const { open, checkMarks, clickCell, cellBox, typeInCell } = require('./helpers.cjs')
;(async () => {
  const { browser, page, logs } = await open({ query: '?fail=0' })
  const menuItems = () => page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"], [role="menu"] [role="separator"]')].map((e) => e.getAttribute('role') === 'separator' ? '---' : e.textContent))
  const rclick = async (rowKey, col) => {
    const b = await cellBox(page, rowKey, col)
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' })
    await page.waitForTimeout(300)
    return menuItems()
  }
  const close = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(150) }
  await typeInCell(page, 'INS-0002', 'pressure', '300')
  await typeInCell(page, 'INS-0002', 'vibration', '1.5')
  await typeInCell(page, 'INS-0003', 'pressure', '200')
  await typeInCell(page, 'INS-0004', 'pressure', '100')
  console.log('state', JSON.stringify(await checkMarks(page)))
  console.log('rc unsaved cell (row has 2)', await rclick('INS-0002', 'pressure')); await close()
  console.log('rc saved cell in unsaved row', await rclick('INS-0002', 'temperature')); await close()
  console.log('rc unsaved cell (row has 1)', await rclick('INS-0003', 'pressure')); await close()
  console.log('rc clean row', await rclick('INS-0006', 'pressure')); await close()
  // row header
  {
    const b = await page.locator('main .ssg-body-row[data-row-key="INS-0002"] .ssg-row-header-cell').boundingBox()
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' })
    await page.waitForTimeout(300)
    console.log('rc row header INS-0002', await menuItems()); await close()
  }
  // range selection INS-0002 pressure .. INS-0004 pressure
  await clickCell(page, 'INS-0002', 'pressure')
  await clickCell(page, 'INS-0004', 'pressure', { modifiers: ['Shift'] })
  console.log('rc in range', await rclick('INS-0003', 'pressure'))
  await page.getByRole('menuitem', { name: '選択範囲の変更を取り消す' }).click()
  await page.waitForTimeout(300)
  console.log('after revert selection', JSON.stringify(await checkMarks(page)), JSON.stringify((await page.evaluate(() => window.__grid.getChanges())).rows.map((r) => [r.rowKey, r.columnKeys])))
  await page.keyboard.press('Control+z')
  await page.waitForTimeout(300)
  console.log('after undo revert', JSON.stringify(await checkMarks(page)))
  // row revert via menu
  await rclick('INS-0002', 'temperature')
  await page.getByRole('menuitem', { name: 'この行の変更を取り消す' }).click()
  await page.waitForTimeout(300)
  console.log('after revert row', JSON.stringify((await page.evaluate(() => window.__grid.getChanges())).rows.map((r) => [r.rowKey, r.columnKeys])))
  // Shift+F10 on active cell
  await clickCell(page, 'INS-0003', 'pressure')
  await page.keyboard.press('Shift+F10')
  await page.waitForTimeout(300)
  console.log('shift+f10', await menuItems(), await page.evaluate(() => document.activeElement?.textContent))
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  console.log('after shift+f10 enter', JSON.stringify((await page.evaluate(() => window.__grid.getChanges())).rows.map((r) => [r.rowKey, r.columnKeys])))
  // revert all button
  await typeInCell(page, 'INS-0010', 'pressure', '1')
  await page.getByRole('button', { name: 'すべて取り消す' }).click()
  await page.waitForTimeout(300)
  console.log('after revert all', JSON.stringify(await checkMarks(page)))
  await page.screenshot({ path: 'shots/08-after.png' })
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
