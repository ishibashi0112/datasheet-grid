const { open, focusInfo, shot, checkTree } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  const k = page.keyboard
  // 1) マウスで印を押したときのアクティブセルとフォーカス
  await page.evaluate(() => window.__grid.setActiveCell({ row: 0, col: 3 }))
  const b = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="111"] .ssg-tree-toggle').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
  await page.mouse.click(b.x, b.y); await page.waitForTimeout(300)
  console.log('印をクリック', JSON.stringify(await focusInfo(page)), JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())))
  console.log('aria-rowcount', await page.evaluate(() => document.querySelector('[role="treegrid"]').getAttribute('aria-rowcount')))
  // 2) 開閉の動きの途中で、左(コード)と中央(科目名)の行がずれないか
  const b2 = await page.evaluate(() => { const r = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="11"] .ssg-tree-toggle').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
  await page.mouse.click(b2.x, b2.y)
  const samples = []
  for (const t of [16, 50, 100, 160, 250, 400]) {
    await page.waitForTimeout(t - (samples.length ? [16, 50, 100, 160, 250, 400][samples.length - 1] : 0))
    samples.push(await page.evaluate((t) => {
      const diffs = []
      for (const c of document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')) {
        const key = c.getAttribute('data-row-key')
        const l = document.querySelector(`.ssg-body-row[data-pane="left"][data-row-key="${key}"]`)
        if (!l) continue
        const d = Math.round(l.getBoundingClientRect().top - c.getBoundingClientRect().top)
        if (d !== 0) diffs.push(key + ':' + d)
      }
      return t + 'ms ' + (diffs.length ? diffs.slice(0, 5).join(' ') : 'ずれなし')
    }, t))
    if (samples.length === 2) await shot(page, '24-anim-50ms', { clip: { x: 0, y: 88, width: 700, height: 500 } })
  }
  console.log('閉じる動きの途中', samples.join(' | '))
  // 3) 選択範囲の集計(親の集計は数えない)
  await page.evaluate(() => window.__grid.expandAllTreeRows()); await page.waitForTimeout(400)
  await page.evaluate(() => window.__grid.selectRange({ start: { row: 3, col: 2 }, end: { row: 6, col: 2 } }))
  await page.waitForTimeout(500)
  const agg = await page.evaluate(() => [...document.querySelectorAll('.ssg-root *')].filter((e) => e.children.length === 0 && /合計|平均|データの個数/.test(e.textContent)).map((e) => e.parentElement.textContent.replace(/\s+/g, ' ')).slice(0, 4))
  console.log('選択の集計(11101 親 + 子 3 行)', JSON.stringify(agg), '子の合計の期待', await page.evaluate(() => ['11101-01', '11101-02', '11101-03'].reduce((s, id) => s + window.__rows.find((r) => r.id === id).debit, 0)))
  // 4) 列幅の自動調整(列メニュー)
  const before = await page.evaluate(() => document.querySelector('.ssg-header-cell[data-ssg-col-key="name"], [role="columnheader"][data-ssg-col-key="name"]')?.getBoundingClientRect().width)
  await page.evaluate(() => window.__grid.autoSizeColumns?.(['name']))
  await page.waitForTimeout(400)
  const after = await page.evaluate(() => document.querySelector('.ssg-header-cell[data-ssg-col-key="name"], [role="columnheader"][data-ssg-col-key="name"]')?.getBoundingClientRect().width)
  const trunc = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"] .ssg-tree-cell .ssg-cell-value')].filter((v) => v.scrollWidth > v.clientWidth + 1).map((v) => v.textContent).slice(0, 5))
  console.log('自動調整', before, '→', after, '切れている名前', JSON.stringify(trunc))
  await shot(page, '24-autosize')
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
