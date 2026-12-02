const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  for (const c of ['badColumn', 'numKey', 'ok']) {
    const page = await browser.newPage()
    const logs = []; page.on('console', (m) => { if (!/vite|DevTools/.test(m.text())) logs.push(m.text().split('\n')[0]) })
    await page.goto('http://localhost:5635/min.html?case=' + c); await page.waitForSelector('.ssg-body-row'); await page.waitForTimeout(500)
    const dom = await page.evaluate(() => [...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')].map((e) => `${e.getAttribute('data-row-key')}:L${e.getAttribute('aria-level')}${e.querySelector('.ssg-tree-toggle') ? '▾' : ''}`).join(' '))
    console.log(c, dom, '\n  ', logs.join('\n   ') || '(警告なし)')
    if (c === 'ok') {
      // 子を直して親を閉じる → 親の行番号に未保存の印?
      const b = await page.evaluate(() => { const e = document.querySelector('[role="row"][data-pane="center"][data-row-key="a1x"] [data-ssg-col-key="amount"]').getBoundingClientRect(); return { x: e.x + 30, y: e.y + e.height / 2 } })
      await page.mouse.click(b.x, b.y); await page.keyboard.type('99'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
      await page.evaluate(() => window.getGrid().setTreeRowOpen('a1', false)); await page.waitForTimeout(300)
      console.log('  閉じた親 a1 の行番号', await page.evaluate(() => document.querySelector('[role="row"][data-pane="left"][data-row-key="a1"] .ssg-row-header-cell').className), '| 行', await page.evaluate(() => document.querySelector('[role="row"][data-pane="center"][data-row-key="a1"]').className))
    }
    await page.close()
  }
  await browser.close()
})()
