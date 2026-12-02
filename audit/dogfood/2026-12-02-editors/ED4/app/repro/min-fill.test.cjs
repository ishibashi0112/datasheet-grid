// 最小再現の操作: 1 行目(text 'hello')から下へ Ctrl+D、ほかに Ctrl+Enter とフィルハンドル
const { chromium } = require('playwright')
;(async () => {
  const base = process.argv[2] ?? 'http://localhost:5654/repro/min-fill.html'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } })
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message))
  const rows = () => page.evaluate(() => window.__minRows.map((r) => `${r.kind}=${JSON.stringify(r.value)}`).join(' | '))
  const clickCell = async (rowIdx) => { const cells = page.locator(`[role=row][aria-rowindex="${rowIdx + 2}"] [role=gridcell][aria-colindex="3"]`); await cells.first().click({ position: { x: 150, y: 10 } }) }
  // A) Ctrl+D
  await page.goto(base); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300)
  console.log('初め       :', await rows())
  await clickCell(0); for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Control+d'); await page.waitForTimeout(200)
  console.log('A Ctrl+D   :', await rows())
  // 比べる: 同じ文字を貼り付け
  await page.goto(base); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.evaluate(() => navigator.clipboard.writeText('hello\nhello\nhello\nhello'))
  await clickCell(0); await page.keyboard.press('Control+v'); await page.waitForTimeout(200)
  console.log('参考 貼り付け:', await rows())
  // B) Ctrl+D 元が複数選択(3 行目)→ 4 行目(time)
  await page.goto(base); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300)
  await clickCell(2); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Control+d'); await page.waitForTimeout(200)
  console.log('B Ctrl+D(tags→time):', await rows())
  // C) フィルハンドル: 4 行目(time)を上へ引く → 1〜3 行目
  await page.goto(base); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300)
  await clickCell(3)
  const hb = await (await page.$('.ssg-fill-handle')).boundingBox()
  const top = await page.locator('[role=row][aria-rowindex="2"] [role=gridcell][aria-colindex="3"]').first().boundingBox()
  await page.mouse.move(hb.x + 3, hb.y + 3); await page.mouse.down(); await page.mouse.move(hb.x + 3, top.y + 10, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(250)
  console.log('C フィル(time→上):', await rows())
  // D) Ctrl+Enter: 1〜4 行目を選んで(アクティブは 4 行目 = time)「10:30」
  await page.goto(base); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300)
  await clickCell(0); for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.type('10:30'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(250)
  console.log('D Ctrl+Enter 10:30:', await rows())
  // E) Ctrl+Enter: アクティブが複数選択の行(3 行目)。1〜3 行目を選び、エディタで B に印を付けて Ctrl+Enter
  await page.goto(base); await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300)
  await clickCell(0); for (let i = 0; i < 2; i++) await page.keyboard.press('Shift+ArrowDown')
  await page.keyboard.press('Enter'); await page.waitForTimeout(250); await page.keyboard.press('End'); await page.keyboard.press('Space'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(250)
  console.log('E Ctrl+Enter(tags):', await rows())
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
