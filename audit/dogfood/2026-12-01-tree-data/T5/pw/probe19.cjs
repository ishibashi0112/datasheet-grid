const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  const variants = {
    'click+ctrlF+type': async (page, b) => { await page.mouse.click(b.x, b.y); await page.keyboard.press('Control+f'); await page.waitForTimeout(100); await page.keyboard.type('部品B1') },
    'click+openFind(q)': async (page, b) => { await page.mouse.click(b.x, b.y); await page.evaluate(() => window.getGrid().openFind('部品B1')) },
    'openFind+type(無クリック)': async (page, b) => { await page.evaluate(() => window.getGrid().openFind()); await page.waitForTimeout(100); await page.keyboard.type('部品B1') },
    'click+openFind+type': async (page, b) => { await page.mouse.click(b.x, b.y); await page.evaluate(() => window.getGrid().openFind()); await page.waitForTimeout(100); await page.keyboard.type('部品B1') },
    'click+ctrlF+type+Enter(2つ目)': async (page, b) => { await page.mouse.click(b.x, b.y); await page.keyboard.press('Control+f'); await page.waitForTimeout(100); await page.keyboard.type('部品'); await page.waitForTimeout(500); await page.keyboard.press('Enter') },
    'click+setTreeRowOpen': async (page, b) => { await page.mouse.click(b.x, b.y); await page.evaluate(() => window.getGrid().setTreeRowOpen('b', true)) },
    'click(b)+Alt+Shift+Down': async (page, b) => { const bb = await page.evaluate(() => { const e = document.querySelector('[role="row"][data-pane="center"][data-row-key="b"] [data-ssg-col-key="name"]').getBoundingClientRect(); return { x: e.x + 60, y: e.y + e.height / 2 } }); await page.mouse.click(bb.x, bb.y); await page.keyboard.press('Alt+Shift+ArrowDown') },
  }
  for (const [name, fn] of Object.entries(variants)) {
    const page = await browser.newPage()
    const logs = []; page.on('console', (m) => logs.push(m.text()))
    await page.goto('http://localhost:5635/min.html?case=find'); await page.waitForSelector('.ssg-body-row'); await page.waitForTimeout(300)
    const b = await page.evaluate(() => { const e = document.querySelector('[role="row"][data-pane="center"] [data-ssg-col-key="name"]').getBoundingClientRect(); return { x: e.x + 60, y: e.y + e.height / 2 } })
    await fn(page, b); await page.waitForTimeout(800)
    console.log(name.padEnd(30), logs.filter((x) => x.includes('EFFECT_WRITES_OWN_SOURCE] effect')).length ? 'あり' : 'なし', JSON.stringify(await page.evaluate(() => window.getGrid().getActiveCell())))
    await page.close()
  }
  await browser.close()
})()
