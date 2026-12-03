const { open, selectCell, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open({ url: 'http://localhost:5654/' })
  const k = page.keyboard
  for (const [id, text, label] of [['S0005', 'xyz', 'date'], ['S0007', 'abc', 'datetime'], ['S0015', '99:99', 'timelist']]) {
    await selectCell(page, id, 'value'); await k.type(text); await k.press('Enter'); await page.waitForTimeout(300)
    const info = await page.evaluate(() => ({ alerts: [...document.querySelectorAll('[role=alert]')].map(a => ({ text: a.textContent, cls: a.className, inPopup: !!a.closest('.ssg-select-editor-popover') })), editing: !!document.querySelector('.ssg-cell-editor') }))
    console.log(label, JSON.stringify(info))
    await shot(page, `22-invalid-${label}`, { clip: { x: 590, y: 120, width: 300, height: 520 } })
    await k.press('Escape'); await page.waitForTimeout(150)
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
