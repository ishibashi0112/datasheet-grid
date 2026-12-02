const { open, frames, checkTree, cellBox } = require('./lib.cjs')
;(async () => {
  const q = process.argv[2] || 'depth=all&persist=0'
  const { browser, page, logs } = await open(q)
  await page.waitForTimeout(300)
  let ng = 0
  const c = async (l) => { const r = await checkTree(page, l); if (!r.ok) ng++; return r }
  const where = (k) => page.evaluate((k) => { const e = document.querySelector(`[role="row"][data-pane="center"][data-row-key="${k}"]`); return { idx: window.grid.getViewRowIndex(k), level: e?.getAttribute('aria-level'), parentId: window.bomRows().find((r) => r.id === k)?.parentId } }, k)
  // L000005(ブラケット、L000004 の子)を L000002(駆動ユニット)の直下へ
  console.log('前', JSON.stringify(await where('L000005')), JSON.stringify(await where('L000006')))
  const b = await cellBox(page, 'L000005', 'name'); await page.mouse.click(b.x + 80, b.y)
  await page.fill('#move-target', 'L000002')
  await page.click('#move'); await frames(page, 3); await page.waitForTimeout(500)
  console.log('後', JSON.stringify(await where('L000005')), JSON.stringify(await where('L000006')))
  await c('親を書き換えた後')
  // 別の製品(L000094 = 2 番目の製品)へ
  await page.evaluate(() => window.grid.revealRow('L000005')); await page.waitForTimeout(300)
  const b2 = await cellBox(page, 'L000005', 'name'); await page.mouse.click(b2.x + 80, b2.y)
  console.log('2 回目に選んだ行', JSON.stringify(await page.evaluate(() => ({ sel: window.grid.getSelectedRows().map((r) => r.id), a: window.grid.getActiveCell() }))), JSON.stringify(b2))
  await page.fill('#move-target', 'L000094'); await page.click('#move'); await frames(page, 3); await page.waitForTimeout(500)
  console.log('別の製品へ', JSON.stringify(await where('L000005')))
  await c('別の製品へ移した後')
  // 一番上へ(親を空)
  await page.evaluate(() => window.grid.revealRow('L000005')); await page.waitForTimeout(300)
  const b3 = await cellBox(page, 'L000005', 'name'); if (b3) { await page.mouse.click(b3.x + 80, b3.y); await page.fill('#move-target', ''); await page.click('#move'); await frames(page, 3); await page.waitForTimeout(500) }
  console.log('一番上へ', JSON.stringify(await where('L000005')))
  await c('一番上へ移した後')
  console.log('NG', ng)
  console.log(logs.filter(l => !l.includes('[vite]')).map((l) => l.split('\n')[0]).join('\n'))
  await browser.close()
})()
