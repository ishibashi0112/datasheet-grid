// 最小再現: グリッドの中の入力欄(グローバルフィルター / 見出しのフィルター欄)を使った後、表のセルを押して日本語を打つ(CDP の IME)
const { chromium } = require('playwright')
const URL = process.argv[2]
const fieldSel = process.argv[3] // 先に使う入力欄
;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } })
  const logs = []
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
  await page.goto(URL)
  await page.waitForSelector('.ssg-root [role="gridcell"]')
  await page.waitForTimeout(800)
  const cdp = await page.context().newCDPSession(page)
  const where = () => page.evaluate(() => {
    const a = document.activeElement
    const hf = a?.closest('.ssg-header-filter-cell')
    return (hf ? 'HEADER-FIELD:' + hf.getAttribute('data-ssg-header-filter-key') : a?.getAttribute('placeholder') ? 'INPUT[' + a.getAttribute('placeholder') + ']' : String(a?.className).slice(0, 30)) + ' value=' + JSON.stringify(a?.value ?? null)
  })
  const rowsShown = () => page.evaluate(() => document.querySelectorAll('[role="row"][data-row-key]').length)
  // 1. 入力欄を押して打つ → 消す
  await page.locator(fieldSel).click()
  await page.keyboard.type('x')
  await page.keyboard.press('Backspace')
  await page.waitForTimeout(500)
  // 2. 表のセル(2 行目の名前)を押す
  await page.locator('[role="gridcell"]').filter({ hasText: '佐藤 花子2' }).first().click()
  await page.waitForTimeout(300)
  console.log('after clicking a cell:', await where(), 'rows', await rowsShown())
  // 3. IME で「やまだ」→「山田」確定
  for (const t of ['や', 'やま', 'やまだ', '山田']) {
    await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length })
    await page.waitForTimeout(80)
  }
  await cdp.send('Input.insertText', { text: '山田' })
  await page.waitForTimeout(800)
  console.log('after IME 山田:', await where(), 'rows', await rowsShown())
  const values = await page.evaluate(() => [...document.querySelectorAll('.ssg-root input')].map((i) => (i.getAttribute('aria-label') || i.placeholder || i.className) + '=' + JSON.stringify(i.value)).filter((s) => !s.endsWith('=""')))
  console.log('non-empty inputs in grid:', values)
  const cell = await page.evaluate(() => [...document.querySelectorAll('[role="gridcell"]')].find((c) => c.textContent.startsWith('佐藤 花子2'))?.textContent ?? '(not found)')
  console.log('cell 佐藤 花子2 →', cell)
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
