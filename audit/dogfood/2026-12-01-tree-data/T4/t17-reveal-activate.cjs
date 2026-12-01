const { open, focusInfo } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  await page.click('text=全部閉じる')
  const r = await page.evaluate(() => {
    const g = window.__grid
    g.revealRow('54104')
    const idx = g.getViewRowIndex('54104')
    const col = g.getColIndex('name')
    g.setActiveCell({ row: idx, col }, { scrollIntoView: true })
    g.focus()
    return { idx, col, ac: g.getActiveCell() }
  })
  console.log('revealRow 直後の getViewRowIndex', JSON.stringify(r))
  await page.waitForTimeout(400)
  console.log(JSON.stringify(await focusInfo(page)))
  // 次の描画を待ってから
  await page.click('text=全部閉じる'); await page.waitForTimeout(300)
  const r2 = await page.evaluate(async () => {
    const g = window.__grid
    g.revealRow('54104')
    await new Promise((res) => requestAnimationFrame(() => res()))
    const idx = g.getViewRowIndex('54104')
    return { idx }
  })
  console.log('1 フレーム後の getViewRowIndex', JSON.stringify(r2))
  // キーボードの利用者: 入力欄で Enter → revealRow → Tab でグリッドへ戻ると
  await page.click('text=全部閉じる'); await page.waitForTimeout(300)
  await page.evaluate(() => window.__grid.setActiveCell({ row: 0, col: 1 }))
  await page.focus('input[size="10"]')
  await page.keyboard.type('54104'); await page.keyboard.press('Enter'); await page.waitForTimeout(500)
  const top1 = await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); const f = await focusInfo(page); if (f.focus === 'div.ssg-shell') break }
  await page.waitForTimeout(200)
  const top2 = await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(300)
  const top3 = await page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop)
  console.log('reveal 後の scrollTop', top1, 'Tab でグリッドへ', top2, '↓ を押す', top3, JSON.stringify(await focusInfo(page)))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
