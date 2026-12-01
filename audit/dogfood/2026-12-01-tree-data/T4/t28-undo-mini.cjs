// 最小の再現: 子の値を直す → 親を閉じる → Ctrl+Z
const { chromium } = require('playwright')
const URL = process.argv[2] || 'http://localhost:5634/mini.html'
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  const logs = []
  page.on('console', (m) => logs.push('[' + m.type() + '] ' + m.text()))
  page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message))
  await page.goto(URL)
  await page.waitForSelector('.ssg-body-row[data-row-key]')
  const active = () => page.evaluate(() => {
    const shell = document.querySelector('.ssg-shell')
    const cell = document.getElementById(shell.getAttribute('aria-activedescendant') || '')
    const row = cell?.closest('[role="row"]')
    return `${row?.getAttribute('data-row-key')}/${cell?.getAttribute('data-ssg-col-key')} "${cell?.textContent}"`
  })
  const rowsText = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((r) => r.getAttribute('data-row-key') + '=' + r.querySelector('[data-ssg-col-key="budget"]')?.textContent).join(' '))
  // 第二課(s2)の予算セルをクリックして 999 を打つ
  const cell = page.locator('.ssg-body-row[data-pane="center"][data-row-key="s2"] [data-ssg-col-key="budget"]')
  await cell.click()
  await page.keyboard.type('999'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  console.log('直した後', await rowsText(), '| active', await active())
  // 営業部の印で閉じる
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales"] .ssg-tree-toggle').click(); await page.waitForTimeout(300)
  console.log('閉じた後', await rowsText(), '| active', await active())
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300)
  console.log('Ctrl+Z 後', await rowsText(), '| active', await active(), '| s2', JSON.stringify(await page.evaluate(() => (window.__miniRows ?? window.__rows).find((r) => r.id === 's2'))))
  await page.keyboard.type('5'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  console.log('そのまま 5 を打つ', await rowsText())
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
