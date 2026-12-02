const { chromium } = require('playwright')
const { frames } = require('./lib.cjs')
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  const logs = []; page.on('console', (m) => logs.push(m.text()))
  await page.goto('http://localhost:5635/group.html'); await page.waitForSelector('.ssg-body-row'); await page.waitForTimeout(500)
  const dbl = async (col) => { const rb = await page.evaluate((col) => { const r = document.querySelector(`[role="columnheader"][data-ssg-col-key="${col}"] .ssg-header-resize`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } }, col); await page.mouse.move(rb.x, rb.y); await page.mouse.dblclick(rb.x, rb.y); await frames(page, 3); await page.waitForTimeout(200) }
  for (let i = 0; i < 3; i++) { await page.evaluate(() => window.getGrid().applyState({ columnWidths: { name: 80 } })); await frames(page, 2); await dbl('name') }
  await page.evaluate(() => window.getGrid().expandAllGroups()); await frames(page, 3); await page.waitForTimeout(300)
  await page.evaluate(() => window.getGrid().collapseAllGroups?.()); await frames(page, 3); await page.waitForTimeout(300)
  console.log(logs.filter((x) => /HUGE_FAN_OUT|EFFECT_/.test(x) && !/what it means|repair|deeper/.test(x)).map((x) => x.split('\n')[0].slice(0, 120)).join('\n') || 'なし')
  await browser.close()
})()
