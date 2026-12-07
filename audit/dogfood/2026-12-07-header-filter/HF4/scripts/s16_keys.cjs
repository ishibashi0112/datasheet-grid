const L = require('./lib.cjs')
async function ac(page) {
  return page.evaluate(() => {
    const a = document.activeElement
    const hf = a?.closest?.('.ssg-header-filter-cell')
    const st = window.__hf4.gridRef.current
    const act = document.querySelector('[data-ssg-active]') || document.querySelector('.ssg-active-cell-overlay')
    return (hf ? 'HF:' + hf.getAttribute('data-ssg-header-filter-key') + '(' + a.tagName.toLowerCase() + ')' : a === document.body ? 'BODY' : (a?.getAttribute('data-testid') || a?.className?.toString().slice(0, 40) || a?.tagName))
  })
}
async function activeCellText(page) {
  return page.evaluate(() => document.querySelector('.ssg-root')?.querySelector('.ssg-bottom-bar, [class*="bottom"]')?.innerText.split('\n').find((t) => t.includes('セル') || /^[A-Z]+\d/.test(t)) ?? null)
}
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  // 表の 1 行目の「顧客名」セルを押す
  const cell = page.locator('[role="gridcell"]').filter({ hasText: '株式会社木村電機' }).first()
  await cell.click()
  console.log('after click cell:', await ac(page))
  const bar = async () => page.evaluate(() => [...document.querySelectorAll('.ssg-bottom-bar *, [class*="statusbar"] *')].map(e=>e.childElementCount===0?e.textContent:'').filter(Boolean).join(' '))
  console.log('bottom bar:', await bar())
  await page.keyboard.press('ArrowUp')
  console.log('↑ from row1 →', await ac(page))
  await page.keyboard.press('Tab')
  console.log('Tab →', await ac(page))
  await page.keyboard.press('Tab')
  console.log('Tab →', await ac(page))
  await page.keyboard.press('Tab')
  console.log('Tab →', await ac(page))
  await page.keyboard.press('Shift+Tab')
  console.log('Shift+Tab →', await ac(page))
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    const a = await ac(page)
    console.log('Tab →', a)
    if (!a.startsWith('HF')) break
  }
  console.log('bottom bar:', await bar())
  // 1 行目へ: ↑ で code の欄 → Shift+Tab
  await page.keyboard.press('ArrowUp')
  console.log('↑ →', await ac(page))
  await page.keyboard.press('Shift+Tab')
  console.log('Shift+Tab from first →', await ac(page), await bar())
  // ↓
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowRight')
  console.log('→ in field →', await ac(page))
  await page.keyboard.press('ArrowDown')
  console.log('↓ →', await ac(page), await bar())
  // Esc
  await page.keyboard.press('ArrowUp')
  await page.keyboard.type('abc')
  await page.keyboard.press('Escape')
  console.log('Esc →', await ac(page), await bar(), 'value now', await L.cellInput(page, 'code').inputValue())
  // Alt+↓ → popover, Esc → back
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Alt+ArrowDown')
  await L.sleep(400)
  console.log('Alt+↓ →', await ac(page))
  await page.keyboard.press('Escape')
  await L.sleep(300)
  console.log('Esc from popover →', await ac(page))
  // Tab 1 回でグリッドの外へ(表から)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Tab')
  console.log('Tab from table →', await ac(page))
  await page.keyboard.press('Shift+Tab')
  console.log('Shift+Tab back →', await ac(page))
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
