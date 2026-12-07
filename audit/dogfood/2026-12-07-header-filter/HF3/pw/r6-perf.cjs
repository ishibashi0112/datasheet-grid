// 本番ビルドで: 打つ間のフレームの隙間・欄の反映の遅れ・スクロールしながら絞る
const { open, filterInput, counts, logLen } = require('./common.cjs')
const label = process.argv[2] || 'prod'
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => {
    window.__gaps = []; let last = performance.now(); let on = true
    const loop = (t) => { window.__gaps.push(t - last); last = t; if (on) requestAnimationFrame(loop) }
    requestAnimationFrame(loop)
    window.__lt = []
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration) }).observe({ type: 'longtask' })
    // 打った文字が欄に出るまで(input イベント → 次の描画)
    window.__echo = []
    document.addEventListener('keydown', (e) => { if (e.target.classList?.contains('ssg-header-filter-input')) { const t0 = performance.now(); const el = e.target; requestAnimationFrame(() => requestAnimationFrame(() => window.__echo.push(performance.now() - t0))) } }, true)
  })
  const stat = async (tag) => {
    const r = await page.evaluate(() => { const g = window.__gaps.slice(5); const lt = window.__lt.slice(); const e = window.__echo.slice(); window.__gaps.length = 0; window.__lt.length = 0; window.__echo.length = 0; return { maxGap: Math.max(...g), over50: g.filter((x) => x > 50).length, frames: g.length, lt: lt.length, ltMax: Math.max(0, ...lt), echoMax: Math.max(0, ...e) } })
    console.log(`[${label}] ${tag}: 最大フレーム間隔 ${r.maxGap.toFixed(0)}ms, 50ms 超 ${r.over50} 回 / ${r.frames} フレーム, longtask ${r.lt} 件 (最大 ${r.ltMax.toFixed(0)}ms), 打鍵→描画 最大 ${r.echoMax.toFixed(0)}ms`)
  }
  const memo = await filterInput(page, 'memo')
  await memo.click()
  await stat('準備')
  // 文字の列(含む)をゆっくり: 1 文字ごとに 200k 行を絞る
  let l0 = await logLen(page)
  await page.keyboard.type('出張宿泊', { delay: 400 })
  await page.waitForTimeout(600)
  await stat(`摘要 '出張宿泊' 400ms/字 通知 ${(await logLen(page)) - l0}`)
  // 消して速く
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.waitForTimeout(600)
  await stat('空に')
  l0 = await logLen(page)
  await page.keyboard.type('税理士 報酬', { delay: 60 })
  await page.waitForTimeout(700)
  await stat(`摘要 速く '税理士 報酬' 通知 ${(await logLen(page)) - l0}, 表示 ${(await counts(page)).shown}`)
  await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.waitForTimeout(600)
  await stat('空に')
  // 境目: 280ms と 320ms の間隔
  for (const d of [250, 290, 330]) {
    l0 = await logLen(page)
    await page.keyboard.type('12345', { delay: d })
    await page.waitForTimeout(700)
    const n = (await logLen(page)) - l0
    await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.waitForTimeout(700)
    console.log(`  ${d}ms/字で '12345': 通知 ${n} 回`)
  }
  await stat('境目')
  // スクロールしながら絞る: 金額の欄に打ってすぐホイール
  const amt = await filterInput(page, 'amount')
  await amt.click()
  await page.mouse.move(600, 500)
  const t0 = Date.now()
  await page.keyboard.type('>100000', { delay: 30 })
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, 400); await page.waitForTimeout(30) }
  await page.waitForTimeout(600)
  const st = await page.evaluate(() => { const s = [...document.querySelectorAll('.ssg-root *')].find((e) => e.scrollHeight > e.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(e).overflowY)); return { top: s.scrollTop, first: document.querySelector('.ssg-body-row[data-pane=center]')?.getAttribute('aria-rowindex') } })
  const exp = await page.evaluate(() => window.__rows.filter((r) => r.amount != null && r.amount > 100000).length)
  await stat(`金額 '>100000' を打ちながらホイール 20 回: 表示 ${(await counts(page)).shown} / 期待 ${exp}, scrollTop ${st.top}, 先頭の行 ${st.first}`)
  // ホイールしながら Enter
  await page.keyboard.press('Control+A'); await page.keyboard.type('<=2000')
  const p = (async () => { for (let i = 0; i < 15; i++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(20) } })()
  await page.keyboard.press('Enter')
  await p
  await page.waitForTimeout(600)
  const exp2 = await page.evaluate(() => window.__rows.filter((r) => r.amount != null && r.amount <= 2000).length)
  await stat(`'<=2000' Enter + ホイール: 表示 ${(await counts(page)).shown} / 期待 ${exp2}`)
  console.log('console:', logs.join(' | ') || '(なし)')
  await browser.close()
})()
