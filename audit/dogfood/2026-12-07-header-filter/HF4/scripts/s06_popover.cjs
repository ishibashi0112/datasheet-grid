const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  const inp = L.cellInput(page, 'sales')
  await inp.click()
  await page.keyboard.press('Alt+ArrowDown')
  await L.sleep(800)
  console.log('focus', JSON.stringify(await L.activeInfo(page)))
  const pop = await page.evaluate(() => {
    const el = document.querySelector('[role="dialog"]')
    return el ? el.outerHTML.replace(/<svg.*?<\/svg>/g, '').slice(0, 6000) : 'no dialog'
  })
  console.log(pop)
  await page.screenshot({ path: '../shots/06-popover.png' })
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
