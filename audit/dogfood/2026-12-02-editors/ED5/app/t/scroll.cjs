// S1: スクロールで行の要素を使い回した後も、チップ・チェックボックス・日時の文字が正しい行に付いているか
const { open, shot, checkVisible } = require('./lib.cjs')
;(async () => {
  const q = process.argv[2] || ''
  const { browser, page, logs } = await open(q)
  const results = []
  const rec = async (label) => { const r = await checkVisible(page); results.push([label, r.checked, r.bad.length]); if (r.bad.length) console.log(label, r.bad.slice(0, 10)) }
  await page.mouse.move(700, 450)
  await rec('initial')
  // 少しずつ下へ
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 53); await page.waitForTimeout(16) }
  await page.waitForTimeout(300); await rec('small-down')
  // 横へ
  await page.mouse.wheel(1200, 0); await page.waitForTimeout(300); await rec('right')
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 37); await page.waitForTimeout(16) }
  await page.waitForTimeout(300); await rec('small-down-right')
  // 大きく
  for (const y of [20000, 60000, 3000, 150000, 90000, 0]) {
    await page.evaluate((y) => { document.querySelector('.ssg-scroll-container').scrollTop = y }, y)
    await page.waitForTimeout(250); await rec('jump-' + y)
  }
  // 上へ少しずつ
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 50000 })
  await page.waitForTimeout(250)
  for (let i = 0; i < 60; i++) { await page.mouse.wheel(0, -61); await page.waitForTimeout(10) }
  await page.waitForTimeout(300); await rec('small-up')
  // キー操作で大きく(Ctrl+End / Ctrl+Home / PageDown)
  await page.mouse.click(700, 300)
  await page.keyboard.press('Control+End'); await page.waitForTimeout(400); await rec('ctrl-end')
  for (let i = 0; i < 5; i++) { await page.keyboard.press('PageUp'); await page.waitForTimeout(80) }
  await page.waitForTimeout(300); await rec('pageup x5')
  await page.keyboard.press('Control+Home'); await page.waitForTimeout(400); await rec('ctrl-home')
  await shot(page, 'scroll-end' + (q ? '-' + q.replace(/\W/g, '') : ''))
  console.log(results.map((r) => r.join(' ')).join('\n'))
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
