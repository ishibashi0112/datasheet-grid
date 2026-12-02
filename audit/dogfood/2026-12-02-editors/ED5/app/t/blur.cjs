// 編集中にグリッドの外(入力欄 / 文字の無い所)を押したとき、確定か取り消しか
const { open, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '')
  const target = process.argv[3] || 'memo'
  const outside = async () => {
    if (target === 'memo') { const b = await page.locator('[data-testid="memo"]').boundingBox(); await page.mouse.click(b.x + 10, b.y + 5) }
    else await page.mouse.click(700, 30)
    await page.waitForTimeout(300)
  }
  const cases = [
    ['text', 'b1', 'title', async () => { await page.keyboard.type('ABC') }],
    ['time typed', 'b2', 'start', async () => { await page.keyboard.type('1030') }],
    ['time list ArrowDown', 'b3', 'start', async () => { await page.keyboard.press('F2'); await page.waitForTimeout(200); await page.keyboard.press('ArrowDown') }],
    ['date calendar typed', 'b4', 'date', async () => { await page.keyboard.type('12/24') }],
    ['datetime typed', 'b5', 'createdAt', async () => { await page.keyboard.type('12/5 9:30') }],
    ['datetime day click', 'b1', 'detail', async () => { await page.keyboard.press('F2'); await page.waitForTimeout(400); const d = await page.locator('.ssg-dp-day[aria-label="2026-12-28"]').first().boundingBox(); await page.mouse.click(d.x + 5, d.y + 5); await page.waitForTimeout(150) }],
    ['multi toggled', 'b6', 'equipment', async () => { await page.keyboard.press('Enter'); await page.waitForTimeout(300); await page.keyboard.press('Space') }],
    ['select single ArrowDown', 'b7', 'room', async () => { await page.keyboard.press('Enter'); await page.waitForTimeout(300); await page.keyboard.press('ArrowDown') }],
    ['number typed', 'b13', 'detail', async () => { await page.keyboard.type('42') }],
  ]
  for (const [name, id, col, act] of cases) {
    const before = (await rowOf(page, id))[col]
    await clickCell(page, id, col); await act(); await page.waitForTimeout(150)
    await outside()
    const after = (await rowOf(page, id))[col]
    const editorOpen = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
    console.log(`${name.padEnd(24)} ${JSON.stringify(before)} → ${JSON.stringify(after)} ${JSON.stringify(before) === JSON.stringify(after) ? '(取り消し)' : '(確定)'}${editorOpen ? ' editor still open!' : ''}`)
    await page.keyboard.press('Escape')
  }
  await browser.close()
})()
