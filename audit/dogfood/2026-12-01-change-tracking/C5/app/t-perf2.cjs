// CDP の Performance.getMetrics で、スクロールの間の JS の時間を比べる
const L = require('./lib.cjs')
const marksMode = process.argv[2] || 'many'
;(async () => {
  const out = { '1': [], '0': [] }
  for (const track of ['1', '0', '1', '0', '1', '0']) {
    const { browser, page, context } = await L.launch()
    await L.open(page, `?fail=none&count=3000&track=${track}`)
    const cdp = await context.newCDPSession(page)
    await cdp.send('Performance.enable')
    await page.evaluate(async (marksMode) => {
      const g = window.__app.grid
      const swap = { D: 'E', E: 'L', L: 'D', N: 'O', A: 'O', O: 'D', P: 'O' }
      g.applyRows((prev) => prev.map((row, i) => {
        if (marksMode === 'none') return row
        if (i % 2) return row
        const next = { ...row }
        for (let d = 1; d <= 31; d += 3) next['d' + d] = swap[row['d' + d]] ?? 'D'
        return next
      }))
      await new Promise((r) => setTimeout(r, 300))
    }, marksMode)
    const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
    const run = async (fn) => {
      const a = await metric()
      await page.evaluate(fn)
      const b = await metric()
      return { script: +((b.ScriptDuration - a.ScriptDuration) * 1000).toFixed(0), layout: +((b.LayoutDuration - a.LayoutDuration) * 1000).toFixed(0), recalc: +((b.RecalcStyleDuration - a.RecalcStyleDuration) * 1000).toFixed(0) }
    }
    const frame = 'const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));'
    const v = await run(new Function(`return (async () => { ${frame} const g = window.__app.grid; for (let i = 0; i < 40; i++) { g.setScrollPosition({ top: ((i * 7919) % 3000) * 28 }); await frame() } })()`))
    const h = await run(new Function(`return (async () => { ${frame} const g = window.__app.grid; for (let i = 0; i < 40; i++) { g.setScrollPosition({ left: i % 2 ? 1500 : 0 }); await frame() } })()`))
    const s = await run(new Function(`return (async () => { ${frame} const g = window.__app.grid; g.setScrollPosition({ top: 20000, left: 0 }); await frame(); for (let i = 0; i < 80; i++) { g.setScrollPosition({ top: 20000 + i * 30 }); await frame() } })()`))
    out[track].push({ v, h, s })
    await browser.close()
  }
  for (const t of ['1', '0']) {
    console.log(`track=${t} (${marksMode})`)
    for (const r of out[t]) console.log('   縦に遠く 40 回:', JSON.stringify(r.v), ' 横 40 回:', JSON.stringify(r.h), ' 少しずつ 80 回:', JSON.stringify(r.s))
  }
})()
