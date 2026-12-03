import { open, helpers } from './lib.mjs'
const base = process.env.BASE ?? 'http://localhost:5666/'
const cases = [
  ['数値ほか', '17', '18'],
  ['候補に無い名前(状態)', '申請中', '申請'],
  ['入力の検査(品名を空に)', 'ボールペン 黒', ''],
  ['値が変わらない(状態を同じ名前へ)', '申請中', '申請中'],
  ['表示を変えた列(部署)', '総務部', '人事部'],
  ['複数選択(タグ)', '至急', '急ぎ'],
]
for (const [name, q, r] of cases.slice(0, Number(process.env.N ?? 99))) {
  const { browser, page, consoleMsgs } = await open(base + '#purchase')
  const h = helpers(page)
  await page.waitForSelector('[data-row-key="L0001"]'); await h.wait(300)
  await h.clickCell('L0001', 'note')
  await page.keyboard.press('Control+h'); await h.wait(200)
  await page.keyboard.type(q); await h.wait(500)
  const rep = page.locator('.ssg-find-bar input[aria-label="置換後の文字"]')
  await rep.click(); await page.keyboard.type(r)
  const msgs = []
  for (let i = 0; i < 4; i++) {
    const before = await h.findBar()
    const btn = await page.locator('.ssg-find-bar button', { hasText: /^置換$/ }).boundingBox()
    await page.mouse.click(btn.x + 5, btn.y + 5); await h.wait(300)
    const bar = await h.findBar()
    msgs.push(`${before.current}:${before.currentCol} → ${bar.count} 「${bar.status[1]}」`)
  }
  const btnState = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-bar button')].filter((b) => /置換/.test(b.textContent)).map((b) => `${b.textContent}:${b.getAttribute('aria-disabled')}:${document.activeElement === b}`))
  console.log(name, JSON.stringify(msgs, null, 0), btnState, consoleMsgs.length)
  await browser.close()
}
