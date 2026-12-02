const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage()
  const logs = []; page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message))
  await page.goto('http://localhost:5654/repro/min-ref.html'); await page.waitForTimeout(800)
  console.log(JSON.stringify(await page.evaluate(() => window.__refs)))
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n').slice(0, 1500))
  await browser.close()
})()
