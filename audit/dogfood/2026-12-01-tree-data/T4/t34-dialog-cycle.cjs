const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  for (let i = 0; i < 3; i++) {
    await page.click('text=ダイアログで開く'); await page.waitForTimeout(400)
    await page.locator('dialog .ssg-tree-toggle').first().click(); await page.waitForTimeout(200)
    await page.keyboard.press('Escape'); await page.waitForTimeout(100)
    await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  }
  console.log('dialog open?', await page.evaluate(() => document.querySelector('dialog').open), 'ハンドル', await page.evaluate(() => typeof window.__dialogGrid?.getState))
  // 閉じた後(アンマウント後)のハンドル
  await page.evaluate(() => window.__dialogGrid?.expandAllTreeRows())
  console.log('logs:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
