// 条件のボタンのある欄に式を打ったとき
const { chromium } = require('playwright')
const { fieldSel, state, verify } = require('./hflib.cjs')
;(async () => {
  const port = process.argv[2] || '5786'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
  await page.goto(`http://localhost:${port}/?scene=client&hf=ops&fc=2`)
  await page.waitForSelector('.ssg-body-row[data-row-key]')
  await page.waitForTimeout(800)
  const field = (k) => page.locator(`${fieldSel(k)} input`).first()
  const opInfo = (k) => page.evaluate((k) => { const o = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"] .ssg-header-filter-operator`); return o ? `${o.tagName} value=${o.value ?? ''} text=${o.textContent?.slice(0, 40)}` : 'none' }, k)
  for (const [k, text] of [['price', '>1000'], ['stock', '10..50'], ['arrival', '>=6/1'], ['name', 'ペン']]) {
    await field(k).click()
    await page.keyboard.type(text)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(150)
    const s = await state(page)
    console.log(`${k} に ${text}: 欄=${s.fields[k]} 条件=${JSON.stringify(s.filters.columnFilters[k])} 条件のボタン=${await opInfo(k)}`)
  }
  verify('合計', await state(page))
  // 条件のボタンで「範囲」「空白」を選ぶ
  const sel = page.locator(`${fieldSel('rank')} select.ssg-header-filter-operator, ${fieldSel('rank')} .ssg-header-filter-operator select`).first()
  console.log('rank の条件のボタンの形:', await opInfo('rank'), await sel.count())
  if (await sel.count()) {
    const opts = await sel.evaluate((s) => [...s.options].map((o) => `${o.value}:${o.textContent}`))
    console.log('  一覧:', opts.join(', '))
    await sel.selectOption({ label: '空白' }).catch(async () => sel.selectOption({ index: opts.findIndex((o) => o.includes('空白')) }))
    await page.waitForTimeout(200)
    const s = await state(page)
    console.log(`  空白を選んだ: 欄=${s.fields.rank} 条件=${JSON.stringify(s.filters.columnFilters.rank)}`)
  }
  await browser.close()
})()
