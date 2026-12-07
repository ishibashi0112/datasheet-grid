const L = require('./lib.cjs')
;(async () => {
  for (const mode of ['keep', 'skeleton']) {
    const { browser, page, logs } = await L.open(`?nofail=1${mode === 'keep' ? '&keep=1' : ''}`)
    await L.settle(page)
    await page.evaluate(() => { window.__hf4.settings.minDelay = 1500; window.__hf4.settings.maxDelay = 1500 })
    const inp = L.cellInput(page, 'name')
    await inp.click()
    await page.keyboard.type('山')
    await page.keyboard.press('Enter')
    await L.sleep(700) // 問い合わせが出て、待っている間
    const pend = await page.evaluate(() => window.__hf4.requestLog.filter((r) => r.status === 'pending').length)
    await page.screenshot({ path: `../shots/20-${mode}-during.png` })
    const vis = await page.evaluate(() => ({
      refetching: document.querySelector('.ssg-root')?.classList.contains('ssg-root--refetching'),
      busy: document.querySelector('[role="grid"]')?.getAttribute('aria-busy'),
      bar: (() => { const b = document.querySelector('.ssg-refetch-bar'); if (!b) return null; const r = b.getBoundingClientRect(); return { top: r.top, h: r.height } })(),
      hfRow: (() => { const r = document.querySelector('.ssg-header-filter-row').getBoundingClientRect(); return { top: r.top, bottom: r.bottom } })(),
      hdrRow: (() => { const h = document.querySelector('.ssg-header-row, [role="row"][aria-rowindex="1"]'); if (!h) return null; const r = h.getBoundingClientRect(); return { top: r.top, bottom: r.bottom } })(),
    }))
    console.log(mode, 'pending', pend, JSON.stringify(vis))
    // 待っている間に打ち足す
    await page.keyboard.type('田')
    await L.sleep(200)
    console.log(mode, 'value while pending', await inp.inputValue(), 'focus', await L.focusDesc(page))
    await page.keyboard.press('Enter')
    await L.settle(page, 2500, 20000)
    const lr = await L.lastOk(page)
    console.log(mode, 'final', lr.sql.split('\n')[1], lr.total, 'value', await inp.inputValue(), 'focus', await L.focusDesc(page))
    console.log(mode, 'requests', await page.evaluate(() => window.__hf4.requestLog.map((r) => r.status + ':' + (r.query.columnFilters?.name?.value ?? '-')).join(', ')))
    // 待っている間に ↓ で表へ → 打ち始め(編集)
    await inp.click(); await inp.press('Control+a'); await page.keyboard.type('山本'); await page.keyboard.press('Enter')
    await L.sleep(700)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.type('X')
    await L.sleep(200)
    const editing = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor, [class*="editor"] input, textarea'))
    console.log(mode, 'editor opened during refetch?', editing, 'focus', await L.focusDesc(page))
    await page.keyboard.press('Escape')
    await L.settle(page, 2500, 20000)
    console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
