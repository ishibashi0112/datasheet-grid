const { open, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('', {})
  await page.evaluate(() => {
    window.__ev = []
    const d = (e) => (e && (e.className || e.tagName)) + ''
    for (const t of ['paste', 'keydown', 'pointerdown', 'focusin', 'focusout']) window.addEventListener(t, (e) => window.__ev.push(`${t} target=${d(e.target).slice(0, 40)} active=${d(document.activeElement).slice(0, 40)} prevented=${e.defaultPrevented}`), true)
    window.addEventListener('paste', (e) => window.__ev.push('paste(bubble) prevented=' + e.defaultPrevented + ' data=' + JSON.stringify(e.clipboardData && e.clipboardData.getData('text/plain'))), false)
  })
  await clickCell(page, 'b5', 'title')
  const [px, py] = (process.argv[2] || '1392,400').split(',').map(Number)
  await page.evaluate(() => (window.__ev = []))
  await page.mouse.click(px, py); await page.waitForTimeout(200)
  console.log('after outside click:', (await page.evaluate(() => window.__ev)).join('\n  '))
  await page.evaluate(() => navigator.clipboard.writeText('貼り付けテスト'))
  await clickCell(page, 'b10', 'title')
  await page.evaluate(() => (window.__ev = []))
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
  console.log('ctrl+v events:\n  ' + (await page.evaluate(() => window.__ev)).join('\n  '))
  console.log('b10', (await rowOf(page, 'b10')).title)
  await browser.close()
})()
