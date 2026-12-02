const { open, checkTree, frames } = require('./lib.cjs')
const q = process.argv[2] || 'depth=all&persist=0'
;(async () => {
  const { browser, page, logs } = await open(q)
  await page.waitForTimeout(300)
  let ng = 0
  const c = async (l) => { const r = await checkTree(page, l); if (!r.ok) ng++ }
  await c('初期')
  // 少しずつ(ホイール 1 回 = 100px)
  await page.mouse.move(700, 500)
  for (let i = 0; i < 40; i++) {
    await page.mouse.wheel(0, 100 + (i % 3) * 17)
    await frames(page, 2)
    const r = await checkTree(page, `wheel ${i}`)
    if (!r.ok) ng++
  }
  // 大きく(スクロール位置を直接)
  for (const top of [50000, 123456, 300000, 1000, 719000, 400003, 0]) {
    await page.evaluate((top) => window.grid.setScrollPosition({ top }), top)
    await frames(page, 3)
    await c(`setScrollPosition ${top}`)
  }
  // キー操作で大きく
  await page.mouse.click(700, 300)
  await page.keyboard.press('Control+End'); await frames(page, 3); await c('Ctrl+End')
  for (let i = 0; i < 5; i++) { await page.keyboard.press('PageUp'); await frames(page, 2); await c('PageUp ' + i) }
  await page.keyboard.press('Control+Home'); await frames(page, 3); await c('Ctrl+Home')
  for (let i = 0; i < 5; i++) { await page.keyboard.press('PageDown'); await frames(page, 2); await c('PageDown ' + i) }
  console.log('NG', ng)
  console.log(logs.filter(l => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
