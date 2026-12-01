// 本番での重さの目安: 変更の追跡の有無で比べる(3,000 人 × 31 日、半分の行の 10 日ぶんを直した状態)
const L = require('./lib.cjs')
;(async () => {
  for (const track of ['1', '0', '1', '0']) {
    const { browser, page } = await L.launch()
    await L.open(page, `?fail=none&count=3000&track=${track}`)
    const r = await page.evaluate(async () => {
      const g = window.__app.grid
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const swap = { D: 'E', E: 'L', L: 'D', N: 'O', A: 'O', O: 'D', P: 'O' }
      let t = performance.now()
      g.applyRows((prev) => prev.map((row, i) => {
        if (i % 2) return row
        const next = { ...row }
        for (let d = 1; d <= 31; d += 3) next['d' + d] = swap[row['d' + d]] ?? 'D'
        return next
      }))
      await frame()
      const applyMs = performance.now() - t
      t = performance.now()
      const ch = g.getChanges()
      const getChangesMs = performance.now() - t
      // 横に大きく
      t = performance.now()
      for (let i = 0; i < 30; i++) { g.setScrollPosition({ left: i % 2 ? 1500 : 0 }); await frame() }
      const hMs = (performance.now() - t) / 30
      // 縦に大きく
      t = performance.now()
      for (let i = 0; i < 30; i++) { g.setScrollPosition({ top: ((i * 7919) % 3000) * 28 }); await frame() }
      const vMs = (performance.now() - t) / 30
      // 縦に少しずつ
      t = performance.now()
      for (let i = 0; i < 60; i++) { g.setScrollPosition({ top: 20000 + i * 40 }); await frame() }
      const sMs = (performance.now() - t) / 60
      return { cells: ch.cellCount, applyMs: +applyMs.toFixed(1), getChangesMs: +getChangesMs.toFixed(2), hMs: +hMs.toFixed(1), vMs: +vMs.toFixed(1), sMs: +sMs.toFixed(1) }
    })
    // 1 セルの編集の確定まで(Enter → 候補 → 描画)
    const t0 = Date.now()
    await L.pickShift(page, 3, 'd2', '有')
    const editMs = Date.now() - t0
    const heap = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null)
    console.log(`track=${track}`, JSON.stringify({ ...r, pickShiftMs: editMs, heapMB: heap }))
    await browser.close()
  }
})()
