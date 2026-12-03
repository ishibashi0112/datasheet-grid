const { open, shot, getRow, cell, show } = require('./lib.cjs')
;(async () => {
  for (const mode of ['reject', 'mark']) {
    const { browser, page, logs } = await open('http://localhost:5653/?limit=' + mode)
    const log = (...a) => console.log(mode, ...a)
    // 行 4 (bug, perf, urgent) に 1 つ足す → 4 つ
    await cell(page, 4, 'labels').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(250)
    await page.keyboard.press('End'); await page.keyboard.press('Space'); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
    log('after 4th label: editor open', await page.locator('.ssg-cell-editor').count(), 'row4', JSON.stringify((await getRow(page, 4)).labels), 'msg', await page.evaluate(() => [...document.querySelectorAll('[role=alert], .ssg-tooltip, .ssg-validation-message')].map(e => e.innerText).filter(Boolean)))
    await shot(page, 'validate-' + mode)
    if (await page.locator('.ssg-cell-editor').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(200) }
    // 初期データで 4 つ以上の行の印
    log('invalid cells', await page.evaluate(() => window.__app.grid().getInvalidCells().length))
    // 貼り付けで 5 つ
    await page.evaluate(() => navigator.clipboard.writeText('バグ、UI、性能、テスト、緊急'))
    await cell(page, 5, 'labels').click(); await page.keyboard.press('Control+v'); await page.waitForTimeout(300)
    log('paste 5 → row5', JSON.stringify((await getRow(page, 5)).labels))
    // blur で確定(4 つ目)
    await cell(page, 6, 'labels').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(250)
    await page.keyboard.press('Home'); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Space'); await page.waitForTimeout(100)
    await page.mouse.click(700, 20); await page.waitForTimeout(400)
    log('blur 4 → row6', JSON.stringify((await getRow(page, 6)).labels), 'editor', await page.locator('.ssg-cell-editor').count())
    log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
