import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
for (const kase of process.argv.slice(2)) {
  const context = await browser.newContext({ viewport: { width: 900, height: 600 } })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const page = await context.newPage()
  page.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) console.log('console', m.type(), m.text().slice(0, 300)) })
  await page.goto('http://localhost:5666/min.html?case=' + kase)
  await page.waitForSelector('[data-row-key="1"]')
  await page.waitForTimeout(300)
  const sel = (r, c) => `[data-pane="center"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`
  const click = async (r, c) => { const b = await page.locator(sel(r, c)).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(150) }
  await click(2, 'note')
  await page.keyboard.press('Control+x')
  await page.waitForTimeout(300)
  const clip = await page.evaluate(() => navigator.clipboard.readText())
  await click(5, 'note')
  await page.keyboard.press('Control+v')
  await page.waitForTimeout(300)
  console.log(kase, 'clip', JSON.stringify(clip), 'row2', await page.locator(sel(2, 'note')).textContent(), 'row5', await page.locator(sel(5, 'note')).textContent())
  await context.close()
}
await browser.close()
