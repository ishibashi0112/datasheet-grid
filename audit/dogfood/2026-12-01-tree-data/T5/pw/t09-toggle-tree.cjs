const { open, frames, checkTree, clickToggle, visibleKeys } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'tree=0&depth=1&persist=0')
  await page.waitForTimeout(300)
  const flat = () => page.evaluate(() => {
    const rows = window.bomRows()
    const centers = [...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')]
    let bad = 0
    for (const e of centers) { const i = Number(e.getAttribute('data-row-index')); if (rows[i]?.id !== e.getAttribute('data-row-key')) bad++ }
    return { role: document.querySelector('[role="grid"], [role="treegrid"]')?.getAttribute('role'), treeCells: document.querySelectorAll('.ssg-tree-cell').length, ariaLevel: document.querySelectorAll('[aria-level]').length, toggles: document.querySelectorAll('.ssg-tree-toggle').length, rowsChecked: centers.length, bad, firstName: document.querySelector('[role="row"][data-pane="center"][data-row-index="1"] [data-ssg-col-key="name"]')?.textContent, firstAmount: document.querySelector('[role="row"][data-pane="center"][data-row-index="0"] [data-ssg-col-key="amount"]')?.textContent, status: document.querySelector('.ssg-root').textContent.match(/行 \d+ \/ \d+/)?.[0] }
  })
  console.log('平ら', JSON.stringify(await flat()))
  await page.click('#tree-on'); await frames(page, 1)
  await checkTree(page, '付けた直後 1f')
  await page.waitForTimeout(300); await checkTree(page, '付けて 300ms')
  await page.screenshot({ path: '../shots/t09-on.png', clip: { x: 0, y: 90, width: 1100, height: 330 } })
  // 開いてから外して付け直す
  const vk = await visibleKeys(page)
  await clickToggle(page, vk.find((v) => v.exp === 'false').key); await frames(page, 2)
  const closed1 = await page.evaluate(() => window.grid.getState().closedTreeRows.length)
  await page.click('#tree-on'); await frames(page, 2)
  console.log('外した後', JSON.stringify(await flat()), JSON.stringify(await page.evaluate(() => window.grid.getState().closedTreeRows)))
  await page.click('#tree-on'); await frames(page, 2)
  const closed2 = await page.evaluate(() => window.grid.getState().closedTreeRows.length)
  console.log('付け直した後の閉じた数', closed1, '→', closed2)
  await checkTree(page, '付け直した後')
  // 深さを変える(付けたまま)
  await page.selectOption('#depth', '0'); await frames(page, 2)
  console.log('深さ 0 に変えた後 閉じた数', await page.evaluate(() => window.grid.getState().closedTreeRows.length))
  await checkTree(page, '深さ 0 に変えた後')
  await page.selectOption('#depth', 'all'); await frames(page, 2)
  console.log('深さ all に変えた後 閉じた数', await page.evaluate(() => window.grid.getState().closedTreeRows.length))
  // 外して付ける
  await page.click('#tree-on'); await frames(page, 2); await page.click('#tree-on'); await frames(page, 2)
  console.log('all のまま付け直し 閉じた数', await page.evaluate(() => window.grid.getState().closedTreeRows.length))
  await checkTree(page, 'all で付け直し')
  // スクロールしてから外す
  await page.evaluate(() => window.grid.setScrollPosition({ top: 20000 })); await frames(page, 3)
  const vk2 = await visibleKeys(page)
  console.log('外す前の先頭', vk2[0].i, vk2[0].key, JSON.stringify(await page.evaluate(() => window.grid.getScrollPosition())))
  await page.click('#tree-on'); await frames(page, 3)
  const vk3 = await visibleKeys(page)
  console.log('外した後の先頭', vk3[0].i, vk3[0].key, JSON.stringify(await flat()))
  console.log(logs.filter(l => !l.includes('[vite]')).join('\n'))
  await browser.close()
})()
