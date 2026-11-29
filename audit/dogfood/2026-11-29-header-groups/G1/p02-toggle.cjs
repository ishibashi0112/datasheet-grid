const { chromium } = require('/opt/node-tools/node_modules/playwright')
;(async () => {
  for (const round of [1, 2]) for (const variant of ['', '?nogroups=1']) {
    const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 })
    await page.goto('http://127.0.0.1:5601/' + variant); await page.waitForSelector('[role="gridcell"]'); await page.waitForTimeout(1500)
    const times = await page.evaluate(async (useGroups) => {
      const g = window.__grid; const out = []
      const months = ['04','05','06','07','08','09','10','11','12','01','02','03'].map(m => `tokyo_m${m}`)
      for (let i = 0; i < 10; i++) {
        const open = i % 2 === 1
        const t = performance.now()
        if (useGroups) g.setColumnGroupOpen('tokyo', open)
        else { const st = g.getState(); g.applyState({ columns: st.columns.map(c => months.includes(c.key) ? { ...c, visible: open } : c) }) }
        await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)))
        out.push(Math.round(performance.now() - t))
      }
      return out
    }, !variant)
    console.log(round, variant || 'groups(setColumnGroupOpen)', 'per toggle ms', times.join(','))
    await browser.close()
  }
})()
