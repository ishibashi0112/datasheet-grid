// 欄に打つ速さと絞り込みの回数・時間・正しさ
const { open, filterInput, state, counts, logLen } = require('./common.cjs')
const label = process.argv[2] || 'dev'
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => {
    window.__lt = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push({ start: e.startTime, dur: e.duration }) }).observe({ type: 'longtask', buffered: false })
    window.__keyAt = 0
    document.addEventListener('keydown', () => { window.__keyAt = performance.now() }, true)
  })
  const expectCount = (fnSrc) => page.evaluate((src) => { const f = new Function('r', 'return ' + src); return window.__rows.filter((r) => f(r)).length }, fnSrc)
  const waitShownChange = async (prevShown, timeout = 8000) => {
    return page.evaluate(async ({ prevShown, timeout }) => {
      const t0 = performance.now()
      while (performance.now() - t0 < timeout) {
        const c = window.__app.grid().getRowCounts()
        if (c.shown !== prevShown) return { shown: c.shown, at: performance.now(), sinceKey: performance.now() - window.__keyAt }
        await new Promise((r) => requestAnimationFrame(r))
      }
      return null
    }, { prevShown, timeout })
  }
  const amount = await filterInput(page, 'amount')
  // --- 速く打つ ---
  await amount.click()
  let l0 = await logLen(page)
  let c0 = await counts(page)
  await page.evaluate(() => { window.__lt.length = 0 })
  const tType0 = Date.now()
  await page.keyboard.type('>1000000', { delay: 40 })
  const typedMs = Date.now() - tType0
  const ch = await waitShownChange(c0.shown)
  await page.waitForTimeout(800)
  const l1 = await logLen(page)
  const st1 = await state(page)
  const c1 = await counts(page)
  const exp1 = await expectCount('r.amount != null && r.amount > 1000000')
  const lt1 = await page.evaluate(() => window.__lt.slice())
  console.log(`[${label}] 速く打つ '>1000000' (${typedMs}ms): 通知 ${l1 - l0} 回, 最後の打鍵から絞るまで ${ch && ch.sinceKey.toFixed(0)}ms, 表示 ${c1.shown} / 期待 ${exp1}, 記述子 ${JSON.stringify(st1.columnFilters)}`)
  console.log(`   longtasks: ${lt1.length} 件, 最大 ${Math.max(0, ...lt1.map((x) => x.dur)).toFixed(0)}ms, 合計 ${lt1.reduce((a, b) => a + b.dur, 0).toFixed(0)}ms`)
  // --- Enter を連打 ---
  await page.keyboard.press('Control+A')
  await page.keyboard.type('>=20000', { delay: 20 })
  l0 = await logLen(page)
  for (let i = 0; i < 6; i++) await page.keyboard.press('Enter')
  await page.waitForTimeout(800)
  const l2 = await logLen(page)
  const c2 = await counts(page)
  const exp2 = await expectCount('r.amount != null && r.amount >= 20000')
  console.log(`[${label}] Enter 6 連打 '>=20000': 通知 ${l2 - l0} 回, 表示 ${c2.shown} / 期待 ${exp2}, 欄 '${await amount.inputValue()}'`)
  // --- ゆっくり打つ ---
  await page.keyboard.press('Control+A')
  await page.keyboard.press('Backspace')
  await page.waitForTimeout(600)
  l0 = await logLen(page)
  await page.evaluate(() => { window.__lt.length = 0 })
  await page.keyboard.type('10..5000', { delay: 450 })
  await page.waitForTimeout(800)
  const l3 = await logLen(page)
  const log3 = await page.evaluate((n) => window.__app.filterLog.slice(n).map((x) => JSON.stringify(x.filters.columnFilters.amount ?? null)), l0)
  const c3 = await counts(page)
  const exp3 = await expectCount('r.amount != null && r.amount >= 10 && r.amount <= 5000')
  const lt3 = await page.evaluate(() => window.__lt.slice())
  console.log(`[${label}] ゆっくり '10..5000' (450ms/字): 通知 ${l3 - l0} 回, 表示 ${c3.shown} / 期待 ${exp3}`)
  for (const x of log3) console.log('    ' + x)
  console.log(`   longtasks: ${lt3.length} 件, 最大 ${Math.max(0, ...lt3.map((x) => x.dur)).toFixed(0)}ms`)
  const invalid = await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-input--invalid')].map((e) => e.getAttribute('aria-label')))
  console.log('   赤い枠:', invalid)
  // --- 文字の列: 摘要 ---
  const memo = await filterInput(page, 'memo')
  await memo.click()
  l0 = await logLen(page)
  await page.keyboard.type('新幹線', { delay: 30 })
  await page.waitForTimeout(900)
  const c4 = await counts(page)
  const exp4 = await expectCount("r.amount != null && r.amount >= 10 && r.amount <= 5000 && r.memo.includes('新幹線')")
  console.log(`[${label}] 摘要 '新幹線' + 金額 10..5000: 通知 ${(await logLen(page)) - l0} 回, 表示 ${c4.shown} / 期待 ${exp4}`)
  await page.screenshot({ path: `../shots/t1-${label}.png` })
  console.log('console:', logs.length ? logs.join('\n') : '(なし)')
  await browser.close()
})()
