// 「選んだ範囲だけ」: 打つ前 / 打った後にチェック
import { open, helpers } from './lib.mjs'
for (const order of ['type-then-check', 'check-then-type', 'bar-open-then-select']) {
  const { browser, page } = await open('http://localhost:5666/min.html?case=x&f=replace', { viewport: { width: 900, height: 600 } })
  const h = helpers(page)
  await page.waitForSelector('[data-row-key="1"]')
  await h.wait(300)
  const check = async () => { const b = await page.locator('.ssg-find-bar input[type="checkbox"]').boundingBox(); await page.mouse.click(b.x + 5, b.y + 5); await h.wait(300) }
  if (order === 'bar-open-then-select') {
    await h.clickCell(1, 'name')
    await page.keyboard.press('Control+h')
    await page.keyboard.type('東京')
    await h.wait(400)
    await h.clickCell(2, 'note')
    await h.clickCell(4, 'note', { shift: true })
    await check()
  } else {
    await h.clickCell(2, 'note')
    await h.clickCell(4, 'note', { shift: true })
    await page.keyboard.press('Control+h')
    await h.wait(200)
    if (order === 'check-then-type') { await check(); await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click(); }
    await page.keyboard.type('東京')
    await h.wait(400)
    if (order === 'type-then-check') await check()
  }
  const bar = await h.findBar()
  const sel = await page.evaluate(() => JSON.stringify(window.__minSel ?? null))
  const r = await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').boundingBox()
  await page.mouse.click(r.x + 5, r.y + 5)
  await page.keyboard.type('大阪')
  const b = await page.locator('.ssg-find-bar button', { hasText: /^すべて置換$/ }).boundingBox()
  await page.mouse.click(b.x + 5, b.y + 5)
  await h.wait(800)
  const rows = await page.evaluate(() => window.__minRows.map((r) => r.note).join(','))
  const bar2 = await h.findBar()
  await page.screenshot({ path: `../out/p2/scope-${order}.png` })
  console.log(order, '| checked', bar.inputs[2].value, '| count', bar.count, '| msg', bar.status[1], '| after:', bar2.status[1], '|', rows)
  await browser.close()
}
