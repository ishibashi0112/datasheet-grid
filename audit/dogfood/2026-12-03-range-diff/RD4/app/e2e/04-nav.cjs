const { open, shot, focusInfo, activeCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const main = '.app > .ssg-root'
  // ▼ に Tab で着くまで
  await page.mouse.click(700, 20)
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const f = await focusInfo(page)
    if (f.includes('次の変更へ') && f.includes('ssg-bar-diff-nav-btn')) break
  }
  console.log('focus:', await focusInfo(page))
  const seq = []
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press(i % 2 ? 'Space' : 'Enter')
    await page.waitForTimeout(400)
    const ac = await activeCell(page, main)
    const target = await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-body-row--change-target')].map((r) => r.getAttribute('data-row-key')))
    seq.push(`${i % 2 ? 'Space' : 'Enter'} → focus=${await focusInfo(page)} active=${JSON.stringify(ac)} target=${JSON.stringify(target)}`)
  }
  console.log(seq.join('\n'))
  await shot(page, '04-after-next')
  // 着いたセルで編集するには? Shift+Tab で戻る
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Shift+Tab')
    await page.waitForTimeout(150)
    console.log('Shift+Tab →', await focusInfo(page), JSON.stringify(await activeCell(page, main)))
  }
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
