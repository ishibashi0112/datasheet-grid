const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  const r0 = await L.reqCount(page)
  // 1. 顧客名に「商事」を IME なしで普通に打つ(80ms 間隔)
  const inp = L.cellInput(page, 'name')
  await inp.click()
  console.log('focus after click', JSON.stringify(await L.activeInfo(page)))
  const t0 = Date.now()
  await page.keyboard.type('株式会社', { delay: 80 })
  // 打ち終わってから、最初の問い合わせが出るまでの時間
  let first = null
  while (Date.now() - t0 < 5000) {
    const n = await L.reqCount(page)
    if (n > r0) { first = Date.now() - t0; break }
    await L.sleep(20)
  }
  console.log('typed in', 80 * 4, 'ms; first request at', first, 'ms after start')
  await L.settle(page)
  console.log('requests during typing', (await L.reqCount(page)) - r0)
  const lr = await L.lastOk(page)
  console.log('query', JSON.stringify(lr.query), 'total', lr.total)
  console.log('sql', lr.sql)
  console.log('state', JSON.stringify((await L.state(page)).filters.columnFilters))
  // 2. ゆっくり打つ(400ms 間隔): 文字ごとに問い合わせが出るか
  await inp.fill('')
  await page.keyboard.press('Enter')
  await L.settle(page)
  const r1 = await L.reqCount(page)
  await inp.click()
  await page.keyboard.type('山田商', { delay: 450 })
  await L.settle(page, 1200)
  const slow = await page.evaluate((r1) => window.__hf4.requestLog.slice(r1).map((r) => r.status + ':' + JSON.stringify(r.query.columnFilters?.name ?? null)), r1)
  console.log('slow typing requests', slow)
  // 3. Enter ですぐ
  const r2 = await L.reqCount(page)
  await page.keyboard.type('事')
  const tEnter = Date.now()
  await page.keyboard.press('Enter')
  let firstE = null
  while (Date.now() - tEnter < 3000) {
    const n = await L.reqCount(page)
    if (n > r2) { firstE = Date.now() - tEnter; break }
    await L.sleep(10)
  }
  console.log('Enter -> request in', firstE, 'ms')
  await L.settle(page)
  console.log('after enter', JSON.stringify((await L.lastOk(page)).query), (await L.lastOk(page)).total)
  console.log('focus after enter', JSON.stringify(await L.activeInfo(page)))
  await page.screenshot({ path: '../shots/03-typing.png' })
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
