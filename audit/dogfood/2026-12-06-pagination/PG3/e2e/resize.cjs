const { chromium } = require('playwright')
const BASE = process.env.BASE || 'http://localhost:5683'
;(async () => {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } })
  const page = await context.newPage()
  const logs = []
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') logs.push(m.text()) })
  await page.goto(BASE + '/?fail=0&delay=200')
  await page.waitForFunction(() => window.__app.rows().length > 0 && !document.querySelector('.ssg-root--loading'))
  await page.waitForTimeout(500)
  const pi = () => page.evaluate(() => window.__grid.getPageInfo())
  await page.evaluate(() => window.__grid.setPage(100))
  await page.waitForTimeout(300)
  const start = await pi()
  const firstKey = await page.evaluate(() => document.querySelector('[data-row-key]').getAttribute('data-row-key'))
  console.log('start', JSON.stringify(start), 'first visible key', firstKey)
  const c0 = await page.evaluate(() => window.__app.pageChanges.length)
  const step = Number(process.argv[2] || 10)
  for (let h = 900; h >= 500; h -= step) { await page.setViewportSize({ width: 1600, height: h }); await page.waitForTimeout(16) }
  await page.waitForTimeout(300)
  const mid = await pi()
  console.log('after shrink', JSON.stringify(mid), 'calls', (await page.evaluate(() => window.__app.pageChanges.length)) - c0)
  for (let h = 500; h <= 900; h += step) { await page.setViewportSize({ width: 1600, height: h }); await page.waitForTimeout(16) }
  await page.waitForTimeout(300)
  const end = await pi()
  const firstKey2 = await page.evaluate(() => document.querySelector('[data-row-key]').getAttribute('data-row-key'))
  console.log('after grow', JSON.stringify(end), 'calls', (await page.evaluate(() => window.__app.pageChanges.length)) - c0, 'first visible key', firstKey2)
  // 3 回往復
  for (let k = 0; k < 3; k++) {
    for (let h = 900; h >= 500; h -= step) { await page.setViewportSize({ width: 1600, height: h }); await page.waitForTimeout(16) }
    for (let h = 500; h <= 900; h += step) { await page.setViewportSize({ width: 1600, height: h }); await page.waitForTimeout(16) }
  }
  await page.waitForTimeout(300)
  const end2 = await pi()
  console.log('after 3 more round trips', JSON.stringify(end2), 'calls', (await page.evaluate(() => window.__app.pageChanges.length)) - c0, 'first key', await page.evaluate(() => document.querySelector('[data-row-key]').getAttribute('data-row-key')))
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
