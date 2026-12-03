import { open, helpers } from './lib.mjs'
const base = process.env.BASE ?? 'http://localhost:5666/'
const n = Number(process.env.N ?? 100000)
const { browser, page, consoleMsgs } = await open(`${base}min.html?case=x&f=replace,rich,headers,track&n=${n}`, { viewport: { width: 900, height: 600 } })
const h = helpers(page)
await page.waitForSelector('[data-row-key="1"]'); await h.wait(500)
await page.evaluate(() => {
  window.__gaps = []
  let last = performance.now()
  const tick = (t) => { window.__gaps.push(t - last); last = t; window.__raf = requestAnimationFrame(tick) }
  window.__raf = requestAnimationFrame(tick)
})
const maxGap = () => page.evaluate(() => { const g = window.__gaps; window.__gaps = []; return Math.round(Math.max(0, ...g)) })
await h.clickCell(1, 'note')
await page.keyboard.press('Control+h'); await h.wait(100); await maxGap()
let t0 = Date.now()
await page.keyboard.type('東京')
await page.waitForFunction((n) => /^1 \/ /.test(document.querySelector(".ssg-find-bar-count")?.textContent ?? ""), n, { timeout: 60000 })
const searchMs = Date.now() - t0
const countText = await page.locator('.ssg-find-bar-count').textContent()
const searchGap = await maxGap()
await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click(); await page.keyboard.type('大阪')
const btn = await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).boundingBox()
await maxGap()
t0 = Date.now()
await page.mouse.click(btn.x + 5, btn.y + 5)
await page.waitForFunction(() => /件を置換/.test(document.querySelector('.ssg-find-bar-message')?.textContent ?? ''), null, { timeout: 120000 })
const replaceMs = Date.now() - t0
const replaceGap = await maxGap()
const msg = await page.locator('.ssg-find-bar-message').textContent()
const replaced = await page.evaluate(() => window.__minRows.filter((r) => r.note.startsWith('大阪')).length)
// Esc → グリッドへ → 元に戻す
await page.keyboard.press('Escape'); await h.wait(200); await maxGap()
t0 = Date.now()
await page.keyboard.press('Control+z')
await page.waitForFunction(() => window.__minRows[0].note.startsWith('東京'), null, { timeout: 60000 })
const undoMs = Date.now() - t0
const undoGap = await maxGap()
// 全部コピー(rich は 20,000 セルを超えるので TSV だけのはず)
await page.keyboard.press('Control+a'); await h.wait(200); await maxGap()
await page.evaluate(() => { window.__clip = [] })
t0 = Date.now()
await page.keyboard.press('Control+c')
await page.waitForFunction(() => window.__clip.length > 0, null, { timeout: 60000 })
const copyMs = Date.now() - t0
const copyGap = await maxGap()
const clip = await page.evaluate(() => window.__clip.map((c) => ({ m: c.method, len: (c.text ?? c.items?.[0]?.['text/plain'] ?? '').length, types: c.items?.map((i) => Object.keys(i)) })))
console.log(JSON.stringify({ n, countText, searchMs, searchGap, replaceMs, replaceGap, msg, replaced, undoMs, undoGap, copyMs, copyGap, clip, console: consoleMsgs.slice(0, 3) }))
await browser.close()
