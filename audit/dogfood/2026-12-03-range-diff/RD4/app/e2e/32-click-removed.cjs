const { open, activeCell, focusInfo, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const main = '.app > .ssg-root'
  const pos = (key, col) => page.evaluate(({ key, col }) => { const c = document.querySelector(`.app > .ssg-root .ssg-body-row[data-row-key="${key}"] [data-ssg-col-key="${col}"]`); const b = c.getBoundingClientRect(); return { x: b.x + 30, y: b.y + 15 } }, { key, col })
  let p = await pos('cl-001', 'heading')
  await page.mouse.click(p.x, p.y); await page.waitForTimeout(200)
  console.log('click cl-001 → active', (await activeCell(page, main))?.rowKey)
  p = await pos('cl-004', 'heading')
  await page.mouse.click(p.x, p.y); await page.waitForTimeout(200)
  console.log('click removed cl-004 → active', (await activeCell(page, main))?.rowKey, 'sel', await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-bar-chip')].slice(-4).map((e) => e.textContent)))
  // ドラッグで削除の行から下へ範囲
  const p2 = await pos('cl-005', 'body')
  await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p2.x, p2.y, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(200)
  console.log('drag from removed → sel', await page.evaluate(() => [...document.querySelectorAll('.app > .ssg-root .ssg-bar-chip')].slice(-4).map((e) => e.textContent)))
  // 右クリック
  await page.mouse.click(p.x, p.y, { button: 'right' }); await page.waitForTimeout(300)
  console.log('right-click removed → menu', await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((m) => m.textContent)), 'active', (await activeCell(page, main))?.rowKey)
  await page.keyboard.press('Escape')
  // 1.12.0 のラベル行と同じかは別に確かめる
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
