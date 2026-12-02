const { open, shot, cell, getRow, changes } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/?nulls=1')
  const log = (...a) => console.log(...a)
  log('row2', JSON.stringify(await getRow(page, 2)))
  log('cell row2 labels', JSON.stringify(await cell(page, 2, 'labels').innerText()))
  // 開いて閉じる
  await cell(page, 2, 'labels').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  log('after open/enter', JSON.stringify((await getRow(page, 2)).labels), 'rowsChange', await page.evaluate(() => window.__app.rowsChangeCount))
  // 付けて外す
  await cell(page, 2, 'labels').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.press('Space'); await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  log('after toggle twice', JSON.stringify((await getRow(page, 2)).labels), 'rowsChange', await page.evaluate(() => window.__app.rowsChangeCount))
  // 付けて保存しない → original
  await cell(page, 2, 'labels').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  log('after add', JSON.stringify((await getRow(page, 2)).labels), JSON.stringify((await changes(page)).rows.map(r => [r.rowKey, r.columnKeys, r.original.labels])))
  // 外して [] に → 未保存が消えるか(元は null)
  await cell(page, 2, 'labels').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.press('Backspace'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  log('after remove', JSON.stringify((await getRow(page, 2)).labels), 'changes', JSON.stringify((await changes(page)).rows.map(r => [r.rowKey, r.columnKeys])))
  // Delete on null
  await cell(page, 12, 'labels').click(); await page.keyboard.press('Delete'); await page.waitForTimeout(300)
  log('delete on null', JSON.stringify((await getRow(page, 12)).labels), 'changes', JSON.stringify((await changes(page)).rows.map(r => [r.rowKey, r.columnKeys])))
  // undefined assignees: 検索して付ける
  await cell(page, 2, 'assignees').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  log('assignees undefined → ', JSON.stringify((await getRow(page, 2)).assignees))
  // フィルター (空白)
  const cnt = await page.evaluate(async () => { window.__app.grid().applyState({ filters: { globalText: '', columnFilters: { labels: { kind: 'set', mode: 'include', values: [''] } } } }); await new Promise(r => setTimeout(r, 500)); return document.querySelector('.ssg-root').innerText.match(/行 (\d+) \/ 50000/)?.[1] })
  const exp = await page.evaluate(() => window.__app.rows().filter(r => r.labels == null || r.labels.length === 0).length)
  log('filter blank', cnt, 'expected', exp)
  // ソート: null と [] は末尾
  log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
