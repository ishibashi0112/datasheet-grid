const { open, checkTree, shot } = require('./lib.cjs')
;(async () => {
  for (const combo of ['rowGroup', 'labelRow', 'rowDrag', 'detailRow']) {
    const { browser, page, logs } = await open('/?combo=' + combo)
    await page.waitForTimeout(500)
    const c = await checkTree(page, { label: combo })
    const info = await page.evaluate(() => ({
      role: document.querySelector('.ssg-scroll-container')?.getAttribute('role'),
      groupRows: document.querySelectorAll('.ssg-group-row, [data-ssg-group-row]').length,
      labelRows: document.querySelectorAll('.ssg-label-row').length,
      dragHandles: document.querySelectorAll('.ssg-row-drag-handle, [data-ssg-row-drag]').length,
      detailToggles: document.querySelectorAll('.ssg-detail-toggle, [data-ssg-detail-toggle]').length,
      headers: [...document.querySelectorAll('.ssg-header-cell[role="columnheader"]')].map((e) => e.textContent.trim().slice(0, 8)),
    }))
    console.log(combo, JSON.stringify(info), c.errors.slice(0, 5))
    console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).map((l) => '   ' + l).join('\n'))
    await shot(page, '10-' + combo)
    await browser.close()
  }
})()
