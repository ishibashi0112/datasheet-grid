// store の中を直接変えたとき(配列の push・種別の変更)にセルが追従するか
const { open, shot, clickCell, rowOf, checkVisible } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('?rows=store')
  const out = []
  // まず 1 セルを直して未保存にする
  await clickCell(page, 'b2', 'title'); await page.keyboard.type('X'); await page.keyboard.press('Enter'); await page.waitForTimeout(200)
  await page.evaluate(() => window.__setState((s) => { s.rows[0].attendees.push('u010'); s.rows[1].kind = '定例'; s.rows[1].detail = true; s.rows[2].equipment.splice(0, 1) }))
  await page.waitForTimeout(300)
  const cv = await checkVisible(page); out.push('checkVisible after in-place store mutation: ' + JSON.stringify(cv.bad))
  out.push('b1 chips: ' + JSON.stringify(await page.locator('.ssg-body-row[data-row-key="b1"] [data-ssg-col-key="attendees"] .ssg-multi-select-chip-label').allTextContents()))
  out.push('b2 detail cell: ' + (await page.locator('.ssg-body-row[data-row-key="b2"] [data-ssg-col-key="detail"]').first().innerHTML()).slice(0, 160))
  const ch = await page.evaluate(() => { const c = window.__grid.getChanges(); return c.rows.map((r) => [r.rowKey, r.columnKeys]) })
  out.push('changes after in-place mutation: ' + JSON.stringify(ch))
  // 直したあとで元に戻す
  await clickCell(page, 'b5', 'title'); await page.keyboard.press('Control+z'); await page.waitForTimeout(300)
  out.push('b2 title after undo (history cleared by store change?): ' + (await rowOf(page, 'b2')).title)
  // 編集中に store の行を書き換える(種別が変わって詳細のエディタの種類が替わる)
  await clickCell(page, 'b13', 'detail'); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('33'); await page.waitForTimeout(100)
  await page.evaluate(() => window.__setState((s) => { s.rows[12].kind = '定例' }))
  await page.waitForTimeout(300)
  const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor'))
  out.push('editor still open after kind changed from outside: ' + editing)
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  out.push('b13 after: ' + JSON.stringify(await rowOf(page, 'b13')))
  // signal で同じ: 編集中に外から行を差し替え
  console.log(out.join('\n'))
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !/UNSTABLE_LIST|^  (in|at) /.test(l)).map((l) => l.slice(0, 300)).join('\n'))
  await browser.close()
})()
