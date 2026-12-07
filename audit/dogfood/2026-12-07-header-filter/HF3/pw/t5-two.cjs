// 2 つの条件をキーボードだけで入れる・欄の要約・チップ・保存と戻し
const { open, filterInput, state, counts, logLen, active, activeCell } = require('./common.cjs')
const label = process.argv[2] || 'dev'
;(async () => {
  const { browser, page, logs } = await open()
  const focusDesc = async () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}.${String(a.className).split(' ')[0]} "${a.getAttribute('aria-label') ?? a.textContent?.slice(0, 30)}"` })
  // 表から金額の欄へ
  await page.locator('.ssg-body-cell[data-ssg-col-key=amount]').first().click()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.type('<1000')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  await page.keyboard.press('Alt+ArrowDown')
  await page.waitForTimeout(600)
  console.log('Alt+↓ →', await focusDesc())
  const popHtml = await page.evaluate(() => { const p = document.querySelector('.ssg-filter-popover') ?? document.querySelector('[role=dialog]'); return p ? [...p.querySelectorAll('button, input, select')].map((e) => `${e.tagName}:${e.getAttribute('aria-label') ?? ''}:${(e.textContent || e.value || '').trim().slice(0, 20)}`).join(' | ') : null })
  console.log('popover controls:', popHtml)
  await page.screenshot({ path: `../shots/t5-popover-${label}.png` })
  // Tab で「＋ 条件を追加」へ
  let found = false
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab')
    const d = await focusDesc()
    console.log('  Tab', i + 1, d)
    if (/条件を追加/.test(d)) { found = true; break }
  }
  if (found) {
    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    console.log('  追加後 focus:', await focusDesc())
    await page.screenshot({ path: `../shots/t5-popover-added-${label}.png` })
    const controls = await page.evaluate(() => { const p = document.querySelector('.ssg-filter-popover') ?? document.querySelector('[role=dialog]'); return [...p.querySelectorAll('button, input, select')].map((e) => `${e.tagName}:${e.getAttribute('aria-label') ?? ''}:${e.getAttribute('aria-pressed') ?? e.getAttribute('aria-checked') ?? ''}:${(e.textContent || e.value || '').trim().slice(0, 20)}`).join(' | ') })
    console.log('  controls:', controls)
  }
  console.log('console:', logs.join(' | ') || '(なし)')
  await browser.close()
})()
