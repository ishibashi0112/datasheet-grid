const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await L.open(process.argv[2] || 'http://localhost:5606/', { wait: 1500 })
  const clip = { x: 0, y: 40, width: 1400, height: 300 }
  const report = async (label) => {
    const st = await L.state(page)
    const hdrRows = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-row, .ssg-header-row')].map((r) => r.className + '@' + r.getAttribute('aria-rowindex')).join(' '))
    const widths = await page.evaluate(() => Object.fromEntries(['d1', 'd3', 'd29', 'd30', 'd31'].map((k) => [k, document.querySelector(`.ssg-header-row .ssg-header-cell[data-ssg-col-key="${k}"]`)?.getBoundingClientRect().width])))
    const sc = await page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); return [s.scrollLeft, s.scrollTop, s.scrollWidth] })
    console.log(`== ${label}\n state=${JSON.stringify({ widths: st.columnWidths, closed: st.closedColumnGroups, active: st.active, sel: st.sel?.range, cols: st.columns?.length })}\n hdrRows=${hdrRows}\n widths=${JSON.stringify(widths)} scroll=${sc}`)
    console.log(' groups', JSON.stringify((await L.groupInfo(page)).map((g) => `${g.key}${g.closed ? '(c)' : ''}:${g.colindex}+${g.colspan}`)))
    console.log(' colsChange?', await page.evaluate(() => window.__g6.cols().length))
  }
  // 1. d3 の幅を引いて広げる
  const h = await L.rectOf(page, L.headSel('d3'))
  await page.mouse.move(h.x + h.w - 2, h.cy); await page.mouse.down(); for (let i = 1; i <= 5; i++) await page.mouse.move(h.x + h.w - 2 + i * 7, h.cy); await page.mouse.up()
  await page.waitForTimeout(300)
  // 2. w3 を閉じる
  let t = await L.rectOf(page, L.groupSel('w3') + ' .ssg-col-group-toggle'); await page.mouse.click(t.cx, t.cy); await page.waitForTimeout(300)
  // 3. 縦横にスクロールしてセルを選ぶ
  await L.scrollTo(page, 200, 1500)
  await L.clickCell(page, 45, 'd16')
  await report('Nov after setup')
  await shot('11-nov')
  // 10 月へ
  await page.selectOption('[data-testid=month]', '2026-10'); await page.waitForTimeout(800)
  await report('-> Oct (31)')
  await shot('11-oct')
  // w5 を閉じてから 2 月へ
  t = await L.rectOf(page, L.groupSel('w5') + ' .ssg-col-group-toggle'); if (t) { await page.mouse.click(t.cx, t.cy); await page.waitForTimeout(300) } else console.log('w5 toggle not visible')
  await report('Oct w5 closed')
  await page.selectOption('[data-testid=month]', '2027-02'); await page.waitForTimeout(800)
  await report('-> Feb (28)')
  await shot('11-feb')
  await page.selectOption('[data-testid=month]', '2026-10'); await page.waitForTimeout(800)
  await report('-> back Oct')
  await shot('11-oct-back')
  console.log('openLog', JSON.stringify(await page.evaluate(() => window.__g6.groupOpenLog)))
  console.log(logs.filter((l) => !l.includes('[debug]') && !/what it means|agent repair|deeper evidence/.test(l)).join('\n'))
  await browser.close()
})()
