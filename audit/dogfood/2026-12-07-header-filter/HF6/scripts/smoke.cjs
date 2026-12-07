const { chromium } = require('playwright')
;(async () => {
  const port = process.argv[2] || '5776'
  const scene = process.argv[3] || 'client'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 })
  const msgs = []
  page.on('console', (m) => msgs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`))
  await page.goto(`http://localhost:${port}/?${scene}`)
  await page.waitForSelector('.ssg-body-row')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `/tmp/dogfood-hf/HF6/shots/smoke-${port}-${scene.replace(/[^a-z0-9]/gi, '_')}.png` })
  console.log(msgs.join('\n'))
  await browser.close()
})()
