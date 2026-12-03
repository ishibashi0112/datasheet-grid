const { open, shot, cell, getRow, show } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5653/', { dsf: 2 })
  const log = (...a) => console.log(...a)
  // 担当が 3 人の行を探す
  const id = await page.evaluate(() => window.__app.rows().find(r => r.assignees.length === 3).id)
  log('row', id, (await getRow(page, id)).assignees)
  const c = await show(page, id, 'assignees')
  await c.click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  await page.keyboard.type('sa'); await page.waitForTimeout(300)
  const geo = await page.evaluate(() => {
    const inp = document.activeElement; const ed = document.querySelector('.ssg-cell-editor'); const box = ed.getBoundingClientRect(); const ib = inp.getBoundingClientRect()
    const chips = document.querySelector('.ssg-cell-editor .ssg-multi-select-editor-chips')
    return { editor: [box.left, box.right], input: [ib.left, ib.right, ib.width], inputVisible: ib.left >= box.left && ib.right <= box.right + 1, chipsScroll: chips ? [chips.scrollWidth, chips.clientWidth, chips.scrollLeft] : null, wrapperScroll: [ed.firstElementChild.scrollWidth, ed.firstElementChild.clientWidth, ed.firstElementChild.scrollLeft] }
  })
  log('geo', JSON.stringify(geo))
  const b = await page.locator('.ssg-cell-editor').boundingBox()
  await page.screenshot({ path: __dirname + '/shots/edchips-search.png', clip: { x: b.x - 10, y: b.y - 10, width: b.width + 20, height: 60 } })
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  // 候補に無い値(legacy-wontfix)を含む行 1 のラベル: エディタで見えるか・外せるか
  const c1 = await show(page, 1, 'labels')
  await c1.click(); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  const g2 = await page.evaluate(() => { const ed = document.querySelector('.ssg-cell-editor'); const chips = [...ed.querySelectorAll('.ssg-multi-select-chip')]; const eb = ed.getBoundingClientRect(); return chips.map(ch => { const r = ch.getBoundingClientRect(); return [ch.innerText.split('\n')[0], Math.round(r.left), Math.round(r.right), r.right <= eb.right] }) })
  log('labels editor chips visible?', JSON.stringify(g2))
  const b1 = await page.locator('.ssg-cell-editor').boundingBox()
  await page.screenshot({ path: __dirname + '/shots/edchips-labels.png', clip: { x: b1.x - 10, y: b1.y - 10, width: b1.width + 20, height: 60 } })
  // Backspace で最後(legacy-wontfix)を外す
  await page.keyboard.press('Backspace'); await page.waitForTimeout(150)
  await page.keyboard.press('Enter'); await page.waitForTimeout(300)
  log('row1 labels after backspace', (await getRow(page, 1)).labels)
  await browser.close()
})()
