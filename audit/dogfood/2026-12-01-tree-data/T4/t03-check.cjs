const { open, checkTree, shot } = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await open('/')
  let r = await checkTree(page, { label: '最初' })
  console.log(r.errors.slice(0, 20), r.offsets)
  await page.click('text=全部開く')
  await page.waitForTimeout(500)
  r = await checkTree(page, { label: '全部開く' })
  console.log(r.errors.slice(0, 20), r.offsets)
  await shot(page, '03-expanded')
  // スクロールしながら
  for (const y of [1500, 6000, 12000, 20000]) {
    await page.evaluate((y) => { document.querySelector('.ssg-scroll-container').scrollTop = y }, y)
    await page.waitForTimeout(300)
    r = await checkTree(page, { label: 'scroll ' + y })
    console.log(r.errors.slice(0, 10))
  }
  await shot(page, '03-expanded-bottom')
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
