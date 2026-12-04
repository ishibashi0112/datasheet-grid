const { open, shot, focusInfo, activeCell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const main = '.app > .ssg-root'
  await page.mouse.click(700, 20)
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    if ((await focusInfo(page)).includes('セルへの入力')) break
  }
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Control+End')
  for (const t of [50, 200, 600, 1500]) {
    await page.waitForTimeout(t)
    const a = await activeCell(page, main)
    const st = await page.evaluate(() => { const s = document.querySelector('.app > .ssg-root .ssg-scroll-container'); return { top: s.scrollTop, h: s.scrollHeight, ch: s.clientHeight } })
    console.log(t, JSON.stringify(a), JSON.stringify(st))
  }
  console.log(await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-bar-chip')].slice(-4).map((e) => e.textContent)))
  await shot(page, '08-ctrl-end')
  await browser.close()
})()
