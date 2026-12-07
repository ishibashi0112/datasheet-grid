// AI の条件と欄の条件を交互に入れる
const L = require('./lib.cjs')
async function ask(page, text) {
  const n0 = await page.evaluate(() => window.__hf4.askLog.length)
  const input = page.locator('.ssg-ask-input')
  await input.click()
  await input.fill(text)
  await page.keyboard.press('Enter')
  for (let i = 0; i < 50; i++) {
    if ((await page.evaluate(() => window.__hf4.askLog.length)) > n0) break
    await L.sleep(100)
  }
  await L.settle(page, 1200)
  const last = await page.evaluate(() => window.__hf4.askLog[window.__hf4.askLog.length - 1])
  return last.request.prompt.split('\n').find((l) => l.startsWith('Current view'))
}
async function fields(page) {
  return page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell[data-ssg-header-filter-key]')].map((e) => {
    const s = e.querySelector('.ssg-header-filter-summary')
    const i = e.querySelector('input.ssg-header-filter-input')
    const face = e.querySelector('.ssg-header-filter-operator-face')?.textContent
    const v = s ? '[' + s.textContent + ']' : (face ? face + ' ' : '') + (i ? i.value : '')
    const empty = !i?.value && (!s || s.textContent === 'すべて') && !['空白', '空白でない'].includes(face)
    return empty ? null : e.getAttribute('data-ssg-header-filter-key') + ':' + v
  }).filter(Boolean).join(' | '))
}
const askBar = (page) => page.evaluate(() => {
  const el = document.querySelector('.ssg-ask')
  const res = el.querySelector('[class*="result"], [class*="applied"], [class*="chips"]')
  return (el.innerText.split('\n').filter((t) => t.trim()).slice(-14).join(' ⏎ '))
})
;(async () => {
  const { browser, page, logs } = await L.open('?nofail=1')
  await L.settle(page)
  // 1. 欄で 年間売上 <500000、AI で「さらに売上 100 万円以上」
  await L.hfCell(page, 'sales').locator('select').selectOption('lt')
  await L.cellInput(page, 'sales').click(); await page.keyboard.type('500000'); await page.keyboard.press('Enter')
  await L.settle(page, 900)
  console.log('1. field:', await fields(page))
  let cur = await ask(page, 'さらに売上 100 万円以上')
  console.log('   AI prompt', cur)
  console.log('   after AI fields:', await fields(page), '| state', JSON.stringify((await L.state(page)).filters.columnFilters.sales))
  console.log('   SQL:', (await L.lastOk(page)).sql.split('\n').slice(1).join(' '), (await L.lastOk(page)).total)
  console.log('   bar:', await askBar(page))
  // 2. AI の後に欄で同じ列を変える → バーのチップ・元に戻す は?
  await L.cellInput(page, 'sales').click(); await L.cellInput(page, 'sales').press('Control+a'); await page.keyboard.type('2000000'); await page.keyboard.press('Enter')
  await L.settle(page, 1000)
  console.log('2. field changed after AI:', await fields(page), JSON.stringify((await L.state(page)).filters.columnFilters.sales))
  console.log('   bar:', await askBar(page))
  await page.screenshot({ path: '../shots/t03-after-field-change.png', clip: { x: 0, y: 30, width: 1240, height: 270 } })
  // 3. 「元に戻す」を押す
  const undo = page.locator('.ssg-ask').getByRole('button', { name: '元に戻す' })
  console.log('   undo visible/enabled:', await undo.isVisible().catch(() => false), await undo.isEnabled().catch(() => false))
  if (await undo.isVisible().catch(() => false)) {
    await undo.click()
    await L.settle(page, 1200)
    console.log('3. after undo:', await fields(page), JSON.stringify((await L.state(page)).filters.columnFilters))
  }
  // 4. AI「東京都の S ランクを売上の高い順に」(replace) → 欄
  await page.locator('[data-testid="clear-all"]').click(); await L.settle(page, 1000)
  await L.cellInput(page, 'email').click(); await page.keyboard.type('yamada'); await page.keyboard.press('Enter')
  await L.settle(page, 900)
  cur = await ask(page, '東京都の S ランクを売上の高い順に')
  console.log('4. replace prompt', cur)
  console.log('   fields:', await fields(page), '| state', JSON.stringify((await L.state(page)).filters), 'sort', JSON.stringify((await L.state(page)).sort))
  console.log('   SQL:', (await L.lastOk(page)).sql.split('\n').slice(1).join(' '), (await L.lastOk(page)).total)
  // 5. 欄から rank のボタンを押してフィルター画面で S → A に替える
  await L.hfCell(page, 'rank').locator('.ssg-header-filter-summary').click()
  const pop = page.locator('.ssg-filter-popover'); await pop.waitFor()
  await L.sleep(300)
  const popText = await pop.innerText()
  console.log('5. rank popover:', popText.replace(/\n/g, ' ⏎ ').slice(0, 300))
  await page.keyboard.press('Escape')
  // 6. AI の数の条件 → 欄の見え方(numberSet の ≥ と 1000000)
  cur = await ask(page, 'さらに売上 100 万円以上')
  console.log('6. fields:', await fields(page))
  cur = await ask(page, '売上 50 万未満に変えて')
  console.log('   change via AI:', await fields(page), JSON.stringify((await L.state(page)).filters.columnFilters.sales))
  // 7. 欄に打ちかけがあるときに AI が同じ列を変える
  await L.cellInput(page, 'sales').click(); await L.cellInput(page, 'sales').press('Control+a'); await page.keyboard.type('777')
  const t0 = await page.evaluate(() => performance.now())
  // フォーカスを欄に置いたまま、AI に頼む(ボタンを JS で押す代わりに input に値を入れて Enter は欄を離れるので、ask を直接呼べない)
  await page.locator('.ssg-ask-input').fill('さらに売上 100 万円以上')
  await page.locator('.ssg-ask-input').press('Enter')
  await L.sleep(2500)
  await L.settle(page, 1200)
  console.log('7. typed 777 then AI (focus moved): fields', await fields(page), JSON.stringify((await L.state(page)).filters.columnFilters.sales))
  console.log('   bar:', await askBar(page))
  await page.screenshot({ path: '../shots/t03-ai-end.png' })
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'))
  await browser.close()
})()
