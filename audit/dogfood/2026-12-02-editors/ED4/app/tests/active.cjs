const { open, selectCell, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open({ url: 'http://localhost:5654/?failEvery=0' })
  const k = page.keyboard
  const act = () => page.evaluate(() => {
    const shell = document.querySelector('.ssg-shell')
    const el = document.getElementById(shell.getAttribute('aria-activedescendant'))
    return { active: el?.textContent, bar: [...document.querySelectorAll('.ssg-bottom-bar *, [class*=bottom] span')].map(e => e.textContent).filter(t => /セル|範囲/.test(t)).slice(0, 4), sel: JSON.stringify(window.__grid.current.getState?.()?.selection ?? null) }
  })
  await selectCell(page, 'S0042', 'value')
  console.log('start', await act())
  await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown')
  console.log('after Shift+↓↓', await act())
  await shot(page, '13-range')
  await k.type('4')
  await page.waitForTimeout(200)
  const ed = await page.evaluate(() => { const e = document.querySelector('.ssg-cell-editor'); const r = e?.getBoundingClientRect(); return { top: r?.top, editorClass: document.activeElement.className } })
  console.log('editor', ed)
  await shot(page, '13-range-typing')
  await browser.close()
})()
