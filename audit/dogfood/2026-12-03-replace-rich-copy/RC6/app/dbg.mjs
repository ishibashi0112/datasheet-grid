import { open, helpers } from './lib.mjs'
const { browser, page } = await open(`http://localhost:5666/min.html?case=x&f=replace&n=2000`, { viewport: { width: 900, height: 600 } })
const h = helpers(page)
await page.waitForSelector('[data-row-key="1"]'); await h.wait(500)
await h.clickCell(1, 'note'); await page.keyboard.press('Control+h'); await h.wait(100); await page.keyboard.type('東京'); await h.wait(1000)
console.log(await page.locator('.ssg-find-bar-count').textContent())
await browser.close()
