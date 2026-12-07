// 変わった入力: 逆の範囲・指数・空白・存在しない日付・前後の空白
const L = require('./lib.cjs')
const ops = process.argv[2] === 'ops' ? '' : '&ops=0'
const cases = [
  ['orderCount', '20..10'],
  ['orderCount', '1e2'],
  ['orderCount', '-'],
  ['orderCount', '..'],
  ['orderCount', '=5'],
  ['orderCount', '=='],
  ['orderCount', ' >  10 '],
  ['orderCount', '10-20'],
  ['orderCount', '１０．５'],
  ['orderCount', '0x10'],
  ['orderCount', '>=10..20'],
  ['orderCount', '!=5..10'],
  ['sales', '1,000..'],
  ['sales', '¥1,000,000'],
  ['sales', '100万'],
  ['lastOrder', '12/31..12/1'],
  ['lastOrder', '2/30'],
  ['lastOrder', '2026-13-01'],
  ['lastOrder', '1201'],
  ['lastOrder', '>=2026/12/1'],
  ['lastOrder', '令和8年12月1日'],
  ['lastOrder', '..2024-01-31'],
  ['lastOrder', '2025-01-01..'],
  ['lastOrder', '2025-1-5'],
  ['name', ' 山田 '],
  ['name', '   '],
  ['name', '100%'],
  ['name', "O'Neil"],
  ['code', 'C_000001'],
]
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1' + ops)
  await L.settle(page)
  for (const [key, text] of cases) {
    const inp = L.cellInput(page, key)
    await inp.click()
    await inp.press('Control+a')
    await page.keyboard.press('Delete')
    await page.keyboard.press('Enter')
    await L.settle(page, 700)
    const r0 = await L.reqCount(page)
    await page.keyboard.type(text)
    await page.keyboard.press('Enter')
    await L.settle(page, 900)
    const desc = (await L.state(page)).filters.columnFilters[key]
    const invalid = await inp.getAttribute('aria-invalid')
    const lr = await L.lastOk(page)
    const nreq = (await L.reqCount(page)) - r0
    await page.mouse.click(1400, 800) // 離れる
    await L.sleep(200)
    const face = await page.evaluate((key) => document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"] .ssg-header-filter-operator-face`)?.textContent ?? '', key)
    const shown = await inp.inputValue()
    console.log(`${key} 「${text}」 -> ${JSON.stringify(desc ?? null)} | invalid=${invalid} req+${nreq} total=${lr.total} | after leave ${face ? face + ' ' : ''}「${shown}」`)
    if (nreq) console.log('    SQL: ' + lr.sql.split('\n').slice(1).join(' '))
  }
  // 掃除
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
