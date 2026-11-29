const { open, gstate, groupCells } = require('./lib.cjs')
;(async () => {
  for (const variant of ['', '?inline=1']) {
    const { browser, page, logs, shot } = await open({ url: 'http://127.0.0.1:5601/' + variant })
    const st = async () => { const s = await page.evaluate(() => ({ closed: window.__grid.getState().closedColumnGroups, ev: (window.__events || []).map(e => `${e.groupKey}:${e.open}`), sc: window.__stateChanges || 0, rows: document.querySelectorAll('.ssg-col-group-row').length / 1 })); return JSON.stringify(s) }
    await page.evaluate(() => { window.__grid.setColumnGroupOpen('tokyo_q1', false); window.__grid.setColumnGroupOpen('osaka', false) }); await page.waitForTimeout(300)
    console.log(variant, 'closed q1+osaka', await st())
    // edit a cell to cause re-render (inline groups re-created)
    const c = await page.evaluate(() => { const e = document.querySelector('[role="row"][aria-rowindex="5"] [data-ssg-col-key="safety"]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    await page.mouse.click(c.x, c.y); await page.keyboard.type('5'); await page.keyboard.press('Enter'); await page.waitForTimeout(300)
    console.log(variant, 'after edit (rerender)', await st())
    await page.locator('[data-testid=quarters]').click({ force: true }); await page.waitForTimeout(400)
    console.log(variant, 'quarters off', await st(), 'header y', await page.evaluate(() => Math.round(document.querySelector('[role="gridcell"]').getBoundingClientRect().y)))
    await shot(`36-quarters-off${variant ? '-inline' : ''}`, { clip: { x: 0, y: 100, width: 1400, height: 200 } })
    await page.locator('[data-testid=quarters]').click({ force: true }); await page.waitForTimeout(400)
    console.log(variant, 'quarters on', await st())
    console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
