const { open, frames, checkTree, cellBox } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'depth=all&persist=0')
  await page.waitForTimeout(300)
  let ng = 0
  const c = async (l) => { const r = await checkTree(page, l); if (!r.ok) ng++; return r }
  const info = (k) => page.evaluate((k) => { const e = document.querySelector(`[role="row"][data-pane="center"][data-row-key="${k}"]`); return { exp: e?.getAttribute('aria-expanded'), toggle: !!e?.querySelector('.ssg-tree-toggle'), amount: e?.querySelector('[data-ssg-col-key="amount"]')?.textContent, fw: e && getComputedStyle(e.querySelector('.bom-name')).fontWeight } }, k)
  console.log('前 L000003', JSON.stringify(await info('L000003')))
  // 末端(モーター)の下に足す
  let b = await cellBox(page, 'L000003', 'name')
  await page.mouse.click(b.x + 60, b.y)
  await page.click('#add-child'); await frames(page, 2)
  await page.keyboard.press('Escape'); await frames(page, 2)
  console.log('足した後 L000003', JSON.stringify(await info('L000003')))
  await c('末端に子を足した後')
  // 足した子に単価
  b = await cellBox(page, 'N00001', 'unitPrice'); await page.mouse.click(b.x, b.y); await page.keyboard.type('777'); await page.keyboard.press('Enter'); await frames(page, 2)
  console.log('子に単価 L000003', JSON.stringify(await info('L000003')))
  await c('子に単価')
  // 子を消す → 末端に戻る
  b = await cellBox(page, 'N00001', 'name'); await page.mouse.click(b.x + 60, b.y)
  await page.click('#delete-rows'); await frames(page, 2)
  console.log('消した後 L000003', JSON.stringify(await info('L000003')))
  await c('子を消した後')
  // 絞り込みで子が全部外れた親
  await page.evaluate(() => window.grid.applyState({ filters: { columnFilters: { code: { kind: 'text', value: 'SUB-00002' } } } })); await frames(page, 3)
  console.log('絞り込みで子なし L000004', JSON.stringify(await info('L000004')))
  console.log('NG', ng)
  console.log(logs.filter(l => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
