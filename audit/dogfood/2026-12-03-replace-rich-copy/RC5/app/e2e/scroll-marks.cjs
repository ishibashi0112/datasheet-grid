// スクロール(少しずつ・大きく)の後に、検索の印と置換した値が正しい行に付き続けるか
const fs = require('fs')
const { open, shot } = require('./lib.cjs')
const mode = process.argv[2] || 'signal'
const base = process.argv[3] || 'http://localhost:5665'
;(async () => {
  const { browser, page, logs } = await open(`${base}/?mode=${mode}`)
  await page.addScriptTag({ content: fs.readFileSync(__dirname + '/verify.js', 'utf8') })
  const app = (fn, arg) => page.evaluate(fn, arg)
  const v = async (label, q) => { const r = await app((q) => window.__verify(q), q); console.log(label, JSON.stringify(r)); return r }
  let bad = 0
  const check = async (label, q) => { const r = await v(label, q); bad += r.problemCount }
  await page.click('[data-row-key="1"] [data-ssg-col-key="item"]')
  await page.keyboard.press('Control+h')
  await page.keyboard.type('旧本社')
  await page.waitForTimeout(500)
  await check('開いた直後', '旧本社')
  const body = await page.locator('.ssg-body-cell').first().boundingBox()
  await page.mouse.move(600, 500)
  // 少しずつ(1 回 60px を 40 回)
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 60); await page.waitForTimeout(30) }
  await page.waitForTimeout(300)
  await check('少しずつ 40 回', '旧本社')
  // 大きく(2 万 px ずつ)
  for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, 20000); await page.waitForTimeout(120); await check(`大きく ${i + 1}`, '旧本社') }
  // 横にも
  await page.mouse.wheel(400, 0); await page.waitForTimeout(200)
  await check('横へ', '旧本社')
  await page.mouse.wheel(-400, 0); await page.waitForTimeout(200)
  // ↓ で次の当たりへ何度も(検索の欄で Enter)
  await page.click('input[aria-label="検索文字列"]')
  for (let i = 0; i < 30; i++) await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  const cur = await app(() => { const m = document.querySelector('.ssg-find-mark--current'); const row = m?.closest('[data-row-key]'); return row ? row.getAttribute('data-row-key') : null })
  const fsx = await app(() => window.__app.findState())
  console.log('Enter 30 回 後のカレントの行', cur, 'currentIndex', fsx.currentIndex)
  await check('Enter 30 回', '旧本社')
  // 置換ボタンを、スクロールをはさんで 5 回
  await page.click('input[aria-label="置換後の文字"]')
  await page.keyboard.type('新本社')
  const replacedIds = []
  for (let i = 0; i < 5; i++) {
    const before = await app(() => window.__app.rows())
    await page.keyboard.press('Enter') // 置換後の欄の Enter = 置換
    await page.waitForTimeout(250)
    const after = await app(() => window.__app.rows())
    const changed = after.filter((r, j) => r.memo !== before[j].memo).map((r) => r.id)
    replacedIds.push(...changed)
    await check(`置換 ${i + 1} 回目(変わった行 ${changed})`, '旧本社')
    await page.mouse.move(600, 500)
    await page.mouse.wheel(0, i % 2 ? -3000 : 7000); await page.waitForTimeout(200)
    await check(`  スクロール後`, '旧本社')
    await page.click('input[aria-label="置換後の文字"]')
  }
  // 置換した行へ戻る(Ctrl+Home 相当: 上へ大きく)
  await page.mouse.move(600, 500); await page.mouse.wheel(0, -1e6); await page.waitForTimeout(300)
  await check('先頭へ戻る', '旧本社')
  // 真ん中でみなおし → すべて置換
  await page.mouse.wheel(0, 60000); await page.waitForTimeout(300)
  await page.click('.ssg-find-bar-text-btn:has-text("すべて置換")')
  await page.waitForTimeout(1000)
  await check('すべて置換の後', '旧本社')
  await check('すべて置換の後(新本社の当たりの有無は問わない)', null)
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, i % 2 ? -15000 : 25000); await page.waitForTimeout(150) }
  await check('すべて置換 → スクロール', '旧本社')
  // 元に戻す(アプリのボタン = grid.undo())
  await page.click('[data-testid=undo]')
  await page.waitForTimeout(500)
  await check('元に戻す(ボタン)', '旧本社')
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, i % 2 ? -12000 : 20000); await page.waitForTimeout(150) }
  await check('元に戻す → スクロール', '旧本社')
  await shot(page, `scroll-${mode}-end`)
  console.log('問題の合計', bad)
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('EFFECT_WRITES_OWN_SOURCE]') ).join('\n').slice(0, 3000))
  await browser.close()
})()
