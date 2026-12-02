const { open, checkTree, frames, clickToggle, visibleKeys, cellBox } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=1&persist=0')
  await page.waitForTimeout(300)
  let ng = 0
  const c = async (l) => { const r = await checkTree(page, l); if (!r.ok) ng++; return r }
  await c('初期')
  for (const key of ['L000002', 'L000003']) {
    const vk = await visibleKeys(page)
    const target = vk.find((v) => v.exp === 'false')
    await clickToggle(page, target.key)
    await frames(page, 1)
    await c('開いた直後 ' + target.key)
  }
  // 開いた直後にホイール
  const vk = await visibleKeys(page)
  const t2 = vk.filter((v) => v.exp === 'false')[3]
  await clickToggle(page, t2.key)
  await page.mouse.wheel(0, 300)
  await frames(page, 1); await c('開いて即ホイール 1f')
  await page.waitForTimeout(400); await c('開いて即ホイール 400ms')
  // 真ん中へ飛んで開閉
  await page.evaluate(() => window.grid.setScrollPosition({ top: 8000 }))
  await frames(page, 3); await c('真ん中')
  for (let k = 0; k < 6; k++) {
    const v = await visibleKeys(page)
    const cand = v.filter((x) => x.exp !== null)
    const t = cand[(k * 3) % cand.length]
    await clickToggle(page, t.key)
    await page.mouse.wheel(0, k % 2 ? -250 : 250)
    await frames(page, 1); await c(`真ん中で ${t.key} ${t.exp} → 即ホイール`)
  }
  await page.waitForTimeout(500); await c('落ち着いた後')
  // キーで開閉(Alt+Shift+↓/↑)
  const v2 = await visibleKeys(page)
  const k1 = v2.find((x) => x.exp === 'false')
  const box = await cellBox(page, k1.key, 'name')
  await page.mouse.click(box.x + 40, box.y)
  await page.keyboard.press('Alt+Shift+ArrowDown'); await frames(page, 2)
  await c('Alt+Shift+↓ ' + k1.key)
  const ac1 = await page.evaluate(() => window.grid.getActiveCell())
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Alt+Shift+ArrowUp'); await frames(page, 2)
  await c('子で Alt+Shift+↑')
  const ac2 = await page.evaluate(() => window.grid.getActiveCell())
  console.log('active', JSON.stringify(ac1), JSON.stringify(ac2))
  // 全部閉じる / 全部開く(真ん中で)
  await page.click('#collapse-all'); await frames(page, 3); await c('全部閉じる')
  console.log('scroll', JSON.stringify(await page.evaluate(() => window.grid.getScrollPosition())))
  await page.evaluate(() => window.grid.setScrollPosition({ top: 1500 })); await frames(page, 3); await c('閉じた後スクロール')
  await page.click('#expand-all'); await frames(page, 3); await c('全部開く')
  console.log('scroll', JSON.stringify(await page.evaluate(() => window.grid.getScrollPosition())))
  for (let i = 0; i < 10; i++) { await page.mouse.move(700, 500); await page.mouse.wheel(0, 2000); await frames(page, 1) }
  await c('全部開いた後に大きなホイール')
  console.log('NG', ng)
  console.log(logs.filter(l => !l.includes('[vite]')).join('\n'))
  await page.screenshot({ path: '../shots/t03.png' })
  await browser.close()
})()
