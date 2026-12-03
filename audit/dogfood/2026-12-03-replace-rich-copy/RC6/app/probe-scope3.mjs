import { open, helpers } from './lib.mjs'
const cases = {
  'd: 打つ→Enter×2→チェック': async (page, h) => { await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await h.wait(300) },
  'e: 打つ→別の1セルをクリック→チェック': async (page, h) => { await h.clickCell(8, 'note') },
  'f: 打つ→別の範囲(6-8)を選ぶ→チェック': async (page, h) => { await h.clickCell(6, 'note'); await h.clickCell(8, 'note', { shift: true }) },
  'g: 打つ→Esc→1セル→Ctrl+H→打つ→チェック': async (page, h) => {
    await page.keyboard.press('Escape'); await h.wait(200); await h.clickCell(8, 'name'); await page.keyboard.press('Control+h'); await h.wait(200); await page.keyboard.type('東京'); await h.wait(400)
  },
  'h: 打つ→↓ボタン→チェック': async (page, h) => { const b = await page.locator('.ssg-find-bar button[aria-label="次のヒットへ"]').boundingBox(); await page.mouse.click(b.x + 5, b.y + 5); await h.wait(300) },
}
for (const [name, mid] of Object.entries(cases)) {
  const { browser, page } = await open('http://localhost:5666/min.html?case=x&f=replace', { viewport: { width: 900, height: 600 } })
  const h = helpers(page)
  await page.waitForSelector('[data-row-key="1"]'); await h.wait(300)
  await h.clickCell(2, 'note'); await h.clickCell(4, 'note', { shift: true })
  await page.keyboard.press('Control+h'); await h.wait(200)
  await page.keyboard.type('東京'); await h.wait(400)
  await mid(page, h)
  const b = await page.locator('.ssg-find-bar input[type="checkbox"]').boundingBox(); await page.mouse.click(b.x + 5, b.y + 5); await h.wait(300)
  const bar = await h.findBar()
  const ov = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-scope-overlay')].map((o) => { const r = o.getBoundingClientRect(); return `${Math.round(r.y)}+${Math.round(r.height)}` }))
  console.log(name, '| checked', bar.inputs[2].value, '| count', bar.count, '| msg', JSON.stringify(bar.status[1]), '| overlay', ov)
  await browser.close()
}
