const { open, waitLoaded, pageInfo, cellBox, SHOTS } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('?fail=0&delay=4000', { viewport: { width: 1600, height: 900 } })
  await waitLoaded(page)
  await page.evaluate(() => window.__grid.setPage(4))
  await page.waitForTimeout(300)
  // コピー元を用意
  let b = await cellBox(page, 77, 'name'); await page.mouse.click(b.x, b.y)
  await page.keyboard.press('Control+c')
  await page.evaluate(() => {
    window.__lt = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)) }).observe({ type: 'longtask' })
  })
  const rc0 = await page.evaluate(() => window.__app.rowsChanges)
  const t0 = Date.now()
  await page.click('button:has-text("再読み込み")')
  await page.waitForSelector('.ssg-root--loading')
  console.log('loading on after', Date.now() - t0, 'ms; aria-busy', await page.evaluate(() => document.querySelector('[role="grid"]').getAttribute('aria-busy')), 'bar', await page.evaluate(() => !!document.querySelector('.ssg-refetch-bar')))
  await page.waitForTimeout(400)
  await page.screenshot({ path: SHOTS + 'loading-with-rows.png' })
  // 打って編集
  b = await cellBox(page, 78, 'name'); await page.mouse.click(b.x, b.y)
  await page.keyboard.type('abc')
  await page.waitForTimeout(150)
  const editorOpen = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor, [class*="editor"] input, textarea'))
  await page.keyboard.press('Enter')
  await page.keyboard.press('F2')
  await page.waitForTimeout(100)
  const editorOpenF2 = await page.evaluate(() => !!document.activeElement && document.activeElement.tagName === 'INPUT' && !document.activeElement.closest('.ssg-find-bar') && !document.activeElement.placeholder)
  await page.keyboard.press('Escape')
  b = await cellBox(page, 79, 'name'); await page.mouse.dblclick(b.x, b.y)
  await page.waitForTimeout(100)
  const editorDbl = await page.evaluate(() => document.activeElement && document.activeElement.tagName)
  await page.keyboard.press('Escape')
  // Delete
  b = await cellBox(page, 80, 'name'); await page.mouse.click(b.x, b.y)
  await page.keyboard.press('Delete')
  // 貼り付け
  b = await cellBox(page, 81, 'name'); await page.mouse.click(b.x, b.y)
  await page.keyboard.press('Control+v')
  // 切り取り
  b = await cellBox(page, 82, 'name'); await page.mouse.click(b.x, b.y)
  await page.keyboard.press('Control+x')
  // フィルハンドル
  b = await cellBox(page, 83, 'stock'); await page.mouse.click(b.x, b.y)
  await page.waitForTimeout(100)
  const fh = await page.evaluate(() => { const el = document.querySelector('.ssg-fill-handle'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  if (fh) { await page.mouse.move(fh.x, fh.y); await page.mouse.down(); await page.mouse.move(fh.x, fh.y + 100, { steps: 6 }); await page.mouse.up() }
  // 置換
  await page.keyboard.press('Control+h')
  await page.waitForTimeout(200)
  await page.keyboard.type('店頭のみ')
  await page.waitForTimeout(800)
  const replBar = await page.evaluate(() => !!document.querySelector('.ssg-find-bar input[aria-label="置換後の文字"]'))
  let replMsg = null
  if (replBar) {
    await page.click('.ssg-find-bar input[aria-label="置換後の文字"]')
    await page.keyboard.type('X')
    await page.click('.ssg-find-bar button:has-text("すべて置換")')
    await page.waitForTimeout(500)
    replMsg = await page.evaluate(() => document.querySelector('.ssg-find-bar-message')?.textContent)
    await page.screenshot({ path: SHOTS + 'loading-replace.png' })
  }
  await page.keyboard.press('Escape')
  const stillLoading = await page.evaluate(() => !!document.querySelector('.ssg-root--loading'))
  const rc1 = await page.evaluate(() => window.__app.rowsChanges)
  console.log('during loading: stillLoading', stillLoading, 'rowsChanges', rc1 - rc0, 'editor typed', editorOpen, 'F2 input', editorOpenF2, 'dbl', editorDbl, 'fillHandle shown', !!fh, 'replace bar', replBar, 'msg', replMsg)
  // ページ替え・並べ替えはできる
  await page.click('.ssg-pager-button--next')
  await page.waitForTimeout(200)
  console.log('page during loading', JSON.stringify(await pageInfo(page)))
  await page.waitForFunction(() => !document.querySelector('.ssg-root--loading'), null, { timeout: 20000 })
  console.log('loading off after', Date.now() - t0, 'ms; long tasks', JSON.stringify(await page.evaluate(() => window.__lt)), 'page after load', JSON.stringify(await pageInfo(page)))
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
