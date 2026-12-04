import { open, helpers } from './lib.mjs'
const base = process.env.BASE ?? 'http://localhost:5666/'
const { browser, page, consoleMsgs } = await open(base + '#purchase')
const h = helpers(page)
await page.waitForSelector('[data-row-key="L0001"]'); await h.wait(300)
await h.clickCell('L0002', 'qty'); await h.clickCell('L0003', 'qty', { shift: true })
await page.keyboard.press('Control+c'); await h.wait(300)
const clip = await h.readClipboard()
await page.keyboard.press('Escape'); await h.wait(200)
await h.clickCell('L0005', 'qty')
await page.keyboard.press('Control+v'); await h.wait(500)
const keys = ['L0005', 'L0006', 'L0007', 'L0008']
const shown = []
for (const k of keys) shown.push(await h.text(k, 'qty'))
const rows = await page.evaluate((keys) => window.__rowsPurchase.filter((r) => keys.includes(r.id)).map((r) => [r.id, r.qty, typeof r.qty, r.status]), keys)
const invalid = await page.evaluate(() => window.__purchase.getInvalidCells())
const total = await page.evaluate(() => [...document.querySelectorAll('[class*="total"] [data-ssg-col-key="qty"]')].map((e) => e.textContent))
await page.screenshot({ path: '../out/p2b/hdrpaste.png' })
console.log(JSON.stringify({ tsv: clip['text/plain'], shown, rows, invalid, total, log: (await h.takeLog()).log.slice(-3), consoleMsgs }, null, 1))
await browser.close()
