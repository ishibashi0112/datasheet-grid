const { open, focusInfo, shot, checkSiblingOrder } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/?depth=all')
  const k = page.keyboard
  for (let i = 0; i < 9; i++) await k.press('Tab')
  await k.press('ArrowRight'); await k.press('ArrowRight'); await k.press('ArrowRight') // 借方
  await page.waitForTimeout(150)
  // 列メニューで降順
  await k.press('Alt+ArrowDown'); await page.waitForTimeout(250)
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')].map((e) => e.textContent.trim()))
  console.log('menu', items)
  // 「降順で並び替え」まで ↓
  for (let i = 0; i < 10; i++) {
    const t = await page.evaluate(() => document.activeElement?.textContent?.trim())
    if (t && t.includes('降順')) break
    await k.press('ArrowDown')
  }
  await k.press('Enter'); await page.waitForTimeout(500)
  console.log('sort', JSON.stringify(await page.evaluate(() => window.__grid.getState().sort)))
  let r = await checkSiblingOrder(page, 'debit', 'desc')
  console.log('借方 降順', r.errors.slice(0, 5), r.dom.slice(0, 12).join(' '))
  console.log('focus', JSON.stringify(await focusInfo(page)))
  await shot(page, '14-sort-debit-desc')
  // スクロールして下の方も
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 9000 })
  await page.waitForTimeout(300)
  r = await checkSiblingOrder(page, 'debit', 'desc')
  console.log('借方 降順(下)', r.errors.slice(0, 5))
  // 残高(計算列)で昇順: API で
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'balance', direction: 'asc' }] }))
  await page.waitForTimeout(500)
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0 })
  await page.waitForTimeout(300)
  r = await checkSiblingOrder(page, 'balance', 'asc')
  console.log('残高 昇順', r.errors.slice(0, 5), r.dom.slice(0, 12).join(' '))
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'name', direction: 'asc' }] }))
  await page.waitForTimeout(500)
  r = await checkSiblingOrder(page, 'name', 'asc')
  console.log('科目名 昇順', r.errors.slice(0, 5), r.dom.slice(0, 12).join(' '))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
