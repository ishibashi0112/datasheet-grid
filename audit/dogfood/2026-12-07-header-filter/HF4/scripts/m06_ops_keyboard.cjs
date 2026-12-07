// 最小再現: 条件のボタンにキーボードで届くか(filterConditions 1 と 2)
const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  for (const c of ['ops1', 'ops']) {
    const page = await browser.newPage({ viewport: { width: 800, height: 700 } })
    await page.goto('http://localhost:5774/mini.html?case=' + c)
    await page.waitForSelector('.ssg-header-filter-row')
    await page.waitForTimeout(500)
    const where = () => page.evaluate(() => { const a = document.activeElement; return a.tagName + '.' + String(a.className).slice(0, 34) + (a.getAttribute('aria-label') ? '[' + a.getAttribute('aria-label') + ']' : '') })
    await page.locator('[role="gridcell"]').nth(1).click()
    await page.keyboard.press('ArrowUp')
    const seen = [await where()]
    for (const k of ['Shift+Tab', 'ArrowUp', 'Alt+ArrowUp', 'Home', 'ArrowLeft', 'F4']) {
      await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp')
      await page.keyboard.press(k)
      seen.push(k + '→' + (await where()))
    }
    await page.keyboard.press('Escape')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Alt+ArrowDown')
    await page.waitForTimeout(400)
    const pop = await page.evaluate(() => { const p = document.querySelector('.ssg-filter-popover'); return p ? [...p.querySelectorAll('select')].map((s) => [...s.options].map((o) => o.textContent).join('/')).join(' ; ') || '(no select) ' + p.innerText.replace(/\n/g, ' ').slice(0, 120) : 'none' })
    console.log(c, '\n  ', seen.join('\n   '), '\n   Alt+↓ popover selects:', pop)
    await page.close()
  }
  await browser.close()
})()
