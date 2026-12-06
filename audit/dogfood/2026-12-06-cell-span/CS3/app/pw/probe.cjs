const { open } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open('')
  console.log(await page.evaluate(() => {
    const root = document.querySelector('.ssg-root')
    const all = [...root.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return (s.overflowY === 'auto' || s.overflowY === 'scroll') })
    return all.map(e => e.className + ' ' + e.scrollHeight + ' ' + e.clientHeight)
  }))
  console.log(await page.evaluate(() => JSON.stringify({ a: window.__grid.getActiveCell(), s: window.__grid.getSelection(), sp: window.__grid.getScrollPosition() })))
  await browser.close()
})()
