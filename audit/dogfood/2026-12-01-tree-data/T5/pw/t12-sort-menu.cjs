const { open, frames, checkTreeFS, clickToggle, visibleKeys } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=1&persist=0')
  await page.waitForTimeout(300)
  let ng = 0
  const cf = async (l, o) => { const r = await checkTreeFS(page, l, o); if (!r.ok) ng++; return r }
  // いくつか開く
  for (let k = 0; k < 4; k++) { const vk = await visibleKeys(page); await clickToggle(page, vk.filter((v) => v.exp === 'false')[k * 2].key); await frames(page, 2) }
  const menu = async (col, label) => {
    const hb = await page.evaluate((col) => { const h = document.querySelector(`[role="columnheader"][data-ssg-col-key="${col}"]`).getBoundingClientRect(); return { x: h.x + h.width / 2, y: h.y + h.height / 2 } }, col)
    await page.mouse.move(hb.x, hb.y); await page.waitForTimeout(150)
    const bb = await page.evaluate((col) => { const b = document.querySelector(`[role="columnheader"][data-ssg-col-key="${col}"] button[aria-haspopup="menu"]`).getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 } }, col)
    await page.mouse.click(bb.x, bb.y)
    await page.waitForSelector('[role="menu"]')
    const items = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim()))
    const item = await page.$(`[role="menu"] [role^="menuitem"]:has-text("${label}")`)
    if (!item) { console.log('items', items); throw new Error('no item ' + label) }
    const ib = await item.boundingBox(); await page.mouse.click(ib.x + ib.width / 2, ib.y + ib.height / 2); await frames(page, 3)
    return items
  }
  console.log('メニュー', (await menu('qty', '降順')).join(' | '))
  await cf('数量 降順', { sort: { key: 'qty', dir: 'desc' } })
  await menu('amount', '昇順')
  console.log(JSON.stringify(await page.evaluate(() => window.grid.getState().sort)))
  await cf('金額 昇順', { sort: { key: 'amount', dir: 'asc' } })
  for (const top of [4000, 9000]) { await page.evaluate((t) => window.grid.setScrollPosition({ top: t }), top); await frames(page, 3); await cf('金額 昇順 scroll ' + top, { sort: { key: 'amount', dir: 'asc' } }) }
  await page.evaluate(() => window.grid.setScrollPosition({ top: 0 })); await frames(page, 2)
  await menu('name', '昇順')
  console.log(JSON.stringify(await page.evaluate(() => window.grid.getState().sort)))
  await cf('品名 昇順', { sort: { key: 'name', dir: 'asc' } })
  await page.screenshot({ path: '../shots/t12-name-sort.png', clip: { x: 0, y: 90, width: 1100, height: 500 } })
  // 並べ替え中に編集して並びが変わる(金額で並べ、末端の単価を変える)
  await menu('amount', '降順')
  const vk = await visibleKeys(page)
  console.log('NG', ng)
  console.log(logs.filter(l => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
