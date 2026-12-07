// 条件のボタン(既定)で選ぶ
const L = require('./lib.cjs')
async function setOp(page, key, value) {
  const sel = L.hfCell(page, key).locator('select.ssg-header-filter-operator-select')
  await sel.selectOption(value)
}
async function report(page, key, label, pred) {
  await L.settle(page, 900)
  const st = await L.state(page)
  const lr = await L.lastOk(page)
  let mine = null
  if (pred) mine = await page.evaluate((src) => window.__hf4.rawCustomers.filter(eval(src)).length, pred.toString())
  const face = await L.hfCell(page, key).locator('.ssg-header-filter-operator-face').innerText().catch(() => '-')
  const val = await L.cellInput(page, key).inputValue().catch(() => '-')
  console.log(`${label}: ${JSON.stringify(st.filters.columnFilters[key])} | total=${lr.total} ${pred ? (mine === lr.total ? 'OK' : 'MISMATCH ' + mine) : ''} | face「${face}」 input「${val}」`)
  console.log('   SQL: ' + lr.sql.split('\n').slice(1).join(' '))
}
async function clear(page, key) {
  await page.evaluate((key) => {
    const g = window.__hf4.gridRef.current
    const s = g.getState()
    const cf = { ...s.filters.columnFilters }
    delete cf[key]
    g.applyState({ filters: { globalText: s.filters.globalText, columnFilters: cf } })
  }, key)
  await L.settle(page, 700)
}
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  // 文字: で始まる
  await setOp(page, 'name', 'startsWith')
  await L.cellInput(page, 'name').click()
  await page.keyboard.type('山田')
  await page.keyboard.press('Enter')
  await report(page, 'name', 'name startsWith 山田', (r) => r.name.startsWith('山田'))
  // 文字: で終わる
  await setOp(page, 'name', 'endsWith')
  await report(page, 'name', 'name → endsWith (値は残したまま)', (r) => r.name.endsWith('山田'))
  await L.cellInput(page, 'name').click()
  await L.cellInput(page, 'name').press('Control+a')
  await page.keyboard.type('商事')
  await page.keyboard.press('Enter')
  await report(page, 'name', 'name endsWith 商事', (r) => r.name.endsWith('商事'))
  // equals は大小無視
  await setOp(page, 'code', 'equals')
  await L.cellInput(page, 'code').click()
  await page.keyboard.type('c-000123')
  await page.keyboard.press('Enter')
  await report(page, 'code', 'code equals c-000123', (r) => r.code.toLowerCase() === 'c-000123')
  await clear(page, 'code'); await clear(page, 'name')
  console.log('after clear name face:', await L.hfCell(page, 'name').locator('.ssg-header-filter-operator-face').innerText())
  // 空白
  await setOp(page, 'email', 'blank')
  await report(page, 'email', 'email blank', (r) => r.email === '')
  await setOp(page, 'email', 'notBlank')
  await report(page, 'email', 'email notBlank', (r) => r.email !== '')
  await clear(page, 'email')
  // 数: 範囲
  await setOp(page, 'orderCount', 'range').catch(async (e) => {
    const opts = await L.hfCell(page, 'orderCount').locator('option').evaluateAll((os) => os.map((o) => o.value + ':' + o.textContent))
    console.log('number options', opts)
  })
  const opts = await L.hfCell(page, 'orderCount').locator('option').evaluateAll((os) => os.map((o) => o.value + ':' + o.textContent))
  console.log('number options', opts.join(', '))
  const dopts = await L.hfCell(page, 'lastOrder').locator('option').evaluateAll((os) => os.map((o) => o.value + ':' + o.textContent))
  console.log('date options', dopts.join(', '))
  await page.screenshot({ path: '../shots/10-ops.png' })
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
