const { open, frames, checkTree, checkTreeFS, clickToggle, visibleKeys } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=1&persist=0')
  await page.waitForTimeout(300)
  let ng = 0
  const cf = async (l, o) => { const r = await checkTreeFS(page, l, o); if (!r.ok) ng++; return r }
  await cf('初期(FS の検算)', {})
  // 開いてから絞り込む
  let vk = await visibleKeys(page)
  await clickToggle(page, vk.find((v) => v.exp === 'false').key); await frames(page, 2)
  const closedBefore = await page.evaluate(() => window.grid.getState().closedTreeRows.length)
  // 1. 列フィルター(区分 = 材料)を applyState で
  await page.evaluate(() => window.grid.applyState({ filters: { columnFilters: { kind: { kind: 'set', values: ['材料'] } } } }))
  await frames(page, 3)
  const m1 = "(r) => r.kind === '材料'"
  await cf('区分 = 材料', { match: m1 })
  for (const top of [3000, 90000, 200000]) { await page.evaluate((t) => window.grid.setScrollPosition({ top: t }), top); await frames(page, 3); await cf('材料 scroll ' + top, { match: m1 }) }
  // 絞り込み中に閉じる
  vk = await visibleKeys(page)
  const toClose = vk.find((v) => v.exp === 'true')
  await clickToggle(page, toClose.key); await frames(page, 2)
  await cf('絞り込み中に閉じた ' + toClose.key, { match: m1 })
  console.log('絞り込み中の closedTreeRows', await page.evaluate(() => window.grid.getState().closedTreeRows.length), '前', closedBefore)
  // 2. 並べ替え(金額 desc)を絞り込みと一緒に
  await page.evaluate(() => window.grid.applyState({ sort: [{ columnKey: 'amount', direction: 'desc' }] })); await frames(page, 3)
  await page.evaluate(() => window.grid.setScrollPosition({ top: 0 })); await frames(page, 3)
  await cf('材料 + 金額 desc', { match: m1, sort: { key: 'amount', dir: 'desc' } })
  // 3. 絞り込みを外す → 前の開閉に戻る
  await page.evaluate(() => window.grid.applyState({ filters: { columnFilters: {} } })); await frames(page, 3)
  console.log('外した後の closedTreeRows', await page.evaluate(() => window.grid.getState().closedTreeRows.length))
  await cf('外した後 金額 desc', { sort: { key: 'amount', dir: 'desc' } })
  for (const top of [5000, 12000]) { await page.evaluate((t) => window.grid.setScrollPosition({ top: t }), top); await frames(page, 3); await cf('金額 desc scroll ' + top, { sort: { key: 'amount', dir: 'desc' } }) }
  // 4. 見出しのクリックで数量 asc
  await page.evaluate(() => window.grid.applyState({ sort: [] })); await frames(page, 2)
  await page.evaluate(() => window.grid.setScrollPosition({ top: 0 })); await frames(page, 2)
  const h = await page.evaluate(() => { const e = [...document.querySelectorAll('[role="columnheader"]')].find((x) => x.textContent.trim().startsWith('数量')); const b = e.getBoundingClientRect(); return { x: b.x + 20, y: b.y + b.height / 2 } })
  await page.mouse.click(h.x, h.y); await frames(page, 3)
  console.log('sort', JSON.stringify(await page.evaluate(() => window.grid.getState().sort)))
  await cf('数量 見出しクリック', { sort: { key: 'qty', dir: (await page.evaluate(() => window.grid.getState().sort[0]?.direction)) } })
  await page.mouse.click(h.x, h.y); await frames(page, 3)
  console.log('sort', JSON.stringify(await page.evaluate(() => window.grid.getState().sort)))
  const s2 = await page.evaluate(() => window.grid.getState().sort[0])
  if (s2) await cf('数量 2 回目', { sort: { key: 'qty', dir: s2.direction } })
  // 5. 全体フィルター: 1 文字ずつ
  await page.evaluate(() => window.grid.applyState({ sort: [] })); await frames(page, 2)
  const gf = await page.$('.ssg-root input[type="search"], .ssg-root input[placeholder*="フィルター"]')
  await gf.click()
  const text = 'SUS304'
  for (let i = 0; i < text.length; i++) {
    const t0 = Date.now()
    await page.keyboard.type(text[i])
    await page.waitForTimeout(400)
    await frames(page, 2)
    const t = text.slice(0, i + 1)
    console.log('全体フィルター', t, JSON.stringify(await page.evaluate(() => window.grid.getState().filters.globalText)), Date.now() - t0, 'ms')
  }
  await cf('全体フィルター SUS304', { match: "(r) => [r.code, r.name, r.kind, r.unit, r.supplier].some((v) => String(v).includes('SUS304'))" })
  await page.screenshot({ path: '../shots/t11-global.png', clip: { x: 0, y: 90, width: 1100, height: 400 } })
  console.log('NG', ng)
  console.log(logs.filter(l => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
