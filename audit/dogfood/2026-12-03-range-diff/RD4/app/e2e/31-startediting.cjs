const { open, activeCell, focusInfo } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  // 削除の行のキーで「その条を開く」アプリのコード(ドキュメントの書き方どおり)
  const r = await page.evaluate(() => {
    const g = window.__rd4.main()
    const vi = g.getViewRowIndex('cl-004') // 削除の行
    const ci = g.getColIndex('heading')
    const started = vi >= 0 && ci >= 0 ? g.startEditing(vi, ci) : 'skip'
    return { vi, ci, started }
  })
  await page.waitForTimeout(300)
  console.log(JSON.stringify(r), 'focus', await focusInfo(page), 'active', JSON.stringify(await activeCell(page, '.app > .ssg-root')))
  const ed = await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value)
  console.log('editor value', ed)
  if (ed !== undefined) {
    await page.keyboard.press('Control+a'); await page.keyboard.type('書き換え'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    console.log('cl-005 heading now', await page.evaluate(() => window.__rd4.rows().find((r) => r.id === 'cl-005').heading))
  }
  // setActiveCell / revealRow の削除の行
  const r2 = await page.evaluate(() => { const g = window.__rd4.main(); return { reveal: g.revealRow('cl-004', { columnKey: 'heading' }) } })
  await page.waitForTimeout(300)
  console.log('revealRow(cl-004)', JSON.stringify(r2), 'active', (await activeCell(page, '.app > .ssg-root'))?.rowKey)
  // 削除の行の onActiveCellChange? onCellClick はポインタ: 削除の行をクリック
  const y = await page.evaluate(() => { const c = document.querySelector('.app > .ssg-root .ssg-body-row--removed[data-row-key="cl-004"] [data-ssg-col-key="heading"]'); const b = c.getBoundingClientRect(); return { x: b.x + 20, y: b.y + 20 } })
  await page.mouse.click(y.x, y.y); await page.waitForTimeout(200)
  console.log('click removed row → active', (await activeCell(page, '.app > .ssg-root'))?.rowKey)
  await page.mouse.dblclick(y.x, y.y); await page.waitForTimeout(300)
  console.log('dblclick removed → editor', await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value?.slice(0, 10)))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
