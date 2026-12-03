import { open, helpers } from './lib.mjs'
const base = process.env.BASE ?? 'http://localhost:5666/'
const { browser, page, consoleMsgs } = await open(base + '#purchase')
const h = helpers(page)
await page.waitForSelector('[data-row-key="L0001"]'); await h.wait(300)
await h.clickCell('L0001', 'note')
await page.keyboard.press('Control+h'); await h.wait(200)
await page.keyboard.type('東京'); await h.wait(500)
await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click(); await page.keyboard.type('東京都')
const seq = []
for (let i = 0; i < 5; i++) {
  const before = await h.findBar()
  await page.keyboard.press('Enter'); await h.wait(300)
  const bar = await h.findBar()
  seq.push(`${before.current}:${before.currentCol} → ${bar.current}:${bar.currentCol} ${bar.count} 「${bar.status[1]}」`)
}
const rows0 = await page.evaluate(() => window.__rowsPurchase.map((r) => r.note + '|' + r.supplier).join('\n'))
const btn = await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).boundingBox()
await page.mouse.click(btn.x + 5, btn.y + 5); await h.wait(1500)
const bar = await h.findBar()
const rows = await page.evaluate(() => window.__rowsPurchase)
const doubled = rows.filter((r) => /東京都都/.test(r.note + r.supplier + r.item)).length
const withTokyo = rows.filter((r) => /東京/.test(r.note + r.supplier)).length
console.log(JSON.stringify({ seq, after: [bar.count, bar.status[1]], doubled, withTokyo, rows0Doubled: /東京都都/.test(rows0), consoleMsgs }, null, 1))
// 2 回目のすべて置換
await page.mouse.click(btn.x + 5, btn.y + 5); await h.wait(1500)
const bar2 = await h.findBar()
const rows2 = await page.evaluate(() => window.__rowsPurchase)
console.log('2 回目', bar2.count, bar2.status[1], rows2.filter((r) => /東京都都/.test(r.note + r.supplier)).length)
await browser.close()
