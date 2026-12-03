import { open, helpers } from './lib.mjs'
const base = process.env.BASE ?? 'http://localhost:5666/'
const { browser, page } = await open(base + 'min.html?case=x&f=replace', { viewport: { width: 900, height: 600 } })
const h = helpers(page)
await page.waitForSelector('[data-row-key="1"]'); await h.wait(300)
const state = async (label) => {
  const bar = await h.findBar()
  const st = await page.evaluate(() => {
    const active = document.querySelector('[data-pane="center"] [aria-selected="true"], .ssg-body-cell--active')
    const sb = document.querySelector('.ssg-bottom-bar, [class*="bottom"]')?.textContent
    return { sb: sb?.replace(/\s+/g, ' ').slice(0, 80), activeCells: [...document.querySelectorAll('.ssg-body-cell--active')].map((c) => c.closest('[data-row-key]').getAttribute('data-row-key') + ':' + c.getAttribute('data-ssg-col-key')) }
  })
  console.log(label, '| count', bar?.count, '| current', bar?.current, '| status bar', st.sb, '| active', st.activeCells)
}
await h.clickCell(2, 'note'); await h.clickCell(4, 'note', { shift: true })
await state('範囲を選んだ')
await page.keyboard.press('Control+h'); await h.wait(200)
await state('Ctrl+H')
await page.keyboard.type('東京'); await h.wait(400)
await state('打った')
const b = await page.locator('.ssg-find-bar input[type="checkbox"]').boundingBox(); await page.mouse.click(b.x + 5, b.y + 5); await h.wait(300)
await state('範囲だけ'); await page.screenshot({ path: '../out/p2b/scope4-checked.png' })
await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click(); await page.keyboard.press('Enter'); await h.wait(300)
await state('Enter')
await page.screenshot({ path: '../out/p2b/scope4.png' })
await browser.close()
