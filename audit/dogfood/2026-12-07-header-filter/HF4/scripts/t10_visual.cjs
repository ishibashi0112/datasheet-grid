const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1', { dsf: 2, width: 1500, height: 700 })
  await L.settle(page)
  await page.evaluate(() => window.__hf4.gridRef.current.applyState({ filters: { globalText: '', columnFilters: {
    name: { kind: 'text', value: '山', mode: 'startsWith', second: { join: 'or', condition: { mode: 'contains', value: '商事' } } },
    kana: { kind: 'text', value: '', mode: 'notBlank' },
    prefecture: { kind: 'set', mode: 'include', values: ['東京都', '大阪府', '愛知県'] },
    rank: { kind: 'select', value: 'S' },
    sales: { kind: 'numberSet', condition: { mode: 'comparison', operator: '>=', value: 1000000 }, set: null },
    lastOrder: { kind: 'dateSet', condition: { mode: 'preset', preset: 'last30days' }, set: null },
    city: { kind: 'textSet', condition: { mode: 'endsWith', value: '市' }, set: null },
  } } }))
  await L.settle(page, 1200)
  // 読めない式
  await L.cellInput(page, 'orderCount').click()
  await page.keyboard.type('>>10')
  await L.sleep(500)
  await page.screenshot({ path: '../shots/t10-header-2x.png', clip: { x: 0, y: 200, width: 1250, height: 160 } })
  // 横に流す
  await page.locator('[role="gridcell"]').nth(5).click()
  await page.keyboard.press('End')
  await L.sleep(500)
  await page.screenshot({ path: '../shots/t10-header-scrolled-2x.png', clip: { x: 0, y: 200, width: 1250, height: 160 } })
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
