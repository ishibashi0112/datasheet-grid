const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } })
  const logs = []; page.on('console', (m) => { if (!m.text().includes('[vite]')) logs.push(m.text().split('\n')[0]) })
  await page.goto('http://localhost:5635/min.html?case=' + (process.argv[2] || 'combo'))
  await page.waitForTimeout(1000)
  await page.screenshot({ path: '../shots/min-' + (process.argv[2] || 'combo') + '.png' })
  // 展開トグルを押す
  const t = await page.$('.ssg-detail-toggle, [data-ssg-detail] button, button[aria-label*="詳細"]')
  console.log('detail toggle', !!t)
  if (t) { await t.click(); await page.waitForTimeout(500); await page.screenshot({ path: '../shots/min-combo-detail.png' }) }
  console.log(await page.evaluate(() => [...document.querySelectorAll('button[aria-label]')].map((b) => b.getAttribute('aria-label')).slice(0, 10).join(' | ')))
  console.log(logs.join('\n'))
  await browser.close()
})()
