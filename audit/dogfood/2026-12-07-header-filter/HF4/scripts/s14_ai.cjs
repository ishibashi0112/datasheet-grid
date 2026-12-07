const L = require('./lib.cjs')
async function ask(page, text) {
  const n0 = await page.evaluate(() => window.__hf4.askLog.length)
  const input = page.locator('.ssg-ask-input')
  await input.click()
  await input.fill(text)
  await page.keyboard.press('Enter')
  for (let i = 0; i < 50; i++) {
    const n = await page.evaluate(() => window.__hf4.askLog.length)
    if (n > n0) break
    await L.sleep(100)
  }
  await L.settle(page, 1200)
  const last = await page.evaluate(() => window.__hf4.askLog[window.__hf4.askLog.length - 1])
  const cur = last.request.prompt.split('\n').find((l) => l.startsWith('Current view'))
  const bar = await page.locator('.ssg-ask').innerText()
  return { cur, bar: bar.replace(/\n+/g, ' ⏎ ').slice(0, 600) }
}
async function hfTexts(page) {
  return page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]')].map((e) => {
    const s = e.querySelector('.ssg-header-filter-summary')
    const i = e.querySelector('input.ssg-header-filter-input')
    const face = e.querySelector('.ssg-header-filter-operator-face')?.textContent
    const v = s ? '[' + s.textContent + ']' : i ? (face ? face + ' ' : '') + i.value : ''
    return v.trim() && v.trim() !== '=' && v.trim() !== 'を含む' && v.trim() !== '[すべて]' ? e.getAttribute('data-ssg-header-filter-key') + ':' + v : null
  }).filter(Boolean).join(' | '))
}
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  // 準備: name に 2 つの条件(applyState)、kana(operators なし)に startsWith(applyState)
  await page.evaluate(() => window.__hf4.gridRef.current.applyState({ filters: { globalText: '', columnFilters: {
    name: { kind: 'text', value: '山', mode: 'startsWith', second: { join: 'or', condition: { mode: 'contains', value: '商事' } } },
    kana: { kind: 'text', value: 'ヤマ', mode: 'startsWith' },
    sales: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 100000 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 3000000 } } },
  } } }))
  await L.settle(page, 1200)
  console.log('HF before:', await hfTexts(page))
  console.log('SQL before:', (await L.lastOk(page)).sql.split('\n').slice(1).join(' '), (await L.lastOk(page)).total)
  for (const text of ['さらに売上 100 万円以上', '名前に「商事」を含む', '注文 10 回以上の大阪の顧客', '条件をすべて外して', 'コードが C-0001 で始まる', 'メールが空白の顧客', '最終注文が今月']) {
    const r = await ask(page, text)
    const st = await L.state(page)
    console.log(`\n== ${text}\n  prompt ${r.cur}\n  bar: ${r.bar}\n  filters: ${JSON.stringify(st.filters.columnFilters)}\n  HF: ${await hfTexts(page)}\n  SQL: ${(await L.lastOk(page)).sql.split('\n').slice(1).join(' ')} total=${(await L.lastOk(page)).total}`)
  }
  await page.screenshot({ path: '../shots/14-ai.png' })
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
