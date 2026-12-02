const { open, shot, cell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/')
  await page.getByTestId('dark').click(); await page.waitForTimeout(300)
  await cell(page, 3, 'updatedAt').click(); await page.keyboard.press('Enter'); await page.waitForTimeout(400)
  await shot(page, 'dark-full')
  await browser.close()
})()
