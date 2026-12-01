// 使い回した行のセルのツールチップと読み上げの説明
const L = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
;(async () => {
  const { browser, page, logs } = await L.launch()
  await L.open(page, `?fail=none&rows=${mode}`)
  // 上の方の行を何行か直す
  for (const k of [1, 2, 3, 4, 5]) await L.pickShift(page, k, 'd2', '有')
  await L.pickShift(page, 120, 'd3', '夜')
  await page.evaluate(() => window.__app.grid.scrollToTop())
  await page.waitForTimeout(200)
  // 1 行目の d2 の要素を控えて、下へスクロール
  await page.evaluate(() => { window.__el = document.querySelector('.ssg-body-row[data-pane=center][data-row-key="1"] [data-ssg-col-key="d2"]') })
  const body = await page.locator('.ssg-body-row[data-pane="center"]').first().boundingBox()
  await page.mouse.move(body.x + 300, body.y + 200)
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 500); await page.waitForTimeout(120) }
  const info = await page.evaluate(() => ({ connected: window.__el.isConnected, rowKey: window.__el.closest('.ssg-body-row')?.dataset.rowKey, cls: window.__el.className, desc: window.__el.getAttribute('aria-description'), text: window.__el.textContent }))
  console.log('控えた要素:', JSON.stringify(info))
  await L.checkMarks(page, 'スクロール後')
  const tip = async (sel) => {
    const box = await page.locator(sel).first().boundingBox()
    await page.mouse.move(box.x + 3, box.y + 3)
    await page.waitForTimeout(100)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 2 })
    await page.waitForTimeout(1100)
    const t = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0').map((e) => e.textContent).join(' | '))
    await page.mouse.move(body.x + 300, body.y - 60)
    await page.waitForTimeout(300)
    return t
  }
  if (info.connected && info.rowKey) {
    console.log(`使い回した要素(今は ${info.rowKey} 行)のツールチップ:`, JSON.stringify(await tip(L.cellSel(info.rowKey, 'd2'))))
  }
  await L.scrollTo(page, 120, 'd3', 'auto')
  console.log('120/d3 のツールチップ:', JSON.stringify(await tip(L.cellSel(120, 'd3'))))
  // ツールチップを出したまま、ホイールでスクロール
  const b2 = await page.locator(L.cellSel(120, 'd3')).first().boundingBox()
  await page.mouse.move(b2.x + b2.width / 2, b2.y + b2.height / 2)
  await page.waitForTimeout(1100)
  await page.mouse.wheel(0, 84)
  await page.waitForTimeout(700)
  const under = await page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y)?.closest('[data-ssg-col-key]'); return el ? el.closest('.ssg-body-row').dataset.rowKey + '/' + el.dataset.ssgColKey + ' ' + el.className : null }, { x: b2.x + b2.width / 2, y: b2.y + b2.height / 2 })
  const t2 = await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0').map((e) => e.textContent).join(' | '))
  console.log('スクロール後にポインタの下:', under, ' ツールチップ:', JSON.stringify(t2))
  console.log(logs.join('\n'))
  await browser.close()
})()
