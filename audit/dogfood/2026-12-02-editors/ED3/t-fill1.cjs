const { open, shot, getRow, changes, cell } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open()
  const log = (...a) => console.log(...a)
  const src = await getRow(page, 1)
  log('src labels', src.labels)
  await cell(page, 1, 'labels').click()
  await page.waitForTimeout(200)
  const h = await page.locator('.ssg-fill-handle').boundingBox()
  log('handle', h)
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2)
  await page.mouse.down()
  await page.mouse.move(h.x + 2, h.y + 100, { steps: 5 })
  await page.mouse.move(h.x + 2, 880, { steps: 10 })
  // 下端の外へ寄せて自動スクロール
  const scroller = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.ssg-root *')].filter((e) => e.scrollHeight > e.clientHeight + 1000)
    return els.map((e) => e.className).slice(0, 3)
  })
  log('scrollers', scroller)
  const t0 = Date.now()
  let lastTip = ''
  while (Date.now() - t0 < 60000) {
    await page.mouse.move(h.x + 2, 895 + ((Date.now() / 100) % 2))
    await page.waitForTimeout(250)
    const info = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-pane=left][data-row-key]')].map((r) => Number(r.getAttribute('data-row-key')))
      return { max: Math.max(...rows), tip: document.querySelector('.ssg-fill-tooltip')?.textContent ?? '' }
    })
    lastTip = info.tip
    if (info.max >= 1015) break
  }
  log('elapsed', Date.now() - t0)
  // 1,000 行目のセルを見つけて、その上へ合わせる
  const target = page.locator('[data-row-key="1000"] [data-ssg-col-key="labels"]').first()
  const tb = await target.boundingBox()
  log('target box', tb)
  await page.mouse.move(tb.x + 20, tb.y + tb.height / 2, { steps: 5 })
  await page.waitForTimeout(300)
  log('tip', await page.evaluate(() => document.querySelector('.ssg-fill-tooltip')?.textContent))
  await shot(page, 'fill-drag')
  await page.mouse.up()
  await page.waitForTimeout(800)
  log('rowsChange', await page.evaluate(() => window.__app.rowsChangeCount))
  const res = await page.evaluate(() => {
    const rows = window.__app.rows()
    const by = new Map(rows.map((r) => [r.id, r]))
    const first = by.get(1).labels
    let same = 0, shared = 0, diff = []
    for (let id = 2; id <= 1001; id++) {
      const l = by.get(id).labels
      if (JSON.stringify(l) === JSON.stringify(first)) same++; else diff.push(id)
      if (l === first) shared++
    }
    const sharedAmong = by.get(2).labels === by.get(3).labels
    return { same, shared, sharedAmong, diff: diff.slice(0, 5), frozen: Object.isFrozen(by.get(2).labels) }
  })
  log('fill result', res)
  const ch = await changes(page)
  log('changes rowCount', ch.rowCount, ch.cellCount)
  await shot(page, 'fill-after')
  // 1 行だけ直す: 500 行目のラベルに UI を足す
  await page.evaluate(() => window.__app.grid().scrollToCell({ rowKey: 500, columnKey: 'labels' }))
  log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
