const { open, focusInfo, shot, checkTree } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/?depth=all')
  const k = page.keyboard
  for (let i = 0; i < 9; i++) await k.press('Tab')
  await k.press('ArrowRight')
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight']) await k.press(key) // 11101-02 の科目名
  await k.press('F2'); await k.press('End'); await k.type('(変更)')
  await page.waitForTimeout(200)
  console.log('編集中', JSON.stringify(await focusInfo(page)))
  // 編集中に、外から親を閉じる(たとえば別の部品から setTreeRowOpen)
  await page.evaluate(() => window.__grid.setTreeRowOpen('11101', false))
  await page.waitForTimeout(400)
  const st = await page.evaluate(() => {
    const ed = document.querySelector('.ssg-cell-editor')
    const r = ed?.getBoundingClientRect()
    const row = ed ? document.elementsFromPoint(r.left + 5, r.top + r.height / 2).find((e) => e.matches?.('.ssg-body-row'))?.getAttribute('data-row-key') : null
    return { editorOpen: !!ed, editorTop: r && Math.round(r.top), rowUnderEditor: row, name: window.__rows.find((x) => x.id === '11101-02').name, active: document.activeElement?.className }
  })
  console.log('編集中に親を閉じた', JSON.stringify(st), JSON.stringify(await focusInfo(page)))
  await shot(page, '23-edit-collapse')
  await k.type('X')
  await page.waitForTimeout(200)
  await k.press('Enter'); await page.waitForTimeout(300)
  console.log('その後 X Enter', JSON.stringify(await page.evaluate(() => window.__rows.filter((x) => x.name.includes('変更') || x.name.includes('X')).map((x) => x.id + ':' + x.name))), JSON.stringify(await focusInfo(page)))
  // custom エディタで同じ
  await page.evaluate(() => window.__grid.expandAllTreeRows()); await page.waitForTimeout(300)
  await page.evaluate(() => window.__grid.setActiveCell({ row: 6, col: 6 })); await page.evaluate(() => window.__grid.focus())
  await page.waitForTimeout(200)
  console.log('custom の前', JSON.stringify(await focusInfo(page)))
  await k.press('F2'); await page.waitForTimeout(200); await k.type('備考メモ')
  await page.evaluate(() => window.__grid.setTreeRowOpen('11101', false))
  await page.waitForTimeout(400)
  const st2 = await page.evaluate(() => ({ editorOpen: !!document.querySelector('.ssg-cell-editor'), memo: window.__rows.find((x) => x.id === '11101-03').memo, active: document.activeElement?.tagName + '.' + document.activeElement?.className }))
  console.log('custom 編集中に親を閉じた', JSON.stringify(st2), JSON.stringify(await focusInfo(page)))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
