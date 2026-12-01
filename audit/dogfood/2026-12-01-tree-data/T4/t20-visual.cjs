const { open, checkTree, shot } = require('./lib.cjs')
const clip = { x: 0, y: 88, width: 760, height: 420 }
const toggleInfo = (page) => page.evaluate(() => {
  const t = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="11"] .ssg-tree-toggle')
  const cs = getComputedStyle(t)
  const r = t.getBoundingClientRect()
  const unm = document.querySelector('.ssg-body-row--tree-unmatched .ssg-cell-value')
  return { w: r.width, h: r.height, color: cs.color, bg: cs.backgroundColor, forced: cs.forcedColorAdjust, border: cs.border, outline: cs.outline, font: cs.fontSize, unmatched: unm ? getComputedStyle(unm).color : null }
})
;(async () => {
  // 1) 強制カラー
  {
    const { browser, page, logs } = await open('/', { context: { forcedColors: 'active', deviceScaleFactor: 2 } })
    console.log('forcedColors', JSON.stringify(await toggleInfo(page)))
    await shot(page, '20-forced', { clip })
    // キーボードでアクティブセル
    for (let i = 0; i < 9; i++) await page.keyboard.press('Tab')
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(200)
    await shot(page, '20-forced-active', { clip })
    await page.fill('.ssg-bar-input', '普通預金'); await page.waitForTimeout(600)
    console.log('forcedColors filter', JSON.stringify(await toggleInfo(page)))
    await shot(page, '20-forced-filter', { clip })
    await browser.close()
  }
  // 2) prefers-contrast: more
  {
    const { browser, page } = await open('/', { context: { contrast: 'more', deviceScaleFactor: 2 } })
    console.log('contrast more', JSON.stringify(await toggleInfo(page)))
    await page.fill('.ssg-bar-input', '普通預金'); await page.waitForTimeout(600)
    console.log('contrast more filter', JSON.stringify(await toggleInfo(page)))
    await shot(page, '20-contrast-filter', { clip })
    await browser.close()
  }
  // 3) ふつう(比べる)
  {
    const { browser, page } = await open('/', { context: { deviceScaleFactor: 2 } })
    console.log('normal', JSON.stringify(await toggleInfo(page)))
    await shot(page, '20-normal', { clip })
    await page.fill('.ssg-bar-input', '普通預金'); await page.waitForTimeout(600)
    console.log('normal filter', JSON.stringify(await toggleInfo(page)))
    await shot(page, '20-normal-filter', { clip })
    await browser.close()
  }
  // 4) 字下げのトークン
  for (const indent of ['24', '8', '0']) {
    const { browser, page } = await open('/?depth=all&indent=' + indent, { context: { deviceScaleFactor: 1 } })
    const c = await checkTree(page)
    console.log('indent', indent, JSON.stringify(c.offsets), c.errors.slice(0, 2))
    await shot(page, '20-indent-' + indent, { clip })
    await browser.close()
  }
  // 5) 表示倍率
  for (const dsf of [1.25, 1.5]) {
    const { browser, page } = await open('/?depth=all', { context: { deviceScaleFactor: dsf } })
    const c = await checkTree(page)
    const sub = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"] .ssg-tree-cell')].slice(0, 8).map((cell) => {
      const v = cell.querySelector('.ssg-cell-value').getBoundingClientRect().left - cell.getBoundingClientRect().left
      return Math.round(v * 100) / 100
    }))
    console.log('dsf', dsf, JSON.stringify(c.offsets), sub.join(','), c.errors.slice(0, 2))
    await shot(page, '20-dsf-' + dsf, { clip })
    await browser.close()
  }
})()
