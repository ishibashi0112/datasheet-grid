const { open, shot, focusInfo } = require('./lib.cjs')
;(async () => {
  for (const q of ['?pinname=1&depth=all', '?treecol=code&depth=all']) {
    const { browser, page, logs } = await open('/' + q)
    const info = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.ssg-tree-cell')].slice(0, 6)
      return cells.map((c) => `${c.closest('[data-pane]').getAttribute('data-pane')}:${c.getAttribute('data-ssg-col-key')}:${c.textContent}:${Math.round(c.querySelector('.ssg-cell-value').getBoundingClientRect().left - c.getBoundingClientRect().left)}`)
    })
    console.log(q, info.join(' | '))
    // 横にスクロール
    await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollLeft = 400 })
    await page.waitForTimeout(300)
    await shot(page, '31-' + q.replace(/[?&=]/g, '_'), { clip: { x: 0, y: 88, width: 900, height: 330 } })
    // キーボードで開閉
    for (let i = 0; i < 9; i++) await page.keyboard.press('Tab')
    await page.keyboard.press('ArrowRight')
    if (q.includes('pinname')) await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Alt+Shift+ArrowUp'); await page.waitForTimeout(300)
    console.log(q, 'Alt+Shift+↑', JSON.stringify(await focusInfo(page)))
    // F2 の位置
    await page.keyboard.press('F2'); await page.waitForTimeout(200)
    console.log(q, 'F2', await page.evaluate(() => { const e = document.querySelector('.ssg-cell-editor'); const r = e?.getBoundingClientRect(); return r ? `${Math.round(r.left)},${Math.round(r.width)} ${e.closest('[data-pane]')?.getAttribute('data-pane') ?? ''}` : null }))
    await page.keyboard.press('Escape')
    console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
    await browser.close()
  }
})()
