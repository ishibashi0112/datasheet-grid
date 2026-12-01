const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  for (const c of ['find', 'findFlat']) {
    for (const q of ['部品A1y', '部品B1']) {
      const page = await browser.newPage()
      const logs = []; page.on('console', (m) => logs.push(m.text()))
      await page.goto('http://localhost:5635/min.html?case=' + c); await page.waitForSelector('.ssg-body-row'); await page.waitForTimeout(300)
      const b = await page.evaluate(() => { const e = document.querySelector('[role="row"][data-pane="center"] [data-ssg-col-key="name"]').getBoundingClientRect(); return { x: e.x + 60, y: e.y + e.height / 2 } })
      await page.mouse.click(b.x, b.y)
      await page.keyboard.press('Control+f'); await page.waitForTimeout(100)
      await page.keyboard.type(q); await page.waitForTimeout(800)
      const rows = await page.evaluate(() => document.querySelectorAll('[role="row"][data-pane="center"]').length)
      console.log(c, q, 'rows', rows, 'diag', logs.filter((x) => x.includes('EFFECT_WRITES_OWN_SOURCE] effect')).map((x) => x.split('\n')[0].slice(0, 80)).join(' | ') || 'なし')
      await page.close()
    }
  }
  await browser.close()
})()
