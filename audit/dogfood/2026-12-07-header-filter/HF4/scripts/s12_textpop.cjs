const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  for (const key of ['name', 'city', 'registeredAt', 'lastOrder', 'owner', 'rank', 'prefecture']) {
    const cell = L.hfCell(page, key)
    const prim = cell.locator('[data-ssg-header-filter-primary]')
    await prim.click()
    await page.keyboard.press('Alt+ArrowDown')
    const pop = page.locator('.ssg-filter-popover')
    await pop.waitFor({ timeout: 3000 }).catch(() => {})
    await L.sleep(500)
    const html = await page.evaluate(() => {
      const el = document.querySelector('.ssg-filter-popover')
      if (!el) return 'NO POPOVER'
      const parts = []
      el.querySelectorAll('select, input, button, .ssg-filter-sec-label').forEach((n) => {
        if (n.tagName === 'SELECT') parts.push('SELECT[' + n.getAttribute('aria-label') + '](' + [...n.options].map((o) => o.value).join('|') + ')')
        else if (n.tagName === 'INPUT') parts.push('INPUT[' + (n.getAttribute('aria-label') || n.placeholder) + ']')
        else if (n.tagName === 'BUTTON') parts.push('BTN[' + n.textContent.trim() + ']')
        else parts.push('<' + n.textContent + '>')
      })
      return parts.join(' ')
    })
    console.log(key, '→', html)
    await page.screenshot({ path: `../shots/12-pop-${key}.png` })
    await page.keyboard.press('Escape')
    await L.sleep(300)
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
