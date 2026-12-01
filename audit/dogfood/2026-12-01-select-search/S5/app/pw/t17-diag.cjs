// 開発時の Solid の診断をまとめて数える
const { open, clickCell, listState } = require('./lib.cjs')
const q = process.argv[2] ?? ''
;(async () => {
  const { browser, page, logs } = await open('http://localhost:5615/' + q)
  const cdp = await page.context().newCDPSession(page)
  const mark = (label) => logs.push(`---- ${label}`)
  mark('F2 staff'); await clickCell(page, 1, 'staffId'); await page.keyboard.press('F2'); await page.waitForTimeout(200); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape')
  mark('type staff'); await clickCell(page, 151, 'staffId'); await page.keyboard.type('E002', { delay: 50 }); await page.waitForTimeout(150); await page.keyboard.press('Enter'); await page.waitForTimeout(150)
  mark('ime day'); await clickCell(page, 2, 'd1'); await cdp.send('Input.imeSetComposition', { text: 'やきん', selectionStart: 3, selectionEnd: 3 }); await cdp.send('Input.insertText', { text: 'やきん' }); await page.waitForTimeout(150); await page.keyboard.press('Tab'); await page.waitForTimeout(150)
  mark('signal while open'); await clickCell(page, 3, 'd1'); await page.keyboard.press('F2'); await page.waitForTimeout(150); await page.evaluate(() => window.__app.bumpMaster()); await page.waitForTimeout(150); await page.evaluate(() => window.__app.setDept('rehab')); await page.waitForTimeout(150); await page.keyboard.press('Escape'); await page.evaluate(() => window.__app.setDept('nurse'))
  mark('load'); await clickCell(page, 4, 'support'); await page.keyboard.type('S01', { delay: 60 }); await page.waitForTimeout(900); await page.keyboard.press('Enter'); await page.waitForTimeout(150)
  mark('undo'); await page.keyboard.press('Control+z'); await page.waitForTimeout(150)
  await page.waitForTimeout(300)
  const counts = {}
  let section = ''
  for (const l of logs) {
    if (l.startsWith('---- ')) { section = l.slice(5); continue }
    const m = l.match(/\[([A-Z_]{6,})\]/)
    if (!m) continue
    const eff = (l.match(/after effect "([^"]+)"/) ?? [])[1] ?? (l.match(/effect "([^"]+)"/) ?? [])[1]
    const key = `${m[1]} via ${eff}`
    counts[key] = (counts[key] ?? 0) + 1
  }
  console.log(q || '(search)', JSON.stringify(counts, null, 1))
  console.log(logs.filter((l) => !l.startsWith('----') && !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 400)).join('\n'))
  await browser.close()
})()
