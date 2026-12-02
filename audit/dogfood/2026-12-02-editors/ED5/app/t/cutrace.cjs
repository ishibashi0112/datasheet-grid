const { open, clickCell, rowOf } = require('./lib.cjs')
;(async () => {
  const { browser, page } = await open(process.argv[2] || '', { width: 1700 })
  const res = []
  for (const col of ['attendees', 'title', 'start']) {
    for (let i = 0; i < 6; i++) {
      const src = `b${40 + i * 2}`, dst = `b${41 + i * 2}`
      const s0 = (await rowOf(page, src))[col], d0 = (await rowOf(page, dst))[col]
      await clickCell(page, src, col); await page.keyboard.press('Control+x'); await page.waitForTimeout(Number(process.env.WAIT || 150))
      await clickCell(page, dst, col); await page.keyboard.press('Control+v'); await page.waitForTimeout(400)
      const s1 = (await rowOf(page, src))[col], d1 = (await rowOf(page, dst))[col]
      const ok = JSON.stringify(d1) === JSON.stringify(s0) && (JSON.stringify(s1) === JSON.stringify(Array.isArray(s0) ? [] : col === 'start' ? null : ''))
      res.push(`${col} ${i} ${ok ? 'ok' : 'NG'} src ${JSON.stringify(s0)}→${JSON.stringify(s1)} dst ${JSON.stringify(d0)}→${JSON.stringify(d1)}`)
    }
  }
  console.log(res.join('\n'))
  await browser.close()
})()
