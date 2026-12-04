// 続けて置換(描き直しを待たずに Enter を連打 / replaceNext を同じタスクで何回も)
const fs = require('fs')
const { open } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  await page.addScriptTag({ content: fs.readFileSync(__dirname + '/verify.js', 'utf8') })
  const app = (fn, arg) => page.evaluate(fn, arg)
  const initial = await app(() => window.__app.rows())
  const hits = initial.filter((r) => r.memo.includes('旧本社')).map((r) => r.id)
  const changedIds = async () => { const now = await app(() => window.__app.rows()); return now.filter((r, i) => r.memo !== initial[i].memo).map((r) => r.id) }
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h'); await page.keyboard.type('旧本社'); await page.waitForTimeout(400)
  await page.click('input[aria-label="置換後の文字"]'); await page.keyboard.type('新本社')
  // Enter を 20 回、待たずに
  for (let i = 0; i < 20; i++) await page.keyboard.press('Enter', { delay: 0 })
  await page.waitForTimeout(600)
  let ch = await changedIds()
  console.log('Enter 20 回: 変わった行', ch.length, '最初の 20 件の当たりと同じ', JSON.stringify(ch) === JSON.stringify(hits.slice(0, 20)), '件数', await page.textContent('.ssg-find-bar-count'), 'onRowsChange', await app(() => window.__app.rowsChangeCount()))
  console.log('  当たりの順(最初の 25)', hits.slice(0, 25).join(','), '\n  変わった行', ch.join(','))
  console.log('  検証', JSON.stringify(await app(() => window.__verify('旧本社'))))
  // replaceNext を同じタスクで 10 回
  const r = await app(() => { const g = window.__app.grid(); const out = []; for (let i = 0; i < 10; i++) out.push(g.replaceNext('新本社')); return out })
  await page.waitForTimeout(600)
  ch = await changedIds()
  console.log('  変わった行', ch.join(','))
  console.log('replaceNext 10 回(同期): 戻り値', JSON.stringify(r.map((x) => x.replaced + '/' + x.skipped)), '変わった行', ch.length, '最初の 30 件と同じ', JSON.stringify(ch) === JSON.stringify(hits.slice(0, 30)))
  // await を挟んで
  const r2 = []
  for (let i = 0; i < 5; i++) r2.push(await app(async () => { const x = window.__app.grid().replaceNext('新本社'); await Promise.resolve(); return x }))
  await page.waitForTimeout(400)
  ch = await changedIds()
  console.log('replaceNext 5 回(マイクロタスクを挟む): 変わった行', ch.length, '最初の 35 件と同じ', JSON.stringify(ch) === JSON.stringify(hits.slice(0, 35)))
  // openFind({ query }) の直後の replaceNext / replaceAll
  const r3 = await app(async () => { const g = window.__app.grid(); g.openFind({ query: 'ケース付き', replace: true }); const a = g.replaceNext('ケースあり'); const b = await g.replaceAll('ケースあり'); return { a, b } })
  console.log('openFind 直後の replaceNext / replaceAll', JSON.stringify(r3))
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE]')).join('\n').slice(0, 1500))
  await browser.close()
})()
