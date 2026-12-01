// 1.8.0: 行グルーピングで、子の値を直す → グループを閉じる → Ctrl+Z
const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  for (const c of ['group', 'filter']) {
    const page = await browser.newPage()
    const logs = []
    page.on('console', (m) => logs.push('[' + m.type() + '] ' + m.text()))
    await page.goto('http://localhost:5634/mini.html?case=' + c)
    await page.waitForSelector('.ssg-body-row[data-row-key]')
    await page.waitForTimeout(300)
    const active = () => page.evaluate(() => {
      const shell = document.querySelector('.ssg-shell')
      const cell = document.getElementById(shell.getAttribute('aria-activedescendant') || '')
      const row = cell?.closest('[role="row"]')
      return `${row?.getAttribute('data-row-key')}/${cell?.getAttribute('data-ssg-col-key')} "${cell?.textContent}"`
    })
    const rowsText = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((r) => (r.getAttribute('data-row-key') ?? r.textContent.slice(0, 6)) + '=' + (r.querySelector('[data-ssg-col-key="budget"]')?.textContent ?? '')).join(' '))
    console.log(c, '最初', await rowsText())
    const cell = page.locator('.ssg-body-row[data-pane="center"][data-row-key="s2"] [data-ssg-col-key="budget"]')
    await cell.click()
    await page.keyboard.type('999'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
    console.log(c, '直した後', await rowsText(), '| active', await active())
    if (c === 'group') {
      const t = page.locator('.ssg-group-toggle, [aria-label*="閉じる"], [aria-expanded="true"] button').first()
      await t.click(); await page.waitForTimeout(300)
    } else {
      await page.locator('.ssg-bar-input').fill('開発'); await page.waitForTimeout(600)
      await page.locator('.ssg-body-row[data-pane="center"] [data-ssg-col-key="name"]').first().click()
    }
    console.log(c, '閉じた/絞った後', await rowsText(), '| active', await active())
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300)
    console.log(c, 'Ctrl+Z 後', await rowsText(), '| active', await active(), '| s2', JSON.stringify(await page.evaluate(() => window.__rows.find((r) => r.id === 's2'))))
    await page.close()
  }
  await browser.close()
})()
