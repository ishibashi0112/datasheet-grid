// 「選んだ範囲だけ」: 範囲の中だけ置換・薄い色・スクロール・並べ替えで外れる
const fs = require('fs')
const { open, shot } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
function diff(a, b) {
  const out = []
  for (let i = 0; i < a.length; i++) for (const k of Object.keys(a[i])) if (a[i][k] !== b[i][k]) out.push({ id: a[i].id, k, from: a[i][k], to: b[i][k] })
  return out
}
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`, { dpr: Number(process.argv[4] || 1) })
  await page.addScriptTag({ content: fs.readFileSync(__dirname + '/verify.js', 'utf8') })
  const app = (fn, arg) => page.evaluate(fn, arg)
  const initial = await app(() => window.__app.rows())
  // 範囲: 行 3〜40 の 備品〜メモ(ドラッグ + スクロールで広げる代わりに Shift+クリック)
  await page.click('[data-row-key="3"] [data-ssg-col-key="borrower"]')
  await page.mouse.move(600, 500)
  await page.mouse.wheel(0, 36 * 25); await page.waitForTimeout(300)
  await page.click('[data-row-key="40"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
  await page.waitForTimeout(200)
  console.log('選択', await page.textContent('.ssg-bar-bottom, .ssg-status-bar').catch(() => ''))
  const expectIds = initial.filter((r) => r.id >= 3 && r.id <= 40 && r.memo.includes('旧本社')).map((r) => r.id)
  console.log('範囲の中の当たり(期待)', expectIds.length, expectIds)
  await page.keyboard.press('Control+h')
  await page.keyboard.type('旧本社')
  await page.waitForTimeout(400)
  console.log('チェック前の件数', await page.textContent('.ssg-find-bar-count'))
  await page.click('.ssg-find-bar-check input')
  await page.waitForTimeout(400)
  console.log('チェック後の件数', await page.textContent('.ssg-find-bar-count'), '知らせ', await page.textContent('.ssg-find-bar-message'), JSON.stringify(await app(() => window.__app.findState())))
  const ov = await app(() => [...document.querySelectorAll('.ssg-find-scope-overlay')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), getComputedStyle(e).backgroundColor] }))
  console.log('薄い色の要素', JSON.stringify(ov))
  await shot(page, `scope-${mode}-1`)
  // 範囲の印: 範囲の外に印が無いか
  const outside = await app((ids) => { const set = new Set(ids.map(String)); return [...document.querySelectorAll('.ssg-find-mark')].map((m) => m.closest('[data-row-key]').getAttribute('data-row-key')).filter((k) => !set.has(k)) }, expectIds)
  console.log('範囲の外の印', outside.length, outside.slice(0, 5))
  // スクロールして薄い色が付いてくるか
  await page.mouse.move(600, 500)
  await page.mouse.wheel(0, -300); await page.waitForTimeout(300)
  const ov2 = await app(() => [...document.querySelectorAll('.ssg-find-scope-overlay')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }))
  const cellR = await app(() => { const c = document.querySelector('[data-row-key="3"] [data-ssg-col-key="borrower"]'); if (!c) return null; const r = c.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)] })
  console.log('スクロール後 薄い色', JSON.stringify(ov2), '行 3 貸出先のセル', JSON.stringify(cellR))
  await shot(page, `scope-${mode}-2-scrolled`)
  // 範囲の中で置換を 1 回、すべて置換
  await page.click('input[aria-label="置換後の文字"]')
  await page.keyboard.type('新本社')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(300)
  const d1 = diff(initial, await app(() => window.__app.rows()))
  console.log('置換 1 回', JSON.stringify(d1))
  await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")')
  await page.waitForTimeout(800)
  const d2 = diff(initial, await app(() => window.__app.rows()))
  console.log('すべて置換: 変わった行', d2.map((x) => x.id).join(','), '期待と同じ', JSON.stringify(d2.map((x) => x.id)) === JSON.stringify(expectIds), '知らせ', await page.textContent('.ssg-find-bar-message'))
  console.log('チェックの状態', await app(() => document.querySelector('.ssg-find-bar-check input').checked), '件数', await page.textContent('.ssg-find-bar-count'))
  await shot(page, `scope-${mode}-3-replaced`)
  // チェックを外す → 全体の件数
  await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(300)
  console.log('外した後の件数', await page.textContent('.ssg-find-bar-count'))
  // もう一度入れ、並べ替えで外れるか
  await page.click('[data-row-key="5"] [data-ssg-col-key="item"]')
  await page.click('[data-row-key="9"] [data-ssg-col-key="memo"]', { modifiers: ['Shift'] })
  await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(300)
  console.log('入れ直し', await page.textContent('.ssg-find-bar-count'), await app(() => document.querySelector('.ssg-find-bar-check input').checked))
  // 1 セルだけ選んでチェック
  await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(100)
  await page.click('[data-row-key="7"] [data-ssg-col-key="memo"]')
  await page.click('.ssg-find-bar-check input'); await page.waitForTimeout(300)
  console.log('1 セルでチェック', await app(() => document.querySelector('.ssg-find-bar-check input').checked), '知らせ', await page.textContent('.ssg-find-bar-message'))
  await shot(page, `scope-${mode}-4-onecell`)
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE')).join('\n').slice(0, 3000))
  await browser.close()
})()
