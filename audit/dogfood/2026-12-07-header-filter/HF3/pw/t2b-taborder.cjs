const { open, active } = require('./common.cjs')
;(async () => {
  const { browser, page } = await open()
  await page.getByTestId('outside-input').focus()
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab')
    const a = await page.evaluate(() => { const a = document.activeElement; return `${a.tagName}.${a.className} role=${a.getAttribute('role')} aria=${a.getAttribute('aria-label')} tabindex=${a.getAttribute('tabindex')}` })
    console.log(i + 1, a.slice(0, 160))
  }
  await browser.close()
})()
