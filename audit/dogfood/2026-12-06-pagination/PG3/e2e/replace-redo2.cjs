const { open, waitLoaded, pageInfo, cellBox } = require('./lib.cjs')
const q = process.argv[2] || ''
;(async () => {
  const { browser, page, logs } = await open('?fail=0&delay=300' + q)
  await waitLoaded(page)
  const st = async (label) => console.log(label, 'page', JSON.stringify(await pageInfo(page)), 'active', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())), 'changed', JSON.stringify((await page.evaluate(() => window.__app.lastRowsChange?.changedIds))?.slice(0, 3)))
  let b = await cellBox(page, 3, 'name'); await page.mouse.click(b.x, b.y)
  await page.keyboard.press('Control+h')
  await page.keyboard.type('店頭のみ')
  await page.waitForTimeout(1200)
  await page.click('.ssg-find-bar input[aria-label="置換後の文字"]')
  await page.keyboard.type('店頭限定')
  await page.keyboard.press('Enter') // 1 件置換
  await page.waitForTimeout(500)
  await st('after replace one')
  const rc = await page.evaluate(() => window.__app.rowsChanges)
  await page.click('.ssg-find-bar button:has-text("すべて置換")')
  await page.waitForFunction((n) => window.__app.rowsChanges > n, rc, { timeout: 60000 })
  await page.waitForTimeout(500)
  await st('after replaceAll')
  await page.keyboard.press('Escape')
  if (q.includes('nopage')) { await page.evaluate(() => window.__grid.scrollToRow(0)) } else { await page.click('.ssg-pager-button--page[aria-label="ページ 1"]') }
  await page.waitForTimeout(300)
  b = await cellBox(page, 1, 'name'); await page.mouse.click(b.x, b.y)
  await st('moved to top')
  for (const k of ['Control+z', 'Control+z', 'Control+Shift+z', 'Control+Shift+z']) {
    await page.keyboard.press(k)
    await page.waitForTimeout(1200)
    await st(k)
  }
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
