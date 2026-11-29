const L = require('./lib.cjs')
;(async () => {
  const { browser, page, logs, shot } = await L.open('http://localhost:5606/', { wait: 1500 })
  const clip = { x: 0, y: 85, width: 1400, height: 110 }
  for (const left of [0, 100, 300, 420, 800, 1000, 1200, 5000]) {
    await L.scrollTo(page, left, null)
    await shot(`04-hscroll-${left}`, { clip })
    console.log(left, JSON.stringify((await L.groupInfo(page)).map((g) => `${g.key}:x${g.x}w${g.w} lab${g.labelX}+${g.labelW}`)))
  }
  console.log(logs.filter((l) => !l.includes('[debug]')).join('\n'))
  await browser.close()
})()
