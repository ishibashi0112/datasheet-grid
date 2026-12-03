import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1400, height: 820 } })
await context.grantPermissions(['clipboard-read', 'clipboard-write'])
const page = await context.newPage()
page.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) console.log('console', m.type(), m.text().slice(0, 300)) })
await page.goto('http://localhost:5666/' + (process.argv[2] ?? '#purchase'))
await page.waitForSelector('[data-row-key="L0001"]')
await page.waitForTimeout(500)
const sel = (r, c) => `[data-pane="center"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`
const click = async (r, c) => { const b = await page.locator(sel(r, c)).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150) }
for (const [r, c] of [['L0006', 'note'], ['L0006', 'item'], ['L0002', 'note'], ['L0006', 'supplier']]) {
  await page.evaluate(() => navigator.clipboard.writeText('BEFORE'))
  await click(r, c)
  const active = await page.evaluate(() => window.__purchase.getActiveCell())
  await page.keyboard.press('Control+x')
  await page.waitForTimeout(300)
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  await page.keyboard.press('Escape')
  await page.keyboard.press('Control+c')
  await page.waitForTimeout(300)
  const clip2 = await page.evaluate(() => navigator.clipboard.readText())
  console.log(r, c, JSON.stringify(active), 'cut->', JSON.stringify(clip), 'copy->', JSON.stringify(clip2))
}
await browser.close()
