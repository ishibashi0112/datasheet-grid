// 演算子ボタンなし(?ops=0)で、欄に式を打ったときの記述子・SQL・件数・書き直し
const L = require('./lib.cjs')
const cases = [
  ['sales', '>1000000', (r) => r.sales !== null && r.sales > 1000000],
  ['sales', '1000000..2000000', (r) => r.sales !== null && r.sales >= 1000000 && r.sales <= 2000000],
  ['sales', '!=0', (r) => r.sales !== null && r.sales !== 0],
  ['sales', '＞＝１，０００，０００', (r) => r.sales !== null && r.sales >= 1000000],
  ['sales', '≦５００', (r) => r.sales !== null && r.sales <= 500],
  ['sales', '3000000..', (r) => r.sales !== null && r.sales >= 3000000],
  ['sales', '100〜200', (r) => r.sales !== null && r.sales >= 100 && r.sales <= 200],
  ['sales', '<>0', (r) => r.sales !== null && r.sales !== 0],
  ['orderCount', '0', (r) => r.orderCount === 0],
  ['orderCount', '10~20', (r) => r.orderCount >= 10 && r.orderCount <= 20],
  ['orderCount', '..5', null],
  ['orderCount', '>-1', (r) => r.orderCount > -1],
  ['orderCount', '1,000', (r) => r.orderCount === 1000],
  ['orderCount', 'abc', 'invalid'],
  ['lastOrder', '>=12/1', (r) => r.lastOrder !== null && r.lastOrder >= '2026-12-01'],
  ['lastOrder', '2025-01-01..2025-01-31', (r) => r.lastOrder !== null && r.lastOrder >= '2025-01-01' && r.lastOrder <= '2025-01-31'],
  ['lastOrder', '20250105', (r) => r.lastOrder === '2025-01-05'],
  ['lastOrder', '!=2025-01-05', (r) => r.lastOrder !== null && r.lastOrder !== '2025-01-05'],
  ['lastOrder', '<=2024/1/10', (r) => r.lastOrder !== null && r.lastOrder <= '2024-01-10'],
  ['lastOrder', '12/1..12/31', (r) => r.lastOrder !== null && r.lastOrder >= '2026-12-01' && r.lastOrder <= '2026-12-31'],
  ['lastOrder', '>12/1', 'invalid'],
  ['lastOrder', '2025年1月5日', (r) => r.lastOrder === '2025-01-05'],
  ['registeredAt', '2020-01', (r) => r.registeredAt.includes('2020-01')],
  ['owner', '佐藤', (r) => r.owner.replace(/\s+/g, '').includes('佐藤')],
  ['owner', '山本 大', (r) => r.owner.replace(/\s+/g, '').includes('山本大')],
  ['city', '区', (r) => r.city.toLowerCase().includes('区')],
  ['code', 'c-00001', (r) => r.code.toLowerCase().includes('c-00001')],
]
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1&ops=0')
  await L.settle(page)
  for (const [key, text, pred] of cases) {
    const inp = L.cellInput(page, key)
    await inp.click()
    await inp.press('Control+a')
    await page.keyboard.type(text)
    const before = await L.reqCount(page)
    await page.keyboard.press('Enter')
    await L.settle(page, 900)
    const st = await L.state(page)
    const desc = st.filters.columnFilters[key]
    const invalid = await inp.getAttribute('aria-invalid')
    const cls = await inp.getAttribute('class')
    const lr = await L.lastOk(page)
    const newReq = (await L.reqCount(page)) - before
    let mine = null
    if (typeof pred === 'function') mine = await page.evaluate(([src, key]) => {
      const fn = eval(src)
      // ほかの列の条件は外してあるので、この列だけで数える
      return window.__hf4.rawCustomers.filter(fn).length
    }, [pred.toString(), key])
    // 離れたときの書き直し: Tab で次の欄へ
    await page.keyboard.press('Escape')
    await L.sleep(150)
    const shown = await inp.inputValue()
    const tip = invalid ? await inp.evaluate((e) => e.closest('.ssg-header-filter-cell').querySelector('[data-ssg-tooltip]')?.getAttribute('data-ssg-tooltip') ?? e.getAttribute('title') ?? e.getAttribute('aria-description')) : ''
    const ok = typeof pred === 'function' ? (mine === lr.total ? 'OK' : `MISMATCH mine=${mine}`) : pred
    console.log(`${key} 「${text}」 -> ${JSON.stringify(desc)} | req+${newReq} total=${lr.total} ${ok} | invalid=${invalid} ${cls.includes('invalid') ? '(red)' : ''} | after Esc shown 「${shown}」 ${tip ? 'tip=' + tip : ''}`)
    console.log('    SQL: ' + lr.sql.split('\n').slice(1).join(' '))
    // 片付け: 欄を空にして Enter
    await inp.click()
    await inp.press('Control+a')
    await page.keyboard.press('Delete')
    await page.keyboard.press('Enter')
    await L.settle(page, 700)
    await page.keyboard.press('Escape')
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
