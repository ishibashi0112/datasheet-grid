const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  const inp = L.cellInput(page, 'email')
  for (const gap of [100, 250, 350, 450, 700]) {
    await inp.click()
    await inp.press('Control+a')
    await page.keyboard.press('Delete')
    await page.keyboard.press('Enter')
    await L.settle(page, 1000)
    const r0 = await L.reqCount(page)
    const f0 = await page.evaluate(() => window.__hf4.filterLog.length)
    const tStart = await page.evaluate(() => performance.now())
    for (const ch of 'yamada12') {
      await page.keyboard.type(ch)
      await L.sleep(gap)
    }
    const tEnd = await page.evaluate(() => performance.now())
    await L.settle(page, 1200)
    const res = await page.evaluate(([r0, f0, tEnd]) => ({
      reqs: window.__hf4.requestLog.slice(r0).map((r) => `${Math.round(r.at - tEnd)}ms ${r.status} ${r.query.columnFilters?.email?.value}`),
      filters: window.__hf4.filterLog.slice(f0).map((f) => `${Math.round(f.at - tEnd)}ms ${f.filters.columnFilters.email?.value}`),
    }), [r0, f0, tEnd])
    console.log(`gap ${gap}ms: filter changes ${res.filters.length}, requests ${res.reqs.length}`)
    console.log('  filters', res.filters.join(' | '))
    console.log('  reqs   ', res.reqs.join(' | '))
  }
  // Enter からの時間
  await inp.click(); await inp.press('Control+a'); await page.keyboard.type('sato1')
  const tE = await page.evaluate(() => performance.now())
  await page.keyboard.press('Enter')
  await L.settle(page, 1000)
  const e = await page.evaluate((tE) => ({
    f: window.__hf4.filterLog.slice(-1).map((f) => Math.round(f.at - tE)),
    r: window.__hf4.requestLog.slice(-1).map((r) => Math.round(r.at - tE)),
  }), tE)
  console.log('Enter: filter change at', e.f, 'request at', e.r)
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
