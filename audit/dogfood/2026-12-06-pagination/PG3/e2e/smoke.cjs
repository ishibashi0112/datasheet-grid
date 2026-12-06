const { open, waitLoaded, pageInfo, visibleRows, SHOTS } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('?fail=0')
  await page.waitForTimeout(400)
  await page.screenshot({ path: SHOTS + 'smoke-loading.png' })
  const busy = await page.evaluate(() => ({
    rootLoading: !!document.querySelector('.ssg-root--loading'),
    ariaBusy: document.querySelector('[role="grid"]')?.getAttribute('aria-busy'),
    bottom: document.querySelector('.ssg-bottom-bar, [class*="bottom"]')?.textContent,
    skeletonRows: document.querySelectorAll('[class*="skeleton"]').length,
  }))
  console.log('loading:', JSON.stringify(busy))
  const t0 = Date.now()
  await waitLoaded(page)
  console.log('loaded in', Date.now() - t0)
  await page.screenshot({ path: SHOTS + 'smoke-loaded.png' })
  console.log('pageInfo', JSON.stringify(await pageInfo(page)))
  const vr = await visibleRows(page)
  console.log('rows', vr.length, JSON.stringify(vr.slice(0, 3)), JSON.stringify(vr.slice(-3)))
  const html = await page.evaluate(() => {
    const pager = document.querySelector('.ssg-pager')
    return pager ? pager.outerHTML.slice(0, 3000) : 'no pager'
  })
  console.log(html)
  const cell = await page.evaluate(() => {
    const c = document.querySelector('[role="gridcell"]')
    return c.outerHTML.slice(0, 600) + '\nPARENT:' + c.parentElement.outerHTML.slice(0, 400)
  })
  console.log(cell)
  console.log('LOGS', logs.join('\n'))
  await browser.close()
})()
