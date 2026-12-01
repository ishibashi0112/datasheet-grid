const L = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
;(async () => {
  const { browser, page, logs } = await L.launch()
  await L.open(page, `?fail=none&rows=${mode}`)
  await L.pickShift(page, 2, 'd1', '有')
  await L.pickShift(page, 3, 'd1', '有')
  await L.checkMarks(page, '2 行直した')
  // 外から先頭に行を足す・3 を消す(signal / store)
  await page.evaluate((mode) => {
    const a = window.__app
    const newRow = { ...a.rows()[0], id: 9001, code: 'N9001', name: '新人 太郎' }
    if (mode === 'signal') {
      // signal: 新しい配列
      a.externalUpdate(() => null) // 何もしない差し替え
    }
  }, mode)
  await page.evaluate(() => {
    // 画面の「行を足す」の代わり: rows を外から差し替える(signal も store も externalUpdate の仕組みを使わず直接)
  })
  // applyRows で行を足す・消す(元に戻せる)
  await page.evaluate(() => window.__app.grid.applyRows((prev) => [{ ...prev[0], id: 9001, code: 'N9001', name: '新人 太郎' }, ...prev.filter((r) => r.id !== 3)]))
  await page.waitForTimeout(300)
  let m = await L.checkMarks(page, 'applyRows で足す・消す')
  console.log('   ', JSON.stringify((await L.changes(page)).rows))
  await L.pickShift(page, 9001, 'd2', '夜')
  m = await L.checkMarks(page, '足した行を直した')
  console.log('    足した行を直した後:', JSON.stringify((await L.changes(page)).rows))
  await L.clickCell(page, 1, 'code')
  await page.keyboard.press('ControlOrMeta+Z')
  await page.keyboard.press('ControlOrMeta+Z')
  await page.waitForTimeout(200)
  m = await L.checkMarks(page, 'Ctrl+Z ×2(足す・消すを戻す)')
  console.log('   ', JSON.stringify((await L.changes(page)).rows), 'rows:', await page.evaluate(() => window.__app.rows().length))
  console.log(logs.join('\n'))
  await browser.close()
})()
