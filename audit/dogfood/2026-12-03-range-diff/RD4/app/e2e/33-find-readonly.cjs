const { open, activeCell, focusInfo, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const main = '.app > .ssg-root'
  await page.evaluate(() => window.__rd4.main().focus())
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Control+f'); await page.waitForTimeout(300)
  console.log('focus', await focusInfo(page))
  await page.keyboard.type('天災地変'); await page.waitForTimeout(800)
  const st = await page.evaluate(() => { const s = document.querySelector('.app > .ssg-root [role="search"]'); return s?.textContent })
  console.log('find bar', st)
  const marks = await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root mark.ssg-find-mark')].map((m) => m.closest('[role=row]')?.getAttribute('data-row-key') + (m.closest('.ssg-body-row--removed') ? '(削)' : '')))
  console.log('marks', marks.slice(0, 8))
  const seq = []
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(200); seq.push((await activeCell(page, main))?.rowKey) }
  console.log('find Enter seq', seq.join(' '))
  await page.keyboard.press('Escape')
  // 読み取り専用
  await page.getByLabel('読み取り専用').check(); await page.waitForTimeout(300)
  await page.evaluate(() => window.__rd4.main().focus())
  await page.keyboard.press('Control+Home'); await page.keyboard.press('ArrowRight')
  await page.keyboard.type('Q'); await page.waitForTimeout(200)
  console.log('readOnly typing → editor?', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input')), 'nav disabled', await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-bar-diff-nav-btn')].map((b) => b.disabled)))
  console.log('goToNextChange in readOnly', await page.evaluate(() => window.__rd4.main().goToNextChange()))
  await page.mouse.click(5, 5)
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
