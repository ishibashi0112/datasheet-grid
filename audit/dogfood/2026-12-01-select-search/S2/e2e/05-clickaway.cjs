const { open, clickCell, cellText, sleep, listboxState, stats, resetStats } = require('./lib.cjs')
const sel = (page) => page.evaluate(() => {
  const cells = [...document.querySelectorAll('[aria-selected="true"][role="gridcell"]')].map((c) => c.closest('[data-row-key]')?.getAttribute('data-row-key') + ':' + c.getAttribute('data-ssg-col-key'))
  const bar = document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent
  return { cells, bar, editor: !!document.querySelector('[role="combobox"]'), focus: document.activeElement?.className }
})
;(async () => {
  const { browser, page, logs } = await open()
  await page.evaluate(() => { window.__s2.config.optionDelayFor = () => 800 })
  for (const mode of ['loaded-noenter', 'loading-noenter', 'loading-enter']) {
    await resetStats(page)
    await clickCell(page, 10, 'supplierId')
    await page.keyboard.type('S-11', { delay: 0 })
    if (mode === 'loaded-noenter') await sleep(1300)
    else await sleep(50)
    if (mode === 'loading-enter') await page.keyboard.press('Enter')
    await sleep(50)
    await clickCell(page, 13, 'itemName')
    await sleep(150)
    console.log(mode, 'just after click', JSON.stringify(await sel(page)))
    await sleep(1500)
    const s = await stats(page)
    console.log(mode, 'later', JSON.stringify(await sel(page)), 'cell', await cellText(page, 10, 'supplierId'), 'updates', s.updateRows.length)
    await page.screenshot({ path: `shots/05-${mode}.png` })
    await page.keyboard.press('Escape')
  }
  // search の無い select の列(状態)で開いたままほかのセルをクリック
  await clickCell(page, 10, 'status')
  await page.keyboard.press('F2')
  await sleep(200)
  await clickCell(page, 13, 'itemName')
  await sleep(300)
  console.log('plain select click-away', JSON.stringify(await sel(page)))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
