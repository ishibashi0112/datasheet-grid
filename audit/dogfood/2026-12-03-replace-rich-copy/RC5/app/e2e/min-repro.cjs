// 最小再現の確認
const { chromium } = require('playwright')
const base = process.argv[2] || 'http://localhost:5665'
;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 900, height: 600 } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  const cell = (r, c) => `[data-row-key="${r}"] [data-ssg-col-key="${c}"]`
  const rows = () => page.evaluate(() => window.__min.rows().map((r) => `${r.id}:${r.name}/${r.note}`))
  await page.goto(`${base}/min.html`); await page.waitForSelector('.ssg-body-cell')
  // A) コピー → Esc → 貼る
  await page.click(cell(1, 'name')); await page.click(cell(2, 'note'), { modifiers: ['Shift'] })
  await page.keyboard.press('Control+c'); await page.waitForTimeout(150)
  await page.keyboard.press('Escape')
  await page.click(cell(10, 'name')); await page.keyboard.press('Control+v'); await page.waitForTimeout(200)
  console.log('A) Esc の後に貼る:', (await rows()).slice(9, 13).join(' '))
  // B) すべて置換のボタンの後のフォーカスと Esc / Ctrl+Z
  await page.goto(`${base}/min.html`); await page.waitForSelector('.ssg-body-cell')
  await page.click(cell(1, 'name')); await page.keyboard.press('Control+h'); await page.keyboard.type('旧本社'); await page.waitForTimeout(300)
  await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('新本社')
  await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")'); await page.waitForTimeout(300)
  const act = await page.evaluate(() => document.activeElement.tagName)
  await page.keyboard.press('Escape'); await page.keyboard.press('Control+z'); await page.waitForTimeout(200)
  console.log('B) すべて置換の後: activeElement', act, '/ Esc 後も検索バー', await page.evaluate(() => !!document.querySelector('.ssg-find-bar')), '/ Ctrl+Z 後の行 1', (await rows())[0])
  // C) 範囲を選ぶ → Ctrl+H → 打つ → 「選んだ範囲だけ」
  await page.goto(`${base}/min.html`); await page.waitForSelector('.ssg-body-cell')
  await page.click(cell(1, 'name')); await page.click(cell(5, 'note'), { modifiers: ['Shift'] })
  await page.keyboard.press('Control+h'); await page.keyboard.type('旧本社'); await page.waitForTimeout(300)
  await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(200)
  console.log('C) チェック:', await page.evaluate(() => document.querySelector('.ssg-find-bar-check input').checked), '知らせ', await page.textContent('.ssg-find-bar-message'), '件数', await page.textContent('.ssg-find-bar-count'))
  // D) 外したハンドルの replaceAll(ガイドの Solid の例)
  await page.goto(`${base}/min.html`); await page.waitForSelector('.ssg-body-cell')
  await page.click('#toggle'); await page.waitForTimeout(200)
  await page.click('#fix'); await page.waitForTimeout(300)
  console.log('D) 表を外して「一括で直す」:', logs.filter((l) => l.includes('pageerror')).join(' / '))
  await browser.close()
})()
