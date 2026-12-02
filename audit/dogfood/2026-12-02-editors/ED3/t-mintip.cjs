const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 800, height: 400 } })
  const logs = []; page.on('console', (m) => logs.push(m.type() + ' ' + m.text()))
  await page.goto('http://localhost:5653/?min=tip')
  await page.waitForSelector('.ssg-body-cell')
  const tips = () => page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].filter(t => getComputedStyle(t).visibility !== 'hidden' && +getComputedStyle(t).opacity > 0).map(t => t.innerText.replace(/\n/g, ' / ')))
  for (const [id, col] of [[1, 'text'], [1, 'tags'], [2, 'tags'], [1, 'note'], [1, 'tags2'], [2, 'tags2']]) {
    const b = await page.locator(`[data-row-key="${id}"] [data-ssg-col-key="${col}"]`).first().boundingBox()
    await page.mouse.move(b.x + 30, b.y + 18, { steps: 5 }); await page.waitForTimeout(1500)
    console.log(id, col, JSON.stringify(await tips()), await page.locator(`[data-row-key="${id}"] [data-ssg-col-key="${col}"]`).first().getAttribute('aria-description'))
    await page.mouse.move(5, 380, { steps: 3 }); await page.waitForTimeout(400)
  }
  await page.screenshot({ path: __dirname + '/shots/mintip.png' })
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
