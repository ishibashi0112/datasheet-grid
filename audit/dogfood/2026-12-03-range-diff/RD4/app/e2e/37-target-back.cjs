const { open, activeCell, focusInfo, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open()
  const main = '.app > .ssg-root'
  const tgt = () => page.evaluate(() => document.querySelector('.app > .ssg-root .ssg-body-row--change-target')?.getAttribute('data-row-key'))
  const scrollTop = () => page.evaluate(() => document.querySelector('.app > .ssg-root .ssg-scroll-container').scrollTop)
  await page.mouse.click(700, 20)
  for (let i = 0; i < 40; i++) { await page.keyboard.press('Tab'); const f = await focusInfo(page); if (f.includes('ssg-bar-diff-nav-btn') && f.includes('次の変更へ')) break }
  // 削除の行(目印)に着くまで ▼
  for (let i = 0; i < 40; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(150); const t = await tgt(); if (t === 'cl-150') break }
  console.log('target', await tgt(), 'active', (await activeCell(page, main))?.rowKey, 'scrollTop', await scrollTop())
  await shot(page, '37-target-cl150')
  await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(300)
  console.log('back in grid: focus', await focusInfo(page), 'target', await tgt(), 'active', (await activeCell(page, main))?.rowKey, 'scrollTop', await scrollTop())
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300)
  console.log('↓: active', (await activeCell(page, main))?.rowKey, 'target', await tgt(), 'scrollTop', await scrollTop())
  await browser.close()
})()
